# Scope change record

What was decided when, and what changed along the way. Newest first. Dates come from the documents and the Git history; the commit is in brackets. Deleted designs can be restored from those commits.

## Overview

| Date | Decision |
|---|---|
| 8 December 2026 | Mobile app: React Native, Android first; a removed pot is reset; documentation cleaned up; float-switch wire risk recorded |
| 7 December 2026 | Backend, firmware, Wi-Fi setup over Bluetooth, pot sharing |
| 30 November 2026 | Own server with MQTT; app design 02 for many pots |
| 29 November 2026 | Soil sensor, float switch, relay and pump work on the breadboard |
| 26 November 2026 | Design 04: base unit beside the pot; parts chosen |
| 26 October 2026 | Concept 02: mobile app and automatic watering; design 03: integrated planter; app design 01 |
| 19 October 2026 | Concept 01: pot with a red/green dry-soil light |

## Ideas that were changed or dropped

| First idea | Replaced by | Why |
|---|---|---|
| Red/green LED reminder, the user waters by hand (concept 01) | Mobile app + automatic watering (concept 02) | The team extended the scope |
| Arduino Uno R3 | ESP32 DevKit V1 | The device needs Wi-Fi |
| Printed sleeve around the pot, separate electronics box (concept 01) | + cradle for a bought water tank (concept 02) → integrated planter (design 03) → base unit beside any pot (design 04) | See design 04 below |
| Integrated planter, 230 × 160 mm (design 03) | Base unit beside any pot (design 04) | About 40 h of printing with supports, only ~0.3 L of water, water and electronics in one enclosure |
| App for one plant (app design 01) | App for many pots (app design 02) | One account can have several base units |
| ESP32 web page, or an IoT platform (Blynk, Arduino IoT Cloud) | Own app, own backend, MQTT through self-hosted Mosquitto | The server must be able to send commands to a device behind a home router |
| HTTPS or MQTT for the device | MQTT | One open connection, retained settings, offline detection |
| PostgreSQL, or SQLite to start | PostgreSQL | Runs in Docker from the start |
| A tap changes the watering mode at once | Changes wait for **Apply**; Manual needs a confirmation | One wrong tap would have changed the watering |
| Hold BOOT for 3 s to change the Wi-Fi | + automatic Bluetooth setup after 5 minutes offline | BOOT is inside the finished base unit |
| Temperature and air humidity | Not measured in this build | Can be added later (DHT22/AHT20 or DS18B20) |

---

## 8 December 2026 — app plan, removing a pot

- Decided: React Native (Expo) + TypeScript, Android first, iOS later from the same code. Push notifications, care assistant and calibration screens are left out of the first version ([plan](APP_PLAN.en.md)).
- A base unit without an owner must never water. Removing a pot now deletes the unit's watering settings and Wi-Fi, and it has to be set up over Bluetooth again. Before, it stayed on the old Wi-Fi in manual mode.
- Backend: check right after the QR scan, estimated calibration for every pot, password reset for testing only.

## 8 December 2026 — documentation cleanup

- Recorded: the electronics are delivered, and each part works separately on the breadboard.
- Found a risk: a broken float-switch wire reads as "water present". The fix is planned for when the real switch is connected ([details](WATERING_CONTROL.en.md#known-risk-broken-float-switch-wire)).
- `APP_FEATURES` merged into [APP_DESIGN](APP_DESIGN.en.md) (before: `DESIGN_PREVIEW`). `BENCH_TESTS` renamed to [HARDWARE_BENCH_TESTS](HARDWARE_BENCH_TESTS.en.md).

## 7 December 2026 — app final, firmware and backend

**App design 02 finished** (`3b7e9b6`, `a546abd`): simpler watering tab, user account page, and **sharing a pot**. Each base unit has exactly one owner. Someone else who scans it can ask the owner for access.

**Wi-Fi setup over Bluetooth tested on the ESP32** (`7cb2b5a`). A wrong password first left the device stuck; now it restarts the setup. Decided: automatic Bluetooth setup after about 5 minutes offline.

**Server** (`0457d63`, `71ddc41`): Node.js 22, Fastify, PostgreSQL 17 and Mosquitto, one Docker container each. The first version only stored readings. The full version the same evening added accounts, pots, watering, sharing, alerts and live updates. Care assistant, push notifications and HTTPS are only prepared. Database scripts that ran once were replaced by migrations that keep the data.

**Firmware** (`3ca7f33`): all watering modes, safety limits, MQTT and the Bluetooth fallback. It runs with simulated sensors and an LED instead of the pump.

## 30 November 2026 — own server with MQTT, app design 02

**Data path decided** (`67eb7d6`): each ESP32 talks over MQTT with TLS to our own Mosquitto broker, on the same server as the backend. The app talks only to the backend (HTTPS + WebSocket). Bluetooth is only for Wi-Fi setup. This closed the question left open on 26 November.

**App design 02** (`71545b2`): a list of pots, a page for each pot, adding a pot by QR code, dark mode. Three watering modes were agreed: **Automatic, Schedule, Manual**. After a review, changes must be confirmed with *Apply*, moisture is shown with the plant's good range, the next watering is visible, and text and buttons are larger. No refill history: the float switch knows only *low* or *not low*.

## 29 November 2026 — hardware tested on the breadboard

Soil sensor (dry ≈ 3090, wet ≈ 900), float switch, and relay with pump all work (`531db44`). One USB supply is enough: the ESP32 does not restart when the pump starts. The ESP32 had to stand across two separated boards, because on one board it covers the holes next to its pins. [Results](HARDWARE_BENCH_TESTS.en.md).

## 26 November 2026 — design 04: base unit beside the pot, parts chosen

The team chose a prototype that can be built in December instead of the integrated planter (`b9cb5dd`).

- **New design:** a printed base unit next to any pot. A bought ~1 L tank with the pump and float switch is on one side, the electronics behind a wall on the other. Only the hose and the sensor cable go into the pot, where a printed cap holds them. Four printed parts from one script, `models/build_model.py`.
- **Parts chosen:** ESP32 DevKit V1, capacitive soil sensor v2.0, M8 float switch, 3–5 V pump, 5 V relay. One shop, no soldering. [List and wiring](ELECTRONICS.en.md).
- **Not in this build:** temperature and air humidity.
- The official project ID `PRJ_999_ST010_ST012_ST024` replaced the temporary one.

## 26 October 2026 — design 03 and app design 01

A rounded integrated planter: pot, water tank, refill lid, level window and hidden electronics in one 230 × 160 mm body, with five printed parts (`3fd2154`). Replaced by design 04.

First app screens for a single plant and a clickable HTML prototype with sample data. Replaced by app design 02.

## 26 October 2026 — concept 02: app and automatic watering

PlantSignal changed from a dry-soil reminder into a connected plant-care system (`fe28440`).

- **Added:** mobile app, plant profiles, readings and history, notifications, photo questions through an external API, water tank and pump.
- **Removed:** red/green LEDs and watering by hand as the normal way.
- **Proposed:** ESP32 instead of Arduino Uno, low-water sensing, a backend that keeps the API keys, and watering decided by the device itself.

## 19 October 2026 — concept 01 and course structure

A desk pot that shows when the soil is dry: capacitive sensor, Arduino Uno R3, a red and a green LED, USB power. A printed sleeve (Ø144 × 130 mm) around a bought pot, a sensor clip and a separate electronics box. Watering by hand; automatic watering was only a possible later extension (`6607ad0`).

The same day the repository adopted the official STHDF course template (`fb7ff41`, [record](TEMPLATE_MIGRATION.md)).

[Current concept](CONCEPT.en.md) · [Architecture](ARCHITECTURE.en.md) · [Electronics](ELECTRONICS.en.md)
