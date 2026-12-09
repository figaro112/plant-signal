# System architecture

**Updated 8 December 2026.**

| Part | State |
|---|---|
| Backend, database, Mosquitto | Built and running locally ([setup and API examples](SERVER_SETUP.en.md)). Care assistant and push notifications not built |
| Firmware | Written with simulated sensors ([firmware README](../firmware/plantsignal/README.md)); compiles for the ESP32, not yet run on the board |
| TLS, HTTPS, public server | Planned. Local development uses plain MQTT (1883) and HTTP (3000) |
| Mobile app | [Design prototype](APP_DESIGN.en.md) only |

**Decided:**
- One server runs **Mosquitto** (MQTT broker), the **backend** and the **database**.
- Each ESP32 base unit talks to the server only over **MQTT with TLS**.
- The mobile app talks only to the backend over **HTTPS REST + WebSocket**.
- The mobile app is **React Native (Expo) + TypeScript**, Android first ([plan](APP_PLAN.en.md)).
- **Bluetooth LE** is used only to give a new base unit the Wi-Fi details.

**Still open:** hosting provider, plant-care API provider and exact dose parameters.

![Components](../assets/architecture/components.png)

*Overview: [SVG](../assets/architecture/components.svg) · [PNG](../assets/architecture/components.png). A detailed version with protocols, ports and message types is in [Detailed diagrams](#detailed-diagrams).*

## Why MQTT with a broker

The ESP32 sits behind a home router. The router allows connections **from** the ESP32 to the internet but blocks connections **to** it. So the server cannot call the pot directly to say "water now".

Instead, each ESP32 opens one long-lived, encrypted connection to Mosquitto and keeps it open. The backend can then push settings and commands down that connection immediately. The ESP32 doesn't have to poll the server every few seconds.

MQTT also gives the project four things it would otherwise have to build itself:

| MQTT feature | Used for |
|---|---|
| **Last Will** | Mosquitto publishes `status = offline` when a base unit disappears → "Base unit offline" alert |
| **Retained messages** | The last settings for each pot stay on the broker; a rebooted or reconnected ESP32 receives them immediately |
| **QoS 1** | Settings, commands and watering events are delivered at least once, even on unstable Wi-Fi |
| **Topics + ACL** | Every device can read and write only its own topics |

## Components

| Component | Runs on | Responsibility |
|---|---|---|
| ESP32 firmware | Base unit | Reads the soil sensor (GPIO34) and float switch (GPIO18), switches the pump relay (GPIO26). **Decides watering locally** with the last confirmed settings, within dose / daily / low-water limits. Sends readings and events, applies settings, runs "Water now" commands. Pump off after every restart. |
| Mosquitto | Server (Docker) | MQTT broker on port 8883 with TLS. One username + password per device, ACL per device, retained settings, Last Will. |
| Backend | Server (Docker) | REST API + WebSocket for the app, the only "admin" MQTT client, device claim, statistics and alerts; later also push notifications and plant-care API calls. Node.js 22 + Fastify. Keeps all secrets. |
| Database | Server (Docker) | Users, pots, devices, settings versions, readings, watering events, alerts. PostgreSQL 17. |
| Reverse proxy (Caddy, planned) | Server (Docker) | HTTPS certificate for the API on port 443. |
| Mobile app | Phone | Screens from [app design 02](APP_DESIGN.en.md). Talks only to the backend, except for Bluetooth during setup. |
| Push service (planned) | FCM (Android) / APNs (iOS) | Delivers alert notifications to the phone. |
| Plant-care AI API (planned) | External provider | Photo + question → advice. Called only by the backend. |

## MQTT topics

All topics start with `plantsignal/<deviceId>/`, e.g. `plantsignal/PLANT_4F2A9C/config`. The device ID is also the device's MQTT username.

| Topic | Direction | QoS · retained | Content |
|---|---|---|---|
| `…/telemetry` | ESP32 → server | 0 · no | Every 5 minutes and 10 s after each watering: time, raw and calibrated moisture, tank OK, Wi-Fi signal, firmware version |
| `…/event` | ESP32 → server | 1 · no | Watering done / blocked / skipped, tank low, tank refilled, sensor fault. Each event has a unique `id`, so the backend can ignore duplicates |
| `…/status` | ESP32 → server | 1 · **yes** | `online` on connect; `offline` is the **Last Will**, published by Mosquitto |
| `…/config` | server → ESP32 | 1 · **yes** | Full settings with a `version` number |
| `…/config/ack` | ESP32 → server | 1 · no | `{version, ok, error?}`: the device has saved and applied that version |
| `…/cmd` | server → ESP32 | 1 · **no** | One-off commands such as "Water now", with `id` and `expiresAt` |

Example settings message (`…/config`, retained):

```json
{
  "version": 13,
  "mode": "schedule",
  "auto":     { "waterBelow": 35, "doseMl": 35, "maxPerDay": 2 },
  "schedule": { "days": [1, 3, 5], "time": "07:30", "doseMl": 40, "skipIfAbove": 55 },
  "manual":   { "remindBelow": 30 },
  "limits":   { "maxRuntimeS": 20, "settleMin": 30 },
  "calib":    { "dry": 3090, "wet": 900 }
}
```

`calib` holds the raw soil-sensor values for dry and wet; automatic mode stays off without it. `version` only ever grows; the backend uses the time in seconds since 1970. `days`: 1 = Monday … 7 = Sunday, `time` in the unit's local time. Full message reference (commands, all event types): [firmware README](../firmware/plantsignal/README.md#messages).

Example events (`…/event`):

```json
{ "id": "e-1f9c", "ts": "2026-11-30T08:30:05Z", "type": "watered", "ml": 34, "cause": "cmd", "cmd": "c-781", "stop": "dose_reached" }
{ "id": "e-1fa0", "ts": "2026-11-30T08:31:10Z", "type": "blocked", "cause": "schedule", "reason": "tank_low" }
```

Rules:
- A config the ESP32 can't validate is rejected with `ok: false`, and the device keeps its previous settings.
- A command whose `expiresAt` has passed is ignored. A "Water now" that was delayed by an outage must not run hours later.
- Commands never bypass the low-water, dose or daily limits.

## Mosquitto setup

The development configuration is in [`server/mosquitto/config/`](../server/mosquitto/config/mosquitto.conf) (port 1883 only). Planned production `mosquitto.conf`:

```conf
# public, encrypted port for the base units
listener 8883
certfile /mosquitto/certs/fullchain.pem
keyfile  /mosquitto/certs/privkey.pem

# plain port only inside the Docker network, for the backend (not published)
listener 1883

allow_anonymous false
password_file /mosquitto/config/passwd
acl_file      /mosquitto/config/acl
persistence true
```

Access rules are in [`server/mosquitto/config/acl`](../server/mosquitto/config/acl): the backend can read and write everything; a device can read only its own `config` and `cmd`, and write only its own `telemetry`, `event`, `status` and `config/ack`.

**TLS certificate:**
- Use a domain name with a Let's Encrypt certificate. Mosquitto must reload when the certificate renews.
- The firmware needs the root CA (ISRG Root X1) to verify the server; set `MQTT_USE_TLS 1` in `secrets.h` (not tested yet).
- Only ports **443** (API) and **8883** (MQTT) are open in the server firewall.

## Device identity and adding a pot

1. **Preparing a base unit:**
   - The device ID (`PLANT_xxxxxx`) comes from the ESP32's MAC address and never changes.
   - The pairing code (PoP) is 8 random characters. The ESP32 creates it at first boot, keeps it in flash and prints it in the Serial Monitor. Only erasing the flash makes a new one.
   - The MQTT password is chosen by us. It goes into Mosquitto's password file and the firmware's `secrets.h`.
   - `npm run add-device` registers the device ID and the pairing code; the backend stores only a hash of the code.
   - The QR sticker under the lid holds the device ID + PoP. The prototype prints the QR code in the Serial Monitor instead.
   - A real product would generate the code at flashing time.
2. **In the app:** the user scans the QR code. `POST /devices/check` says whether the unit is free. The app sends the Wi-Fi name + password over Bluetooth LE, encrypted with the PoP (ESP32 Wi-Fi provisioning).
3. **The ESP32:**
   - joins Wi-Fi and sets its clock (NTP, needed for schedules)
   - connects to Mosquitto
   - publishes `status = online`
4. **The app** calls `POST /devices/claim` with the device ID, PoP, plant name, species and watering mode. The unit must be connected. The backend checks the PoP, links the device to the user, creates the pot and publishes the first `config`.
5. **The ESP32** acknowledges the config, and the app shows the pot. The soil sensor starts with an estimated calibration (3090 in air, 900 in water).

A claimed device can't be claimed by another account until its owner removes the pot.

### Removing a pot

A base unit without an owner never waters. When the owner removes the pot, the backend publishes a retained `{ "version": …, "released": true }` in the `config` topic. The unit stops the pump, deletes its watering settings and Wi-Fi, and waits in Bluetooth setup until someone adds it again. An offline unit keeps its last settings until it reconnects and gets the message. Special cases: [APP_PLAN](APP_PLAN.en.md#removing-a-pot).

### Changing the Wi-Fi later (re-provisioning)

A router restart or an outage must not make the pot forget its network. But if the Wi-Fi changes for good (new password, new router), the pot is offline and can't hear the app. The firmware therefore has an automatic Bluetooth fallback (written, not yet tested on the board):

- After **5 minutes** offline, the ESP32 turns Bluetooth setup on and remembers the old Wi-Fi.
- The user scans the QR sticker again and sends the new Wi-Fi. A wrong password restarts the setup.
- If no new Wi-Fi arrives within **10 minutes**, the ESP32 goes back to the old one, and the cycle repeats.
- Watering keeps running offline the whole time; only data upload waits.

The same setup starts when BOOT is held for 3 s, or from the app with **Change Wi-Fi** (owner only, `POST /pots/{id}/reset-wifi`) while the pot is still online.

Later, with MQTT: a **Reset Wi-Fi** action in the pot's settings (owner only) for planned changes while the pot is still online. Bench test result and current behaviour: [HARDWARE_BENCH_TESTS.en.md, Step 1](HARDWARE_BENCH_TESTS.en.md).

### Already-owned units and sharing

- Each base unit has **exactly one owner**: the account that claimed it first. Ownership never transfers through sharing.
- If someone scans a unit that is already claimed, `POST /devices/claim` answers `409 Conflict` and the app shows *This pot already has an owner* ([17](../assets/app/v2/17-add-already-owned.png)). The scanner sees only the device ID, never the owner's name or e-mail. They can **Cancel** or **Send request to owner** with an optional short message.
- The request still needs the valid pairing code from the sticker, so only someone with physical access to the pot can ask. It expires after 7 days; the requester can cancel it ([18](../assets/app/v2/18-request-sent.png)).
- The owner gets an item (later also a push notification) at the top of **Alerts** with **Approve / Decline** ([05](../assets/app/v2/05-alerts.png)). The owner sees the requester's name, e-mail and message.
- **Approve:** the pot appears in the requester's list. A shared user can see readings, statistics and alerts and can change watering (mode, schedule, Water now). They can't delete the base unit, change its Wi-Fi, share it further or remove other people.
- The owner manages access in the pot's settings under **People with access** and can remove anyone at any time ([19](../assets/app/v2/19-people-with-access.png)). When the owner deletes the pot, everyone loses access, its history is deleted and the base unit is [reset](#removing-a-pot).
- **Decline**, expiry or removal: the requester gets a short notice; no details about the owner are revealed.

## App ↔ backend API

An example call and response for every endpoint: [SERVER_SETUP](SERVER_SETUP.en.md#http-api). Request rules and behaviour: [`server/backend/README.md`](../server/backend/README.md).

| Method and path | Used by screen |
|---|---|
| `POST /auth/register` · `POST /auth/login` · `POST /auth/logout` | Create account · sign in · sign out |
| `GET /pots` | My pots (summary, status, next watering) |
| `GET /me` · `PUT /me` · `POST /me/password` | Settings → User (profile, change password) |
| `GET /pots/{id}` · `PUT /pots/{id}` · `DELETE /pots/{id}` | Pot overview · pot settings |
| `PUT /pots/{id}/config` | Watering tab → **Apply** (answers `202`, confirmation comes over the WebSocket) |
| `POST /pots/{id}/water` | Water now |
| `POST /pots/{id}/reset-wifi` | Pot settings → change Wi-Fi (owner only) |
| `GET /pots/{id}/stats?period=week\|month` · `GET /pots/{id}/events` | Statistics tab |
| `POST /auth/reset-password` | Forgot password. **Testing only, not secure**; off by default |
| `POST /devices/check` | Add a pot, right after the scan: free, yours or owned |
| `POST /devices/claim` | Add a pot (`409` if the unit already has an owner) |
| `POST /devices/{id}/share-requests` · `GET /share-requests` · `DELETE /share-requests/{id}` | Already owned → *Send request to owner* · my sent requests · *Cancel request* |
| `POST /share-requests/{id}/approve` · `POST /share-requests/{id}/decline` | Alerts → share request |
| `GET /pots/{id}/members` · `DELETE /pots/{id}/members/{userId}` | Pot settings → People with access (owner only) |
| `GET /alerts` · `POST /alerts/{id}/resolve` | Alerts |
| `POST /pots/{id}/advice` | Care assistant (photo + question). Not built yet: answers `503` |
| `WS /live` | Live updates: new reading, config confirmed, watering done/blocked, online/offline, new alert |

## Detailed diagrams

![Detailed system architecture](../assets/architecture/system-architecture.png)

*Detailed architecture: [SVG](../assets/architecture/system-architecture.svg) · [PNG](../assets/architecture/system-architecture.png)*

![Message flows](../assets/architecture/message-flows.png)

*Message flows: [SVG](../assets/architecture/message-flows.svg) · [PNG](../assets/architecture/message-flows.png). Four flows: adding a pot, applying settings, Water now, readings and going offline.*

"Desired" vs "confirmed" settings: the backend stores each change as a new version. The app shows *Sending to device…* until the matching `config/ack` arrives. For an offline device, the retained config is delivered as soon as it reconnects. This matches the *Apply* and *Confirmed by device* states in the app prototype.

## Offline and failure behaviour

| Situation | What happens |
|---|---|
| Server, internet or phone down | The ESP32 keeps watering with its last confirmed settings and limits. It keeps up to 20 events in flash and publishes them after reconnecting; the backend ignores duplicate event IDs. |
| Base unit loses Wi-Fi or power | Mosquitto publishes the Last Will (`offline`) after the keep-alive times out (about 90 s). The backend raises an alert if the device is still offline after 30 minutes. |
| Device restarts | Pump starts **off**. The device reconnects and receives the retained config. Commands that expired in the meantime are ignored. |
| Duplicate network messages | Commands and events carry unique IDs; neither side acts twice on the same ID. |
| Invalid sensor reading or config | The pump stays off, and a fault event is sent. |
| Tank low | The pump is blocked by the float switch. A `blocked` event explains every refused watering. |
| Plant-care API down | The app shows an "unavailable" state. Watering is not affected. |

## Deployment

Planned: one small Linux server (VPS or VM with a public IP and a domain name) running Docker Compose with four services: `caddy` (443), `backend`, `mosquitto` (8883), `postgres`. Only the backend talks to the database and to Mosquitto's internal port. Backups: a daily database dump. Free cloud VMs or a school server work for the prototype, as long as port 8883 can be opened.

## Minimal data model

The tables are in [`server/backend/migrations/`](../server/backend/migrations/002_users_pots_alerts.sql).

- **User:** id, username, e-mail, password hash. Push tokens come with push notifications.
- **Session:** hash of the sign-in token, user, expiry (90 days).
- **Device:** device ID, PoP hash, firmware version, last seen, online state, last settings sent and answered.
- **Pot:** id, device, display name, species/type, location, good moisture range, calibration values.
- **Pot member:** pot, user, role (`owner` / `shared`), added at. Exactly one `owner` per pot.
- **Share request:** id, pot, requester, message, status (pending / approved / declined / cancelled / expired), created, expires, answered at.
- **Settings version:** pot, version, mode, parameters, created by/at, confirmed at (empty until acknowledged), error if the device rejected it.
- **Reading:** device, time, raw value, calibrated relative moisture index, tank OK, Wi-Fi signal.
- **Watering event:** device, event ID (unique only within one device), time, cause (automatic / schedule / Water now), delivered-volume estimate, stop reason or block reason, settings version.
- **Alert:** pot, type (tank low, offline, dry, fault, share request), created, resolved.
- **Advice request** (not built): pot, photo reference, question, context sent, provider response or error.

Do not show raw probe values as a measured volumetric water percentage, or the float switch as an exact remaining volume.

## Credentials and photos

Keep provider keys, the database password and Mosquitto's admin password on the server only (environment variables or a secrets file outside Git), never in the app, the firmware source or this repository. Each device has its own MQTT password, so one leaked device can't read the others. Review photo upload limits, retention/deletion and request costs before choosing the plant-care provider.

[Concept](CONCEPT.en.md) · [Electronics](ELECTRONICS.en.md) · [Watering policy](WATERING_CONTROL.en.md) · [App design](APP_DESIGN.en.md) · [Server setup](SERVER_SETUP.en.md)

## Reference examples

- [Espressif documentation](https://www.espressif.com/en/products/socs/esp32/documentation).
- [Eclipse Mosquitto documentation](https://mosquitto.org/documentation/): broker configuration, password file and ACL.
- [Firebase Cloud Messaging architecture](https://firebase.google.com/docs/cloud-messaging/fcm-architecture): trusted server, transport and mobile receiver.
