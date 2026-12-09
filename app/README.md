# PlantSignal mobile app

React Native (Expo SDK 58) + TypeScript, Android first. Decisions, scope and order of work: [APP_PLAN](../docs/APP_PLAN.en.md).

**Done (steps 1 and 3–6):** alerts, approving share requests, people with access, pot settings, removing a pot, account, dark mode; adding a pot (QR scan, Wi-Fi over Bluetooth, plant, mode, asking an owner to share), My pots, pot overview with a 2-day chart, live updates, watering modes, *Water now*, statistics; theme (light, dark or like the phone), server address, sign in, register, forgot password (testing only). Bluetooth setup works with a real phone and the ESP32 ([app TEST 1](../docs/APP_BENCH_TESTS.md)).

## Run on a phone

Needs Node.js 22, JDK 17 and the Android SDK. Turn on *USB debugging* on the phone and connect it.

```powershell
npm install
npm run android      # build, install and start; the first build takes about 20 minutes
npm start            # later, when only TypeScript changed (not after adding a native package)
npm run typecheck
```

Expo Go doesn't work, because the app has its own native Bluetooth code. `android/` is generated: change `app.json` or `plugins/` instead, then run `npx expo prebuild --clean -p android`.

Copy `.env.example` to `.env` and set the default server address: the PC's IPv4 address and port. An address saved in the app (link on the sign-in screen) is used instead of it. Windows Firewall must allow Node.js on private networks.

## Add a pot

The code on the sticker must be the one registered on the server with `npm run add-device`. Without a sticker, use *Enter the code by hand* with the device ID and PoP from the Serial Monitor. A running `fake-device` can be added the same way; it skips the Wi-Fi step.

## Files

| Path | |
|---|---|
| `src/app/` | Screens (Expo Router); `(auth)/` is for signed-out users |
| `src/components/` | Shared interface parts and icons |
| `src/lib/` | Server calls, session, Bluetooth setup |
| `src/i18n/en.json` | All texts |
| `src/theme.ts` | Colours |
| `plugins/`, `react-native.config.js` | Fixes for building on Windows |
