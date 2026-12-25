# Automatic watering — control and verification

**Updated 8 December 2026. Being implemented:** the rules below are written in the [firmware](../firmware/plantsignal/README.md), which still runs with simulated sensors and an LED instead of the pump. The real sensor, float switch and pump each work [on the breadboard](HARDWARE_BENCH_TESTS.en.md); automatic watering with all of them together has not been tested yet. A refillable tank in the base unit beside the pot supplies a pump; the user refills it. The controller decides locally when a bounded watering cycle is allowed. The app, push service and photo-advice API are outside the direct pump-control loop.

## Operating policy

1. Start with the pump off. Require a valid calibration, current trustworthy moisture reading, confirmed local configuration and enough water.
2. Filter several readings. If the calibrated dry trigger is met and the cooldown/budget allows it, deliver one short calibrated dose.
3. Stop after the dose/runtime limit, on low water, on invalid readings or on a stop/fault condition.
4. Wait for water to distribute through the substrate before reassessing. Use separate trigger/stop thresholds to avoid rapid cycling.
5. Record the event and stop reason. Repeat only if still required and all limits permit it. Report refill/fault status and sync when connected.

Do not keep the pump running continuously while waiting for the probe to become wet. Flow rate, dose, maximum runtime, daily budget, settling time and moisture thresholds must come from experiments with the chosen plant, substrate and pump; none is specified as a universal safe constant here.

## States

| State | Pump behavior | Next condition |
|---|---|---|
| Setup / calibration required | Off | Valid confirmed settings and sensors |
| Monitoring | Off | Dry trigger and all checks permit a dose |
| Dosing | On for a bounded dose | Dose complete, low water, invalid input or fault |
| Settling / cooldown | Off | Delay complete, reassess against remaining budget |
| Refill required | Off | Refill detected, valid inputs, policy permits resumption |
| Fault / paused | Off | Cause resolved and explicit permitted reset/resume |

## Hardware and calibration work

The prototype uses a 3–5 V submersible pump switched by a 5 V relay module on GPIO26, with a 1N4148 flyback diode across the pump and a 470 µF capacitor on the 5 V supply ([wiring](ELECTRONICS.en.md)); the pump is never driven directly from a GPIO. Measure pump flow into a measuring vessel (ml per 10 s) and estimate delivered volume from the verified operating conditions. An M8 float switch on GPIO27, screwed into the float arm of the lower ring near the jar bottom, must inhibit pumping before dry running.

The tank is a bought 0.85 L jar (design 05). The electronics box hangs beside it with a 7 mm gap, and cables cross only through cable glands above the water line. Check hose retention on the pump spout and in the sensor cap, leaks at the ring seal and the hose port, and backflow. **Siphon rule:** the water level in the tank must stay below the hose end in the pot; otherwise water keeps flowing after the pump stops. If that can't be guaranteed, a ~1 mm hole at the hose's highest point breaks the siphon; put it inside the jar, just under the ring, so it drips back into the water. Tank placement and hose height must be validated on the real assembly; the CAD is not a hydraulic design approval.

## Known risk: broken float-switch wire

**Status: open. The firmware does not detect this.**

The float switch only opens or closes a connection between GPIO27 and GND. When it is open, the ESP32's internal pull-up makes the pin read HIGH. A broken or loose wire is also an open connection, so the ESP32 can't tell the two apart:

| Situation | Connection | GPIO27 | Firmware understands |
|---|---|---|---|
| Water in the tank (float up) | open | HIGH | Water present ✅ |
| Tank empty (float down) | closed | LOW | Tank low, pump blocked ✅ |
| **Wire broken or loose, tank empty** | open | HIGH | **Water present ❌: the pump may run dry** |

**What the firmware does now:** `readFloatHasWaterOnce()` in `plantsignal.ino` contains `digitalRead(PIN_FLOAT) == HIGH` as "has water". The line is still commented out (the tank is simulated), so the risk starts when the real switch is enabled. If the wire breaks while the tank is low, the firmware even reports `tank_refilled`. The runtime limit (20 s by default, never above 60 s) and the daily dose limit shorten a dry run but don't prevent it.

**Fix, to do when the real switch is enabled:**

1. Flip the float on its stem. Water then closes the switch (LOW), and an empty tank opens it (HIGH).
2. In `readFloatHasWaterOnce()`, use `digitalRead(PIN_FLOAT) == LOW`. Update the pin comment in `config.h` too.
3. Test: full tank → "Water present"; empty tank → "Tank low"; **full tank with one float wire pulled out → "Tank low"** and the pump stays off.

Do steps 1 and 2 together: with only one of them, the readings are reversed. After the fix a broken wire looks like an empty tank, so the pump stays off and the user gets a low-tank alert. A short circuit between the two wires would still read as "water present", but that is much less likely than a loose wire.

## Known risk: power cut during a dose

**Status: open.**

The base unit keeps the number of today's waterings in flash, but `stopDose()` adds a dose only when it **ends**. If the power goes out or the ESP32 resets while the pump is running, that dose is missing from the daily limit and from the history in the app. The plant can then get one extra dose that day for every interrupted one.

**What limits it now:** the pump is off after every start, the interrupted dose is not continued, and after a power cut automatic and scheduled watering wait for the settling time (30 minutes by default). *Water now* does not wait.

**Possible fix:** call `countWatering()` in `startDose()`, before the pump turns on, instead of in `stopDose()`. An interrupted dose then counts as a whole one, which is the safe side. The history would still miss it.

## Planned tests

| Scenario | Expected behavior to verify |
|---|---|
| Calibrated dry sample, adequate water | One bounded dose, stop, settling delay and event record |
| Wet sample | No unnecessary pump start |
| Low/empty tank | Pump inhibited/stopped; refill event recorded |
| Float-switch wire pulled out, tank full | Read as tank low; pump off (needs the [fix above](#known-risk-broken-float-switch-wire)) |
| Sensor disconnected, implausible or stale | Pump off; fault recorded |
| Repeated dry readings / blocked delivery | Runtime/daily budget prevents unlimited watering; fault/action-needed state |
| Wi-Fi/backend/phone unavailable | Valid local policy remains bounded; events sync later |
| Photo API unavailable | No effect on local watering limits |
| Restart or repeated network message | Pump defaults off; no duplicate unintended dose |
| Pump switched off | No continuing flow due to siphoning; no leak at fittings |
| Reservoir refilled | Stable refill detection; no unconditional immediate unlimited watering |

These are acceptance-test intentions, not completed results. Also verify that any app-provided settings remain proposals until the controller confirms application.

[Architecture](ARCHITECTURE.en.md) · [Electronics](ELECTRONICS.en.md) · [App features](APP_DESIGN.en.md) · [Concept](CONCEPT.en.md)
