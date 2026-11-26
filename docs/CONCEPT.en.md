# PlantSignal — functional concept with design 04

**Scope updated: 26 November 2026.** This is a requirements and digital design revision. CAD for the printed parts, a parts list, a wiring plan and an interactive HTML UI design prototype exist. No firmware, backend, mobile app, working irrigation or plant-health API connection has been implemented, and no parts have been bought or printed yet.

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
| Capacitive soil-moisture sensor v2.0 | Provide calibrated substrate readings | Chosen; calibration pending |
| Printed sensor cap | Protect the sensor's electronics, guide its cable and hold the hose end 42 mm from the sensor | CAD and STL available; fit untested |
| Float switch, M8 | Detect a nearly empty tank and block pumping | Chosen; hangs from the cover |
| 3–5 V submersible pump, 6 × 8 mm silicone hose | Deliver measured watering bursts | Chosen; flow rate to be measured |
| 5 V relay module | Switch the pump from an ESP32 pin | Chosen; diode and capacitor across the supply |
| ESP32 DevKit V1 (30-pin, USB-C) | Read sensors, apply local watering policy and sync data over Wi-Fi | Chosen for the prototype; powered by a 5 V USB charger |

Full parts list with shop codes, wiring table and build order: [ELECTRONICS.en.md](ELECTRONICS.en.md). The tank, pump, float switch, breadboard, ESP32 and relay in the CAD are reference envelopes for checking space, not measured parts.

Air or soil temperature is not measured in this build. A DHT22/AHT20 or DS18B20 can be added later if the team wants it.

## Design previews

- [3D model, renders and five app screens](DESIGN_PREVIEW.en.md).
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

## Proposed architecture and control

The controller performs bounded watering locally. The mobile app uses a backend for records, notifications and external plant-care API calls. The app does not need to remain open for a valid locally configured watering cycle. Cloud or advice-service failure must not start a pump or remove local limits. How data first reaches the phone (ESP32 web page, an IoT platform or our own app) is still open.

- [Architecture and responsibilities](ARCHITECTURE.en.md)
- [Electronics, wiring and shopping list](ELECTRONICS.en.md)
- [App scope and review decisions](APP_FEATURES.en.md)
- [Local watering policy and planned verification](WATERING_CONTROL.en.md)
- [3D files and current dimensions](../models/README.md)

## Incremental implementation plan

1. Order the parts; buy the tank and measure it and the sensor; update `PARAMS`/`SENSOR` and print the four parts.
2. Bring up the ESP32, sensor and float switch on the breadboard; calibrate the sensor.
3. Calibrate pump flow and substrate response, then prove the bounded local watering cycle, low-water stop and no siphoning.
4. Send readings over Wi-Fi and show them to the user; select and save a plant type.
5. Add history, device association and notifications through a backend and mobile push service.
6. Connect the photo/question API behind the backend; show failures and unavailable responses clearly.
7. Integrate, test normal and failure cases, document real evidence and present a working physical demo.

The app framework, first mobile platform, backend hosting, push service, plant-data/advice provider and milestones remain to be agreed. No provider account, paid resource or API key has been created. Final scope includes all requested features; staging is an implementation order, not removal of features.

## References

- [Espressif ESP32 documentation](https://www.espressif.com/en/products/socs/esp32/documentation) — verify the DevKit's electrical limits.
- [FCM architecture](https://firebase.google.com/docs/cloud-messaging/fcm-architecture) — an example push service using a trusted server and mobile clients; not yet selected.
- [DFRobot capacitive probe reference](https://wiki.dfrobot.com/sen0193/) — a comparable capacitive sensor; the bought v2.0 module still needs its own calibration.
