# PlantSignal — functional concept with design 04

**Updated 8 December 2026.** The electronics are delivered and each part works [on the breadboard](HARDWARE_BENCH_TESTS.en.md). The [firmware](../firmware/plantsignal/README.md) is written but still uses simulated sensors, and the [backend](SERVER_SETUP.en.md) runs locally. The mobile app exists as a clickable design; the base unit exists as CAD. The care assistant and watering with the real parts are not done yet.

![Design 04 base unit](../assets/product/base-unit.png)

## Confirmed direction

PlantSignal is a small base unit that stands next to an ordinary plant pot and is linked to a mobile app. The user adds a plant and its species/type, sees sensor readings, receives notifications and submits photos and questions for plant-care guidance through an external API. The device waters the plant automatically from a refillable tank. The user's normal watering task is to refill that tank.

The base unit holds a bought tank, the pump and a float switch on one side and the electronics behind a dividing wall on the other. Only a silicone hose and the soil-sensor cable run into the pot, so it works with any pot the user already has. A passive window at the front shows the water level. There are no status LEDs; status and alerts belong in the app.

## Physical system

| Element | Intended purpose | Design state |
|---|---|---|
| Any plant pot | Holds the plant and substrate | Owned by the user; not printed |
| Printed base unit: shell, cover, refill lid | Hold the tank, pump and float switch away from the electronics; refill access; water-level window; vents and USB slot | CAD and STL available; fit untested |
| Bought watertight tank, about 1 L | Store water | Placeholder 110 × 110 × 120 mm; buy and measure, then rebuild CAD |
| Capacitive soil-moisture sensor v2.0 | Provide calibrated substrate readings | Tested; air/water calibration done, real soil pending |
| Printed sensor cap | Protect the sensor's electronics, guide its cable and hold the hose end 42 mm from the sensor | CAD and STL available; fit untested |
| Float switch, M8 | Detect a nearly empty tank and block pumping | Tested; hangs from the cover |
| 3–5 V submersible pump, 6 × 8 mm silicone hose | Deliver measured watering bursts | Tested; flow rate to be measured |
| 5 V relay module | Switch the pump from an ESP32 pin | Tested, with a diode across the pump and a capacitor on the supply |
| ESP32 DevKit V1 (30-pin, USB-C) | Read sensors, apply local watering policy and sync data over Wi-Fi | Tested; powered from 5 V USB |

Full parts list with shop codes, wiring table and build order: [ELECTRONICS.en.md](ELECTRONICS.en.md). The tank, pump, float switch, breadboard, ESP32 and relay in the CAD are reference envelopes for checking space, not measured parts.

Air or soil temperature is not measured in this build. A DHT22/AHT20 or DS18B20 can be added later if the team wants it.

## Design previews

- [App screens and prototype](APP_DESIGN.en.md).
- [CAD source, STL and GLB files](../models/README.md).

The product images are browser renders of the actual CAD. UI screen captures show a local design prototype with sample data, not a live device or advice service.

## App and service features

- Plant profile with name, manually selected species/type, notes and linked device.
- Current readings with their timestamps, tank state and last successful sync.
- History of measurements, watering events and photos.
- Notifications for refill, abnormal moisture, device offline/fault and watering events.
- Photo upload and a question such as “What might be wrong, and what can I do?”.
- Care guidance combining the selected plant, user observations, photos and recent readings, subject to the chosen API's actual capabilities.

Photo guidance is a suggested explanation and action plan, not a demonstrated disease diagnosis. External advice does not directly switch the pump or rewrite watering policy. The plant owner can still need to perform other care suggested by the app; the project automates watering, not every aspect of plant health.

## Architecture and control

The controller performs bounded watering locally. The mobile app uses a backend for records, notifications and external plant-care API calls. The app does not need to remain open for a valid locally configured watering cycle. Cloud or advice-service failure must not start a pump or remove local limits. The ESP32 talks to our own server over MQTT, and our own app talks to the backend over HTTPS and WebSocket.

- [Architecture and responsibilities](ARCHITECTURE.en.md)
- [Electronics, wiring and shopping list](ELECTRONICS.en.md)
- [App scope and review decisions](APP_DESIGN.en.md)
- [Local watering policy and planned verification](WATERING_CONTROL.en.md)
- [3D files and current dimensions](../models/README.md)

## Incremental implementation plan

1. ✅ Order the parts and test each one on the breadboard; calibrate the sensor in air and water.
2. Buy the tank, measure it and the sensor, update `PARAMS`/`SENSOR` and print the four parts.
3. Calibrate pump flow and substrate response, then prove the bounded local watering cycle, low-water stop and no siphoning.
4. Send readings over Wi-Fi and show them to the user; select and save a plant type.
5. Add history, device association and notifications through a backend and mobile push service.
6. Connect the photo/question API behind the backend; show failures and unavailable responses clearly.
7. Integrate, test normal and failure cases, document real evidence and present a working physical demo.

The app framework, first mobile platform, hosting, push service, plant-data/advice provider and milestones remain to be agreed. No provider account, paid resource or API key has been created. Final scope includes all requested features; staging is an implementation order, not removal of features.

## References

- [Espressif ESP32 documentation](https://www.espressif.com/en/products/socs/esp32/documentation) — verify the DevKit's electrical limits.
- [FCM architecture](https://firebase.google.com/docs/cloud-messaging/fcm-architecture) — an example push service using a trusted server and mobile clients; not yet selected.
- [DFRobot capacitive probe reference](https://wiki.dfrobot.com/sen0193/) — a comparable capacitive sensor; the bought v2.0 module still needs its own calibration.
