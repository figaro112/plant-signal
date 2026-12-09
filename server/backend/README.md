# PlantSignal backend

Node.js 22, Fastify, PostgreSQL, MQTT. First setup, and an example call and response for every endpoint: [SERVER_SETUP](../../docs/SERVER_SETUP.en.md). List of endpoints and the app screens that use them: [ARCHITECTURE](../../docs/ARCHITECTURE.en.md#app--backend-api).

**Not built yet, only prepared:**

| Feature | Where it goes |
|---|---|
| Care assistant | `POST /pots/:id/advice` in `src/routes/pots.js`; answers `503 advice_unavailable` |
| Secure password reset | `passwordResetRoute` in `src/routes/users.js`. The current one is **for testing only** and works only with `INSECURE_PASSWORD_RESET=true`. Replace it with a link sent by e-mail |
| Push notifications | `src/push.js`; already called for every new alert and share answer |
| HTTPS | Caddy in front of the backend, with `TRUST_PROXY=true`. No code change |

## Commands

```powershell
npm run dev                                      # start, restart on every change
npm run add-device -- PLANT_4D43F0 <pairing code>   # allow a base unit to be added in the app
npm run fake-device                              # pretend base unit PLANT_FA0001, pairing code fake0001
npm run fake-device -- 2                         # another one: PLANT_FA0002, fake0002 (up to 99)

docker compose -f ../docker-compose.test.yaml up -d --wait   # throw-away database + broker
npm test
docker compose -f ../docker-compose.test.yaml down
```

The tests never touch the development data.

## Test page

The page (`src/routes/test-page.html`) is a local file, not in Git. With `DEV_ENDPOINTS=true` in `server/.env`, open <http://localhost:3000/test>: a button for every endpoint and a live view of the WebSocket. It works on the **development** database. Keep `npm run fake-device` running in a second terminal (it can run together with the real ESP32). Sign-in, claim and share requests allow 10 tries a minute; after that they answer `429`.

## Requests

Send `Authorization: Bearer <token>` with everything except `/health`, `/auth/register`, `/auth/login` and `/auth/reset-password`. A token lasts 90 days. Errors always look like `{ "error": "tank_low", "message": "Refill the water tank first." }`: use `error` in the code and `message` for people.

| Request | Body |
|---|---|
| `POST /auth/register` | `username`, `email`, `password` (at least 8 characters) → `token`, `user` |
| `POST /auth/login` | `email`, `password` → `token`, `user` |
| `POST /auth/reset-password` | `email`, `newPassword`. Testing only |
| `PUT /me` | `username`, `email` |
| `POST /me/password` | `currentPassword`, `newPassword`. Signs out the other phones |
| `POST /devices/check` | `deviceId`, `pop` → `status` (`free`, `yours`, `owned`), `ready`, `potId` |
| `POST /devices/claim` | `deviceId`, `pop`, `name`, `mode`, optional `species`, `location` |
| `PUT /pots/:id` | Any of `name`, `species`, `location`, `goodRange: {min, max}`, `calibration: {dry, wet}` (raw sensor values) |
| `PUT /pots/:id/config` | `mode`, and any of `auto`, `schedule`, `manual`, `limits`. Sections you leave out keep their values |
| `POST /pots/:id/water` | Optional `ml` (1–300) |
| `POST /devices/:deviceId/share-requests` | `pop`, optional `message` |

Settings sections, with the same limits as the firmware:

```json
{
  "mode": "auto",
  "auto":     { "waterBelow": 35, "doseMl": 35, "maxPerDay": 2 },
  "schedule": { "days": [1, 3, 5], "time": "07:30", "doseMl": 40, "skipIfAbove": 55 },
  "manual":   { "remindBelow": 30 },
  "limits":   { "maxRuntimeS": 20, "settleMin": 30 }
}
```

`skipIfAbove: -1` never skips; `remindBelow: -1` turns the reminder off. `auto.maxPerDay` counts in every mode.

`PUT .../config`, `POST .../water` and `POST .../reset-wifi` answer `202`: sent, **not done yet**. The result comes over the WebSocket.

## WebSocket `/live`

Connect, then send `{ "type": "auth", "token": "..." }` within 10 seconds. The server answers `{ "type": "ready" }`, or closes with code `4401`. After every (re)connect, load `GET /pots` again: messages sent while the app was disconnected are not repeated.

| `type` | Meaning |
|---|---|
| `reading` | New `moisture`, `raw`, `tankOk`, `rssi` |
| `status` | Base unit `online`: true / false |
| `event` | Event from the base unit. After Water now: `watered` or `blocked`, with `cmd` = the `commandId` |
| `config_pending`, `config` | Settings sent · answered by the device (`ok`, `error`) |
| `alert`, `alert_resolved` | New alert · alert closed |
| `share_request` | Your request was `approved`, `declined` or `expired` |
| `pot_changed` | Name, plant type, location, good range or calibration changed |
| `pot_removed` | The pot was deleted, or your access was removed |

## Behaviour worth knowing

- **Offline alert:** after 30 minutes, once per outage.
- **Deleting a pot** deletes its history. The base unit is reset: no watering, no Wi-Fi, waiting for Bluetooth setup. With `fake-device`, press `b` to pretend that the setup was done.
- **Adding a pot** needs a connected base unit, so start `fake-device` first.
- **Moisture** uses an estimated calibration (3090 in air, 900 in water) until the owner sends a better one.
- **`send-config`** bypasses the backend: the app won't know about settings sent with it.
