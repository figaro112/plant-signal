# Server — startup guide, MQTT topics and API examples

**Updated 8 December 2026.** How to run the server on your PC, and what every MQTT message and API call looks like. The code is in [`server/`](../server/backend/README.md); the design behind it is in [ARCHITECTURE.en.md](ARCHITECTURE.en.md).

| Service | What it is | Address on your PC |
|---|---|---|
| `postgres` | PostgreSQL 17 database | `localhost:5432` |
| `mosquitto` | MQTT broker | port `1883`, open to your network for the ESP32 |
| `backend` | Node.js 22 + Fastify: HTTP API, WebSocket, MQTT client | <http://localhost:3000> |

**Contents:** [Startup guide](#startup-guide) · [Connect the ESP32](#connect-the-esp32) · [MQTT topics](#mqtt-topics) · [HTTP API](#http-api) · [WebSocket](#websocket-live) · [Everyday commands](#everyday-commands) · [Troubleshooting](#troubleshooting)

---

## Startup guide

### First time

Commands are for PowerShell.

**1. Install** [Docker Desktop](https://www.docker.com/products/docker-desktop/) (WSL 2 backend) and [Node.js 22](https://nodejs.org/). PostgreSQL and Mosquitto run in Docker; don't install them.

**2. Create your secrets file.** Change every password, and use letters and digits only. The password inside `DATABASE_URL` must be the same as `DB_PASSWORD`. Set `DEV_DEVICE_ID` to your base unit's ID, e.g. `PLANT_4D43F0`.

```powershell
cd server
copy .env.example .env
notepad .env
```

**3. Create the MQTT users** (in `server/`, with the passwords from `.env`). `-c` creates a new file, so use it only for the first user:

```powershell
docker compose run --rm --no-deps mosquitto mosquitto_passwd -c -b /mosquitto/config/passwd backend <MQTT_BACKEND_PASSWORD>
docker compose run --rm --no-deps mosquitto mosquitto_passwd -b /mosquitto/config/passwd <DEV_DEVICE_ID> <DEV_DEVICE_PASSWORD>
docker compose run --rm --no-deps --entrypoint chmod mosquitto 0644 /mosquitto/config/passwd
```

Run the last line again after every `mosquitto_passwd` command, otherwise Mosquitto can't read the file. A warning about "world readable permissions" is fine in development.

**4. Start the database and broker:**

```powershell
docker compose up -d
docker compose ps        # both running, postgres "healthy"
```

**5. Install the backend and register the base unit.** The ESP32 prints its pairing code (`PoP`) in the Serial Monitor at boot. Use exactly that code, or adding the pot in the app fails. Without an ESP32, skip `add-device`: the pretend base unit registers itself.

```powershell
cd backend
npm install
npm run add-device -- <DEV_DEVICE_ID> <pairing code>
```

**6. Start the backend.** It creates the database tables by itself.

```powershell
npm run dev              # "MQTT connected", "HTTP on http://localhost:3000"
```

**7. Check it.** <http://localhost:3000/health> must show `{"ok":true,"mqtt":true}`. Then start a pretend base unit in a second terminal in `server\backend`:

```powershell
npm run fake-device
```

It is `PLANT_FA0001` with the pairing code `fake0001`. For more devices, open more terminals: `npm run fake-device -- 2` is `PLANT_FA0002` with `fake0002`, and so on.

<http://localhost:3000/devices> now shows the device with `"online": true`.

### Every other time

```powershell
cd server
docker compose up -d
cd backend
npm run dev
```

### Everything in Docker

Stop `npm run dev` first: two backends keep disconnecting each other. Then, in `server/`:

```powershell
docker compose --profile full up -d --build
```

---

## Connect the ESP32

1. Put the PC and the ESP32 on the **same Wi-Fi** (phone hotspot or home router). Some hotspots block devices from seeing each other; then use a router.
2. Find the PC's address with `ipconfig` → *IPv4 Address*. It can change when you reconnect.
3. Allow port 1883 in the Windows Firewall, in PowerShell **as administrator**. Remove the rule when you no longer need it.
   ```powershell
   New-NetFirewallRule -DisplayName "PlantSignal MQTT dev" -Direction Inbound -Protocol TCP -LocalPort 1883 -Action Allow -Profile Any
   ```
4. Put that address and the device's MQTT password into `firmware/plantsignal/secrets.h`, then upload: [firmware README](../firmware/plantsignal/README.md#setup-arduino-ide).

`fake-device` can keep running: it has its own device ID.

---

## MQTT topics

Every topic starts with `plantsignal/<deviceId>/`. All messages go through Mosquitto. The mobile app never uses MQTT.

| Topic | Who publishes | Who reads | When | QoS | Retained |
|---|---|---|---|---|---|
| `telemetry` | **ESP32** | **Backend** | Every 5 minutes | 0 | no |
| `event` | **ESP32** | **Backend** | When something happens | 1 | no |
| `status` | **ESP32**; **Mosquitto** sends `offline` for it when the connection is lost (Last Will) | **Backend** | On connect and disconnect | 1 | **yes** |
| `config/ack` | **ESP32** | **Backend** | After receiving settings | 1 | no |
| `config` | **Backend** | **ESP32** | When settings change; also right after the ESP32 connects | 1 | **yes** |
| `cmd` | **Backend** | **ESP32** | *Water now*, *Change Wi-Fi* | 1 | no |

*Retained* = Mosquitto keeps the last message and gives it to whoever connects later. A device can use only its own topics ([`acl`](../server/mosquitto/config/acl)).

### `telemetry` — ESP32 → backend

```json
{ "ts": "2026-12-08T14:55:00Z", "raw": 1886, "moisture": 55, "calibrated": true, "tankOk": true, "rssi": -52, "fw": "0.1.0",
  "mode": "auto", "cfgVersion": 1796741867, "waterToday": 1, "uptimeS": 86400 }
```

### `event` — ESP32 → backend

```json
{ "id": "e-12-4", "ts": "2026-12-08T14:57:46Z", "type": "watered", "ml": 20, "requestedMl": 20, "runtimeS": 4,
  "cause": "cmd", "cmd": "c-6ff1d93d-08af", "stop": "dose_reached", "cfgVersion": 1796741867 }
{ "id": "e-12-5", "ts": "2026-12-08T15:10:02Z", "type": "tank_low" }
{ "id": "e-12-6", "ts": "2026-12-08T15:30:00Z", "type": "blocked", "cause": "schedule", "reason": "tank_low" }
```

All event types and block reasons: [firmware README](../firmware/plantsignal/README.md#messages).

### `status` — ESP32 (or Mosquitto for it) → backend

Plain text, not JSON: `online` or `offline`.

### `config` — backend → ESP32

```json
{ "version": 1796741867, "mode": "auto",
  "auto":     { "waterBelow": 45, "doseMl": 35, "maxPerDay": 2 },
  "schedule": { "days": [1, 3, 5], "time": "07:30", "doseMl": 40, "skipIfAbove": 70 },
  "manual":   { "remindBelow": 45 },
  "limits":   { "maxRuntimeS": 20, "settleMin": 30 },
  "calib":    { "dry": 3090, "wet": 900 } }
```

After the owner removes the pot ([what the unit does](ARCHITECTURE.en.md#removing-a-pot)):

```json
{ "version": 1796741900, "released": true }
```

### `config/ack` — ESP32 → backend

```json
{ "version": 1796741867, "ok": true }
{ "version": 1796741868, "ok": false, "error": "bad_maxRuntimeS" }
```

### `cmd` — backend → ESP32

The ESP32 ignores a command after `expiresAt` (2 minutes), and answers with an `event` that has the same id in `cmd`.

```json
{ "id": "c-6ff1d93d-08af", "type": "water", "ml": 20, "expiresAt": "2026-12-08T14:59:46.562Z" }
{ "id": "c-4e226028-d871", "type": "reset_wifi", "expiresAt": "2026-12-08T14:59:47.061Z" }
```

### Watch the messages

In `server/`:

```powershell
docker compose exec mosquitto mosquitto_sub -u backend -P <MQTT_BACKEND_PASSWORD> -t "plantsignal/#" -v
```

---

## HTTP API

The responses below were recorded from the running backend on 8 December 2026. IDs and tokens are shortened with `…`.

- Address: `http://localhost:3000`. Send bodies as `Content-Type: application/json`.
- Everything except `/health`, register, login, password reset and the development endpoints needs `Authorization: Bearer <token>`.
- `204` means done, with no response body. `202` means sent to the device but **not done yet**; the result comes over the [WebSocket](#websocket-live).
- Limits for every field: [backend README](../server/backend/README.md#requests).

A full call in PowerShell:

```powershell
$login = Invoke-RestMethod http://localhost:3000/auth/login -Method Post -ContentType application/json -Body '{"email":"anna@example.com","password":"password1"}'
Invoke-RestMethod http://localhost:3000/pots -Headers @{ Authorization = "Bearer $($login.token)" }
```

Every error has the same form:

```json
{ "error": "tank_low", "message": "Refill the water tank first." }
```

| Code | Examples of `error` |
|---|---|
| `400` | `bad_request`, `bad_range`, `bad_calibration` |
| `401` | `unauthorized`, `bad_login` |
| `403` | `owner_only`, `bad_pairing_code`, `bad_password` |
| `404` | `not_found` (also for a pot you have no access to) |
| `409` | `already_owned`, `already_yours`, `not_owned`, `already_requested`, `email_taken`, `device_offline`, `tank_low`, `answer_request` |
| `429` | `too_many_requests` (register, login, password, check, claim and share request: 10 per minute) |
| `503` | `advice_unavailable`, `reset_unavailable`, `broker_unavailable` |

### Account

#### `GET /health`

```http
200 OK
{ "ok": true, "mqtt": true }
```

#### `POST /auth/register`

```http
POST /auth/register
{ "username": "Anna", "email": "anna@example.com", "password": "password1" }

201 Created
{ "token": "9H-QD8qp…", "expiresAt": "2027-03-08T14:57:44.774Z",
  "user": { "id": "640a04f1-…", "username": "Anna", "email": "anna@example.com" } }
```

#### `POST /auth/login`

```http
POST /auth/login
{ "email": "anna@example.com", "password": "password1" }

200 OK
{ "token": "XE15C5fP…", "expiresAt": "2027-03-08T14:57:44.908Z",
  "user": { "id": "640a04f1-…", "username": "Anna", "email": "anna@example.com" } }
```

#### `POST /auth/reset-password`

**Testing only, not secure:** anyone who knows an e-mail can take over the account. Works only with `INSECURE_PASSWORD_RESET=true` in `server/.env`, otherwise it answers `503 reset_unavailable`. **Never turn it on on a public server.** To do: replace it with a reset link sent by e-mail. Signs out all phones.

```http
POST /auth/reset-password
{ "email": "anna@example.com", "newPassword": "password3" }

204 No Content
```

#### `POST /auth/logout`

```http
POST /auth/logout

204 No Content
```

#### `GET /me`

```http
GET /me

200 OK
{ "id": "640a04f1-…", "username": "Anna", "email": "anna@example.com" }
```

#### `PUT /me`

```http
PUT /me
{ "username": "Anna N.", "email": "anna@example.com" }

200 OK
{ "id": "640a04f1-…", "username": "Anna N.", "email": "anna@example.com" }
```

#### `POST /me/password`

Signs out all other phones.

```http
POST /me/password
{ "currentPassword": "password1", "newPassword": "password2" }

204 No Content
```

### Pots

#### `POST /devices/check`

Right after the QR scan. `status` is `free`, `yours` (with `potId`) or `owned`. `ready: true` means the base unit is connected and can be added without Wi-Fi setup.

```http
POST /devices/check
{ "deviceId": "PLANT_AAAAAA", "pop": "abcd2345" }

200 OK
{ "status": "free", "ready": false }
```

#### `POST /devices/claim`

Add a pot. The base unit must be connected, otherwise `409 device_offline`. `pop` is the pairing code from the QR sticker.

```http
POST /devices/claim
{ "deviceId": "PLANT_AAAAAA", "pop": "abcd2345", "name": "Basil",
  "species": "Ocimum basilicum", "location": "Kitchen", "mode": "manual" }

201 Created
(the new pot, same form as one item of GET /pots)
```

If the base unit belongs to someone else:

```http
409 Conflict
{ "error": "already_owned", "message": "This pot already has an owner." }
```

#### `GET /pots`

```http
GET /pots

200 OK
[ {
  "id": "498901e4-…", "name": "Basil", "species": "Ocimum basilicum", "location": "Balcony",
  "role": "owner",
  "goodRange": { "min": 45, "max": 70 },
  "calibration": { "dry": 3090, "wet": 900 },
  "device": { "id": "PLANT_AAAAAA", "online": true, "lastSeen": "2026-12-08T14:57:45.909Z", "firmware": "0.1.0" },
  "reading": { "ts": "2026-12-08T14:57:45.904Z", "raw": 1886, "moisture": 55, "tankOk": true, "rssi": -52 },
  "config": {
    "mode": "auto",
    "auto": { "waterBelow": 45, "doseMl": 35, "maxPerDay": 2 },
    "schedule": { "days": [1, 3, 5], "time": "07:30", "doseMl": 40, "skipIfAbove": 70 },
    "manual": { "remindBelow": 45 },
    "limits": { "maxRuntimeS": 20, "settleMin": 30 },
    "version": 1796741867, "status": "confirmed", "error": null, "confirmedAt": "2026-12-08T14:57:46.101Z"
  },
  "lastWatering": { "ts": "2026-12-08T14:57:46.572Z", "ml": 20, "cause": "cmd" },
  "nextWatering": { "type": "unknown", "reason": "not_enough_data" },
  "moisturePerHour": null,
  "waterWeekMl": 20,
  "openAlerts": 0
} ]
```

- `config.status`: `pending`, `confirmed` or `rejected` by the device.
- `nextWatering.type`: `manual`, `schedule` (with `date`, `time`), `estimate` (with `at`), `paused` or `unknown` (with `reason`).
- `calibration` starts as an estimate: 3090 in air, 900 in water.
- `moisturePerHour`: the recent trend, negative while the soil dries; `null` without enough data.
- `reading` and `lastWatering` are `null` until they exist.

#### `GET /pots/{id}`

One pot: the same fields as above, plus the last 2 days for the chart.

```http
GET /pots/498901e4-…

200 OK
{ "id": "498901e4-…", "name": "Basil", …,
  "history": {
    "moisture":  [ { "ts": "2026-12-08T14:30:00.000Z", "moisture": 55 } ],
    "waterings": [ { "ts": "2026-12-08T14:57:46.572Z", "ml": 20, "cause": "cmd" } ]
  } }
```

#### `PUT /pots/{id}`

Owner only. Fields you leave out keep their values. A new `species` also sets its good range, unless you send `goodRange`.

```http
PUT /pots/498901e4-…
{ "location": "Balcony", "calibration": { "dry": 3090, "wet": 900 } }

200 OK
(the changed pot, same form as one item of GET /pots)
```

#### `DELETE /pots/{id}`

Owner only. Deletes the history. The base unit stops watering, forgets its Wi-Fi and waits for Bluetooth setup; an offline unit does so when it reconnects.

```http
DELETE /pots/498901e4-…

204 No Content
```

### Watering

#### `PUT /pots/{id}/config`

Sections you leave out keep their values. The device's answer comes over the WebSocket as `config`.

```http
PUT /pots/498901e4-…/config
{ "mode": "auto", "auto": { "waterBelow": 45, "doseMl": 35, "maxPerDay": 2 } }

202 Accepted
{ "version": 1796741867, "status": "pending" }
```

#### `POST /pots/{id}/water`

*Water now.* `ml` is optional. The result comes over the WebSocket as an `event` with the same id in `cmd`.

```http
POST /pots/498901e4-…/water
{ "ml": 20 }

202 Accepted
{ "commandId": "c-6ff1d93d-08af", "expiresAt": "2026-12-08T14:59:46.562Z" }
```

With an empty tank:

```http
409 Conflict
{ "error": "tank_low", "message": "Refill the water tank first." }
```

#### `POST /pots/{id}/reset-wifi`

Owner only. The base unit starts Bluetooth setup.

```http
POST /pots/498901e4-…/reset-wifi

202 Accepted
{ "commandId": "c-4e226028-d871", "expiresAt": "2026-12-08T14:59:47.061Z" }
```

#### `GET /pots/{id}/stats?period=week`

`period` is `week` or `month`. `perDay` has one item for each day, `doses` one for each watering.

```http
GET /pots/498901e4-…/stats?period=week

200 OK
{ "period": "week", "waterMl": 20, "waterings": 1, "blocked": 0, "avgHoursBetween": null, "avgMoisture": 55,
  "perDay": [ …, { "date": "2026-12-07", "ml": 0, "waterings": 0 }, { "date": "2026-12-08", "ml": 20, "waterings": 1 } ],
  "moisture": [ { "ts": "2026-12-08T12:00:00.000Z", "moisture": 55 } ],
  "doses": [ { "ts": "2026-12-08T14:57:46.572Z", "ml": 20, "cause": "cmd" } ] }
```

#### `GET /pots/{id}/events`

Newest first, 50 at a time. For the next page add `?before=<id of the last event>`.

```http
GET /pots/498901e4-…/events

200 OK
[ { "id": 1, "ts": "2026-12-08T14:57:46.572Z", "type": "watered", "cause": "cmd", "ml": 20, "reason": null,
    "payload": { "id": "e-12-6ff", "type": "watered", "ml": 20, "cmd": "c-6ff1d93d-08af", "stop": "dose_reached", … } } ]
```

`payload` is the whole original MQTT message.

#### `POST /pots/{id}/advice`

Care assistant. Not built yet.

```http
POST /pots/498901e4-…/advice

503 Service Unavailable
{ "error": "advice_unavailable", "message": "The care assistant is not available yet." }
```

### Sharing

#### `POST /devices/{deviceId}/share-requests`

Ask the owner for access. `message` is optional.

```http
POST /devices/PLANT_AAAAAA/share-requests
{ "pop": "abcd2345", "message": "Can I help with watering?" }

201 Created
{ "id": "515ebd41-…", "status": "pending", "expiresAt": "2026-12-15T14:57:47.193Z" }
```

#### `GET /share-requests`

Requests I have sent.

```http
GET /share-requests

200 OK
[ { "id": "515ebd41-…", "deviceId": "PLANT_AAAAAA", "status": "pending",
    "createdAt": "2026-12-08T14:57:47.193Z", "expiresAt": "2026-12-15T14:57:47.193Z" } ]
```

#### `DELETE /share-requests/{id}`

Cancel my request.

```http
DELETE /share-requests/515ebd41-…

204 No Content
```

#### `POST /share-requests/{id}/approve`

Owner only.

```http
POST /share-requests/591cefff-…/approve

204 No Content
```

#### `POST /share-requests/{id}/decline`

Owner only.

```http
POST /share-requests/a2548506-…/decline

204 No Content
```

#### `GET /pots/{id}/members`

Owner only.

```http
GET /pots/498901e4-…/members

200 OK
[ { "id": "640a04f1-…", "username": "Anna N.", "email": "anna@example.com", "role": "owner",  "addedAt": "2026-12-08T14:57:45.135Z" },
  { "id": "0871b11f-…", "username": "Boris",   "email": "boris@example.com", "role": "shared", "addedAt": "2026-12-08T14:57:47.385Z" } ]
```

#### `DELETE /pots/{id}/members/{userId}`

Owner only. Removes a person's shared access.

```http
DELETE /pots/498901e4-…/members/0871b11f-…

204 No Content
```

### Alerts

#### `GET /alerts`

`alerts` need action; `activity` is the recent history of all my pots. Alert types: `tank_low`, `offline`, `dry`, `fault`, `share_request`.

```http
GET /alerts

200 OK
{ "alerts": [ { "id": "7dbfa861-…", "potId": "498901e4-…", "potName": "Basil", "type": "share_request",
                "data": { "requestId": "515ebd41-…", "username": "Boris", "email": "boris@example.com", "message": "Can I help with watering?" },
                "createdAt": "2026-12-08T14:57:47.195Z" } ],
  "activity": [ { "potId": "498901e4-…", "potName": "Basil", "id": 1, "ts": "2026-12-08T14:57:46.572Z",
                  "type": "watered", "cause": "cmd", "ml": 20, "reason": null } ] }
```

#### `POST /alerts/{id}/resolve`

Share requests can't be resolved here; approve or decline them.

```http
POST /alerts/7831655e-…/resolve

204 No Content
```

### Development only

These work without sign-in, and only with `DEV_ENDPOINTS=true` in `server/.env`. **Never turn this on on a public server.** `GET /test` also opens a local [test page](../server/backend/README.md#test-page), if you have the file.

#### `GET /devices`

```http
GET /devices

200 OK
[ { "id": "PLANT_AAAAAA", "online": true, "last_seen": "2026-12-08T14:57:45.909Z", "firmware_version": "0.1.0", "pot": "Monstera", "owner": "anna" } ]
```

`pot` and `owner` are `null` when nobody has added the device.

#### `GET /devices/{id}/readings`

The last 50 readings.

```http
GET /devices/PLANT_AAAAAA/readings

200 OK
[ { "ts": "2026-12-08T14:57:45.904Z", "raw": 1886, "moisture": 55, "tank_ok": true, "rssi": -52 } ]
```

---

## WebSocket `/live`

Connect to `ws://localhost:3000/live` and send the token within 10 seconds:

```json
{ "type": "auth", "token": "XE15C5fP…" }
```

The server answers `{"type":"ready"}` and then sends messages like these:

```json
{ "type": "reading", "ts": "2026-12-08T14:57:45.904Z", "raw": 1886, "moisture": 55, "tankOk": true, "rssi": -52, "potId": "498901e4-…" }
{ "type": "status", "online": false, "potId": "498901e4-…" }
{ "type": "config_pending", "version": 1796741867, "potId": "498901e4-…" }
{ "type": "config", "version": 1796741867, "ok": true, "potId": "498901e4-…" }
{ "type": "event", "event": { "type": "watered", "ml": 20, "cmd": "c-6ff1d93d-08af", "…": "…" }, "potId": "498901e4-…" }
{ "type": "alert", "potId": "498901e4-…", "alert": { "id": "7831655e-…", "type": "tank_low", "data": {}, "createdAt": "2026-12-08T14:57:47.444Z" } }
{ "type": "alert_resolved", "alertId": "7831655e-…", "potId": "498901e4-…" }
{ "type": "share_request", "requestId": "515ebd41-…", "status": "approved" }
{ "type": "pot_removed", "potId": "498901e4-…" }
```

---

## Everyday commands

In `server/`:

| Command | What it does |
|---|---|
| `docker compose up -d` | Start database + broker |
| `docker compose ps` | What is running |
| `docker compose logs -f mosquitto` | Follow the logs (also `backend`, `postgres`) |
| `docker compose stop` | Stop, keep data |
| `docker compose --profile full down` | Remove the containers, keep data |
| `docker compose down -v` | Remove the containers **and all data** (accounts and pots too) |
| `docker compose exec postgres psql -U plantsignal -d plantsignal` | SQL console |
| `docker compose kill -s SIGHUP mosquitto` | Reload MQTT users after adding a device |

Backend commands and tests: [backend README](../server/backend/README.md#commands). To change the database, add a new file in `server/backend/migrations/`; never edit one that has already run.

## Troubleshooting

| Problem | Cause / fix |
|---|---|
| `port is already allocated` on 5432 | A local PostgreSQL is running. Stop it, or map `"127.0.0.1:5433:5432"` and use port 5433 in `DATABASE_URL` |
| Mosquitto `Restarting (13)`, `Unable to open pwfile` | `passwd` is missing or not readable. Run the `chmod 0644` command from step 3 |
| `Not authorized` | Wrong username or password, or the user is missing from `passwd`. Reload after adding |
| `Unknown device PLANT_…` in the backend log | Register it with `npm run add-device` |
| `/devices` answers `404` | `DEV_ENDPOINTS=true` is missing in `server/.env`. Restart the backend |
| Messages from a device never arrive | The topic must start with `plantsignal/<its own username>/` |
| The ESP32 can't connect to MQTT | Wrong IP, different Wi-Fi, firewall, or the hotspot separates devices |
| `password authentication failed` | `DB_PASSWORD` was changed after the database was created. Change it back, or delete all data with `docker compose down -v` |
| `relation "device" does not exist` | The migrations did not run. Look for an error at the start of the backend log |

## Later: public server

Planned: a VPS with a domain name, Mosquitto with TLS on 8883 (1883 closed), Caddy with HTTPS on 443, and a daily database backup. Details: [ARCHITECTURE → Deployment](ARCHITECTURE.en.md#deployment).

[Architecture](ARCHITECTURE.en.md) · [Backend](../server/backend/README.md) · [Firmware](../firmware/plantsignal/README.md) · [Hardware bench tests](HARDWARE_BENCH_TESTS.en.md)
