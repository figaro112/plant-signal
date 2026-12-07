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
// const app = Fastify({ routerOptions: {ignoreTrailingSlash: true}});
const app = Fastify();


app.get('/health', async () => {
  await db.query('SELECT 1');
  return { ok: true, mqtt: broker.connected };
});

app.get('/devices/:id/readings', async (req) => {
  const { rows } = await db.query(
    `SELECT ts, raw, moisture, tank_ok, rssi FROM reading
     WHERE device_id = $1 ORDER BY ts DESC LIMIT 50`,
    [req.params.id],
  );
  return rows;
});

app.get('/devices', async () => {
  const { rows } = await db.query(
    'SELECT id, online, last_seen, firmware_version FROM device ORDER BY id',
  );
  return rows;
});

const port = Number(process.env.PORT ?? 3000);
await app.listen({ host: '0.0.0.0', port });
console.log(`HTTP on http://localhost:${port}`);