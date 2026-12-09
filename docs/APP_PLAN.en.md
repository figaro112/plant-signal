# Mobile app — plan and decisions

**9 December 2026.** Step 1 is done: the app can set up the real ESP32 over Bluetooth ([app TEST 1](APP_BENCH_TESTS.md)). Step 2, removing a pot on the real ESP32, is done ([app TEST 2](APP_BENCH_TESTS.md)). Step 3 is done and checked on the emulator and the phone ([app TEST 3](APP_BENCH_TESTS.md)). Step 4 is done and checked on the emulator; *Water now* also works from the phone with the ESP32 ([app TEST 4](APP_BENCH_TESTS.md)). Step 5 is done and works with the real phone and ESP32 ([app TEST 5](APP_BENCH_TESTS.md)). Step 6 is done and works with the real phone and ESP32 ([app TEST 6](APP_BENCH_TESTS.md)). Step 7, the full test, is in progress: [checklist (app TEST 7)](APP_BENCH_TESTS.md#test-7--full-test-with-the-real-base-unit). The backend and firmware changes below are done. Demo: in about a month (early January 2027). Screens and their rules: [APP_DESIGN](APP_DESIGN.en.md).

## Decisions

| Topic | Decision |
|---|---|
| Framework | React Native (Expo) + TypeScript, in `app/` |
| Platform | Android first (test phone: Android 16). iOS is a future option from the same code |
| Language | English. All texts in one file, `en.json`, so another language can be added later |
| Server | Laptop on the local Wi-Fi. Tailscale Funnel or a cloud server possibly later. The server address is a setting in the app |
| First version | All designed screens, plus sign in, register and forgot password, except the features below |

## Not implemented yet

| Feature | In the first version | Later |
|---|---|---|
| Push notifications | The switches in Settings only show "Not implemented yet" | Firebase; choices saved on the server. The Alerts tab works without it |
| Care assistant | The button only shows "Not implemented yet" | Choose a provider, budget and photo retention |
| **Forgot password** | **Testing only, not secure:** e-mail + new password, no proof of identity | **Must be replaced by a reset link sent by e-mail** |
| Calibration | No screens. Every pot gets dry = 3090 (air) and wet = 900 (water) from the [bench test](HARDWARE_BENCH_TESTS.en.md) | Guided calibration in real soil |
| iOS | Not built or tested | See [iOS later](#ios-later) |

With the estimated calibration, moisture values and good ranges are rough. Keep a real plant in Manual mode until real soil readings are known.

## Backend changes (done)

1. **Check after the scan:** `POST /devices/check` with `deviceId` and `pop` answers `free`, `yours` or `owned`. For a free unit, `ready: true` means it is already connected and the app can skip the Wi-Fi step. It never reveals the owner. Needs sign-in and has the same rate limit as claim.
2. **Default calibration** (3090 / 900) for new pots, and for existing pots without one.
3. **Simple password reset**, only when `INSECURE_PASSWORD_RESET=true` in `server/.env`. Off by default. **Never turn it on on a public server:** anyone who knows an e-mail could take over the account and run the pump. A reset signs out all phones.
4. **Removing a pot** sends a *release* message instead of manual mode (below).
5. **A pot can be added only while its unit is connected** (`409 device_offline` otherwise), and after a removal only once the unit has confirmed the release. Otherwise the old owner, who knows the pairing code, could take a removed unit back without Bluetooth setup. After sending the Wi-Fi details, the app repeats the check every 10 seconds until `ready` is true (the check allows 10 calls a minute), then claims.

## Removing a pot

**Rule: a base unit without an owner never waters, and must be set up over Bluetooth again.**

1. The owner removes the pot. The backend deletes it and publishes a retained *release* message with a new version number in the `config` topic.
2. The base unit stops the pump, confirms the release, and deletes its watering settings and both the current and the remembered Wi-Fi. Without settings the firmware already refuses every watering.
3. It restarts with Bluetooth setup on and stays there until someone sets it up. It does not return to the old Wi-Fi.
4. The old or a new owner scans the sticker, sends the Wi-Fi details and claims the pot.

Special cases:

| Case | Behaviour |
|---|---|
| The unit is offline when its pot is removed | It can't hear the release and **keeps its last watering settings until it reconnects**. The app warns: "This unit is offline. Unplug it to stop watering." The retained message is applied on the next connection |
| It then gets a new Wi-Fi before it has heard the release | If the release is the first settings message after a Bluetooth setup, the unit deletes its watering settings but keeps the new Wi-Fi. Otherwise the new owner would have to do the setup twice |
| The same release arrives again after a new setup | The unit remembers the version of the last release and ignores it |
| Setup was interrupted: Wi-Fi sent, pot not added | The unit is online without an owner and doesn't water. After a new scan the check answers `free` + `ready`, and the app skips the Wi-Fi step |

## Order of work

1. Project setup, theme, sign in; test Bluetooth setup on the Android phone (biggest risk)
2. Test removing a pot on the real ESP32
3. Pots, pot overview, live updates
4. Watering and statistics
5. Adding a pot: scan, check, Wi-Fi, plant, mode
6. Alerts, sharing, settings
7. Full test with the real base unit

Steps 3–6 can be developed with `npm run fake-device`. Bluetooth setup needs the ESP32 with the current firmware and a real phone.

Needed on the PC: Android Studio, Node.js 22, Docker, JDK 17, and the repository in a short path (for example `C:\dev\plant-signal`), because React Native builds on Windows can fail in long paths.

**Bluetooth library:** `@orbital-systems/react-native-esp-idf-provisioning` is still maintained (0.8.0, December 2026) and works with the ESP32 firmware on Android ([app TEST 1](APP_BENCH_TESTS.md)). iOS is not tested.

## Public server later

Mostly deployment; no backend code changes are expected.

| Part | Change |
|---|---|
| Backend | In `.env`: `TRUST_PROXY=true`, `DEV_ENDPOINTS=false`, `INSECURE_PASSWORD_RESET=false` |
| App | Server address |
| Firmware | `secrets.h`: server name, port, `MQTT_USE_TLS 1` and the root certificate; upload again. TLS is not tested yet |
| Tailscale Funnel | Allows only public ports 443, 8443 and 10000, so MQTT would use 8443 instead of 8883. The laptop must stay on |

## iOS later

The screens and logic are shared. iOS still needs its own permission texts, the iOS part of the Bluetooth library, a build on macOS and testing on an iPhone.

- **Free:** build on a GitHub macOS runner, then sign and install from Windows with Sideloadly and a free Apple ID. The app stops opening after 7 days and must be installed again. No push notifications. Not tried yet.
- **Paid ($99 a year):** TestFlight, App Store and push notifications.

[App design](APP_DESIGN.en.md) · [Architecture](ARCHITECTURE.en.md) · [Backend](../server/backend/README.md) · [Firmware](../firmware/plantsignal/README.md)
