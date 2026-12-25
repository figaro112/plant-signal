# PlantSignal — electronics, wiring and shopping list

**Design 05, 15 December 2026.** This is the build plan for the December prototype. **8 December 2026:** the electronics are delivered, and each part works on the breadboard, tested one at a time ([bench tests](HARDWARE_BENCH_TESTS.en.md)). **15 December 2026:** the printed base unit was replaced by a printed ring on a bought jar (design 05); the parts for sealing and assembling it are added below. **18–19 December 2026:** the wiring uses one breadboard instead of two, and the float switch moved from GPIO18 to GPIO27; the layout below is as built ([layout](#breadboard-layout)).

## How it fits together

```text
soil-moisture sensor ──► GPIO34 ┐
float switch (tank) ───► GPIO27 ├─ ESP32 DevKit ── Wi-Fi ──► readings / app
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
| Breadboard, 750 pins (3 power rails) | Connects everything. One 30-row half and one rail strip are used; the ESP32 has one pin row in column f ([layout](#breadboard-layout)) | 1641968420 | 1 |
| DuPont cable M-M, 40 pcs, 10 cm | Breadboard links and relay screw terminals | 1487594166 | 1 |
| DuPont cable M-F, 40 pcs, 40 cm | Cable to the soil sensor: two chained per wire, about 80 cm | 1641887081 | 1 |
| Capacitor 470 µF 50 V | Between 5 V and GND; smooths the pump's start-up current. 2 spares | 1565183989 | 3 |
| Screw terminal 2 pins, 2.54 mm | Plugs into the breadboard; clamps the pump wires and the float-switch wires. 2 spares | 1528360667 | 4 |
| Diode 1N4148 | Across the pump, black band to pump red; absorbs the spike when it stops. 2 spares | 1557995696 | 3 |
| Phone repair kit, 11 pcs | Small flat and cross screwdrivers for the screw terminals and relay | 1564736338 | 1 |

### New parts for design 05 (second order, about €2.50)

Also from Drotik, checked 15 December 2026. They seal the cable entries and hold the two printed parts together; see [3D-printed parts](#3d-printed-parts).

| Part | What it does | Code | Qty |
| --- | --- | --- | --- |
| [PG7 cable gland, 3–6.5 mm, IP68](https://www.drotik-elektro.sk/arduino-platforma/121741-pg7-kablova-vodotesna-priechodka-3-6-5-mm-siva.html) | Pump cable and float cable from the jar into the electronics box, plus one spare for a future sensor. Comes with a nut and seal | 1641883852 | 3 |
| [PG9 cable gland, 4–8 mm, IP68](https://www.drotik-elektro.sk/arduino-platforma/1316-pg9-kablova-vodotesna-priechodka-4-8-mm-siva.html) | Soil-sensor cable out of the box; the larger opening lets the DuPont plugs through before it is tightened | 1465333481 | 1 |
| [Heat-shrink tube 4 mm, 1 m](https://www.drotik-elektro.sk/arduino-platforma/7588-zmrstovacia-buzirka-4-mm-1-meter.html) | Turns the pump's two loose wires and the sensor wires into one round cable where it sits in a gland. Put a little silicone between the wires before shrinking, because this tube has no glue inside | 1557996190 | 1 |
| [Nylon screw M3 × 10 mm](https://www.drotik-elektro.sk/arduino-platforma/1058-plastova-skrutka-m3-x-10-mm.html) | Holds the upper cover on the lower ring. Nylon does not rust next to water; hand-tight only | 1434562166 | 6 (2 spare) |
| [Brass nut M3](https://www.drotik-elektro.sk/arduino-platforma/176341-mosadzna-matica-m3.html) | Slides into the slots in the lower ring; the screws thread into it | 1711629912 | 6 (2 spare) |

**Not from the shop:** a USB-C data cable (a charge-only cable can't upload code), a 5 V phone charger (at least 1 A), electrical tape for the joints in the sensor cable, Velcro ties or spiral wrap to run the hose and sensor cable together, and a needle or thin nail for the ~1 mm anti-siphon hole in the hose. For design 05 also:

- **the jar:** storage jar with an acacia wooden lid, 0.85 L, 10 × 10 × 13.5 cm (household shop). Measure it before printing;
- **self-adhesive silicone window seal strip,** about 9 mm wide (hardware store, e.g. Hornbach or OBI). It goes around the lower ring's plug and seals it in the jar mouth;
- **optional:** a right-angle USB-C cable, which needs less room under the ESP32.

Drotik ships from the Czech Republic; the checkout shows the expected delivery date.

## 3D-printed parts

Three printed parts (design 05): about **230–260 g of PETG**. That is roughly **11–15 h with a 0.4 mm nozzle (about €45–55 at SmartLab Bratislava)** or **5–7 h with a 0.6 mm nozzle and 0.3 mm layers (about €25–30)**, at €4 per 100 g plus €3 per printer hour. Design 04 needed about 440 g, 13–21 h and €55–80. Print time costs more than plastic, so faster settings save the most.

![Design 05 jar unit](../assets/product/jar-unit.png)

| Part | What it does | Size (mm) | Plastic, solid upper bound |
| --- | --- | --- | --- |
| Lower ring | Plugs into the jar mouth, holds the wooden lid, lets the hose and cables out under the lid, carries the float arm, the glands and the electronics box (floor, four walls, USB notch) | 160 × 119 × 148 | ~280 g |
| Upper cover | Flat plate: frame around the wooden lid and top of the electronics box, 5 mm skirt; 4 screws | 164 × 116 × 8 | ~35 g |
| Sensor cap | Slides over the soil sensor's electronics above its marked line, lets the cable out at the top and holds the hose end 42 mm from the sensor | 62 × 14 × 38 | ~11 g |

Plastic weights are solid-volume upper bounds from [`models/mesh-report.json`](../models/mesh-report.json) (PETG ≈ 1.27 g/cm³); the thick ring is mostly infill when sliced, so the real weight is lower. Slicing the STL files gives the exact numbers. All parts print upside down without supports, except a small one under the float tab; use *thick bridges* for the box floor. Print the sensor cap or a thin test slice of the ring first to check the fit in the jar mouth.

![Jar unit opened](../assets/product/jar-unit-opened.png)

**What goes where.** The pump lies on the jar floor. The float switch screws into the tab of the float arm, so it cannot swing into the pump; set the tab just above the pump's water inlet. The hose leaves through a snug hole at the front of the ring, next to the box. The pump and float cables go through two PG7 glands into the box and hang in a drip loop before they reach the breadboard. The soil-sensor cable leaves the box through a PG9 gland right next to the hose, and both run to the pot together. The ESP32 stands with its USB port down, about 15 mm or more above the box floor; the USB cable leaves through the notch at the bottom of the box's outer wall.

**Assembly.** Stick the seal strip around the lower ring's plug, wire and test everything, slide the brass nuts into their slots, press the ring into the jar mouth, then put the cover on and tighten the four screws by hand. To refill, lift only the wooden lid. Lift the unit by the jar, not by the box.

**Check before printing:** the inside of the box is about 42 × 96 × 140 mm (width × depth × height). Lay out the electronics in that space, with the USB cable plugged in: the [layout planned for the printed box](#layout-planned-for-the-printed-box) plus the relay; if they do not fit, increase `box_w` in `build_model.py`.

These sizes fit a **placeholder jar taken from its label (10 × 10 × 13.5 cm, 0.85 L)** and a typical capacitive sensor v2.0. Measure the real jar, its wooden lid and the sensor; all sizes are set in one place (`JAR`, `PARAMS` and `SENSOR` in [`models/build_model.py`](../models/build_model.py)) and the parts are rebuilt from there. See [models/README.md](../models/README.md).

![Sensor cap on a pot](../assets/product/sensor-cap-on-pot.png)

## How the cables connect

Every module has the same three kinds of pins: **power** (VCC, + or 3V3/5V), **ground** (GND or −) and **signal** (S, OUT, IN or AO). **All grounds must be connected together.** This common ground is the most frequent beginner mistake.

### Breadboard layout

![Breadboard layout](../assets/electronics/breadboard.png)

**As built, 19 December 2026: one breadboard.** Two separated boards did not fit in the electronics box, so the build uses **one 30-row board and one rail strip** from the 750-pin breadboard. The drawing is made by [`tools/draw_breadboard.py`](../tools/draw_breadboard.py).

- The ESP32 has two rows of pins, called **side A** and **side B** below. **Side A's pins are in column f, rows 16–30**: VIN in row 16, the USB end toward row 1. The ESP32's body lies over a–e, and side B hangs just past the board's left edge. Holes g–j next to each side-A pin are free for jumpers.
- The USB-C plug and cable lie over rows 1–11 of a–e, so those holes stay empty. Moving the ESP32 down to rows 16–30 is what made the plugged-in cable fit in the box.
- Side A has everything the build needs: VIN, GND, D26 (relay), D27 (float switch) and D34 (soil sensor). Side B is used only for **3V3 and GND for the soil sensor**, through female DuPont plugs pushed straight onto those pins. Tape over side B's other bare pins.
- **The rail strip, on the right, carries 5 V from VIN (+, red line) and GND (−, blue line)** for the relay and the pump. **There is no 3.3 V rail.** Never connect 3V3 to the + rail.
- The ESP32's two GND pins are the same ground inside the board, so the sensor's 3.3 V side and the 5 V side share one ground.

| From | Pin on the part | To | Note |
| --- | --- | --- | --- |
| ESP32 side A | VIN (row 16) | g16 → rail + (red jumper) | 5 V from USB |
| ESP32 side A | GND (row 17) | g17 → rail − (brown jumper) | |
| Capacitor 470 µF | across the rails | row 30, long leg to +, striped side to − | Hangs off the end of the rail strip; smooths the pump's start-up current |
| Float switch | wire 1 / wire 2 | screw terminal, rows 5 / 6 (f–j side) | g21 (D27, GPIO27) → row 5 (green jumper); row 6 → rail − (white jumper). `INPUT_PULLUP` in code, no resistor |
| Relay module | DC+ / DC− | rail + (purple) / rail − (grey), row 1 | M-M jumpers clamped in the relay's input screw terminal; the relay sits off the board |
| Relay module | IN | g22 (D26, GPIO26), blue jumper | Jumper on H: GPIO26 HIGH = relay on = pump on |
| Relay module | COM (middle output terminal) | rail + (orange) | |
| Relay module | NO | row 11 (blue) | Pump is off when the relay is off. **NC stays empty** |
| Pump | red (+) / black (−) | row 11 / rail − | Through a red-black extension cable; joints above the water line |
| Diode 1N4148 | across the pump | black band in row 11 (pump red), other leg in rail − | Absorbs the spike when the pump stops |
| Soil moisture sensor (not connected yet) | VCC / GND | side B 3V3 / side B GND, female plug straight on the pin | Not 5 V |
| Soil moisture sensor (not connected yet) | AOUT | row 27 (D34, GPIO34), g–j side | Must be an ADC1 pin (32–39); ADC2 pins stop working when Wi-Fi is on. A short M-M jumper turns the sensor cable's female end into a plug |

**First power-on with this wiring:** unplug the pump at the board and plug in USB (nothing gets warm, relay LED off); run the float test sketch and move the float (0 ↔ 1); then connect the pump, put it in water and run the relay test (`p` = 2 s): water flows and the ESP32 does not restart.

### Layout planned for the printed box

![One-board layout for the printed box](../assets/electronics/breadboard-print-plan.png)

Planned 18 December 2026 for the [printed electronics box](#3d-printed-parts), to keep the box as small as possible. It uses the same parts, pins and firmware (float switch on GPIO27) as the as-built layout above; only the positions on the board differ. The drawing is made by [`tools/draw_breadboard_print.py`](../tools/draw_breadboard_print.py).

- **Side A's pins in column a, rows 1–15**, VIN in row 1 at the USB end. The ESP32's body and side B hang past the board's left edge, so b–e and the whole f–j half stay free. That leaves more room for parts, but the ESP32 sticks out further than in the as-built layout.
- The USB-C plug sticks out past the end of the board (row 1). In the printed box the ESP32 stands USB down, and the cable leaves through the notch at the bottom of the box's outer wall, so leave room for the plug below the board. A right-angle USB-C cable needs less.
- The rail strip, the 3V3 connection to the sensor and the shared ground work as in the as-built layout.

| From | Pin on the part | To | Note |
| --- | --- | --- | --- |
| ESP32 side A | VIN (row 1) | e1 → rail + | 5 V from USB |
| ESP32 side A | GND (row 2) | e2 → rail − | |
| Capacitor 470 µF | across the rails | long leg to +, striped side to − | Near rows 1–5 |
| Soil moisture sensor | VCC / GND | ESP32 side B 3V3 / GND, female plug straight on the pin | Not 5 V |
| Soil moisture sensor | AOUT | c12 (row 12 = D34, GPIO34) | ADC1 pin; a short M-M jumper turns the sensor cable's female end into a plug |
| Float switch | wire 1 / wire 2 | screw terminal in c20 / c21 | Jumper d6 (D27) → d20; jumper e21 → rail − |
| Relay module | DC+ / DC− | rail + / rail − | |
| Relay module | IN | c7 (row 7 = D26, GPIO26) | Jumper on H |
| Relay module | COM | rail + | |
| Relay module | NO | j25 | NC stays empty |
| Pump | red (+) / black (−) | screw terminal in h25 / h26 | Jumper j26 → rail − |
| Diode 1N4148 | across the pump | f25 (black band, pump red) to f26 | |

In Arduino code (both one-board layouts), use the GPIO numbers: `34` for the soil sensor, `27` for the float switch, `26` for the relay (pump). The float switch was on D18 (side B) in the bench tests; it moved to D27 so that side B needs no breadboard. D27 is an ADC2 pin, but the float switch is read as a plain digital input, which works with Wi-Fi on.

Keep **GPIO 0, 2, 5, 12 and 15** free. They decide how the chip boots, and a part on them can stop it from starting.

**Power.** Plug the USB charger into the ESP32. Its **VIN** pin then carries the 5 V from USB, which is enough for this small pump and the relay coil. The pump draws 100–200 mA, up to 1 A for a moment at start-up. If the ESP32 restarts every time the pump starts, give the pump its own USB charger through a USB breakout board into the relay's COM, and keep the grounds connected.

**Never** connect the pump straight to an ESP32 pin. The pin can't supply that current and can damage the board; that is what the relay is for. The relay switches reliably from the ESP32's 3.3 V signal ([TEST 4](HARDWARE_BENCH_TESTS.en.md)).

## Build order

Add one part at a time and test it before adding the next. When something breaks, you then know which part caused it.

1. ✅ **ESP32 alone.** Install the Arduino IDE and the "esp32 by Espressif" board package, then pick the board "ESP32 Dev Module". Upload a Wi-Fi test sketch and check that it connects. Use a phone hotspot, because eduroam is hard to use from an ESP32.
2. ✅ **Soil sensor.** Print the GPIO34 reading every 2 s. Write down the value in dry air and the value in a glass of water: those two numbers are your calibration. Done 29 Nov 2026: dry ≈ 3090, wet ≈ 900, see [HARDWARE_BENCH_TESTS.en.md](HARDWARE_BENCH_TESTS.en.md).
3. ✅ **Float switch.** Print the GPIO27 state (GPIO18 in the bench test), lift the float by hand and check that the reading changes.
4. ✅ **Relay and pump.** Wire the relay and pump, put the pump **in a cup of water**, and switch it on for 2 s from code. Measure how many ml it pumps in 10 s: that is your dose calibration (**still to measure**).
5. **Watering logic** (in progress)**.** If the soil is dry and the float says there is water: pump for a short dose, wait about 10 minutes, check again. Never run the pump if the float says the tank is empty. Full rules: [WATERING_CONTROL.en.md](WATERING_CONTROL.en.md).
6. **Send data over Wi-Fi** (in progress)**.** The [firmware](../firmware/plantsignal/README.md) and [server](SERVER_SETUP.en.md) are written; not yet tested together with the real parts.
7. **Permanent build.** Mount the breadboard (or later a screw-terminal board) on the box wall facing the jar, put the cables through the glands, and close the cover.

Safety: keep water and electronics apart. The water stays sealed in the jar, cables reach the electronics only through glands above the water line, and the box does not touch the jar; don't route wires under the jar. Unplug the charger before changing any wires.

[Concept](CONCEPT.en.md) · [Bench tests](HARDWARE_BENCH_TESTS.en.md) · [Watering policy](WATERING_CONTROL.en.md) · [3D model](../models/README.md)
