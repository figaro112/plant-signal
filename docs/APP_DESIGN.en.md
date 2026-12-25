# PlantSignal — mobile app design

**Final design, 7 December 2026.** What the app does, its screens and the rules behind them. It exists as a [clickable HTML prototype](../prototypes/app/index.html) with sample data; the real mobile app is not built yet. The [backend](SERVER_SETUP.en.md) it will use already runs locally.

## What the app does

1. **Pots:** add pots with a name, species and location, each linked to its base unit.
2. **Readings:** soil moisture and tank state, with their time.
3. **Watering:** choose the mode and its settings, *Water now*, see the last and next watering and why a watering was blocked.
4. **Statistics and history** for each pot.
5. **Alerts:** refill the tank, dry soil, device offline, sensor fault.
6. **Care assistant:** send a photo and a question to an external API through the backend.
7. **Account and sharing:** profile, password, sharing a pot with other people.

The base unit has no status LEDs; the clear jar shows the water level. The app is where the user sees its state.

## Screens

![App screens](../assets/app/app-screens-v2.png)

The app is built around **many pots**. The bottom tabs are **Pots · Alerts · Settings**; care, watering and statistics are on each pot's own page.

| # | Screen | Preview | What it shows / does |
|---|---|---|---|
| 01 | My pots | [01-pots.png](../assets/app/v2/01-pots.png) | Summary (pots, needing attention, water used this week) — only the *Need attention* tile is tappable and opens Alerts; a card for each pot (name, moisture bar, mode, tank, online state), *Add a pot* |
| 02 | Pot · overview | [02-pot-overview.png](../assets/app/v2/02-pot-overview.png) | Moisture, tank state from the float switch with a small tank picture, 2-day moisture chart with watering markers, linked base unit, *Ask about this plant* |
| 03 | Pot · watering mode | [03-pot-watering.png](../assets/app/v2/03-pot-watering.png) | A compact tile with next and last watering at the top, then choose **Automatic / Schedule / Manual** as three tiles side by side — the settings panel stays collapsed until you change the mode or tap the selected tile, *Water now*, device-confirmation line at the bottom |
| 04 | Pot · statistics | [04-pot-statistics.png](../assets/app/v2/04-pot-statistics.png) | Week/month: water used, number of waterings, average time between doses, average moisture, ml per day, moisture-and-watering chart, recent events |
| 05 | Alerts | [05-alerts.png](../assets/app/v2/05-alerts.png) | Needs action (share requests with Approve/Decline, tank low, offline, dry soil in manual mode) and recent activity across all pots |
| 06–09 | Add a pot | [scan](../assets/app/v2/06-add-scan.png) · [Wi-Fi](../assets/app/v2/07-add-wifi.png) · [plant](../assets/app/v2/08-add-plant.png) · [mode](../assets/app/v2/09-add-mode.png) | Scan the QR sticker on the electronics cover → the app sends Wi-Fi details over Bluetooth (encrypted with the sticker's pairing code, as in `prototypes/firmware/ble_provisioning_test`) → name, species, location → watering mode; sensor calibration follows |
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

### Checked

All screens and the board were exported without browser errors. Clicked through: changing the watering mode with Apply, Discard and the Manual confirmation, *Water now*, statistics, adding a pot and the change-password form. Nothing was tested on a phone or with the real device.

## Care assistant rules

- The answer is a **suggestion**, not a certain diagnosis. Ask for a clearer photo when needed.
- Advice never runs the pump or changes settings. The user confirms every change.
- If the API is down, the app says so and everything else keeps working. Never show an invented or old answer as a new one.

## Notification rules

- Notify about: refill needed, dry soil (manual mode), device offline, sensor fault, share requests.
- Push can be delayed or switched off, so every alert is also in the **Alerts** tab.
- Say "refill needed", never an amount of water left: the float switch knows only *low* or *not low*.
- A command that failed or is still waiting must not be shown as done.

## Still open

Framework, platform and what the first version leaves out: [APP_PLAN](APP_PLAN.en.md).

- Species catalogue
- Photo/advice API provider, how long photos are kept, cost and usage limits
- Push notifications (FCM / APNs)

## Open the prototype

Double-click `prototypes/app/index.html`; it needs no server. The 3D model of the base unit and its viewer are described in [models/README.md](../models/README.md).

[Architecture](ARCHITECTURE.en.md) · [Watering policy](WATERING_CONTROL.en.md) · [Concept](CONCEPT.en.md)
