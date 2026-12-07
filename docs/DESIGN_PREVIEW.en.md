# PlantSignal — physical design 04 and app design 01

**26 November 2026.** The product is a compact printed base unit that stands next to any plant pot: matte ivory shell, forest-green bottom band, sage refill lid and a passive water-level window at the front. A bought tank, the pump and a float switch sit on one side; the electronics sit behind a dividing wall on the other. Only the hose and the soil-sensor cable go to the pot, where a printed sensor cap holds the hose end beside the sensor. There are no product status LEDs.

![Design 04 base unit](../assets/product/base-unit.png)

| View | Image |
|---|---|
| Base unit, closed | [base-unit.png](../assets/product/base-unit.png) |
| Opened: refill lid, cover with float hanger, shell with tank and electronics bay | [base-unit-opened.png](../assets/product/base-unit-opened.png) |
| Sensor cap in a pot, with hose and cable | [sensor-cap-on-pot.png](../assets/product/sensor-cap-on-pot.png) |

All three images are browser renders of the actual GLB files produced by [`models/build_model.py`](../models/build_model.py). Tank, water, pump, float, breadboard, ESP32, relay, pot, soil, sensor, hose and cable are reference objects, not measured parts. [Model guide](../models/README.md) · [Electronics and parts](ELECTRONICS.en.md).

## App design 02 — multiple pots (30 November 2026, final update 7 December 2026)

![App design 02](../assets/app/app-screens-v2.png)

Design 02 keeps the visual style of design 01 (ivory and forest green, the plant illustration, the cards) but changes the structure from one plant to **many pots**. The bottom tabs are now **Pots · Alerts · Settings**. Care, watering and statistics have moved into each pot's own page.

| # | Screen | Preview | What it shows / does |
|---|---|---|---|
| 01 | My pots | [01-pots.png](../assets/app/v2/01-pots.png) | Summary (pots, needing attention, water used this week) — only the *Need attention* tile is tappable and opens Alerts; a card for each pot (name, moisture bar, mode, tank, online state), *Add a pot* |
| 02 | Pot · overview | [02-pot-overview.png](../assets/app/v2/02-pot-overview.png) | Moisture, tank state from the float switch with a small tank picture, 2-day moisture chart with watering markers, linked base unit, *Ask about this plant* |
| 03 | Pot · watering mode | [03-pot-watering.png](../assets/app/v2/03-pot-watering.png) | A compact tile with next and last watering at the top, then choose **Automatic / Schedule / Manual** as three tiles side by side — the settings panel stays collapsed until you change the mode or tap the selected tile, *Water now*, device-confirmation line at the bottom |
| 04 | Pot · statistics | [04-pot-statistics.png](../assets/app/v2/04-pot-statistics.png) | Week/month: water used, number of waterings, average time between doses, average moisture, ml per day/week, moisture-and-watering chart, recent events |
| 05 | Alerts | [05-alerts.png](../assets/app/v2/05-alerts.png) | Needs action (share requests with Approve/Decline, tank low, offline, dry soil in manual mode) and recent activity across all pots |
| 06–09 | Add a pot | [scan](../assets/app/v2/06-add-scan.png) · [Wi-Fi](../assets/app/v2/07-add-wifi.png) · [plant](../assets/app/v2/08-add-plant.png) · [mode](../assets/app/v2/09-add-mode.png) | Scan the QR sticker under the refill lid → the app sends Wi-Fi details over Bluetooth (encrypted with the sticker's pairing code, as in `prototypes/firmware/ble_provisioning_test`) → name, species, location → watering mode; sensor calibration follows |
| 17–18 | Add a pot · already owned | [17](../assets/app/v2/17-add-already-owned.png) · [18](../assets/app/v2/18-request-sent.png) | The scanned unit belongs to another account: **Cancel** or **Send request to owner** (optional message); then *Request sent*, waiting for the owner, expires in 7 days, can be cancelled |
| 19 | Pot settings · people with access | [19](../assets/app/v2/19-people-with-access.png) | The owner (one per pot) and people the pot is shared with; the owner can remove access |
| 10 | Care assistant | [10-care.png](../assets/app/v2/10-care.png) | Photo + question for the selected pot, with species, moisture and mode as context |
| 15–16 | Unsaved changes · confirm Manual | [15](../assets/app/v2/15-unsaved-changes.png) · [16](../assets/app/v2/16-confirm-manual.png) | Staged changes with Apply/Discard; confirmation before automatic watering is switched off |
| 11 | Settings | [light](../assets/app/v2/11-settings.png) · [dark](../assets/app/v2/12-settings-dark.png) | **Dark mode** switch (remembered in the browser), notification types, list of base units with *Delete* (asks for confirmation; unpairs and resets the unit and removes its pot) |
| 20 | Settings · User | [20-user.png](../assets/app/v2/20-user.png) | Username and e-mail (*Save profile*), *Change password* (current, new, repeat · at least 8 characters), *Sign out* |
| — | Dark mode examples | [pots](../assets/app/v2/13-pots-dark.png) · [statistics](../assets/app/v2/14-pot-statistics-dark.png) | Every screen has a dark variant; add `&theme=dark` to a screen link to preview it without changing the saved choice |

Pot settings (rename, species, location, recalibrate, change Wi-Fi, remove) are also clickable in the prototype. Wi-Fi names, the account name and device IDs are invented sample values.

### Watering modes

| Mode | What the device does | Settings in the app |
|---|---|---|
| Automatic | Gives one dose when the relative moisture index drops below the watering point, then waits before reading again | Watering point (Dry ↔ Wet slider showing the plant's good range), dose (ml), maximum doses per day |
| Schedule | Gives a dose on chosen days at a set time; can skip when moisture is above a set limit | Days, time, dose, *skip if wet* + moisture limit |
| Manual | Never waters on its own; the user taps *Water now*; optional reminder when the soil drops below the plant's good range | Dry reminder on/off |

*Water now* is available in every mode, but it is disabled when the tank is low, the device is offline or the sensor is not calibrated. In every mode the device keeps its own limits (low water, dose, daily maximum). Changes to the mode and its settings are only **staged** until the user taps **Apply** in the *Unsaved changes* bar (or *Discard*). Switching to Manual asks for confirmation first, because it stops automatic watering. After *Apply*, the setting shows as *Sending to the device…* until the device confirms it. For an offline device it is saved and applied when the device reconnects.

### UX changes after review (30 November 2026)

| Problem | Change |
|---|---|
| A single tap changed the device's watering immediately | Changes are staged with an *Unsaved changes · Discard · Apply* bar; switching to Manual needs confirmation ([15](../assets/app/v2/15-unsaved-changes.png), [16](../assets/app/v2/16-confirm-manual.png)) |
| The user could not see when the next watering will happen | *Next watering* on every pot card, on the Overview tab and on the Watering tab (schedule: next day and time; automatic: estimate from the recent drying rate; paused/unknown when the tank is low or the device is offline). The Watering tab shows the result of unsaved changes before they are applied |
| "35 / 100" meant nothing | Each plant type has a sample **good range** (e.g. Monstera 30–55, basil 45–70). Moisture is shown as a word (Dry / Good / Moist …) plus a bar with the range shaded and a marker; charts shade the good range; the automatic watering point is a slider with the range shaded. The ranges are illustrative and must be calibrated for the real sensor and pot |
| Text too small, low contrast | Minimum text size 11 px (most secondary text 12–13 px); light-mode text colours are darkened to at least 4.5:1 contrast against the tinted cards |
| Small touch targets | Steppers, day buttons, tabs, Week/Month, switches and back buttons are at least about 40–44 px |

### What the statistics can and cannot show

Water amounts are **estimates** (dose × calibrated pump flow). The float switch only knows *enough water / low*, so the app shows low-water events and blocked waterings, but **not** a refill history or the remaining volume in the tank. The tank is refilled by hand and the device only notices that the float switch went back up.

### Files

[`prototypes/app/index.html`](../prototypes/app/index.html) (prototype) and [`board.html`](../prototypes/app/board.html) (overview board). Single screens: `index.html?screen=<pots|pot|add|alerts|settings|user|care|edit>&pot=<monstera|basil|pothos>&tab=<overview|watering|stats>&period=<week|month>&step=<1-4>&theme=<dark>&export=1`. The sample data comes from a small 28-day simulation inside the page, so readings, events and statistics agree with each other. Illustrations: [sample-plant.svg](../assets/app/sample-plant.svg), [plant-basil.svg](../assets/app/plant-basil.svg), [plant-pothos.svg](../assets/app/plant-pothos.svg). Exports were made at 390 × 844 (2×), with the board at 1.5×.

### Verification performed (design 02)

- All exported screens and the board rendered in headless Chrome without console errors.
- Tested: staging a mode change and discarding it; slider updates the next-watering preview; Apply shows *Sending…* then confirmed; switching to Manual opens the confirmation, and *Keep current mode* leaves the mode unchanged. A script listed the interactive elements smaller than 40 px; the controls it found were enlarged.
- Clicked through: pot card → watering tab → switch to schedule (simulated confirmation) → toggle a day → *Water now* → statistics week/month → add-a-pot flow (scan → Wi-Fi → plant → mode → new pot appears with an empty-statistics state).
- 7 December 2026: screens 02, 03, 11, 12, 15, 16 and the board were re-exported and screen 20 added, without console errors. Checked that the watering-mode panel opens only on a mode change or a tap on the selected tile and no longer replays its animation when settings inside it change; the skip-above moisture limit updates the next-watering tile; the change-password form rejects short or mismatched passwords.

## App design 01 — first single-plant screens (26 November 2026)

![Four first screen designs](../assets/app/app-screens-v1.png)

Superseded by design 02; only the combined image above is kept. The single screen PNGs and the single-plant prototype are in Git history (commit `b9cb5dd`).

## Interactive 3D model

Open the [model viewer](../prototypes/model/index.html) to rotate the actual GLB files and switch between the closed base unit, the opened base unit with reference parts, and the sensor cap in a pot. Each view has a download link for its GLB.

## Run locally

Both prototypes open directly from disk: double-click `prototypes/app/index.html` or `prototypes/model/index.html`. The 3D viewer needs a browser with WebGL.

The viewer is a single bundled script (`prototypes/model/viewer.js`, built from `viewer.src.js` and the Three.js files under `prototypes/vendor/`, MIT license) plus `models-data.js`, which `models/build_model.py` regenerates with the GLB files embedded. No CDN or server is needed. After editing `viewer.src.js`, rebuild the bundle from the repository root:

```sh
npx esbuild prototypes/model/viewer.src.js --bundle --minify --format=iife --alias:three=./prototypes/vendor/three.module.js --outfile=prototypes/model/viewer.js
```

Serving the repository over HTTP (`python -m http.server 8765`) also works.

## Verification performed

- `models/build_model.py` ran cleanly and its STL output was byte-identical to the committed STL files; every part is a closed, positive-volume single solid.
- All three viewer modes loaded and rendered without browser errors, both opened directly from disk (`file://`) and over HTTP.
- Five 390 × 844 screen designs rendered without browser errors after the illustration change.
- Earlier checks of app navigation, profile edits, species selection, the watering toggle, refill/advice feedback and the 320 px layout still apply; that logic was not changed.

These checks cover design assets and the local prototypes. Physical fit, printing, water containment, sensors, pump control and mobile/backend integration remain untested.
