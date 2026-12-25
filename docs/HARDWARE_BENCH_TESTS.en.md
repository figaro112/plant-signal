# PlantSignal — hardware bench tests

Each part tested on the breadboard, one at a time, with the ESP32 across two separated boards. Current wiring (one board): [ELECTRONICS.en.md](ELECTRONICS.en.md#breadboard-layout).

| Test | What was tested | Date | Result |
| --- | --- | --- | --- |
| TEST 1 | ESP32: Wi-Fi setup over Bluetooth | 7 Dec 2026 | ✅ Passed |
| TEST 2 | Soil moisture sensor | 29 Nov 2026 | ✅ Passed |
| TEST 3 | Float switch | 29 Nov 2026 | ✅ Passed |
| TEST 4 | Relay and pump | 29 Nov 2026 | ✅ Passed; flow in ml still to measure |

Not tested yet: all parts working together.

Tested with: ESP32-DevKitV1 (30-pin, USB-C), Arduino IDE 2.3.11, board "ESP32 Dev Module", 115200 baud.

## TEST 1 — ESP32 alone: Wi-Fi over BLE provisioning (7 Dec 2026) ✅

No wiring needed (the breadboard stayed connected; the sketch does not drive GPIO26, so keep the pump in water or unplug the relay IN wire). First upload failed earlier because of a charge-only USB cable; with a data cable the board appears as COM3.

Test sketch: [`prototypes/firmware/ble_provisioning_test/ble_provisioning_test.ino`](../prototypes/firmware/ble_provisioning_test/ble_provisioning_test.ino). Arduino IDE: **Tools → Partition Scheme → "Huge APP (3MB No OTA/1MB SPIFFS)"** (Wi-Fi + BLE does not fit the default). Phone app: Espressif **"ESP BLE Provisioning"**. Wi-Fi: phone hotspot "HONOR 200 Lite" (2.4 GHz).

Device: `PLANT_4D43F0`. The ESP32 prints its name, pairing code (PoP) and QR code in the Serial Monitor at boot. Don't write the pairing code into the repository.

| # | Test | Result |
| --- | --- | --- |
| T1 | First boot: BLE advertising, QR code printed | ✅ `Provisioning started`, QR + link printed |
| T2 | Scan QR in the app, pick the hotspot, send the password | ✅ Connected, IP `172.17.220.129`, `Provisioning finished – Bluetooth released` |
| T3 | Signal while online | ✅ RSSI −17 to −58 dBm (phone next to the board) |
| T4 | Reboot (EN) | ✅ Connects straight to the saved Wi-Fi, no BLE |
| T5 | Hotspot off, then on again | ✅ `Disconnected – retrying...`, reconnects by itself |
| T6 | Hold BOOT 3 s | ✅ Credentials cleared, restarts into provisioning |
| T7 | Wrong password, then the right one | ✅ after fix (see below) |

Findings:

- The setup output (device name, PoP, QR) appears only once, right after boot. If Serial Monitor was opened later, press **EN** to see it again.
- Scan the QR code. The app's manual mode ("I don't have a QR code") only lists devices whose names start with `PROV_`, so `PLANT_…` would not appear there.
- **Wrong password bug (fixed):** with the first version, a wrong password left the ESP32 retrying the bad credentials forever. The app could not send new ones (`sta is connecting, cannot set config`, `0x3006`) and then reported "Device not found"; only BOOT 3 s helped. The bad password was also saved to flash, so a power cycle would have kept retrying it with BLE off. Retrying inside the same BLE session clashed with the Wi-Fi library's own reconnect and with the app's own reset request.
- **Fix:** after a failed attempt the sketch stops connecting, waits 3 s (so the app can show the error), clears the credentials and restarts into provisioning. Scan the QR code again and send the right password. Verified: wrong password → restart → right password → connected.
- Also fixed: the QR code is printed only when provisioning really starts, and the extra `WiFi.begin()` before provisioning was removed (it caused `sta is connecting, cannot set config` on a normal boot).
- Once provisioned, the ESP32 retries the saved Wi-Fi forever when it disappears. That is wanted (router restart, short outage), but it means a changed Wi-Fi password can only be fixed with BOOT 3 s in this test sketch. The automatic Bluetooth fallback after 5 minutes offline is now in the [firmware](../firmware/plantsignal/README.md), not yet tested on the board.

## TEST 2 — Soil moisture sensor (29 Nov 2026) ✅

Wiring: VCC → left + (3V3), GND → left −, AOUT → D34 (GPIO34). Cable: two 40 cm M-F jumpers chained per wire, joints taped.

Test sketch: [`prototypes/firmware/soil_sensor_test/soil_sensor_test.ino`](../prototypes/firmware/soil_sensor_test/soil_sensor_test.ino) (raw `analogRead(34)` every 2 s).

| Condition | Raw readings | Average |
| --- | --- | --- |
| In air (dry) | 3023–3152 | **≈ 3090** |
| In water, up to the line on the sensor | 849–946 | **≈ 900** |
| Partly in water | 990–1195 | ≈ 1100 |

**Calibration:** `DRY = 3090`, `WET = 900`. About 2200 steps between dry and wet.

Findings:

- The sensor works. Higher number = drier.
- Noise in air is about ±60 raw (≈ 3 % of the range). Average about 10 readings per measurement.
- Insertion depth changes the reading (half in water ≈ 1100, fully in ≈ 900). In the pot, always insert to the same depth, up to the marked line.
- Values like 1800–2500 appear while the sensor is moved in or out of water, or is still wet. They are transitions, not faults.
- Air and water are only the extremes. The watering threshold must come from real soil: record the value when the soil needs water and right after watering.

Conversion used in code:

```cpp
int percent = constrain(map(raw, 3090, 900, 0, 100), 0, 100);
```

## TEST 3 — Float switch (29 Nov 2026) ✅

Wiring: one wire → D18 (GPIO18), other wire → left − (GND), through a screw terminal. `INPUT_PULLUP`, no resistor.

**Since 18 December 2026** the float switch is on **D27 (GPIO27)** for the [one-breadboard layout](ELECTRONICS.en.md#breadboard-layout); the test sketch uses GPIO27. Read GPIO18 below as GPIO27.

**Re-test on GPIO27, 19 December 2026 ✅:** with the one-board wiring in the box, the float test sketch prints `float: 1 (switch OPEN)` and `float: 0 (switch CLOSED)` alternately as the float is moved up and down.

Test sketch: [`prototypes/firmware/float_switch_test/float_switch_test.ino`](../prototypes/firmware/float_switch_test/float_switch_test.ino) (prints only when the state changes).

Result: **works.** The reading changes when the float is moved up and down by hand.

Findings:

- The switch has exactly two states: closed (GPIO18 reads `0` / LOW) and open (`1` / HIGH). It is a reed switch, operated by a magnet in the float. It says only "water above or below this point", not how much water there is.
- Which state means "tank empty" depends on which way the float sits on its stem. It is set by the mounting, not the wiring: record which reading appears with the float **down** (empty), and use that in the code. Flipping the float on its stem swaps the two states.
- Measured with the float hanging as in the tank (cable at the top): **float down (tank empty) = `0` (LOW, switch closed)**, **float up (water present) = `1` (HIGH, switch open)**.
- In code: `bool tankHasWater = digitalRead(18) == HIGH;`
- Watch out: if the float wire breaks or falls out of the terminal, the pull-up makes the pin read `1` = "water present". That failure would allow pumping, so check the float wiring when assembling the final build. Flipping the float on its stem makes a broken wire read as "empty" instead (safer); if you flip it, swap the two values above.
- In the watering logic, treat the "empty" state (and any unexpected reading) as **do not pump**.

## TEST 4 — Relay and pump (29 Nov 2026) ✅

Wiring (right board, 5 V side): VIN → right +, GND → right −, 470 µF capacitor across the right rails (long leg +). Relay DC+ → right +, DC− → right −, IN → D26 (GPIO26), jumper on H. Relay COM → right +, NO → pump red (screw terminal, row 20). Pump black (row 21) → right −. 1N4148 across the pump: black band on pump red.

Test sketch: [`prototypes/firmware/relay_pump_test/relay_pump_test.ino`](../prototypes/firmware/relay_pump_test/relay_pump_test.ino) (`p` = 2 s, `t` = 10 s).

Notes from wiring: the 470 µF capacitor's legs are longer than the breadboard needs. Bend them so the tips line up with the rail holes, or trim them, keeping the + leg longer (the stripe on the body marks −). The diode can go from row 20 to row 21 or from row 20 to the − rail: both are the pump's − side.

Result: **works.** The relay switches from GPIO26 (3.3 V signal, jumper on H) and the pump runs from 5 V USB through VIN, for 2 s on `p` and 10 s on `t`, and stops on its own.

Findings:

- The pump was always fully under water before starting. Unplug USB first, then take it out of the water.
- The flow is weak, as expected:
  - The pump is rated 120 L/h (≈ 33 ml/s) only with no hose and no height to lift. The hose and every centimetre of lift reduce that.
  - It runs at about 4.7 V on VIN (USB 5 V minus the board's diode), the low end of its 3–5 V range.
  - For watering a pot this is fine: a small, slow dose is what the watering policy wants.
- No brownout: the ESP32 did not restart when the pump started (no second `ready` in the Serial Monitor). USB power through VIN with the 470 µF capacitor is enough; no separate pump supply needed.
- _To record:_ flow in ml per 10 s (pump in the cup, hose into a measuring glass, same height difference as in the final build).
