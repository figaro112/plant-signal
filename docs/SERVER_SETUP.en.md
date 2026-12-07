# Server setup — local development (Node.js, PostgreSQL, Mosquitto)

**Written 7 December 2026.** This guide sets up the server side from [ARCHITECTURE.en.md](ARCHITECTURE.en.md) on your own PC, first for development. Deploying to a public server (TLS, Caddy, port 8883) is a later step and is only outlined at the end.

**Decided:**
- Backend in **Node.js 22** (the version in `.nvmrc`), plain JavaScript (ES modules).
- **One Docker container per service** (`postgres`, `mosquitto`, `backend`), all started from one `docker-compose.yml`.

**Order of work:** broker and database first → test them by hand → backend running on your PC → ESP32 talks to your PC → backend in a container.

---

## 0. Where it goes in the repo

All server code lives in a new top-level folder **`server/`**, not `dev/`: the same folder later runs in production, and `prototypes/` is for throw-away tests. The ESP32 test sketch goes with the other sketches in `prototypes/firmware/`.

```text
plant-signal/
├── server/
│   ├── docker-compose.yml      all services
│   ├── .env.example            template for secrets (committed)
│   ├── .env                    your real secrets (NOT committed)
│   ├── mosquitto/
│   │   └── config/
│   │       ├── mosquitto.conf  broker settings (committed)
│   │       ├── acl             who may use which topic (committed)
│   │       └── passwd          hashed passwords (NOT committed)
│   ├── db/
│   │   └── init/
│   │       ├── 001_schema.sql  tables (committed)
│   │       └── 002_dev_seed.sql  test device (committed)
│   └── backend/
│       ├── package.json
│       ├── Dockerfile
│       ├── .dockerignore
│       ├── src/index.js        MQTT → database, HTTP API
│       └── scripts/fake-device.js  pretends to be a base unit
├── prototypes/firmware/mqtt_telemetry_test/mqtt_telemetry_test.ino
└── docs/SERVER_SETUP.en.md     this guide
```

---

## 1. Install the tools (Windows)

1. **Docker Desktop** — <https://www.docker.com/products/docker-desktop/>. Use the WSL 2 backend (the installer's default). Restart, start Docker Desktop, then check in PowerShell:
   ```powershell
   docker --version
   docker compose version
   ```
2. **Node.js 22** — the LTS installer from <https://nodejs.org/>, or `nvm-windows` and `nvm install 22`. Check: `node -v` → `v22.x`.
3. **Git** (you already have it) and **VS Code**.
4. Optional: **MQTT Explorer** or **MQTTX** — a GUI to watch MQTT messages.

You do **not** need to install PostgreSQL or Mosquitto on Windows; they run in Docker. If you already have a local PostgreSQL service running on port 5432, stop it, or change the port in step 6.

---

## 2. Create the folders and protect secrets in Git

In PowerShell, from the repo root:

```powershell
mkdir server\mosquitto\config, server\db\init, server\backend\src, server\backend\scripts
mkdir prototypes\firmware\mqtt_telemetry_test
```

Append to the **end** of the root `.gitignore`. The existing rule `.env.*` would otherwise also hide `.env.example`:

```gitignore
# Server (docs/SERVER_SETUP.en.md)
!.env.example
server/mosquitto/config/passwd
server/mosquitto/certs/
```

`node_modules/` and `.env` are already ignored.

---

## 3. Secrets: `server/.env.example` and `server/.env`

Create `server/.env.example`:

```dotenv
# Copy this file to .env and change every value.
# Use letters and digits only (no @ : / # ?), because some values go into URLs.
DB_PASSWORD=changeMeDb1
MQTT_BACKEND_PASSWORD=changeMeBackend1

# Used only when the backend runs directly on your PC (npm run dev).
# The password here must be the same as DB_PASSWORD.
DATABASE_URL=postgres://plantsignal:changeMeDb1@localhost:5432/plantsignal
MQTT_URL=mqtt://localhost:1883
PORT=3000

# Test device: the fake-device script and the ESP32 test sketch log in with these.
DEV_DEVICE_ID=PLANT_4D43F0
DEV_DEVICE_PASSWORD=changeMeDevice1
```

Then copy it and put real values in the copy:

```powershell
cd server
copy .env.example .env
notepad .env
```

Docker Compose reads `server/.env` automatically.

---

## 4. Mosquitto configuration

`server/mosquitto/config/mosquitto.conf` (development version — plain port 1883, no TLS yet):

```conf
listener 1883

allow_anonymous false
password_file /mosquitto/config/passwd
acl_file      /mosquitto/config/acl

persistence true
persistence_location /mosquitto/data/
log_dest stdout
```

`server/mosquitto/config/acl` — the same rules as in ARCHITECTURE (`%u` = the username = the device ID):

```conf
user backend
topic readwrite plantsignal/#

pattern read  plantsignal/%u/config
pattern read  plantsignal/%u/cmd
pattern write plantsignal/%u/telemetry
pattern write plantsignal/%u/event
pattern write plantsignal/%u/status
pattern write plantsignal/%u/config/ack
```

The `passwd` file is created in step 6, once `docker-compose.yml` exists.

---

## 5. Database schema

The PostgreSQL image runs every `.sql` file in `/docker-entrypoint-initdb.d` **once, when the database is empty**. That is enough for the start. When the schema starts changing often, switch to a migration tool (for example `node-pg-migrate`).

`server/db/init/001_schema.sql` — the first three tables from the "Minimal data model"; users, pots, settings and alerts come later:

```sql
CREATE TABLE device (
  id               text PRIMARY KEY,              -- PLANT_xxxxxx = MQTT username
  firmware_version text,
  online           boolean NOT NULL DEFAULT false,
  last_seen        timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE reading (
  id        bigserial PRIMARY KEY,
  device_id text NOT NULL REFERENCES device(id) ON DELETE CASCADE,
  ts        timestamptz NOT NULL,
  raw       integer,          -- raw ADC value
  moisture  real,             -- calibrated relative index, not a volume %
  tank_ok   boolean,
  rssi      integer
);
CREATE INDEX reading_device_ts ON reading (device_id, ts DESC);

CREATE TABLE watering_event (
  id        text PRIMARY KEY,  -- event id from the device: duplicates are ignored
  device_id text NOT NULL REFERENCES device(id) ON DELETE CASCADE,
  ts        timestamptz NOT NULL,
  type      text NOT NULL,     -- watered / blocked / skipped / tank_low / ...
  cause     text,
  ml        integer,
  reason    text,
  payload   jsonb NOT NULL     -- the whole original message
);
```

`server/db/init/002_dev_seed.sql`:

```sql
INSERT INTO device (id) VALUES ('PLANT_4D43F0');
```

To apply a changed schema in development, wipe the database and start again: `docker compose down -v` then `docker compose up -d` (**this deletes all data**).

---

## 6. `server/docker-compose.yml` and first start

```yaml
name: plantsignal

services:
  postgres:
    image: postgres:17
    environment:
      POSTGRES_DB: plantsignal
      POSTGRES_USER: plantsignal
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    ports:
      - "127.0.0.1:5432:5432"        # only this PC can connect
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./db/init:/docker-entrypoint-initdb.d:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U plantsignal -d plantsignal"]
      interval: 5s
      retries: 10
    restart: unless-stopped

  mosquitto:
    image: eclipse-mosquitto:2.1.4-alpine   # pinned: 2.1.x tags exist only with -alpine
    ports:
      - "1883:1883"                  # open to your network, so the ESP32 can connect
    volumes:
      - ./mosquitto/config:/mosquitto/config
      - mosquitto-data:/mosquitto/data
    restart: unless-stopped

  backend:
    profiles: ["full"]               # started only with --profile full (step 10)
    build: ./backend
    environment:
      DATABASE_URL: postgres://plantsignal:${DB_PASSWORD}@postgres:5432/plantsignal
      MQTT_URL: mqtt://mosquitto:1883
      MQTT_BACKEND_PASSWORD: ${MQTT_BACKEND_PASSWORD}
      PORT: 3000
    ports:
      - "127.0.0.1:3000:3000"
    depends_on:
      postgres:
        condition: service_healthy
      mosquitto:
        condition: service_started
    restart: unless-stopped

volumes:
  pgdata:
  mosquitto-data:
```

Inside Docker, the containers reach each other by service name (`postgres`, `mosquitto`). From your PC they are `localhost`.

**Create the Mosquitto password file** (run in `server/`; use the passwords from your `.env`). `-c` creates a new file, so use it **only for the first user**:

```powershell
docker compose run --rm --no-deps mosquitto mosquitto_passwd -c -b /mosquitto/config/passwd backend <MQTT_BACKEND_PASSWORD>
docker compose run --rm --no-deps mosquitto mosquitto_passwd -b /mosquitto/config/passwd PLANT_4D43F0 <DEV_DEVICE_PASSWORD>
```

Make the file readable for Mosquitto. `mosquitto_passwd` creates it as `root` with mode `0600`, but the broker runs as the user `mosquitto` and would stop at start with *"Unable to open pwfile"* (container status `Restarting (13)`). Run this again after every `mosquitto_passwd` command:

```powershell
docker compose run --rm --no-deps --entrypoint chmod mosquitto 0644 /mosquitto/config/passwd
```

When you add a device later while the broker runs, reload it: `docker compose kill -s SIGHUP mosquitto`.

A warning like *"File /mosquitto/config/passwd has world readable permissions"* is expected on Windows and can be ignored in development.

Start the database and broker (in `server/`):

```powershell
docker compose up -d
docker compose ps          # both "running", postgres "healthy"
docker compose logs mosquitto
```

Check the tables:

```powershell
docker compose exec postgres psql -U plantsignal -d plantsignal -c "\dt"
```

---

## 7. Test the broker by hand

Terminal 1 — listen as the backend to everything:

```powershell
docker compose exec mosquitto mosquitto_sub -u backend -P <MQTT_BACKEND_PASSWORD> -t "plantsignal/#" -v
```

Terminal 2 — publish as the device:

```powershell
docker compose exec mosquitto mosquitto_pub -u PLANT_4D43F0 -P <DEV_DEVICE_PASSWORD> -t plantsignal/PLANT_4D43F0/telemetry -m hello
```

Terminal 1 shows `plantsignal/PLANT_4D43F0/telemetry hello`.

**Check the ACL:** publish as `PLANT_4D43F0` to `plantsignal/PLANT_OTHER/telemetry`. Terminal 1 must show **nothing** (Mosquitto drops it without an error). A wrong password must be refused with "not authorised".

---

## 8. Backend on your PC

Run the backend directly with Node while you develop (fast restarts with `--watch`); the database and broker stay in Docker.

`server/backend/package.json`:

```json
{
  "name": "plantsignal-backend",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=22" },
  "scripts": {
    "dev": "node --watch --env-file=../.env src/index.js",
    "start": "node src/index.js",
    "fake-device": "node --env-file=../.env scripts/fake-device.js"
  }
}
```

Install the three libraries (this also fills in `dependencies` and creates `package-lock.json` — commit both):

```powershell
cd server\backend
npm install fastify mqtt pg
```

`server/backend/src/index.js` — the first slice: save what devices send, plus two HTTP endpoints:

```js
import Fastify from 'fastify';
import mqtt from 'mqtt';
import pg from 'pg';

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });

// ---------- MQTT: device → database ----------
const broker = mqtt.connect(process.env.MQTT_URL, {
  username: 'backend',
  password: process.env.MQTT_BACKEND_PASSWORD,
  clientId: 'plantsignal-backend',
});

broker.on('connect', () => {
  console.log('MQTT connected');
  broker.subscribe(
    ['plantsignal/+/telemetry', 'plantsignal/+/event', 'plantsignal/+/status'],
    { qos: 1 },
  );
});
broker.on('error', (err) => console.error('MQTT error:', err.message));

broker.on('message', async (topic, payload) => {
  const [, deviceId, kind] = topic.split('/');
  const text = payload.toString();
  try {
    if (kind === 'status') {
      await db.query(
        'UPDATE device SET online = $2, last_seen = now() WHERE id = $1',
        [deviceId, text === 'online'],
      );
    } else if (kind === 'telemetry') {
      const m = JSON.parse(text);
      await db.query(
        `INSERT INTO reading (device_id, ts, raw, moisture, tank_ok, rssi)
         VALUES ($1, COALESCE($2::timestamptz, now()), $3, $4, $5, $6)`,
        [deviceId, m.ts ?? null, m.raw ?? null, m.moisture ?? null, m.tankOk ?? null, m.rssi ?? null],
      );
      await db.query(
        'UPDATE device SET last_seen = now(), firmware_version = COALESCE($2, firmware_version) WHERE id = $1',
        [deviceId, m.fw ?? null],
      );
    } else if (kind === 'event') {
      const e = JSON.parse(text);
      await db.query(
        `INSERT INTO watering_event (id, device_id, ts, type, cause, ml, reason, payload)
         VALUES ($1, $2, COALESCE($3::timestamptz, now()), $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        [e.id, deviceId, e.ts ?? null, e.type, e.cause ?? null, e.ml ?? null, e.reason ?? null, e],
      );
    }
    console.log(topic, text);
  } catch (err) {
    console.error(`Could not handle ${topic}: ${err.message}`);
  }
});

// ---------- HTTP API for the app ----------
const app = Fastify({ routerOptions: { ignoreTrailingSlash: true } });  // /devices and /devices/ both work

app.get('/health', async () => {
  await db.query('SELECT 1');
  return { ok: true, mqtt: broker.connected };
});

app.get('/devices', async () => {
  const { rows } = await db.query(
    'SELECT id, online, last_seen, firmware_version FROM device ORDER BY id',
  );
  return rows;
});

app.get('/devices/:id/readings', async (req) => {
  const { rows } = await db.query(
    `SELECT ts, raw, moisture, tank_ok, rssi FROM reading
     WHERE device_id = $1 ORDER BY ts DESC LIMIT 50`,
    [req.params.id],
  );
  return rows;
});

const port = Number(process.env.PORT ?? 3000);
await app.listen({ host: '0.0.0.0', port });
console.log(`HTTP on http://localhost:${port}`);
```

`server/backend/scripts/fake-device.js` — a pretend base unit, so you can test without hardware:

```js
import mqtt from 'mqtt';

const id = process.env.DEV_DEVICE_ID;
const t = (name) => `plantsignal/${id}/${name}`;

const c = mqtt.connect(process.env.MQTT_URL, {
  username: id,
  password: process.env.DEV_DEVICE_PASSWORD,
  clientId: id,
  will: { topic: t('status'), payload: 'offline', qos: 1, retain: true },
});

c.on('connect', () => {
  console.log(`connected as ${id}`);
  c.publish(t('status'), 'online', { qos: 1, retain: true });
  const send = () => {
    const msg = {
      ts: new Date().toISOString(),
      raw: 2000 + Math.round(Math.random() * 400),
      moisture: 30 + Math.round(Math.random() * 20),
      tankOk: true,
      rssi: -50,
      fw: 'fake-0.1',
    };
    c.publish(t('telemetry'), JSON.stringify(msg));
    console.log('sent', msg);
  };
  send();
  setInterval(send, 5000);
});
c.on('error', (err) => { console.error(err.message); process.exit(1); });
```

Run it (two terminals in `server\backend`):

```powershell
npm run dev            # terminal 1: backend → "MQTT connected", "HTTP on ..."
npm run fake-device    # terminal 2: a reading every 5 s
```

Check:
- the backend terminal prints each message;
- <http://localhost:3000/health> → `{"ok":true,"mqtt":true}`;
- <http://localhost:3000/devices> → `PLANT_4D43F0` with `online: true`;
- <http://localhost:3000/devices/PLANT_4D43F0/readings> → a list of readings;
- stop the fake device with Ctrl+C: about 1–2 minutes later the backend prints `status offline` (Last Will), and `device.online` becomes `false`.

---

## 9. The real ESP32 talks to your PC

1. **Same network.** The ESP32 and the PC must be on the same Wi-Fi. In the bench test the ESP32 uses the phone hotspot, so connect the PC to the same hotspot. (Some hotspots block devices from seeing each other; then use a home router.)
2. **Your PC's IP:** `ipconfig` → "IPv4 Address" of the Wi-Fi adapter, e.g. `192.168.43.20`. It can change when you reconnect.
3. **Windows Firewall:** allow port 1883 in PowerShell **as administrator**. Hotspots are often classified as a "Public" network, hence `-Profile Any`. Remove the rule when you no longer need it.
   ```powershell
   New-NetFirewallRule -DisplayName "PlantSignal MQTT dev" -Direction Inbound -Protocol TCP -LocalPort 1883 -Action Allow -Profile Any
   ```
4. **Arduino IDE:** Library Manager → install **PubSubClient** (Nick O'Leary).
5. Create `prototypes/firmware/mqtt_telemetry_test/mqtt_telemetry_test.ino`. It joins the Wi-Fi already saved on the board by the BLE provisioning test. Keep the placeholders in Git and type your real values only locally:

```cpp
#include <WiFi.h>
#include <PubSubClient.h>

const char* MQTT_HOST = "192.168.43.20";   // your PC's IPv4 from ipconfig
const char* DEVICE_ID = "PLANT_4D43F0";
const char* MQTT_PASS = "change-me";       // DEV_DEVICE_PASSWORD from server/.env

WiFiClient net;
PubSubClient mqtt(net);
unsigned long lastSend = 0;

String topic(const char* name) { return String("plantsignal/") + DEVICE_ID + "/" + name; }

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    // Last Will: the broker publishes "offline" (retained) if we disappear
    if (mqtt.connect(DEVICE_ID, DEVICE_ID, MQTT_PASS, topic("status").c_str(), 1, true, "offline")) {
      mqtt.publish(topic("status").c_str(), "online", true);
      Serial.println("ok");
    } else {
      Serial.printf("failed, rc=%d\n", mqtt.state());   // 5 = wrong user/password
      delay(3000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.begin();                     // Wi-Fi saved by the provisioning test
  // WiFi.begin("ssid", "password"); // or type it here (don't commit)
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }
  Serial.printf("\nWi-Fi OK, IP %s\n", WiFi.localIP().toString().c_str());
  mqtt.setServer(MQTT_HOST, 1883);
  mqtt.setBufferSize(512);          // default 256 B is too small for later messages
}

void loop() {
  connectMqtt();
  mqtt.loop();
  if (millis() - lastSend > 10000) {   // every 10 s for testing (5 min in the real firmware)
    lastSend = millis();
    char msg[128];
    snprintf(msg, sizeof msg, "{\"raw\":%d,\"rssi\":%d,\"fw\":\"mqtt-test-0.1\"}",
             analogRead(34), WiFi.RSSI());
    mqtt.publish(topic("telemetry").c_str(), msg);
    Serial.println(msg);
  }
}
```

Use the same partition scheme as the BLE test only if you combine the two sketches; this one alone fits the default.

Expected: Serial Monitor prints `MQTT connecting... ok` and a JSON line every 10 s; the backend prints the same messages; `/devices/PLANT_4D43F0/readings` shows real `raw` values. Unplug the ESP32 → `offline` after about 1–2 minutes. Write the results in [BENCH_TESTS.en.md](BENCH_TESTS.en.md) as the next step.

---

## 10. Backend in its own container

`server/backend/Dockerfile`:

```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
USER node
CMD ["node", "src/index.js"]
```

`server/backend/.dockerignore`:

```text
node_modules
npm-debug.log
```

Stop `npm run dev` first (two backends with the same MQTT client ID keep disconnecting each other), then in `server/`:

```powershell
docker compose --profile full up -d --build
docker compose logs -f backend
```

Check <http://localhost:3000/health> again. From now on you can choose: everything in Docker, or database + broker in Docker and the backend with `npm run dev`.

---

## 11. Everyday commands (in `server/`)

| Command | What it does |
|---|---|
| `docker compose up -d` | Start database + broker |
| `docker compose --profile full up -d --build` | Start everything, rebuild the backend |
| `docker compose ps` | What is running |
| `docker compose logs -f mosquitto` | Follow broker logs (also `backend`, `postgres`) |
| `docker compose stop` | Stop, keep data |
| `docker compose down` | Remove containers, keep data |
| `docker compose down -v` | Remove containers **and all data** (database re-created from `db/init`) |
| `docker compose exec postgres psql -U plantsignal -d plantsignal` | SQL console |
| `docker compose kill -s SIGHUP mosquitto` | Reload passwords/ACL after adding a device |

## Troubleshooting

| Problem | Cause / fix |
|---|---|
| `port is already allocated` on 5432 | A local PostgreSQL is running. Stop it, or map `"127.0.0.1:5433:5432"` and use port 5433 in `DATABASE_URL`. |
| Mosquitto `Restarting (13)`, log says `Unable to open pwfile` | The `passwd` file is missing, in the wrong folder, or not readable — run the `chmod 0644` command from step 6. |
| `Connection refused: Not authorized` | Wrong username/password, or the user is missing from `passwd` — reload after adding. |
| Messages from a device never arrive | ACL: the topic must start with `plantsignal/<its own username>/`. |
| ESP32 `rc=-2` | It can't reach the PC: wrong IP, different network, firewall, or hotspot client isolation. |
| Backend: `password authentication failed` | `DB_PASSWORD` was changed after the database was created. The password is set only on first start: `docker compose down -v`. |
| Schema change not applied | `db/init` runs only on an empty database: `docker compose down -v`. |
| Backend: `relation "device" does not exist` | Same as above — the volume existed before the SQL files. |
| `\dt` → *Did not find any relations* | An init file failed, or the volume existed before the files. The files run in **alphabetical order**, so keep the `001_` / `002_` prefixes (the seed must run after the schema). Check `docker compose logs postgres`, then `docker compose down -v`. |

---

## 12. Later: production server (outline)

When the local setup works, the same `server/` folder goes onto a VPS with a domain name:

- add a `docker-compose.prod.yml` override: Mosquitto publishes **8883** with TLS (listener 8883 + certificates) and **stops publishing 1883**; the backend and Postgres publish no ports;
- add a **Caddy** container for HTTPS on 443 in front of the backend;
- Let's Encrypt certificate for the domain; Mosquitto must reload when it renews; the firmware switches to `WiFiClientSecure` with the ISRG Root X1 CA;
- firewall: only 443 and 8883 open;
- daily `pg_dump` backup.

These steps are described in [ARCHITECTURE.en.md → Mosquitto setup](ARCHITECTURE.en.md#mosquitto-setup) and [Deployment](ARCHITECTURE.en.md#deployment).

[Architecture](ARCHITECTURE.en.md) · [Bench tests](BENCH_TESTS.en.md) · [Electronics](ELECTRONICS.en.md)
