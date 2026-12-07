#include <WiFi.h>
#include <PubSubClient.h>

const char* MQTT_HOST = "192.168.43.20";   // your PC's IPv4 from ipconfig
const char* DEVICE_ID = "PLANT_4D43F0";
const char* MQTT_PASS = "changeMe";       // DEV_DEVICE_PASSWORD from server/.env

WiFiClient net;
PubSubClient mqtt(net);
unsigned long lastSend = 0;

String topic(const char* name) { return String("plantsignal/") + DEVICE_ID + "/" + name; }

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    // Last Will: the broker publishes "offline" (retained) if we disappear
    if (mqtt.connect(DEVICE_ID, DEVICE_ID, MQTT_PASS, topic("status").c_str(), 1, true, "offline")) {
      mqtt.publish(topic("status").c_str(), "online", true);
      Serial.println("ok");
    } else {
      Serial.printf("failed, rc=%d\n", mqtt.state());   // 5 = wrong user/password
      delay(3000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.begin();                     // Wi-Fi saved by the provisioning test
  // WiFi.begin("ssid", "password"); // or type it here (don't commit)
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }
  Serial.printf("\nWi-Fi OK, IP %s\n", WiFi.localIP().toString().c_str());
  mqtt.setServer(MQTT_HOST, 1883);
  mqtt.setBufferSize(512);          // default 256 B is too small for later messages
}

void loop() {
  connectMqtt();
  mqtt.loop();
  if (millis() - lastSend > 10000) {   // every 10 s for testing (5 min in the real firmware)
    lastSend = millis();
    char msg[128];
    snprintf(msg, sizeof msg, "{\"raw\":%d,\"rssi\":%d,\"fw\":\"mqtt-test-0.1\"}",
             analogRead(34), WiFi.RSSI());
    mqtt.publish(topic("telemetry").c_str(), msg);
    Serial.println(msg);
  }
}
