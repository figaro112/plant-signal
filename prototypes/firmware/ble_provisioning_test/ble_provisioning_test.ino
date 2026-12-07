/*
 * SmartPot – BLE Wi-Fi provisioning test
 * ---------------------------------------
 * What it does:
 *   1. On first boot (no Wi-Fi saved) the ESP32 advertises over Bluetooth LE
 *      as "PLANT_XXXXXX" (XXXXXX = last 3 bytes of the chip's MAC address).
 *   2. It prints a QR code to the Serial Monitor. Scan it with Espressif's
 *      "ESP BLE Provisioning" app (Android / iOS), pick your Wi-Fi, type the password.
 *   3. The ESP32 receives the credentials (encrypted with the Proof-of-Possession
 *      secret from the QR), saves them to flash, connects, and turns BLE off.
 *   4. On later boots it connects straight to the saved Wi-Fi – no Bluetooth.
 *
 * Wrong password: the ESP32 forgets the bad credentials and restarts into
 * provisioning mode by itself (~5 s). Scan the QR code again and retry.
 * No BOOT reset needed.
 *
 * Reset Wi-Fi: hold the BOOT button (GPIO0) for 3 seconds while the sketch is
 * running. The ESP32 restarts and goes back into provisioning mode.
 * (Don't hold BOOT while pressing EN/RESET – that enters flashing mode instead.)
 *
 * Board settings (Arduino IDE):
 *   - Board: your ESP32 board (classic ESP32, S3 or C3 – NOT the S2, it has no Bluetooth)
 *   - Tools > Partition Scheme: "Huge APP (3MB No OTA/1MB SPIFFS)"
 *     (Wi-Fi + BLE together don't fit into the default partition)
 *   - Serial Monitor: 115200 baud
 *
 * Works with ESP32 Arduino core 2.x and 3.x.
 */

#include <WiFi.h>
#include <WiFiProv.h>
#include <Preferences.h>

#if ESP_ARDUINO_VERSION_MAJOR >= 3
  #define PROV_SCHEME   NETWORK_PROV_SCHEME_BLE
  #define PROV_HANDLER  NETWORK_PROV_SCHEME_HANDLER_FREE_BLE
  #define PROV_SECURITY NETWORK_PROV_SECURITY_1
#else
  #define PROV_SCHEME   WIFI_PROV_SCHEME_BLE
  #define PROV_HANDLER  WIFI_PROV_SCHEME_HANDLER_FREE_BTDM
  #define PROV_SECURITY WIFI_PROV_SECURITY_1
#endif

const int BOOT_BUTTON_PIN = 0;          // BOOT button on most dev boards
const unsigned long RESET_HOLD_MS = 3000;

Preferences prefs;
char deviceName[16];   // "PLANT_A1B2C3"  -> BLE name, later also the device_id on the server
char pop[9];           // Proof of Possession – the secret that goes into the QR code

// Set in the event handler, handled in loop() (keeps the event handler short)
volatile bool provActive   = false;  // BLE provisioning is running
volatile bool showQr       = false;  // print the QR code once provisioning has started
volatile bool credFailed   = false;  // the phone sent credentials that didn't work
volatile int  failReason   = -1;

// ---------------------------------------------------------------------------
// Device identity: name from MAC, PoP generated once and stored in flash.
// In the real product you'd generate these when flashing and register them
// on the server, then print them as the QR sticker.
// ---------------------------------------------------------------------------
void loadIdentity() {
  uint64_t mac = ESP.getEfuseMac();
  snprintf(deviceName, sizeof(deviceName), "PLANT_%02X%02X%02X",
           (uint8_t)(mac >> 24), (uint8_t)(mac >> 32), (uint8_t)(mac >> 40));

  prefs.begin("smartpot", false);
  String stored = prefs.getString("pop", "");
  if (stored.length() != 8) {
    const char chars[] = "abcdefghjkmnpqrstuvwxyz23456789";  // no look-alike characters
    for (int i = 0; i < 8; i++) pop[i] = chars[esp_random() % (sizeof(chars) - 1)];
    pop[8] = '\0';
    prefs.putString("pop", pop);
  } else {
    strncpy(pop, stored.c_str(), sizeof(pop));
  }
}

// ---------------------------------------------------------------------------
// Events from Wi-Fi and the provisioning manager
// ---------------------------------------------------------------------------
void onProvEvent(arduino_event_t *e) {
  switch (e->event_id) {
    case ARDUINO_EVENT_PROV_START:
      Serial.println("\n[PROV] Provisioning started – waiting for the phone app...");
      // While provisioning, don't let the Wi-Fi library keep retrying on its own:
      // a retry loop with a wrong password blocks the app from sending new credentials.
      WiFi.setAutoReconnect(false);
      provActive = true;
      showQr = true;
      break;
    case ARDUINO_EVENT_PROV_CRED_RECV:
      Serial.printf("[PROV] Received Wi-Fi credentials for SSID: %s\n",
                    (const char *)e->event_info.prov_cred_recv.ssid);
      break;
    case ARDUINO_EVENT_PROV_CRED_FAIL:
      failReason = (int)e->event_info.prov_fail_reason;
      credFailed = true;   // handled in loop()
      break;
    case ARDUINO_EVENT_PROV_CRED_SUCCESS:
      Serial.println("[PROV] Credentials OK, saved to flash.");
      break;
    case ARDUINO_EVENT_PROV_END:
      Serial.println("[PROV] Provisioning finished – Bluetooth released.");
      provActive = false;
      WiFi.setAutoReconnect(true);   // normal operation: reconnect if the Wi-Fi drops
      break;
    case ARDUINO_EVENT_WIFI_STA_GOT_IP:
      Serial.print("[WIFI] Connected! IP: ");
      Serial.println(IPAddress(e->event_info.got_ip.ip_info.ip.addr));
      break;
    case ARDUINO_EVENT_WIFI_STA_DISCONNECTED:
      if (!provActive) Serial.println("[WIFI] Disconnected – retrying...");
      break;
    default:
      break;
  }
}

// After a failed attempt: forget the bad credentials and restart into
// provisioning. A clean restart is the reliable way: retrying inside the same
// session clashes with the Wi-Fi library's own reconnect and with the app's
// own reset request. It also makes sure a wrong password is never kept in
// flash (otherwise the next power-on would retry it forever with BLE off).
void handleCredFailure() {
  credFailed = false;
  if (failReason == 0) {
    Serial.println("[PROV] Connecting failed: wrong Wi-Fi password.");
  } else if (failReason == 1) {
    Serial.println("[PROV] Connecting failed: network not found (out of range, or 5 GHz only?).");
  } else {
    Serial.printf("[PROV] Connecting failed (reason %d).\n", failReason);
  }

  WiFi.disconnect();     // stop trying the bad credentials
  Serial.println("[PROV] Restarting into provisioning in 3 s...");
  Serial.println("       Close the app's error screen, wait ~5 s, then scan the QR code again.");
  delay(3000);           // gives the app time to receive and show the error
  prefs.putBool("reset", true);   // next boot: clear credentials, start BLE
  delay(100);
  ESP.restart();
}

void printQrCode() {
  showQr = false;
  Serial.println("\nScan this QR code with the 'ESP BLE Provisioning' app:");
  WiFiProv.printQR(deviceName, pop, "ble");
}

// ---------------------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  delay(500);
  pinMode(BOOT_BUTTON_PIN, INPUT_PULLUP);

  loadIdentity();

  // A reset request from the previous run (long-press) is stored as a flag.
  bool resetProvisioning = prefs.getBool("reset", false);
  if (resetProvisioning) prefs.putBool("reset", false);

  Serial.println("\n=== SmartPot BLE provisioning test ===");
  Serial.printf("Device name : %s\n", deviceName);
  Serial.printf("PoP secret  : %s\n", pop);
  if (resetProvisioning) Serial.println("Wi-Fi credentials were reset – starting provisioning.");

  WiFi.onEvent(onProvEvent);

  // Any 16 bytes; identifies the provisioning BLE service.
  uint8_t uuid[16] = {0xb4, 0xdf, 0x5a, 0x1c, 0x3f, 0x6b, 0xf4, 0xbf,
                      0xea, 0x4a, 0x82, 0x03, 0x04, 0x90, 0x1a, 0x02};

  // If credentials are already saved and resetProvisioning == false,
  // this does NOT start BLE – it just connects to the saved Wi-Fi.
  // The QR code is printed only when provisioning really starts (see loop()).
  WiFiProv.beginProvision(PROV_SCHEME, PROV_HANDLER, PROV_SECURITY,
                          pop, deviceName, NULL, uuid, resetProvisioning);
}

// ---------------------------------------------------------------------------
void loop() {
  if (showQr) printQrCode();
  if (credFailed) handleCredFailure();

  // Long-press BOOT -> request Wi-Fi reset on next boot
  static unsigned long pressedSince = 0;
  if (digitalRead(BOOT_BUTTON_PIN) == LOW) {
    if (pressedSince == 0) pressedSince = millis();
    if (millis() - pressedSince > RESET_HOLD_MS) {
      Serial.println("\n[RESET] Clearing Wi-Fi credentials and restarting...");
      prefs.putBool("reset", true);
      delay(200);
      ESP.restart();
    }
  } else {
    pressedSince = 0;
  }

  // Status line every 10 s
  static unsigned long lastStatus = 0;
  if (millis() - lastStatus > 10000) {
    lastStatus = millis();
    if (WiFi.status() == WL_CONNECTED) {
      Serial.printf("[STATUS] Online  SSID=%s  RSSI=%d dBm  IP=%s\n",
                    WiFi.SSID().c_str(), WiFi.RSSI(), WiFi.localIP().toString().c_str());
    } else if (provActive) {
      Serial.println("[STATUS] Waiting for Wi-Fi details from the phone app (Bluetooth on)");
    } else {
      Serial.println("[STATUS] Not connected – trying the saved Wi-Fi");
    }
  }
}
