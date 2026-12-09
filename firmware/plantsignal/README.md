# PlantSignal base unit firmware

**v0.2.2, 9 December 2026: bench build.** It does everything the base unit is meant to do, but it runs **without sensors or a pump**:

- Every sensor read is commented out and replaced by a simulated value. The real lines are marked `UNCOMMENT`, and the stand-ins are marked `SIMULATED`.
- The pump is replaced by the **on-board blue LED (GPIO2)**. The real relay line is commented out next to it.
- Serial Monitor commands change the simulated soil and tank.

What it does ([architecture](../../docs/ARCHITECTURE.en.md), [watering policy](../../docs/WATERING_CONTROL.en.md)):

- **Wi-Fi over Bluetooth LE** (ESP BLE Provisioning app + QR), the same flow as the bench-tested sketch.
- **Bluetooth fallback:** after 5 minutes offline, Bluetooth setup turns on and the old Wi-Fi is kept. If no new Wi-Fi arrives within 10 minutes, the unit goes back to the old one and the cycle repeats. The same happens on BOOT held for 3 s or the `reset_wifi` command.
- **Pot removed by its owner:** the unit stops the pump, deletes its watering settings and Wi-Fi, and stays in Bluetooth setup until it is added again.
- **MQTT** with the topics from the architecture: telemetry every 5 min and 10 s after each watering, events (QoS 1, unique ids), `online`/`offline` status with Last Will, settings with acknowledgement, and commands.
- **Watering modes:** automatic (3 dry readings in a row, then one dose), schedule (once per day at the set time, optionally skipped when the soil is moist), and manual (only a `dry` reminder event).
- **Limits** that nothing can bypass:
  - dose and maximum runtime
  - daily budget (kept in flash)
  - settling time between automatic or scheduled doses
  - low tank, which also stops a running pump
  - sensor fault
  - no watering until the first valid settings arrive
  - automatic mode stays off until the settings contain a calibration
- **Safe restarts and offline operation:** the pump is off at every start, and there is no automatic watering right after a crash or power-on. Watering continues offline. Events are kept in flash (up to 20) and sent after reconnecting.

## Files

| File | |
|---|---|
| `plantsignal.ino` | The firmware |
| `config.h` | Pins, timing, hard limits, pump flow rate (**to measure**) |
| `types.h` | Data structures |
| `secrets.example.h` | Copy to **`secrets.h`** (ignored by Git): MQTT host, port, password |

## Setup (Arduino IDE)

1. Install the libraries from the Library Manager: **MQTT** by Joel Gaehwiler and **ArduinoJson** by Benoit Blanchon (version 7).
2. Copy `secrets.example.h` to `secrets.h`. Set `MQTT_HOST` to your PC's IPv4 address and `MQTT_PASSWORD` to the device's Mosquitto password (`DEV_DEVICE_PASSWORD` in `server/.env`).
3. Choose the board **ESP32 Dev Module** and set *Partition Scheme* to **Huge APP (3MB No OTA/1MB SPIFFS)**.
4. Upload, then open the Serial Monitor at **115200** baud with line ending **Newline**.
5. The first time, the board starts Bluetooth setup and prints the QR code; scan it as in [hardware bench TEST 1](../../docs/HARDWARE_BENCH_TESTS.en.md). A board that already went through the provisioning test reuses its saved Wi-Fi and its PoP.

The device ID is printed at boot (e.g. `PLANT_4D43F0`) and is also the MQTT username. It must exist in Mosquitto's `passwd` file.

## Serial Monitor commands

| Key | Effect |
|---|---|
| `d` / `w` | Simulated soil dry (≈ 9 %) / wet (≈ 96 %) |
| `x` | Break or repair the simulated soil sensor |
| `e` / `f` | Simulated tank empty / full |
| `p` | Water now (local, default dose) |
| `s` | Status line |
| `c` | Forget the saved settings |
| `q` | Clear the event buffer |
| `h` | Help |

The simulated soil dries by itself (about 40 raw per minute). Each "dose" makes it wetter again, so automatic mode cycles on its own.

## Testing with the server

Start the server (`docker compose up -d` and `npm run dev` in `server/backend`), then in a second terminal in `server/backend`:

```powershell
npm run send-config -- auto            # automatic mode, calibrated, 1-min settling for tests
npm run send-config -- schedule 18:45  # every day at 18:45 (local time)
npm run send-config -- manual
npm run send-cmd -- water 20           # Water now, 20 ml -> LED on for 4 s
npm run send-cmd -- reset_wifi
```

`send-config` waits for the device's confirmation, and `send-cmd` prints the device's answer.

**Automatic watering doesn't start for 30 minutes after power-on.** That is intended (*no watering right after a restart*). The wait uses the default settling time, because nothing is known yet at boot. To test sooner, press **EN** after `send-config -- auto`. The next boot then uses the 1-minute settling from the test settings.

## Messages

Settings (`…/config`, retained). As in the architecture, plus **`calib`** (raw sensor values for dry and wet), which automatic mode requires:

```json
{
  "version": 13,
  "mode": "auto",
  "auto":     { "waterBelow": 35, "doseMl": 35, "maxPerDay": 2 },
  "schedule": { "days": [1, 3, 5], "time": "07:30", "doseMl": 40, "skipIfAbove": 55 },
  "manual":   { "remindBelow": 30 },
  "limits":   { "maxRuntimeS": 20, "settleMin": 30, "maxPerDay": 2 },
  "calib":    { "dry": 3090, "wet": 900 }
}
```

- `days`: 1 = Monday … 7 = Sunday. `time` is the unit's local time (Europe/Bratislava, from NTP).
- `maxPerDay` can be given in `auto` or `limits` (`limits` wins). It counts all doses, Water now included.
- Rejected (`ok: false` with an `error` such as `bad_maxRuntimeS`): runtime above 60 s, more than 6 doses a day, a dose above 300 ml, a missing field for the chosen mode, or a bad calibration. The device keeps its previous settings.

Pot removed (`…/config`, retained): `{ "version": 14, "released": true }`. The unit acknowledges it, forgets its settings and Wi-Fi and restarts into Bluetooth setup. A version it has already handled is ignored. If it is the first settings message after a Bluetooth setup, the unit keeps the new Wi-Fi.

Commands (`…/cmd`):

```json
{ "id": "c-781", "type": "water", "ml": 20, "expiresAt": "2026-12-07T18:00:00Z" }
{ "id": "c-782", "type": "reset_wifi", "expiresAt": "2026-12-07T18:00:00Z" }
```

`ml` is optional; without it the current mode's dose is used. Expired commands and repeated ids are ignored. The unit refuses commands until its clock is set (`no_time`).

Events (`…/event`), each with `id`, `ts` (once the clock is set) and `type`:

| type | Extra fields |
|---|---|
| `watered` | `ml` (estimated from runtime), `requestedMl`, `runtimeS`, `cause` (auto / schedule / cmd / local), `cmd`, `stop` (dose_reached / max_runtime / tank_low / released), `cfgVersion` |
| `blocked` | `cause`, `reason`: no_config, not_calibrated, tank_low, tank_unknown, refill_settling, sensor_fault, no_reading, daily_limit, settling, busy, bad_dose, no_time, bad_cmd, unknown_cmd |
| `skipped` | `cause: schedule`, `reason: moist`, `moisture` |
| `dry` | Manual mode reminder, `moisture` |
| `tank_low`, `tank_refilled` | |
| `sensor_fault`, `sensor_ok` | `raw` |
| `wifi_reset` | `cmd` |
| `boot` | `fw`, `reason` (ESP reset reason code) |

Telemetry (`…/telemetry`) contains:

- `ts`, `raw`, `moisture` (0–100 relative index)
- `calibrated`, `tankOk`, `rssi`, `fw`
- `mode`, `cfgVersion`, `waterToday`, `uptimeS`

## Switching to the real hardware

1. **Soil sensor:** in `readSoilRawOnce()`, uncomment the `analogRead` line and delete the `SIMULATED` line.
2. **Float switch:** in `readFloatHasWaterOnce()`, uncomment the `digitalRead` line and delete the `SIMULATED` line. In `setup()`, uncomment `pinMode(PIN_FLOAT, INPUT_PULLUP)`. **As written, a broken float wire reads as "water present".** Flip the float and change `HIGH` to `LOW` first: [why and how](../../docs/WATERING_CONTROL.en.md#known-risk-broken-float-switch-wire).
3. **Pump:** in `pumpOn()`, uncomment `digitalWrite(PIN_PUMP, HIGH)` and delete the LED line. **The pump must be in water.**
4. **Simulation code:** delete the `SIMULATION` section and the `simApplyWater(ml)` line in `stopDose()`. Optionally delete the `d w x e f` keys in `handleSerial()`.
5. **Flow rate:** measure it and set `PUMP_ML_PER_S` in `config.h`. Until then, every ml value is an estimate based on 5 ml/s.

## Known limits

- **Only partly tested on the board.** v0.2.0 runs on the ESP32: Bluetooth setup from the PlantSignal app and the server connection work ([app TEST 1](../../docs/APP_BENCH_TESTS.md)). The extra reading 10 s after each dose (v0.2.1) works on the board. v0.2.2 (8 s instead of 3 s before the restart after a wrong Wi-Fi password) works on the board too. Built (Arduino core 3.3.12, MQTT 2.6.0, ArduinoJson 7.4.3). The watering, settings, command, buffering and Wi-Fi fallback logic of v0.1.0 passed 39 scripted checks on a PC. Removing a pot works: with the unit online, unplugged, or given a new Wi-Fi before the release arrives ([app TEST 2](../../docs/APP_BENCH_TESTS.md)).
- **Old Wi-Fi during the Bluetooth window:** if the old Wi-Fi comes back while Bluetooth setup is open, the unit reconnects only when the 10-minute window ends, not immediately. Watering keeps working the whole time.
- **No clock:** without a clock (no NTP yet), schedules don't run and commands are refused. Events sent before the clock is set have no `ts`; the server uses the time it receives them.
- **TLS:** for production, set `MQTT_USE_TLS 1`, use port 8883 and paste the ISRG Root X1 certificate into `secrets.h`. This hasn't been tested yet.
