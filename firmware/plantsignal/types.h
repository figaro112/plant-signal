#pragma once
// Data structures shared by the sketch (kept in a header so the Arduino IDE's
// automatic function prototypes can use them).
#include <Arduino.h>
#include "config.h"

enum WaterMode : uint8_t { MODE_NONE = 0, MODE_AUTO, MODE_SCHEDULE, MODE_MANUAL };

// Last confirmed settings from .../config (also saved in flash)
struct Settings {
  bool      valid   = false;   // false until the first valid config
  long      version = 0;
  WaterMode mode    = MODE_NONE;

  int     autoWaterBelow = -1; // %: water when moisture is below
  int     autoDoseMl     = 0;

  uint8_t schedDays        = 0;   // bit 1 = Monday ... bit 7 = Sunday (ISO weekdays)
  int     schedMinute      = -1;  // minutes after local midnight
  int     schedDoseMl      = 0;
  int     schedSkipIfAbove = -1;  // %: skip when moister than this; -1 = never skip

  int     remindBelow = -1;       // manual mode: "dry" event below this %; -1 = off

  int     maxPerDay   = DEFAULT_MAX_PER_DAY;
  int     maxRuntimeS = DEFAULT_MAX_RUNTIME_S;
  int     settleMin   = DEFAULT_SETTLE_MIN;

  bool    calibrated = false;     // automatic mode needs this
  int     calDry = DEFAULT_CAL_DRY;
  int     calWet = DEFAULT_CAL_WET;
};

struct SoilState {
  bool     haveReading = false;
  bool     valid       = false;   // last reading inside the plausible range
  bool     fault       = false;   // reported fault (2 bad readings in a row)
  int      raw         = 0;
  float    moisture    = 0;       // 0–100 relative index, NOT a volume %
  uint32_t readAtMs    = 0;
  int      badStreak   = 0;
  int      goodStreak  = 0;
};

struct TankState {
  bool     known      = false;    // stable reading seen at least once
  bool     hasWater   = false;    // debounced
  bool     lastRaw    = false;    // undebounced
  uint32_t rawSinceMs = 0;
  bool     refillHold = false;
  uint32_t refilledAtMs = 0;
};

struct DoseState {
  bool     active      = false;
  uint32_t startMs     = 0;
  uint32_t durationMs  = 0;
  int      requestedMl = 0;
  bool     capped      = false;   // shortened by maxRuntimeS
  char     cause[10]   = "";      // auto / schedule / cmd / local
  char     cmdId[32]   = "";
};
