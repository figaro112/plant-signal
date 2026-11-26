# Automatic watering — proposed control and verification

**Concept 02, updated 26 November 2026 for design 04. Not implemented or physically tested.** A refillable tank in the base unit beside the pot supplies a pump; the user refills it. The controller decides locally when a bounded watering cycle is allowed. The app, push service and photo-advice API are outside the direct pump-control loop.

## Operating policy to implement

1. Start with the pump off. Require a valid calibration, current trustworthy moisture reading, confirmed local configuration and enough water.
2. Filter several readings. If the calibrated dry trigger is met and the cooldown/budget allows it, deliver one short calibrated dose.
3. Stop after the dose/runtime limit, on low water, on invalid readings or on a stop/fault condition.
4. Wait for water to distribute through the substrate before reassessing. Use separate trigger/stop thresholds to avoid rapid cycling.
5. Record the event and stop reason. Repeat only if still required and all limits permit it. Report refill/fault status and sync when connected.

Do not keep the pump running continuously while waiting for the probe to become wet. Flow rate, dose, maximum runtime, daily budget, settling time and moisture thresholds must come from experiments with the chosen plant, substrate and pump; none is specified as a universal safe constant here.

## Proposed states

| State | Pump behavior | Next condition |
|---|---|---|
| Setup / calibration required | Off | Valid confirmed settings and sensors |
| Monitoring | Off | Dry trigger and all checks permit a dose |
| Dosing | On for a bounded dose | Dose complete, low water, invalid input or fault |
| Settling / cooldown | Off | Delay complete, reassess against remaining budget |
| Refill required | Off | Refill detected, valid inputs, policy permits resumption |
| Fault / paused | Off | Cause resolved and explicit permitted reset/resume |

## Hardware and calibration work

The prototype uses a 3–5 V submersible pump switched by a 5 V relay module on GPIO26, with a 1N4148 flyback diode across the pump and a 470 µF capacitor on the 5 V supply ([wiring](ELECTRONICS.en.md)); the pump is never driven directly from a GPIO. Measure pump flow into a measuring vessel (ml per 10 s) and estimate delivered volume from the verified operating conditions. An M8 float switch on GPIO18, hung from the cover near the tank bottom, must inhibit pumping before dry running.

The tank is a bought watertight container in the base unit's tank bay; the electronics sit behind a dividing wall, and cables cross only through a notch above the water line. Check hose retention on the pump spout and in the sensor cap, leaks and backflow. **Siphon rule:** the water level in the tank must stay below the hose end in the pot; otherwise water keeps flowing after the pump stops. If that can't be guaranteed, a ~1 mm hole at the hose's highest point breaks the siphon. Tank placement and hose height must be validated on the real assembly; the CAD is not a hydraulic design approval.

## Planned tests

| Scenario | Expected behavior to verify |
|---|---|
| Calibrated dry sample, adequate water | One bounded dose, stop, settling delay and event record |
| Wet sample | No unnecessary pump start |
| Low/empty tank | Pump inhibited/stopped; refill event recorded |
| Sensor disconnected, implausible or stale | Pump off; fault recorded |
| Repeated dry readings / blocked delivery | Runtime/daily budget prevents unlimited watering; fault/action-needed state |
| Wi-Fi/backend/phone unavailable | Valid local policy remains bounded; events sync later |
| Photo API unavailable | No effect on local watering limits |
| Restart or repeated network message | Pump defaults off; no duplicate unintended dose |
| Pump switched off | No continuing flow due to siphoning; no leak at fittings |
| Reservoir refilled | Stable refill detection; no unconditional immediate unlimited watering |

These are acceptance-test intentions, not completed results. Also verify that any app-provided settings remain proposals until the controller confirms application.

[Architecture](ARCHITECTURE.en.md) · [Electronics](ELECTRONICS.en.md) · [App features](APP_FEATURES.en.md) · [Concept](CONCEPT.en.md)
