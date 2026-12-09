# PlantSignal — app bench tests

Tests of the app, server and ESP32 working together. Single parts on the breadboard: [HARDWARE_BENCH_TESTS](HARDWARE_BENCH_TESTS.en.md).

| Test | What was tested | Date | Result |
| --- | --- | --- | --- |
| TEST 1 | Wi-Fi setup over Bluetooth from the app, then the server | 8 Dec 2026 | ✅ Passed |
| TEST 2 | Removing a pot on the real ESP32 | 8 Dec 2026 | ✅ Passed |
| TEST 3 | My pots, pot overview and live updates | 8 Dec 2026 | ✅ Passed on the emulator, also checked on the phone with fake devices |
| TEST 4 | Watering and statistics | 8 Dec 2026 | ✅ Passed on the emulator; *Water now* also from the phone with the ESP32 |
| TEST 5 | Adding a pot | 9 Dec 2026 | ✅ Passed on the emulator, and on the phone with the ESP32 |
| TEST 6 | Alerts, sharing, settings | 9 Dec 2026 | ✅ Passed on the emulator, and on the phone with the ESP32 |
| TEST 7 | Full test with the real base unit | | To do |

Tests 1 and 2 with: real Android phone, `PLANT_4D43F0` with firmware v0.2.0 (bench build: simulated sensors, LED instead of the pump), server on the laptop.

## TEST 1 — Wi-Fi over Bluetooth from the app, then the server (8 Dec 2026) ✅

The app's own *Test Bluetooth setup* screen instead of Espressif's app.

| # | Test | Result |
| --- | --- | --- |
| T1 | Connect from the app, choose a network, send the password | ✅ The ESP32 joined the Wi-Fi |
| T2 | ESP32 connects to the server | ✅ Backend shows it online with firmware 0.2.0 |

Finding: the Bluetooth library (`@orbital-systems/react-native-esp-idf-provisioning` 0.8.0) works with the firmware, so no own module is needed.

_Not recorded:_ wrong pairing code and wrong Wi-Fi password in the app.

## TEST 2 — Removing a pot on the real ESP32 (8 Dec 2026)

Rules being tested: [APP_PLAN, Removing a pot](APP_PLAN.en.md#removing-a-pot). Pot removed and claimed with the API test page, Wi-Fi set up with the app. Removing a pot deletes its history.

| # | Test | Expected | Result |
| --- | --- | --- | --- |
| T1 | Remove the pot while the unit is online | `pot removed by its owner`, ack, restart into Bluetooth setup | ✅ |
| T2 | Press EN, then wait 11 minutes | Stays in Bluetooth setup; doesn't return to the old Wi-Fi | ✅ Still in Bluetooth setup after more than 12 minutes |
| T3 | Press `p` in the Serial Monitor | Blocked: `no_config`, LED stays off | ✅ |
| T4 | Set up Wi-Fi in the app again | Online; the old release is ignored (no second restart) | ✅ |
| T5 | Claim with another account | Pot added, its settings applied | ✅ with the pairing code from the database (see below) |
| T6 | Unplug the unit, remove the pot, plug it in again | Release applied on reconnect, restart into Bluetooth setup | ✅ |
| T7 | Set up and claim again. Hold BOOT 3 s, remove the pot while the unit is offline, then set up Wi-Fi in the app | Watering settings deleted, new Wi-Fi kept, no restart | ✅ `p` then blocked with `no_config` |

Finding: the claim worked only with the pairing code registered earlier for `fake-device`, not with the one the ESP32 prints. Bluetooth uses the code in the ESP32, the server the one saved by `add-device`. They must be the same, or adding a pot by scanning the sticker fails. Fix: `npm run add-device -- PLANT_4D43F0 <PoP from the Serial Monitor>`.

## TEST 3 — My pots, pot overview and live updates (8 Dec 2026) ✅

Android emulator, three `fake-device` pots on the throw-away test database, 2 days of sample history.

| # | Test | Result |
| --- | --- | --- |
| T1 | List and overview with an automatic, a scheduled and a manual pot, light and dark | ✅ |
| T2 | Tank empty, then refilled | ✅ Shown within 3 s |
| T3 | Base unit goes offline | ✅ Shown within 3 s |
| T4 | Watering while the pot is open | ✅ New moisture and last watering appear by themselves |
| T5 | Server stopped, then started | ✅ Error with the last known values; recovers by itself |
| T6 | App in the background, then opened again | ✅ Loads the new state |
| T7 | Pot removed while it is open | ✅ "This pot was removed" |

Finding: `GET /pots` knew about an empty tank only from the 5-minute readings. It now uses the tank events too.

## TEST 4 — Watering and statistics (8 Dec 2026) ✅

Android emulator, `fake-device` pots on the throw-away test database, 30 days of sample history. T7 and T8 used a small script in place of a base unit.

| # | Test | Result |
| --- | --- | --- |
| T1 | Move the watering point, *Discard* | ✅ *Next* shows the result "if applied"; Discard restores it |
| T2 | Leave the pot with unsaved changes | ✅ Asks first |
| T3 | Change days and time of the schedule, *Apply* | ✅ Confirmed by the device |
| T4 | Switch to Manual | ✅ Asks first |
| T5 | *Water now* | ✅ "Watered: 40 ml"; off with an empty tank or an offline unit |
| T6 | Change settings while the unit is offline | ✅ "Saved. Applies when … is back online", confirmed after reconnecting |
| T7 | *Water now* with a slow answer: leave the pot and come back | ✅ Still locked, then "Not watered: daily limit reached" |
| T8 | The unit rejects the settings | ✅ Shown with the error |
| T9 | Statistics, week (light) and month (dark), recent events | ✅ |

*Water now* from the real phone with the ESP32 (firmware 0.2.0, LED instead of the pump): ✅ worked. The new moisture took long to appear, so firmware 0.2.1 sends an extra reading 10 s after each dose. ✅ Tested: the moisture now updates sooner.

_Not tested:_ no answer at all (3 minutes), connection lost while sending *Water now*.

## TEST 5 — Adding a pot (9 Dec 2026)

Android emulator with a QR picture as its camera, `fake-device` units on the throw-away test database.

| # | Test | Result |
| --- | --- | --- |
| T1 | Scan the QR code of a free, connected unit | ✅ Skips the Wi-Fi step |
| T2 | Choose plant and mode, *Add pot* | ✅ The new pot opens |
| T3 | Unit goes offline before *Add pot* | ✅ Back to the Wi-Fi step, plant details kept; continues when the unit is online |
| T4 | Unknown unit, entered by hand | ✅ Error |
| T5 | Free unit that is offline | ✅ Wi-Fi step; "Can't connect" without a real unit |
| T6 | Scan a unit that is already mine | ✅ Offers to open the pot or change its Wi-Fi |
| T7 | Unit of another account: ask, declined, ask again, approved | ✅ The pot opens by itself after the approval |

With the real phone and `PLANT_4D43F0`:

| # | Test | Expected | Result |
| --- | --- | --- | --- |
| T8 | Remove the pot, then add it in the app: code, Wi-Fi, plant, mode | The new pot opens | ✅ with firmware 0.2.1 |
| T9 | The same with a wrong Wi-Fi password first | Error; after the restart of the unit, a second try works | ❌ The app kept waiting for the server, without an error or a way to try again. Going back and starting again worked. Cause: the app asks for the result every 5 s, the ESP32 restarted after 3 s. Fixed in the app and in firmware 0.2.2 (8 s): ✅ repeated, works |
| T10 | Pot settings, *Change Wi-Fi network*, scan, *Change its Wi-Fi*, *Start setup* | The pot is online again, with its history | ✅ |

## TEST 6 — Alerts, sharing, settings (9 Dec 2026)

Android emulator, `fake-device` units on the throw-away test database.

| # | Test | Result |
| --- | --- | --- |
| T1 | Alerts: share request, empty tank, unit that has just gone offline | ✅ |
| T2 | Approve a request | ✅ The person appears under *People with access* |
| T3 | Remove a person's access | ✅ |
| T4 | Open a pot from Alerts, then *Back* | ✅ Leads to My pots |
| T5 | Change the plant type | ✅ Saved; the backend test checks that the good range follows |
| T6 | *Change Wi-Fi network* on an online unit | ✅ The unit gets the command; Bluetooth needs the ESP32 (TEST 5, T10) |
| T7 | Remove an offline pot (pot settings) and an online one (Settings) | ✅ The offline one warns to unplug the unit |
| T8 | Pot shared with me | ✅ "Shared with you", no pot settings and no delete |
| T9 | Change the username; change the password, first with a wrong current one | ✅ |
| T10 | Dark mode, restart the app | ✅ Remembered |

On the phone with the ESP32: change the Wi-Fi, ask for access from a second account and approve it, remove the pot and add it again ✅

_Not tested:_ declining in the app, the dry soil and sensor problem alerts on screen.

## TEST 7 — Full test with the real base unit

Real phone, ESP32 and the server on the laptop. Write ✅ or ❌ and a note in *Result*.

### Part A — Bench build (simulated sensors, LED instead of the pump)

Keys are typed in the Serial Monitor. Before A1, set *Automatic* → maximum 6 a day → *Apply*, otherwise the daily limit stops the tests after 2 doses. The limit counts every dose, in every mode.

| # | Do | Expected | Result |
| --- | --- | --- | --- |
| A1 | Manual mode, *Water now* | LED on; the app shows the amount, and the new moisture about 10 s later | |
| A2 | Key `e`, then `f` | "Refill tank" and an alert within seconds, *Water now* is off; after `f` the alert closes | |
| A3 | *Water now*, and `e` while the LED is on | LED off within 1 s; only part of the dose is recorded | |
| A4 | Key `f`, then *Water now* within 1 minute | "Not watered": the unit waits 60 s after a refill | |
| A5 | Key `x`, then `x` again | Sensor alert in the app; closes after the repair | |
| A6 | Manual mode with the dry reminder on, key `w`, 20 s later `d` | Alert "soil is getting dry"; *Water now* closes it | |
| A7 | Schedule: today, in 3 minutes, *skip if wet* off | Waters once at that time | |
| A8 | Automatic, key `d` | Waters by itself, but only when 30 minutes have passed since the last dose or power-on | |
| A9 | Note `waterings today` in the status line (`s`), then press EN | The same number after the restart, and no automatic watering | |
| A10 | Automatic, maximum = waterings today, *Apply*, *Water now* | "Not watered: daily limit reached" | |
| A11 | Set the maximum back to 6. Unplug the unit | Offline in the app after about 90 s, alert after 30 minutes; closes when plugged in | |
| A12 | Stop the backend and Mosquitto, key `p`, start them again | The LED dose runs without the server and appears in the app later, with the right time | |
| A13 | Turn the Wi-Fi off for 6 minutes, then on | Bluetooth setup starts after 5 minutes; back on the old Wi-Fi at most 10 minutes later | |
| A14 | Leave it on overnight in Automatic | Online in the morning, no gap in the chart, never more doses than the maximum | |

### Part B — Before the real parts are connected

How to switch the firmware over: [firmware README](../firmware/plantsignal/README.md).

- [ ] **Float switch turned round**, so that a broken wire means "empty" ([why and how](WATERING_CONTROL.en.md#known-risk-broken-float-switch-wire))
- [ ] Soil sensor and float switch lines uncommented, `SIMULATED` lines deleted, pump still on the LED
- [ ] Soil sensor: in air about 0, in a glass of water about 100 in the app
- [ ] Float up and down by hand: the app follows
- [ ] **Float wire pulled out: the app says the tank is empty**
- [ ] Pump flow measured (ml in 10 s) and set as `PUMP_ML_PER_S`. One dose runs at most 20 s, so a weak pump gives less than the app asks for
- [ ] Only then the pump line uncommented and the simulation deleted

### Part C — Real sensor, float switch and pump

Pump in water, hose into a measuring glass, no plant, electronics dry. Stay next to it and keep the power plug in reach.

| # | Do | Expected | Result |
| --- | --- | --- | --- |
| C1 | Power on, press EN a few times | The pump never starts by itself, not even for a moment | |
| C2 | *Water now*, 3 times | The measured ml are close to the ml in the app | |
| C3 | After a dose | No water keeps flowing through the hose (siphon) | |
| C4 | Press the float down during a dose | The pump stops within 1 s | |
| C5 | Unplug the ESP32 during a dose, plug it in again | The pump stops and stays off | |
| C6 | Pull out the soil sensor, *Water now* | Sensor alert, no watering | |
| C7 | Pot with soil and no plant, Manual, 2–3 days | The moisture falls slowly; note the values for dry and freshly watered soil | |
| C8 | Same pot, Automatic, 2–3 days | Waters only when dry, within the daily maximum, no water under the pot | |
| C9 | Real plant, Manual first | Choose the watering point from the values in C7 | |

### Demo rehearsal

- [ ] On the demo Wi-Fi: `MQTT_HOST` in `secrets.h` and the server address in the app match the laptop's IP address. School Wi-Fi often blocks devices from each other; a phone hotspot (2.4 GHz) is safer
- [ ] QR sticker printed and scanned
- [ ] Remove the pot, add it by scanning, *Water now*: the whole story without the Serial Monitor
