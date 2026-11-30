# PlantSignal — electronics, wiring and shopping list

**Design 04, 26 November 2026.** This is the build plan for the December prototype. None of it has been bought, wired or tested yet.

## Quick answers

**Do we need to solder?** No, not for the prototype. The ESP32 DevKit comes with its pins already soldered. Plug everything into the breadboard with jumper wires (DuPont cables), and put the pump and float-switch wires into screw terminals. For the final build, a screw-terminal board for the ESP32 also needs no soldering.

**Where does the water go?** The tank sits in a printed base unit next to an ordinary pot. Only the silicone hose and the soil-sensor cable run into the pot. Compared with putting the tank inside the planter, this takes far less printing, keeps water away from the electronics and allows a bigger tank.

**Siphon rule.** The water level in the tank must stay **below** the end of the hose in the pot. Otherwise water keeps flowing after the pump stops. If that can't be guaranteed, make a ~1 mm hole in the hose at its highest point to break the siphon.

**Temperature.** Not part of this build. The soil-moisture sensor measures only how wet the soil is; it does not measure air humidity or temperature. A DHT22/AHT20 (air) or a DS18B20 probe (soil or water) could be added later on a free GPIO such as GPIO4; the vent slots in the cover sit over the electronics bay.

## How it fits together

```text
soil-moisture sensor ──► GPIO34 ┐
float switch (tank) ───► GPIO18 ├─ ESP32 DevKit ── Wi-Fi ──► readings / app
                                │
                GPIO26 ──► relay module ──► pump (5 V from USB) ──► hose ──► pot
```

The sensors feed the ESP32. The ESP32 switches the pump through the relay and sends readings over Wi-Fi.

## Shopping list

Everything comes in **one order from [drotik-elektro.sk](https://www.drotik-elektro.sk/)**, with no soldering. To find a product, type its code (Kód) into the shop's search box.

| Part | What it does | Code | Qty |
| --- | --- | --- | --- |
| ESP32-DevKitV1 30pin, USB-C | The brain: reads the sensors, runs the pump, Wi-Fi. Pins come soldered | 1787294561 | 1 |
| Soil moisture sensor v2.0, capacitive | Measures how wet the soil is. Cable included; power it from 3V3, not 5 V | 1688377641 | 1 |
| Relay module 5V, 1 channel, H/L jumper | Switches the pump on and off. Screw terminals on both sides, jumper on H | 1517435132 | 1 |
| Float switch, vertical 25 × 18 mm, M8 | Tells the ESP32 the tank is nearly empty. Nut and seal usually included | 1715854705 | 1 |
| Mini submersible pump 3–5V, 120 L/h, horizontal | Pumps water from the tank to the pot. Spout 7.5 mm outside | 1460321123 | 1 |
| Silicone hose 6 × 8 mm, 1 m | Water line from the pump to the pot; the 6 mm inside stretches over the spout | 1653564687 | 1 |
| Breadboard, 750 pins (3 power rails) | Connects everything. ESP32 on one half, terminals, diode and capacitor on the other | 1641968420 | 1 |
| DuPont cable M-M, 40 pcs, 10 cm | Breadboard links and relay screw terminals | 1487594166 | 1 |
| DuPont cable M-F, 40 pcs, 40 cm | Cable to the soil sensor: two chained per wire, about 80 cm | 1641887081 | 1 |
| Capacitor 470 µF 50 V | Between 5 V and GND; smooths the pump's start-up current. 2 spares | 1565183989 | 3 |
| Screw terminal 2 pins, 2.54 mm | Plugs into the breadboard; clamps the pump wires and the float-switch wires. 2 spares | 1528360667 | 4 |
| Diode 1N4148 | Across the pump, black band to pump red; absorbs the spike when it stops. 2 spares | 1557995696 | 3 |
| Phone repair kit, 11 pcs | Small flat and cross screwdrivers for the screw terminals and relay | 1564736338 | 1 |

**Not from the shop:** a USB-C data cable (a charge-only cable can't upload code), a 5 V phone charger (at least 1 A), the water tank (watertight glass or plastic box, about 1 L; buy it first and measure it), electrical tape for the joints in the sensor cable, Velcro ties or cable ties for the hose and sensor cable, and a needle or thin nail for the ~1 mm anti-siphon hole in the hose.

Drotik ships from the Czech Republic; the checkout shows the expected delivery date.

## 3D-printed parts

Four printed parts: about **440 g of PETG and 13–21 hours of printing**, roughly **€55–80 at SmartLab Bratislava** (€4 per 100 g plus €3 per printer hour). The base unit holds the bought tank, pump and float switch on one side and the electronics behind a wall on the other.

![Design 04 base unit](../assets/product/base-unit.png)

| Part | What it does | Size (mm) | Plastic | Print time |
| --- | --- | --- | --- | --- |
| Base shell | Holds the tank and, behind a wall, the electronics. Water-level window at the front, vents, USB slot at the back | 167 × 121 × 130 | up to ~316 g | 9–16 h |
| Cover | Closes both bays. Refill opening, hose port, sensor-cable port, vent; a hanger holds the float switch near the tank bottom | 167 × 121 × 86 | up to ~77 g | 2–3.5 h |
| Refill lid | Covers the refill opening; finger notch to lift it | 64 × 78 × 6 | up to ~32 g | ~1 h |
| Sensor cap | Slides over the soil sensor's electronics above its marked line, lets the cable out at the top and holds the hose end 42 mm from the sensor | 62 × 14 × 38 | up to ~11 g | ~1 h |

Plastic weights are solid-volume upper bounds from [`models/mesh-report.json`](../models/mesh-report.json) (PETG ≈ 1.27 g/cm³); print times are estimates. Slicing the STL files gives the exact numbers. The cover, refill lid and sensor cap are exported upside down so they print without supports. The green bottom band is optional: a filament colour change at 8 mm in PrusaSlicer.

These sizes fit a **placeholder tank of 110 × 110 × 120 mm (about 1 L)** and a typical capacitive sensor v2.0. Buy the tank first and measure it and the sensor; all sizes are set in one place (`PARAMS` and `SENSOR` in [`models/build_model.py`](../models/build_model.py)) and the parts are rebuilt from there. See [models/README.md](../models/README.md).

![Base unit opened](../assets/product/base-unit-opened.png)

![Sensor cap on a pot](../assets/product/sensor-cap-on-pot.png)

## How the cables connect

Every module has the same three kinds of pins: **power** (VCC, + or 3V3/5V), **ground** (GND or −) and **signal** (S, OUT, IN or AO). **All grounds must be connected together.** This common ground is the most frequent beginner mistake.

Push the ESP32 across the centre gap of the breadboard, so each row of pins has free holes next to it. Use one power rail for **3V3** (sensors) and one for **5 V** (ESP32 VIN: relay and pump), and connect ESP32 **GND** to the **− rail**.

In Arduino code, use the GPIO numbers: `34` for the soil sensor, `18` for the float switch, `26` for the relay (pump).

| From | Pin on the part | To (ESP32 pin or rail) | Note |
| --- | --- | --- | --- |
| ESP32 | 3V3 | 3V3 rail | Feeds the soil sensor |
| ESP32 | VIN | 5 V rail | VIN carries 5 V from USB; feeds relay and pump |
| ESP32 | GND | − rail | The common ground |
| Soil moisture sensor | VCC / GND | 3V3 rail / − rail | Not 5 V |
| Soil moisture sensor | AOUT | D34 (GPIO34) | Must be an ADC1 pin (32–39); ADC2 pins stop working when Wi-Fi is on |
| Float switch | wire 1 / wire 2 | D18 (GPIO18) / − rail | Via a screw terminal; `INPUT_PULLUP` in code, no resistor needed |
| Relay module | VCC / GND | 5 V rail / − rail | |
| Relay module | IN | D26 (GPIO26) | Jumper on H: GPIO26 HIGH = relay on = pump on |
| Relay module | COM | 5 V rail | Screw terminal on the relay |
| Relay module | NO (normally open) | Pump red (+) | Pump is off when the relay is off |
| Pump | black (−) | − rail | Via a screw terminal |
| Diode 1N4148 | across the pump | black band to pump red | Absorbs the spike when the pump stops |
| Capacitor 470 µF | between 5 V rail and − rail | long leg to 5 V | Smooths the pump's start-up current |

Keep **GPIO 0, 2, 5, 12 and 15** free. They decide how the chip boots, and a part on them can stop it from starting.

**Power.** Plug the USB charger into the ESP32. Its **VIN** pin then carries the 5 V from USB, which is enough for this small pump and the relay coil. The pump draws 100–200 mA, up to 1 A for a moment at start-up. If the ESP32 restarts every time the pump starts, give the pump its own USB charger through a USB breakout board into the relay's COM, and keep the grounds connected.

**Never** connect the pump straight to an ESP32 pin. The pin can't supply that current and can damage the board; that is what the relay is for. In step 4, check that the relay switches reliably from the ESP32's 3.3 V signal.

## Build order

Add one part at a time and test it before adding the next. When something breaks, you then know which part caused it.

1. **ESP32 alone.** Install the Arduino IDE and the "esp32 by Espressif" board package, then pick the board "ESP32 Dev Module". Upload a Wi-Fi test sketch and check that it connects. Use a phone hotspot, because eduroam is hard to use from an ESP32.
2. **Soil sensor.** Print the GPIO34 reading every 2 s. Write down the value in dry air and the value in a glass of water: those two numbers are your calibration. Done 29 Nov 2026: dry ≈ 3090, wet ≈ 900, see [BENCH_TESTS.en.md](BENCH_TESTS.en.md).
3. **Float switch.** Print the GPIO18 state, lift the float by hand and check that the reading changes.
4. **Relay and pump.** Wire the relay and pump, put the pump **in a cup of water**, and switch it on for 2 s from code. Measure how many ml it pumps in 10 s: that is your dose calibration.
5. **Watering logic.** If the soil is dry and the float says there is water: pump for a short dose, wait about 10 minutes, check again. Never run the pump if the float says the tank is empty. Full rules: [WATERING_CONTROL.en.md](WATERING_CONTROL.en.md).
6. **Send data over Wi-Fi.** Only once steps 1–5 work.
7. **Permanent build.** Move from the breadboard to a screw-terminal board or soldered perfboard inside the base unit's electronics bay.

Safety: keep water and electronics apart. The base unit's dividing wall and the cable notch above the water line are for that; don't route wires under the tank. Unplug the charger before changing any wires.

## Team decisions still open

- [x] How data reaches the phone: own app + own backend, ESP32 ↔ self-hosted Mosquitto over MQTT/TLS ([architecture](ARCHITECTURE.en.md)).
- [ ] Who orders the parts, and who builds which step of the build order?
- [ ] Pick the tank container, then measure it (and the sensor) so the CAD can be fitted to it.

[Concept](CONCEPT.en.md) · [Bench tests](BENCH_TESTS.en.md) · [Watering policy](WATERING_CONTROL.en.md) · [3D model](../models/README.md)
