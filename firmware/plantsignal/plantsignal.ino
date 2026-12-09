/*
 * PlantSignal base unit — firmware v0.1.0 (bench build: no sensors, LED instead of pump)
 * =====================================================================================
 * Everything the base unit is meant to do (docs/ARCHITECTURE.en.md, docs/WATERING_CONTROL.en.md):
 *   - Wi-Fi setup over Bluetooth LE: "ESP BLE Provisioning" app + QR code
 *   - Bluetooth setup again: automatically after 5 min offline, "reset_wifi" command, BOOT 3 s
 *   - MQTT to Mosquitto: telemetry, events, online/offline status (Last Will),
 *     settings (config) with acknowledgement, one-off commands ("Water now")
 *   - watering modes: automatic (soil sensor), schedule, manual (reminder only)
 *   - limits: dose, max runtime, daily budget, settling time, low water, sensor fault
 *   - pump always off after a restart; events kept in flash while offline
 *
 * THIS BUILD RUNS WITHOUT HARDWARE:
 *   - every sensor read is commented out and replaced by a simulated value.
 *     Search for "UNCOMMENT" to find the real lines, "SIMULATED" for the stand-ins.
 *   - the pump is replaced by the on-board blue LED (GPIO2). The real relay line is
 *     commented out next to it.
 *   - type "h" in the Serial Monitor for commands that change the simulated values.
 *
 * Arduino IDE:
 *   - Libraries (Library Manager): "MQTT" by Joel Gaehwiler, "ArduinoJson" by Benoit Blanchon (v7)
 *   - Board "ESP32 Dev Module", Tools > Partition Scheme > "Huge APP (3MB No OTA/1MB SPIFFS)"
 *   - Serial Monitor 115200 baud, line ending "Newline"
 *   - copy secrets.example.h to secrets.h and fill it in
 */

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiProv.h>
#include <WiFiClientSecure.h>
#include <Preferences.h>
#include <esp_wifi.h>
#include <time.h>
#include <MQTT.h>          // "MQTT" by Joel Gaehwiler
#include <ArduinoJson.h>   // v7

#include "config.h"
#include "types.h"
#include "secrets.h"

#if ESP_ARDUINO_VERSION_MAJOR >= 3
  #define PROV_SCHEME   NETWORK_PROV_SCHEME_BLE
  #define PROV_HANDLER  NETWORK_PROV_SCHEME_HANDLER_FREE_BLE
  #define PROV_SECURITY NETWORK_PROV_SECURITY_1
#else
  #define PROV_SCHEME   WIFI_PROV_SCHEME_BLE
  #define PROV_HANDLER  WIFI_PROV_SCHEME_HANDLER_FREE_BTDM
  #define PROV_SECURITY WIFI_PROV_SECURITY_1
#endif

// ===========================================================================
// Globals
// ===========================================================================
Preferences prefs;            // namespace "smartpot" (same as the provisioning test: keeps the PoP)
char deviceId[16];            // "PLANT_4D43F0": BLE name, MQTT username and client ID
char pop[9];                  // Proof of Possession, in the QR code
char topicPrefix[40];         // "plantsignal/PLANT_4D43F0/"
char statusTopic[48];

#if MQTT_USE_TLS
WiFiClientSecure net;
#else
WiFiClient net;
#endif
MQTTClient mqtt(MQTT_BUFFER_SIZE);

Settings  settings;
SoilState soil;
TankState tank;
DoseState dose;

// Provisioning / Wi-Fi (flags set in the event handler, handled in loop())
volatile bool provActive  = false;
volatile bool showQr      = false;
volatile bool credFailed  = false;
volatile bool credOk      = false;
volatile bool newWifi     = false;   // a Bluetooth setup has just succeeded
volatile bool provEndedOk = false;
volatile bool gotIp       = false;
volatile int  failReason  = -1;
bool     fallbackWindow   = false;   // this boot is a Bluetooth window with old Wi-Fi kept
uint32_t fallbackStartMs  = 0;
uint32_t lastOnlineMs     = 0;
bool     ntpStarted       = false;

// MQTT
uint32_t lastMqttTryMs   = 0;
uint32_t lastTelemetryMs = 0;
bool     sendTelemetryNow = false;
bool     reportNextReading = false;   // a dose has just ended: send the next soil reading at once
String   pendingConfig;
bool     hasPendingConfig = false;
String   cmdQueue[CMD_QUEUE_MAX];
int      cmdQueueCount = 0;
char     seenCmdIds[SEEN_CMD_IDS][32];
int      seenCmdNext = 0;

// Events
uint32_t bootCount = 0;
uint32_t eventSeq  = 0;

// Watering bookkeeping
uint32_t lastSoilMs     = 0;
uint32_t settleUntilMs  = 0;
int      dryStreak      = 0;
char     lastAutoBlock[24] = "";
bool     manualReminded = false;
long     lastScheduleDay = -1;
uint32_t noClockCountSinceMs = 0;
uint32_t lastStatusMs   = 0;

// ===========================================================================
// SIMULATION — stands in for the soil sensor and float switch.
// DELETE THIS SECTION (and the SIMULATED lines below) WHEN THE REAL SENSORS ARE CONNECTED.
// ===========================================================================
const float SIM_DRY_RAW_PER_MIN = 40.0f;  // soil "dries" by 40 raw per minute
const float SIM_RAW_PER_ML      = 12.0f;  // each ml "pumped" makes it wetter by 12 raw
float    simRaw           = 1600;         // start fairly moist (≈ 68 %)
uint32_t simLastMs        = 0;
bool     simTankHasWater  = true;
bool     simSensorBroken  = false;

int simSoilRaw() {
  uint32_t now = millis();
  if (simLastMs != 0) simRaw += (now - simLastMs) * SIM_DRY_RAW_PER_MIN / 60000.0f;
  simLastMs = now;
  if (simRaw > 3090) simRaw = 3090;
  if (simSensorBroken) return random(0, 40);           // like an unplugged sensor
  return (int)simRaw + random(-30, 31);                  // ± noise like the real sensor
}

void simApplyWater(int ml) {
  simRaw -= ml * SIM_RAW_PER_ML;
  if (simRaw < 900) simRaw = 900;
}

// ===========================================================================
// Pump — THE BLUE LED STANDS IN FOR THE PUMP
// ===========================================================================
void pumpOn() {
  // digitalWrite(PIN_PUMP, HIGH);   // REAL PUMP ON — UNCOMMENT TO DRIVE THE RELAY (PUMP MUST BE IN WATER!)
  digitalWrite(PIN_LED, HIGH);       // BLUE LED INSTEAD OF THE PUMP — DELETE THIS LINE WHEN THE PUMP IS USED
}

void pumpOff() {
  digitalWrite(PIN_PUMP, LOW);       // relay off — safe to keep active, it only ever switches the pump OFF
  digitalWrite(PIN_LED, LOW);
}

// ===========================================================================
// Sensors
// ===========================================================================
int readSoilRawOnce() {
  // return analogRead(PIN_SOIL);   // REAL SOIL SENSOR READ — UNCOMMENT WHEN THE SENSOR IS CONNECTED
  return simSoilRaw();              // SIMULATED SOIL VALUE — DELETE THIS LINE WHEN THE SENSOR IS CONNECTED
}

bool readFloatHasWaterOnce() {
  // return digitalRead(PIN_FLOAT) == HIGH;   // REAL FLOAT SWITCH READ (HIGH = WATER) — UNCOMMENT WHEN WIRED
  return simTankHasWater;                     // SIMULATED TANK STATE — DELETE THIS LINE WHEN THE FLOAT SWITCH IS WIRED
}

float rawToMoisture(int raw) {
  float p = 100.0f * (settings.calDry - raw) / (float)(settings.calDry - settings.calWet);
  return constrain(p, 0.0f, 100.0f);
}

float round1(float x) { return roundf(x * 10.0f) / 10.0f; }

bool soilFresh() {
  return soil.haveReading && soil.valid && !soil.fault &&
         millis() - soil.readAtMs < 3 * SENSOR_INTERVAL_MS;
}

// ===========================================================================
// Time
// ===========================================================================
bool timeValid() { return time(nullptr) > 1700000000; }   // NTP has set the clock

void isoNow(char *out, size_t n) {
  time_t t = time(nullptr);
  struct tm g;
  gmtime_r(&t, &g);
  strftime(out, n, "%Y-%m-%dT%H:%M:%SZ", &g);
}

long daysFromCivil(int y, unsigned m, unsigned d) {
  y -= m <= 2;
  const long era = (y >= 0 ? y : y - 399) / 400;
  const unsigned yoe = (unsigned)(y - era * 400);
  const unsigned doy = (153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1;
  const unsigned doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
  return era * 146097 + (long)doe - 719468;
}

// "2026-11-30T08:35:00Z" (also with .000Z) -> Unix time; 0 if it can't be read
time_t parseIsoUtc(const char *s) {
  int Y, M, D, h, mi, se;
  if (!s || sscanf(s, "%d-%d-%dT%d:%d:%d", &Y, &M, &D, &h, &mi, &se) != 6) return 0;
  if (M < 1 || M > 12 || D < 1 || D > 31) return 0;
  return (time_t)(daysFromCivil(Y, M, D) * 86400L + h * 3600L + mi * 60L + se);
}

long localDayKey() {
  time_t t = time(nullptr);
  struct tm lt;
  localtime_r(&t, &lt);
  return (lt.tm_year + 1900) * 1000L + lt.tm_yday;
}

// ===========================================================================
// Daily watering budget (kept in flash, so a restart doesn't reset it)
// ===========================================================================
int wateringsToday() {
  if (timeValid()) {
    if (prefs.getLong("wday", -1) != localDayKey()) return 0;
    return prefs.getInt("wcnt", 0);
  }
  // No clock yet: keep the stored count (safe side); forget it after 24 h without a clock.
  if (millis() - noClockCountSinceMs > 24UL * 3600 * 1000) {
    prefs.putInt("wcnt", 0);
    noClockCountSinceMs = millis();
  }
  return prefs.getInt("wcnt", 0);
}

void countWatering() {
  int n = wateringsToday() + 1;
  if (timeValid()) prefs.putLong("wday", localDayKey());
  prefs.putInt("wcnt", n);
}

// ===========================================================================
// MQTT helpers
// ===========================================================================
String topicFor(const char *leaf) { return String(topicPrefix) + leaf; }

const char *modeName(WaterMode m) {
  switch (m) {
    case MODE_AUTO:     return "auto";
    case MODE_SCHEDULE: return "schedule";
    case MODE_MANUAL:   return "manual";
    default:            return "none";
  }
}

// ===========================================================================
// Events: .../event, QoS 1, unique id. Kept in flash while offline.
// ===========================================================================
JsonDocument newEvent(const char *type) {
  JsonDocument ev;
  char id[32];
  snprintf(id, sizeof id, "e-%lu-%lu", (unsigned long)bootCount, (unsigned long)++eventSeq);
  ev["id"] = id;                         // char[] is copied by ArduinoJson
  if (timeValid()) {
    char ts[25];
    isoNow(ts, sizeof ts);
    ev["ts"] = ts;
  }
  ev["type"] = type;                     // always a string literal
  return ev;
}

void queueEvent(const String &json) {
  JsonDocument q;
  if (deserializeJson(q, prefs.getString("evq", "[]")) || !q.is<JsonArray>()) q.to<JsonArray>();
  JsonArray a = q.as<JsonArray>();
  a.add(serialized(json));
  String out;
  serializeJson(q, out);
  while ((a.size() > (size_t)EVENT_QUEUE_MAX || out.length() > 3800) && a.size() > 1) {
    a.remove(0);                          // drop the oldest
    out = "";
    serializeJson(q, out);
  }
  prefs.putString("evq", out);
}

void flushEventQueue() {
  if (!prefs.isKey("evq")) return;
  JsonDocument q;
  if (deserializeJson(q, prefs.getString("evq", "[]")) || !q.is<JsonArray>()) {
    prefs.remove("evq");
    return;
  }
  JsonArray a = q.as<JsonArray>();
  int sent = 0;
  while (a.size() > 0) {
    String one;
    serializeJson(a[0], one);
    if (!mqtt.publish(topicFor("event"), one, false, 1)) break;
    a.remove(0);
    sent++;
  }
  if (a.size() == 0) {
    prefs.remove("evq");
  } else {
    String out;
    serializeJson(q, out);
    prefs.putString("evq", out);
  }
  if (sent) Serial.printf("[EVENT] Sent %d buffered event(s)\n", sent);
}

void emitEvent(JsonDocument &ev) {
  String json;
  serializeJson(ev, json);
  Serial.printf("[EVENT] %s\n", json.c_str());
  // Keep the order: if older events are still waiting, queue behind them.
  if (!prefs.isKey("evq") && mqtt.connected() &&
      mqtt.publish(topicFor("event"), json, false, 1)) return;
  queueEvent(json);
  if (mqtt.connected()) flushEventQueue();
}

void emitBlocked(const char *cause, const char *reason, const char *cmdId) {
  JsonDocument ev = newEvent("blocked");
  ev["cause"]  = cause;
  ev["reason"] = reason;
  if (cmdId && *cmdId) ev["cmd"] = String(cmdId);
  emitEvent(ev);
}

// ===========================================================================
// Soil and tank
// ===========================================================================
void measureSoil() {
  long sum = 0;
  for (int i = 0; i < SOIL_SAMPLES; i++) {
    sum += readSoilRawOnce();
    delay(5);
  }
  int raw = (int)(sum / SOIL_SAMPLES);
  soil.raw = raw;
  soil.readAtMs = millis();
  soil.haveReading = true;
  soil.valid = raw >= SOIL_RAW_MIN_VALID && raw <= SOIL_RAW_MAX_VALID;

  if (soil.valid) {
    soil.moisture = rawToMoisture(raw);
    soil.goodStreak++;
    soil.badStreak = 0;
  } else {
    soil.badStreak++;
    soil.goodStreak = 0;
  }

  if (!soil.fault && soil.badStreak >= 2) {
    soil.fault = true;
    JsonDocument ev = newEvent("sensor_fault");
    ev["raw"] = raw;
    emitEvent(ev);
  } else if (soil.fault && soil.goodStreak >= 2) {
    soil.fault = false;
    JsonDocument ev = newEvent("sensor_ok");
    ev["raw"] = raw;
    emitEvent(ev);
  }
}

void updateTank() {
  bool raw = readFloatHasWaterOnce();
  uint32_t now = millis();
  if (raw != tank.lastRaw) {
    tank.lastRaw = raw;
    tank.rawSinceMs = now;
    return;
  }
  if (now - tank.rawSinceMs < FLOAT_DEBOUNCE_MS) return;

  if (!tank.known) {
    tank.known = true;
    tank.hasWater = raw;
    Serial.printf("[TANK] %s\n", raw ? "Water present" : "Tank low");
    if (!raw) { JsonDocument ev = newEvent("tank_low"); emitEvent(ev); }
    return;
  }
  if (raw == tank.hasWater) return;

  tank.hasWater = raw;
  if (!raw) {
    JsonDocument ev = newEvent("tank_low");
    emitEvent(ev);
  } else {
    tank.refillHold = true;              // no immediate watering after a refill
    tank.refilledAtMs = now;
    JsonDocument ev = newEvent("tank_refilled");
    emitEvent(ev);
  }
}

// ===========================================================================
// Watering
// ===========================================================================
// nullptr = watering allowed, otherwise the reason it isn't
const char *checkCanWater(bool respectSettle) {
  if (!settings.valid)  return "no_config";
  if (dose.active)      return "busy";
  if (!tank.known)      return "tank_unknown";
  if (!tank.hasWater)   return "tank_low";
  if (tank.refillHold && millis() - tank.refilledAtMs < REFILL_HOLD_MS) return "refill_settling";
  if (!soil.haveReading) return "no_reading";
  if (soil.fault || !soilFresh()) return "sensor_fault";
  if (wateringsToday() >= settings.maxPerDay) return "daily_limit";
  if (respectSettle && (int32_t)(settleUntilMs - millis()) > 0) return "settling";
  return nullptr;
}

// Starts a bounded dose. Returns nullptr when started, else the block reason (not reported here).
const char *startDose(int ml, const char *cause, const char *cmdId) {
  bool userAsked = !strcmp(cause, "cmd") || !strcmp(cause, "local");
  const char *why = checkCanWater(!userAsked);   // "Water now" ignores settling, nothing else
  if (why) return why;
  if (ml <= 0 || ml > MAX_DOSE_ML) return "bad_dose";

  uint32_t wantMs = (uint32_t)(ml / PUMP_ML_PER_S * 1000.0f);
  uint32_t capMs  = (uint32_t)settings.maxRuntimeS * 1000UL;
  dose.capped      = wantMs > capMs;
  dose.durationMs  = dose.capped ? capMs : wantMs;
  dose.requestedMl = ml;
  dose.startMs     = millis();
  strlcpy(dose.cause, cause, sizeof dose.cause);
  strlcpy(dose.cmdId, cmdId ? cmdId : "", sizeof dose.cmdId);
  dose.active = true;
  if (tank.refillHold) tank.refillHold = false;
  pumpOn();
  Serial.printf("[WATER] Pump ON (%s): %d ml -> %.1f s\n", cause, ml, dose.durationMs / 1000.0f);
  return nullptr;
}

void stopDose(const char *stopReason) {
  pumpOff();
  uint32_t ranMs = millis() - dose.startMs;
  int ml = (int)(ranMs / 1000.0f * PUMP_ML_PER_S + 0.5f);   // estimate from runtime
  dose.active = false;
  countWatering();
  settleUntilMs = millis() + (uint32_t)settings.settleMin * 60000UL;
  dryStreak = 0;
  lastAutoBlock[0] = '\0';
  simApplyWater(ml);   // SIMULATED — DELETE THIS LINE WHEN THE REAL SENSOR IS CONNECTED

  Serial.printf("[WATER] Pump OFF (%s) after %.1f s, ~%d ml\n", stopReason, ranMs / 1000.0f, ml);
  JsonDocument ev = newEvent("watered");
  ev["ml"]          = ml;
  ev["requestedMl"] = dose.requestedMl;
  ev["runtimeS"]    = round1(ranMs / 1000.0f);
  ev["cause"]       = String(dose.cause);
  if (dose.cmdId[0]) ev["cmd"] = String(dose.cmdId);
  ev["stop"]        = stopReason;
  ev["cfgVersion"]  = settings.version;
  emitEvent(ev);
}

void updateDose() {
  if (!dose.active) return;
  uint32_t ran = millis() - dose.startMs;
  // Float says "empty" for a moment: stop at once, don't wait for the full debounce.
  if (!tank.lastRaw && millis() - tank.rawSinceMs > FLOAT_STOP_MS) { stopDose("tank_low"); return; }
  if (ran >= (uint32_t)HARD_MAX_RUNTIME_S * 1000UL)               { stopDose("max_runtime"); return; }
  if (ran >= dose.durationMs) stopDose(dose.capped ? "max_runtime" : "dose_reached");
}

// Automatic mode: report each new block reason once, not every 10 s
void noteAutoBlock(const char *why) {
  if (!strcmp(lastAutoBlock, why)) return;
  strlcpy(lastAutoBlock, why, sizeof lastAutoBlock);
  emitBlocked("auto", why, nullptr);
}

void runAuto() {
  if (settings.mode != MODE_AUTO || dose.active) return;
  if (!settings.calibrated) { noteAutoBlock("not_calibrated"); return; }
  if (!soilFresh()) return;                               // a sensor_fault event covers this
  if (soil.moisture >= settings.autoWaterBelow) {
    dryStreak = 0;
    lastAutoBlock[0] = '\0';
    return;
  }
  if (++dryStreak < DRY_STREAK_NEEDED) return;            // several dry readings in a row
  if ((int32_t)(settleUntilMs - millis()) > 0) return;    // water still spreading: wait quietly
  const char *why = startDose(settings.autoDoseMl, "auto", nullptr);
  if (why) noteAutoBlock(why);
}

void runSchedule() {
  if (settings.mode != MODE_SCHEDULE || dose.active || !timeValid()) return;
  time_t t = time(nullptr);
  struct tm lt;
  localtime_r(&t, &lt);
  int isoWeekday = lt.tm_wday == 0 ? 7 : lt.tm_wday;     // 1 = Monday ... 7 = Sunday
  if (!(settings.schedDays & (1 << isoWeekday))) return;
  int nowMin = lt.tm_hour * 60 + lt.tm_min;
  if (nowMin < settings.schedMinute || nowMin >= settings.schedMinute + SCHEDULE_WINDOW_MIN) return;
  long key = (lt.tm_year + 1900) * 1000L + lt.tm_yday;
  if (lastScheduleDay == key) return;                     // already handled today
  lastScheduleDay = key;
  prefs.putLong("sday", key);

  if (settings.schedSkipIfAbove >= 0 && settings.calibrated && soilFresh() &&
      soil.moisture > settings.schedSkipIfAbove) {
    JsonDocument ev = newEvent("skipped");
    ev["cause"]    = "schedule";
    ev["reason"]   = "moist";
    ev["moisture"] = round1(soil.moisture);
    emitEvent(ev);
    return;
  }
  const char *why = startDose(settings.schedDoseMl, "schedule", nullptr);
  if (why) emitBlocked("schedule", why, nullptr);
}

void runManual() {
  if (settings.mode != MODE_MANUAL || settings.remindBelow < 0 || !settings.calibrated || !soilFresh()) return;
  if (!manualReminded && soil.moisture < settings.remindBelow) {
    manualReminded = true;
    JsonDocument ev = newEvent("dry");
    ev["cause"]    = "manual";
    ev["moisture"] = round1(soil.moisture);
    emitEvent(ev);
  } else if (manualReminded && soil.moisture > settings.remindBelow + 5) {
    manualReminded = false;                               // re-arm after the plant was watered
  }
}

int defaultDoseMl() {
  if (settings.mode == MODE_AUTO && settings.autoDoseMl > 0)     return settings.autoDoseMl;
  if (settings.mode == MODE_SCHEDULE && settings.schedDoseMl > 0) return settings.schedDoseMl;
  return DEFAULT_CMD_DOSE_ML;
}

// ===========================================================================
// Settings (.../config, retained) and acknowledgement (.../config/ack)
// ===========================================================================
bool parseHHMM(const char *s, int &minutes) {
  int h, m;
  if (!s || sscanf(s, "%d:%d", &h, &m) != 2 || h < 0 || h > 23 || m < 0 || m > 59) return false;
  minutes = h * 60 + m;
  return true;
}

bool parseSettings(const String &json, Settings &out, String &err) {
  JsonDocument d;
  if (deserializeJson(d, json)) { err = "bad_json"; return false; }
  Settings s;

  if (!d["version"].is<long>() || d["version"].as<long>() <= 0) { err = "bad_version"; return false; }
  s.version = d["version"].as<long>();

  const char *mode = d["mode"] | "";
  if      (!strcmp(mode, "auto"))     s.mode = MODE_AUTO;
  else if (!strcmp(mode, "schedule")) s.mode = MODE_SCHEDULE;
  else if (!strcmp(mode, "manual"))   s.mode = MODE_MANUAL;
  else { err = "bad_mode"; return false; }

  JsonObject a = d["auto"].as<JsonObject>();
  if (!a.isNull()) {
    s.autoWaterBelow = a["waterBelow"] | -1;
    s.autoDoseMl     = a["doseMl"] | 0;
    if (a["maxPerDay"].is<int>()) s.maxPerDay = a["maxPerDay"].as<int>();
  }

  JsonObject sc = d["schedule"].as<JsonObject>();
  if (!sc.isNull()) {
    for (JsonVariant v : sc["days"].as<JsonArray>()) {
      int day = v | 0;
      if (day < 1 || day > 7) { err = "bad_days"; return false; }
      s.schedDays |= (uint8_t)(1 << day);
    }
    if (sc["time"].is<const char *>() && !parseHHMM(sc["time"].as<const char *>(), s.schedMinute)) { err = "bad_time"; return false; }
    s.schedDoseMl      = sc["doseMl"] | 0;
    s.schedSkipIfAbove = sc["skipIfAbove"] | -1;
  }

  JsonObject m = d["manual"].as<JsonObject>();
  if (!m.isNull()) s.remindBelow = m["remindBelow"] | -1;

  JsonObject lim = d["limits"].as<JsonObject>();
  if (!lim.isNull()) {
    s.maxRuntimeS = lim["maxRuntimeS"] | s.maxRuntimeS;
    s.settleMin   = lim["settleMin"] | s.settleMin;
    if (lim["maxPerDay"].is<int>()) s.maxPerDay = lim["maxPerDay"].as<int>();
  }

  JsonObject cal = d["calib"].as<JsonObject>();
  if (!cal.isNull()) {
    s.calDry = cal["dry"] | -1;
    s.calWet = cal["wet"] | -1;
    if (s.calDry < 0 || s.calDry > 4095 || s.calWet < 0 || s.calWet > 4095 || s.calDry - s.calWet < 300) {
      err = "bad_calib"; return false;
    }
    s.calibrated = true;
  }

  // Limits that apply in every mode
  if (s.maxRuntimeS < 1 || s.maxRuntimeS > HARD_MAX_RUNTIME_S) { err = "bad_maxRuntimeS"; return false; }
  if (s.settleMin < 1 || s.settleMin > 1440)                   { err = "bad_settleMin";   return false; }
  if (s.maxPerDay < 1 || s.maxPerDay > HARD_MAX_PER_DAY)       { err = "bad_maxPerDay";   return false; }

  // What the chosen mode needs
  if (s.mode == MODE_AUTO) {
    if (s.autoWaterBelow < 1 || s.autoWaterBelow > 99)  { err = "bad_waterBelow"; return false; }
    if (s.autoDoseMl < 1 || s.autoDoseMl > MAX_DOSE_ML)  { err = "bad_doseMl";     return false; }
  } else if (s.mode == MODE_SCHEDULE) {
    if (s.schedDays == 0 || s.schedMinute < 0)           { err = "bad_schedule";   return false; }
    if (s.schedDoseMl < 1 || s.schedDoseMl > MAX_DOSE_ML) { err = "bad_doseMl";    return false; }
    if (s.schedSkipIfAbove < -1 || s.schedSkipIfAbove > 100) { err = "bad_skipIfAbove"; return false; }
  } else if (s.mode == MODE_MANUAL) {
    if (s.remindBelow < -1 || s.remindBelow > 100)       { err = "bad_remindBelow"; return false; }
  }

  s.valid = true;
  out = s;
  return true;
}

void publishAck(long version, bool ok, const char *error) {
  JsonDocument a;
  a["version"] = version;
  a["ok"] = ok;
  if (error) a["error"] = String(error);
  String json;
  serializeJson(a, json);
  mqtt.publish(topicFor("config/ack"), json, false, 1);
  Serial.printf("[CONFIG] ack %s\n", json.c_str());
}

void applySettings(const Settings &s) {
  settings = s;
  dryStreak = 0;
  lastAutoBlock[0] = '\0';
  manualReminded = false;
  if (soil.haveReading && soil.valid) soil.moisture = rawToMoisture(soil.raw);   // new calibration
}

void restartIntoProvisioning(bool keepOldWifi, const char *why);   // below

// "fresh" in flash = no settings message has arrived since the last Bluetooth setup.
void noteNewWifi() {
  if (!newWifi) return;
  newWifi = false;
  prefs.putBool("fresh", true);
}

// The owner removed the pot: forget everything that belongs to them. Without settings the unit
// never waters. Then wait in Bluetooth setup, with no way back to the old Wi-Fi.
// afterSetup: the unit was offline when its pot was removed and somebody has just given it a new
// Wi-Fi. That Wi-Fi is the new owner's, so it stays.
void handleRelease(long version, bool afterSetup) {
  if (version <= 0) { publishAck(version, false, "bad_version"); return; }
  if (prefs.getLong("relVer", 0) == version) {   // retained copy after a reconnect
    publishAck(version, true, nullptr);
    return;
  }
  Serial.printf("[CONFIG] v%ld: pot removed by its owner — no watering until it is added again\n", version);
  if (dose.active) stopDose("released");
  prefs.remove("cfg");
  applySettings(Settings());
  prefs.remove("evq");                           // the old owner's unsent events
  if (!afterSetup) {
    prefs.remove("oldSsid");
    prefs.remove("oldPass");
    prefs.remove("fb");
    prefs.putBool("reset", true);                // before relVer: a power cut here can't skip the reset
  }
  prefs.putLong("relVer", version);
  publishAck(version, true, nullptr);
  if (!afterSetup) restartIntoProvisioning(false, "Pot removed");
}

void handleConfig(const String &payload) {
  noteNewWifi();
  bool afterSetup = prefs.getBool("fresh", false);
  if (afterSetup) prefs.remove("fresh");

  long version = 0;
  {
    JsonDocument d;
    if (!deserializeJson(d, payload)) {
      version = d["version"] | 0L;
      if (d["released"] | false) { handleRelease(version, afterSetup); return; }
    }
  }
  Settings s;
  String err;
  if (!parseSettings(payload, s, err)) {
    Serial.printf("[CONFIG] v%ld rejected: %s — keeping v%ld\n", version, err.c_str(), settings.version);
    publishAck(version, false, err.c_str());
    return;
  }
  if (settings.valid && s.version == settings.version) {   // retained copy after a reconnect
    publishAck(s.version, true, nullptr);
    return;
  }
  // A running dose finishes with its own bounded duration.
  applySettings(s);
  prefs.putString("cfg", payload);
  Serial.printf("[CONFIG] v%ld applied: mode=%s\n", s.version, modeName(s.mode));
  publishAck(s.version, true, nullptr);
  sendTelemetryNow = true;
}

void loadStoredSettings() {
  String stored = prefs.getString("cfg", "");
  if (!stored.length()) {
    Serial.println("[CONFIG] No saved settings — no watering until the app sends them");
    return;
  }
  Settings s;
  String err;
  if (parseSettings(stored, s, err)) {
    applySettings(s);
    Serial.printf("[CONFIG] Saved settings v%ld loaded: mode=%s\n", s.version, modeName(s.mode));
  } else {
    Serial.printf("[CONFIG] Saved settings invalid (%s), ignored\n", err.c_str());
  }
}

// ===========================================================================
// Commands (.../cmd, not retained)
// ===========================================================================
bool seenCommand(const char *id) {
  for (int i = 0; i < SEEN_CMD_IDS; i++)
    if (!strcmp(seenCmdIds[i], id)) return true;
  strlcpy(seenCmdIds[seenCmdNext], id, sizeof seenCmdIds[0]);
  seenCmdNext = (seenCmdNext + 1) % SEEN_CMD_IDS;
  return false;
}

void handleCommand(const String &payload) {
  JsonDocument c;
  if (deserializeJson(c, payload)) { Serial.println("[CMD] Not JSON, ignored"); return; }
  const char *id   = c["id"] | "";
  const char *type = c["type"] | "";
  if (!*id) { Serial.println("[CMD] No id, ignored"); return; }
  if (seenCommand(id)) { Serial.printf("[CMD] %s already handled, ignored\n", id); return; }

  // Old commands must not run hours later. Without a clock we can't tell: refuse.
  if (!timeValid()) { emitBlocked("cmd", "no_time", id); return; }
  time_t expires = parseIsoUtc(c["expiresAt"] | "");
  if (!expires) { emitBlocked("cmd", "bad_cmd", id); return; }
  if (time(nullptr) > expires) { Serial.printf("[CMD] %s expired, ignored\n", id); return; }

  if (!strcmp(type, "water")) {
    int ml = c["ml"] | defaultDoseMl();
    const char *why = startDose(ml, "cmd", id);
    if (why) emitBlocked("cmd", why, id);
  } else if (!strcmp(type, "reset_wifi")) {
    if (dose.active) { emitBlocked("cmd", "busy", id); return; }
    JsonDocument ev = newEvent("wifi_reset");
    ev["cmd"] = String(id);
    emitEvent(ev);
    restartIntoProvisioning(true, "reset_wifi command");
  } else {
    emitBlocked("cmd", "unknown_cmd", id);
  }
}

// ===========================================================================
// MQTT connection
// ===========================================================================
// Called inside mqtt.loop(): only copy the message, handle it in loop()
// (the library doesn't allow publishing from inside this callback).
void onMqttMessage(String &topic, String &payload) {
  if (topic.endsWith("/config")) {
    pendingConfig = payload;
    hasPendingConfig = true;
  } else if (topic.endsWith("/cmd")) {
    if (cmdQueueCount < CMD_QUEUE_MAX) cmdQueue[cmdQueueCount++] = payload;
    else Serial.println("[CMD] Queue full, command dropped");
  }
}

void sendTelemetry() {
  JsonDocument t;
  if (timeValid()) {
    char ts[25];
    isoNow(ts, sizeof ts);
    t["ts"] = ts;
  }
  if (soil.haveReading) t["raw"] = soil.raw;
  if (soilFresh()) t["moisture"] = round1(soil.moisture);
  t["calibrated"] = settings.calibrated;
  if (tank.known) t["tankOk"] = tank.hasWater;
  t["rssi"]       = WiFi.RSSI();
  t["fw"]         = FW_VERSION;
  t["mode"]       = modeName(settings.mode);
  t["cfgVersion"] = settings.version;
  t["waterToday"] = wateringsToday();
  t["uptimeS"]    = millis() / 1000;
  String json;
  serializeJson(t, json);
  mqtt.publish(topicFor("telemetry"), json, false, 0);
  Serial.printf("[MQTT] telemetry %s\n", json.c_str());
}

void onMqttConnected() {
  Serial.println("ok");
  mqtt.publish(statusTopic, "online", true, 1);
  mqtt.subscribe(topicFor("config"), 1);
  mqtt.subscribe(topicFor("cmd"), 1);
  flushEventQueue();
  sendTelemetryNow = true;
}

void maintainMqtt() {
  if (WiFi.status() != WL_CONNECTED || dose.active) return;   // connecting can block: never while pumping
  if (mqtt.connected()) return;
  if (millis() - lastMqttTryMs < MQTT_RETRY_MS) return;
  lastMqttTryMs = millis();
  Serial.printf("[MQTT] Connecting to %s:%d as %s... ", MQTT_HOST, MQTT_PORT, deviceId);
  if (mqtt.connect(deviceId, deviceId, MQTT_PASSWORD)) {
    onMqttConnected();
  } else {
    // returnCode 5 = not authorised (wrong password or user missing in passwd)
    Serial.printf("failed (error %d, returnCode %d)\n", (int)mqtt.lastError(), (int)mqtt.returnCode());
  }
}

void setupMqtt() {
#if MQTT_USE_TLS
  net.setCACert(MQTT_ROOT_CA);
#endif
  mqtt.begin(MQTT_HOST, MQTT_PORT, net);
  mqtt.onMessage(onMqttMessage);
  mqtt.setKeepAlive(MQTT_KEEPALIVE_S);
  mqtt.setCleanSession(true);
  mqtt.setTimeout(2000);
  mqtt.setWill(statusTopic, "offline", true, 1);   // Mosquitto publishes this if we vanish
}

// ===========================================================================
// Device identity (same as the provisioning test: name from MAC, PoP kept in flash)
// ===========================================================================
void loadIdentity() {
  uint64_t mac = ESP.getEfuseMac();
  snprintf(deviceId, sizeof deviceId, "PLANT_%02X%02X%02X",
           (uint8_t)(mac >> 24), (uint8_t)(mac >> 32), (uint8_t)(mac >> 40));
  String stored = prefs.getString("pop", "");
  if (stored.length() != 8) {
    const char chars[] = "abcdefghjkmnpqrstuvwxyz23456789";
    for (int i = 0; i < 8; i++) pop[i] = chars[esp_random() % (sizeof(chars) - 1)];
    pop[8] = '\0';
    prefs.putString("pop", pop);
  } else {
    strlcpy(pop, stored.c_str(), sizeof pop);
  }
  snprintf(topicPrefix, sizeof topicPrefix, "plantsignal/%s/", deviceId);
  snprintf(statusTopic, sizeof statusTopic, "plantsignal/%s/status", deviceId);
}

// ===========================================================================
// Wi-Fi, provisioning and the Bluetooth fallback
// ===========================================================================
void onWifiEvent(arduino_event_t *e) {
  switch (e->event_id) {
    case ARDUINO_EVENT_PROV_START:
      Serial.println("\n[PROV] Bluetooth setup started — waiting for the phone app...");
      WiFi.setAutoReconnect(false);   // a retry loop would block new credentials
      provActive = true;
      showQr = true;
      break;
    case ARDUINO_EVENT_PROV_CRED_RECV:
      Serial.printf("[PROV] Received Wi-Fi details for SSID: %s\n",
                    (const char *)e->event_info.prov_cred_recv.ssid);
      break;
    case ARDUINO_EVENT_PROV_CRED_FAIL:
      failReason = (int)e->event_info.prov_fail_reason;
      credFailed = true;
      break;
    case ARDUINO_EVENT_PROV_CRED_SUCCESS:
      Serial.println("[PROV] Wi-Fi details OK, saved.");
      credOk = true;
      newWifi = true;
      break;
    case ARDUINO_EVENT_PROV_END:
      Serial.println("[PROV] Setup finished — Bluetooth off.");
      provActive = false;
      if (credOk) provEndedOk = true;
      WiFi.setAutoReconnect(true);
      break;
    case ARDUINO_EVENT_WIFI_STA_GOT_IP:
      Serial.print("[WIFI] Connected, IP ");
      Serial.println(IPAddress(e->event_info.got_ip.ip_info.ip.addr));
      gotIp = true;
      break;
    case ARDUINO_EVENT_WIFI_STA_DISCONNECTED:
      if (!provActive) Serial.println("[WIFI] Disconnected — retrying...");
      break;
    default:
      break;
  }
}

// The Wi-Fi saved by the Wi-Fi library (empty when never set up)
bool readSavedWifi(char *ssid, size_t ssidLen, char *pass, size_t passLen) {
  wifi_config_t conf;
  if (esp_wifi_get_config(WIFI_IF_STA, &conf) != ESP_OK) return false;
  size_t sl = strnlen((const char *)conf.sta.ssid, sizeof conf.sta.ssid);
  if (sl == 0 || sl >= ssidLen) return false;
  memcpy(ssid, conf.sta.ssid, sl);
  ssid[sl] = '\0';
  size_t pl = strnlen((const char *)conf.sta.password, sizeof conf.sta.password);
  if (pl >= passLen) return false;
  memcpy(pass, conf.sta.password, pl);
  pass[pl] = '\0';
  return true;
}

// Restart with Bluetooth setup on. keepOldWifi: remember the current Wi-Fi so the
// unit can go back to it if nobody sends new details within BLE_WINDOW_MS.
void restartIntoProvisioning(bool keepOldWifi, const char *why) {
  Serial.printf("[WIFI] %s — restarting with Bluetooth setup on\n", why);
  if (keepOldWifi) {
    char s[33], p[65];
    if (readSavedWifi(s, sizeof s, p, sizeof p)) {
      prefs.putString("oldSsid", s);
      prefs.putString("oldPass", p);
    }
    prefs.putBool("fb", true);
  }
  prefs.putBool("reset", true);
  prefs.putULong("settleMs", (int32_t)(settleUntilMs - millis()) > 0 ? settleUntilMs - millis() : 0);
  if (mqtt.connected()) {
    mqtt.publish(statusTopic, "offline", true, 1);
    mqtt.disconnect();
  }
  pumpOff();
  delay(300);
  ESP.restart();
}

// Wrong password from the app: forget it and restart into setup (bench-tested behaviour).
void handleCredFailure() {
  credFailed = false;
  if (failReason == 0)      Serial.println("[PROV] Connecting failed: wrong Wi-Fi password.");
  else if (failReason == 1) Serial.println("[PROV] Connecting failed: network not found (5 GHz only?).");
  else                      Serial.printf("[PROV] Connecting failed (reason %d).\n", failReason);
  if (dose.active) stopDose("restart");
  WiFi.disconnect();
  Serial.println("[PROV] Restarting into setup in 8 s — then connect from the app again.");
  delay(8000);                         // the app asks for the result every 5 s; let it hear the reason first
  prefs.putBool("reset", true);        // "fb" and the old Wi-Fi stay as they are
  prefs.putULong("settleMs", (int32_t)(settleUntilMs - millis()) > 0 ? settleUntilMs - millis() : 0);
  delay(100);
  ESP.restart();
}

void printQrCode() {
  showQr = false;
  Serial.println("\nScan this QR code with the 'ESP BLE Provisioning' app:");
  WiFiProv.printQR(deviceId, pop, "ble");
}

void checkBootButton() {
  static uint32_t pressedSince = 0;
  if (digitalRead(PIN_BOOT) == LOW) {
    if (pressedSince == 0) pressedSince = millis();
    if (millis() - pressedSince > RESET_HOLD_MS && !dose.active) restartIntoProvisioning(true, "BOOT held 3 s");
  } else {
    pressedSince = 0;
  }
}

void checkWifiFallback() {
  uint32_t now = millis();
  if (WiFi.status() == WL_CONNECTED) lastOnlineMs = now;
  if (dose.active) return;

  // Bluetooth window ran out without new details: go back to the old Wi-Fi
  if (fallbackWindow && provActive && now - fallbackStartMs > BLE_WINDOW_MS) {
    if (prefs.isKey("oldSsid")) {
      Serial.println("[WIFI] No new Wi-Fi received — going back to the previous one");
      prefs.putBool("restore", true);
      prefs.putULong("settleMs", (int32_t)(settleUntilMs - now) > 0 ? settleUntilMs - now : 0);
      delay(100);
      ESP.restart();
    }
    fallbackWindow = false;            // nothing to go back to: stay in setup
  }

  // Offline too long with a saved Wi-Fi: open Bluetooth setup, keep the old Wi-Fi
  if (!provActive && WiFi.status() != WL_CONNECTED && now - lastOnlineMs > OFFLINE_BLE_AFTER_MS) {
    char s[33], p[65];
    if (readSavedWifi(s, sizeof s, p, sizeof p)) restartIntoProvisioning(true, "Offline for 5 min");
    lastOnlineMs = now;                // never set up: setup is already running
  }
}

// ===========================================================================
// Serial Monitor: status and test commands
// ===========================================================================
void printStatus() {
  Serial.printf("[STATUS] %s | Wi-Fi %s%s | MQTT %s | mode %s v%ld%s\n",
                deviceId,
                WiFi.status() == WL_CONNECTED ? "online" : "offline",
                provActive ? " (Bluetooth setup on)" : "",
                mqtt.connected() ? "connected" : "not connected",
                modeName(settings.mode), settings.version,
                settings.valid ? (settings.calibrated ? "" : " (not calibrated)") : " (no settings)");
  long settleS = (int32_t)(settleUntilMs - millis()) > 0 ? (settleUntilMs - millis()) / 1000 : 0;
  Serial.printf("         soil raw %d -> %.1f %%%s | tank %s | waterings today %d/%d | settling %lds | clock %s\n",
                soil.raw, soil.moisture, soil.fault ? " (FAULT)" : "",
                !tank.known ? "?" : (tank.hasWater ? "OK" : "LOW"),
                wateringsToday(), settings.maxPerDay, settleS,
                timeValid() ? "set" : "not set");
}

void printHelp() {
  Serial.println("Commands (simulation):");
  Serial.println("  d = soil dry      w = soil wet      x = break/fix soil sensor");
  Serial.println("  e = tank empty    f = tank full");
  Serial.println("  p = water now (local button, default dose)");
  Serial.println("  s = status        c = forget saved settings   q = clear event buffer");
}

void handleSerial() {
  while (Serial.available()) {
    char ch = Serial.read();
    switch (ch) {
      case 'd': simRaw = 2900; Serial.println("[SIM] Soil dry");  break;
      case 'w': simRaw = 1000; Serial.println("[SIM] Soil wet");  break;
      case 'x': simSensorBroken = !simSensorBroken;
                Serial.printf("[SIM] Soil sensor %s\n", simSensorBroken ? "broken" : "OK"); break;
      case 'e': simTankHasWater = false; Serial.println("[SIM] Tank empty"); break;
      case 'f': simTankHasWater = true;  Serial.println("[SIM] Tank full");  break;
      case 'p': {
        const char *why = startDose(defaultDoseMl(), "local", nullptr);
        if (why) emitBlocked("local", why, nullptr);
        break;
      }
      case 's': printStatus(); break;
      case 'c': prefs.remove("cfg"); settings = Settings();
                Serial.println("[CONFIG] Saved settings cleared"); break;
      case 'q': prefs.remove("evq"); Serial.println("[EVENT] Buffer cleared"); break;
      case 'h': case '?': printHelp(); break;
      default: break;
    }
  }
}

// ===========================================================================
// setup / loop
// ===========================================================================
void setup() {
  // Pump off before anything else
  pinMode(PIN_PUMP, OUTPUT);
  digitalWrite(PIN_PUMP, LOW);         // relay off — safe to keep active
  pinMode(PIN_LED, OUTPUT);
  digitalWrite(PIN_LED, LOW);
  // pinMode(PIN_FLOAT, INPUT_PULLUP);  // FLOAT SWITCH INPUT — UNCOMMENT WHEN THE FLOAT SWITCH IS WIRED
  pinMode(PIN_BOOT, INPUT_PULLUP);

  Serial.begin(115200);
  delay(500);
  prefs.begin("smartpot", false);
  loadIdentity();
  bootCount = prefs.getULong("boots", 0) + 1;
  prefs.putULong("boots", bootCount);
  lastScheduleDay = prefs.getLong("sday", -1);

  Serial.println("\n=== PlantSignal base unit " FW_VERSION " ===");
  Serial.printf("Device ID : %s\n", deviceId);
  Serial.printf("PoP       : %s\n", pop);
  Serial.printf("MQTT      : %s:%d%s\n", MQTT_HOST, MQTT_PORT, MQTT_USE_TLS ? " (TLS)" : "");
  Serial.println("SIMULATED SENSORS, BLUE LED INSTEAD OF PUMP — type h for commands");

  loadStoredSettings();

  // After a restart: no automatic/scheduled watering right away.
  // Our own planned restarts keep the remaining settling time; anything else waits a full period.
  uint32_t keptSettle = prefs.getULong("settleMs", 0);
  bool plannedRestart = prefs.isKey("settleMs") && esp_reset_reason() == ESP_RST_SW;
  prefs.remove("settleMs");
  settleUntilMs = millis() + (plannedRestart ? keptSettle : (uint32_t)settings.settleMin * 60000UL);

  bool reset = prefs.getBool("reset", false);
  if (reset) prefs.putBool("reset", false);
  bool restore = prefs.getBool("restore", false);
  if (restore) prefs.putBool("restore", false);
  fallbackWindow = reset && prefs.getBool("fb", false);
  if (fallbackWindow) fallbackStartMs = millis();

  WiFi.onEvent(onWifiEvent);
  setupMqtt();

  String oldSsid = prefs.getString("oldSsid", "");
  if (restore && oldSsid.length()) {
    String oldPass = prefs.getString("oldPass", "");
    Serial.printf("[WIFI] Back to the previous Wi-Fi: %s\n", oldSsid.c_str());
    WiFi.mode(WIFI_STA);
    WiFi.begin(oldSsid.c_str(), oldPass.c_str());   // also saves it as the current Wi-Fi
  } else {
    if (reset) Serial.println("[WIFI] Wi-Fi setup requested — starting Bluetooth");
    uint8_t uuid[16] = {0xb4, 0xdf, 0x5a, 0x1c, 0x3f, 0x6b, 0xf4, 0xbf,
                        0xea, 0x4a, 0x82, 0x03, 0x04, 0x90, 0x1a, 0x02};
    // With saved Wi-Fi and reset == false this just connects; no Bluetooth.
    WiFiProv.beginProvision(PROV_SCHEME, PROV_HANDLER, PROV_SECURITY,
                            pop, deviceId, NULL, uuid, reset);
  }

  JsonDocument ev = newEvent("boot");
  ev["fw"]     = FW_VERSION;
  ev["reason"] = (int)esp_reset_reason();
  emitEvent(ev);                        // buffered until MQTT connects

  lastOnlineMs = millis();
  printHelp();
}

void loop() {
  uint32_t now = millis();

  handleSerial();
  if (showQr) printQrCode();
  if (credFailed) handleCredFailure();
  noteNewWifi();
  if (provEndedOk) {                    // new Wi-Fi works: the old one isn't needed any more
    provEndedOk = false;
    credOk = false;
    fallbackWindow = false;
    prefs.remove("oldSsid");
    prefs.remove("oldPass");
    prefs.remove("fb");
  }
  if (gotIp && !ntpStarted) {           // network is up: start the clock (needed for schedules)
    ntpStarted = true;
    configTzTime(TZ_INFO, NTP_SERVER_1, NTP_SERVER_2);
  }

  // Watering runs whatever the network does
  checkBootButton();
  updateTank();
  bool wasWatering = dose.active;
  updateDose();
  if (wasWatering && !dose.active) {    // measure again in 10 s and show it in the app
    lastSoilMs = now;
    reportNextReading = true;
  }
  if (!soil.haveReading || now - lastSoilMs >= SENSOR_INTERVAL_MS) {
    lastSoilMs = now;
    measureSoil();
    if (reportNextReading) {
      reportNextReading = false;
      sendTelemetryNow = true;
    }
    runAuto();
    runManual();
  }
  runSchedule();

  // Network
  maintainMqtt();
  mqtt.loop();
  if (mqtt.connected()) {
    if (hasPendingConfig) {
      hasPendingConfig = false;
      String cfg = pendingConfig;
      handleConfig(cfg);
    }
    while (cmdQueueCount > 0) {
      String cmd = cmdQueue[0];
      for (int i = 1; i < cmdQueueCount; i++) cmdQueue[i - 1] = cmdQueue[i];
      cmdQueueCount--;
      handleCommand(cmd);
    }
    if (sendTelemetryNow || now - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
      sendTelemetryNow = false;
      lastTelemetryMs = now;
      sendTelemetry();
    }
  }
  checkWifiFallback();

  if (now - lastStatusMs >= STATUS_PRINT_MS) {
    lastStatusMs = now;
    printStatus();
  }
  delay(10);
}
