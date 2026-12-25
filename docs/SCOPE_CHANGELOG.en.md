# Scope change record

What was decided when, and what changed along the way. Newest first. Dates come from the documents and the Git history; the commit is in brackets. Deleted designs can be restored from those commits.

## Overview

| Date | Decision |
|---|---|
| 18 December 2026 | One breadboard instead of two; float switch moved from GPIO18 to GPIO27 |
| 13–15 December 2026 | Design 05: a printed two-part ring on a bought 0.85 L jar replaces the printed base-unit shell; cable glands, seal strip and screws added |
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
| Printed shell around a ~1 L tank (design 04) | Printed two-part ring on a bought 0.85 L jar (design 05) | The shell alone took 9–16 h; the set was about 440 g and €55–80. The jar already holds the water, so only the parts around its top need printing |
| Tall 1.8 L jar (10 × 10 × 27 cm) | 0.85 L jar (10 × 10 × 13.5 cm) | Tall and narrow: it tips over when nearly empty and would need a printed base |
| Hose through the tank wall near the bottom | Hose and cables leave over the rim, under the lid | A hole below the water line can leak, right next to the electronics |
| "Second floor" in the tank to hold the pump and float | Float arm hanging from the ring | A thin floor does not reduce the leftover water; a solid block floats unless weighted |
| ESP32 across two separated breadboards | One breadboard, one ESP32 pin row in column a, the other row hanging free | Two boards did not fit in the electronics box |
| Hot glue or a glued ring | Cable glands and screws | Can be opened again to change a cable or reach the electronics |
| Base plate and corner posts clamping the jar | Ring plugs into the jar mouth; the unit is lifted by the jar | The base added 3–5 h of printing; the electronics are light enough to hang from the ring |
| Water-level window | The jar itself is clear | Nothing to print |
| App for one plant (app design 01) | App for many pots (app design 02) | One account can have several base units |
| ESP32 web page, or an IoT platform (Blynk, Arduino IoT Cloud) | Own app, own backend, MQTT through self-hosted Mosquitto | The server must be able to send commands to a device behind a home router |
| HTTPS or MQTT for the device | MQTT | One open connection, retained settings, offline detection |
| PostgreSQL, or SQLite to start | PostgreSQL | Runs in Docker from the start |
| A tap changes the watering mode at once | Changes wait for **Apply**; Manual needs a confirmation | One wrong tap would have changed the watering |
| Hold BOOT for 3 s to change the Wi-Fi | + automatic Bluetooth setup after 5 minutes offline | BOOT is inside the finished base unit |
| Temperature and air humidity | Not measured in this build | Can be added later (DHT22/AHT20 or DS18B20) |

---

## 18 December 2026 — one breadboard

The two separated breadboards did not fit in the electronics box. Now one 30-row board and one rail strip are used: the ESP32's side A (VIN, GND, D26, D27, D34) sits in the board, and side B hangs free, used only for the sensor's 3V3 and GND. The float switch moved from GPIO18 (side B) to GPIO27 (side A); `config.h` and the float test sketch are updated. The rail strip carries only 5 V and GND. [Layout](ELECTRONICS.en.md#breadboard-layout).

**19 December, as built:** the ESP32's side A went into column f, rows 16–30 (not column a, rows 1–15), so the ESP32 overhangs the board less and the plugged-in USB cable lies over the empty rows 1–11 and fits in the box. The float terminal is in rows 5–6 and the pump in row 11. The relay, pump, diode and float switch are wired; the soil sensor is not connected yet. The first plan (side A in column a, rows 1–15) is kept as the [layout for the printed box](ELECTRONICS.en.md#layout-planned-for-the-printed-box), because it keeps that box smallest.

## 13–15 December 2026 — design 05: printed ring on a bought jar

The design 04 base unit was too expensive and slow to print: about 440 g of PETG, 13–21 h and €55–80 at SmartLab, with the base shell alone taking 9–16 h. Most of that plastic only surrounded a tank that had to be bought anyway. The team looked for ways to print less, and each step changed the next one.

**1. Buy the container, print only what holds it.** While looking for the tank in a shop (13 December):

- A 950 ml vacuum container (10.5 × 10.5 × 15.5 cm) was 35 mm taller than the placeholder tank, and its ribbed hard plastic cracks when drilled.
- Two clip-lid polypropylene boxes (2 L and 1.15 L, under €1 each) could have been the tank and the electronics box with almost no printing. They looked least like a product.
- A **storage jar with an acacia wooden lid, 0.85 L, 10 × 10 × 13.5 cm** was chosen: clear, so the water level is visible without a window, square, and good-looking. Its 1.8 L version (27 cm tall) was rejected because a tall, narrow jar tips over when nearly empty and would need a printed base.
- 0.85 L lasts about 3–5 weeks for an average houseplant (about 0.7 L is usable above the pump's cut-off).

**2. Print only a lid and a side box.** The first sketch put a printed part on top of the jar and a box for the electronics on its side: roughly a third of the design 04 print.

**3. Where the water and cables leave.** A hose through the jar wall near the bottom was rejected: a hole below the water line leaks sooner or later, right next to the electronics, and the jar's plastic cracks when drilled. The hose and all cables now leave **over the rim, under the wooden lid**, through a printed ring. The wooden lid stays the refill opening.

**4. Second floor in the tank.** A printed floor holding the pump and float was considered, also to cut the water left below the pump. A thin floor does not displace any water, and a solid block that does would float unless weighted. The idea became a **float arm** hanging from the ring: the M8 float switch screws into its tab and cannot swing into the pump. About 1.5–2 cm of water (130–180 ml) stays in the jar.

**5. Waterproofing.** PETG barely absorbs water, but an FDM print is not reliably watertight. So the design keeps the water in the jar and lets the printed parts see only splashes:

- the ring seals in the jar mouth with a self-adhesive silicone strip, and the wooden lid seals in the ring with its own band;
- the hose sits in a hole slightly smaller than the hose, so the silicone seals itself;
- cables cross only through **cable glands** (IP68, resealable) instead of hot glue, so a cable can be changed or a sensor added later; thin pump wires are made round with heat-shrink first;
- a sealed jar would let the pump pull a vacuum, so a **labyrinth vent** (1.6 mm channel climbing inside the wall) lets air in but keeps splashes in;
- the jar and the box do not share a wall: a **7 mm gap, open at the bottom**, lets drips run to the table; drip loops inside the box keep water running along a cable away from the boards.

A separate waterproof container for the ESP32 and relay was judged unnecessary once the jar side is sealed. The use case for the check: someone picks the unit up with the lid closed and swings it while moving it around the house.

**6. One unit you can pick up.** Gluing the ring to the jar with aquarium silicone was considered and replaced by screws, so the unit can be opened. A printed base plate with two corner posts, clamping the jar between base and ring with four screws, would have added about 3–5 h of printing. For a demo that is lifted by the jar, the team dropped it: the **lower ring plugs into the jar mouth** and holds like a lid, and the light electronics box hangs from it.

**7. Two parts that screw together.** The **upper cover** is the frame around the wooden lid plus the top of the electronics box. Four nylon M3 screws go into brass nuts that slide into slots in the lower ring, so reaching the electronics needs a screwdriver. Glands, cables and drip loops stay on the lower ring, so opening the cover moves no cable. The ESP32 stands with its USB port down; the cable leaves through a U-shaped notch at the bottom of the box's outer wall. The hose and the soil-sensor cable leave side by side at the front, 2–3 cm apart, and run to the pot together.

**Result:** three printed parts (lower ring with box, upper cover, sensor cap), about 230–260 g of PETG and 5–15 h depending on the nozzle and settings, from one script ([models](../models/README.md)). New bought parts: the jar, cable glands, nylon screws, brass nuts, heat-shrink and a silicone seal strip ([parts list](ELECTRONICS.en.md)). All sizes are still placeholders from the jar's label; nothing has been printed or fitted yet.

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
