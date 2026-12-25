#pragma once
// PlantSignal base unit — fixed settings (pins, timing, hard safety limits).
// Settings the app can change (mode, doses, thresholds) come over MQTT in .../config.

#define FW_VERSION "0.2.2"

// ---------------------------------------------------------------------------
// Pins (docs/ELECTRONICS.en.md)
// ---------------------------------------------------------------------------
const int PIN_SOIL  = 34;  // capacitive soil sensor AOUT (ADC1 — works with Wi-Fi on)
const int PIN_FLOAT = 27;  // float switch to GND (D27, side A — one-breadboard layout), INPUT_PULLUP: LOW = tank empty, HIGH = water
const int PIN_PUMP  = 26;  // relay IN, jumper on H: HIGH = relay on = pump on
const int PIN_LED   = 2;   // on-board blue LED — stands in for the pump in this build
const int PIN_BOOT  = 0;   // BOOT button: hold 3 s = set up Wi-Fi again

// ---------------------------------------------------------------------------
// Timing
// ---------------------------------------------------------------------------
const uint32_t SENSOR_INTERVAL_MS    = 10UL * 1000;       // soil measurement
const int      SOIL_SAMPLES          = 10;                // averaged per measurement (noise ±60 raw)
const uint32_t TELEMETRY_INTERVAL_MS = 5UL * 60 * 1000;   // .../telemetry
const uint32_t FLOAT_DEBOUNCE_MS     = 2000;              // float must be stable this long
const uint32_t FLOAT_STOP_MS         = 300;               // stop a running pump this fast on "empty"
const uint32_t REFILL_HOLD_MS        = 60UL * 1000;       // after a refill, wait before pumping
const int      DRY_STREAK_NEEDED     = 3;                 // automatic: dry readings in a row
const int      SCHEDULE_WINDOW_MIN   = 10;                // a schedule missed by more is skipped
const uint32_t MQTT_RETRY_MS         = 5000;
const uint32_t OFFLINE_BLE_AFTER_MS  = 5UL * 60 * 1000;   // offline this long -> Bluetooth setup on
const uint32_t BLE_WINDOW_MS         = 10UL * 60 * 1000;  // then back to the old Wi-Fi
const uint32_t RESET_HOLD_MS         = 3000;              // BOOT button
const uint32_t STATUS_PRINT_MS       = 30UL * 1000;       // Serial Monitor status line

// ---------------------------------------------------------------------------
// Pump
// ---------------------------------------------------------------------------
// TODO MEASURE: ml pumped in 10 s / 10 (HARDWARE_BENCH_TESTS, TEST 4). Dose time = ml / this.
const float PUMP_ML_PER_S = 5.0f;

// Hard limits: a config outside these is rejected, whatever the app sends.
const int HARD_MAX_RUNTIME_S = 60;    // one dose never runs longer
const int HARD_MAX_PER_DAY   = 6;     // doses per day
const int MAX_DOSE_ML        = 300;
const int DEFAULT_CMD_DOSE_ML = 30;   // "Water now" without ml, when the mode has no dose

// Used until the first config arrives
const int DEFAULT_MAX_RUNTIME_S = 20;
const int DEFAULT_SETTLE_MIN    = 30;
const int DEFAULT_MAX_PER_DAY   = 2;

// ---------------------------------------------------------------------------
// Soil sensor
// ---------------------------------------------------------------------------
// Bench calibration (29 Nov 2026): air ≈ 3090, water ≈ 900. Used only for display
// until the app sends "calib"; automatic watering stays off without it.
const int DEFAULT_CAL_DRY = 3090;
const int DEFAULT_CAL_WET = 900;
// Outside this range the reading is treated as a sensor fault (unplugged, broken).
const int SOIL_RAW_MIN_VALID = 500;
const int SOIL_RAW_MAX_VALID = 3500;

// ---------------------------------------------------------------------------
// Network, time, buffers
// ---------------------------------------------------------------------------
const char TZ_INFO[]      = "CET-1CEST,M3.5.0,M10.5.0/3";  // Europe/Bratislava, for schedules
const char NTP_SERVER_1[] = "pool.ntp.org";
const char NTP_SERVER_2[] = "time.google.com";

const int MQTT_BUFFER_SIZE = 1024;
const int MQTT_KEEPALIVE_S = 60;     // Last Will fires ~90 s after the unit disappears
const int EVENT_QUEUE_MAX  = 20;     // events kept in flash while offline
const int CMD_QUEUE_MAX    = 4;
const int SEEN_CMD_IDS     = 8;      // remembered command ids (duplicate protection)
