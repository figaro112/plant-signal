import { randomUUID } from 'node:crypto';
import mqtt from 'mqtt';
import { raiseAlert, resolveAlerts } from './alerts.js';
import { db } from './db.js';
import { fail } from './errors.js';
import { notifyPot } from './live.js';

export let broker;
let connectedAt = 0;
export const connectedForMs = () => (broker.connected ? Date.now() - connectedAt : 0);

export function startMqtt() {
  broker = mqtt.connect(process.env.MQTT_URL, {
    username: 'backend',
    password: process.env.MQTT_BACKEND_PASSWORD,
    clientId: 'plantsignal-backend',
    clean: false,   // Mosquitto keeps events for us while the backend is down
  });
  broker.on('connect', () => {
    console.log('MQTT connected');
    connectedAt = Date.now();
    broker.subscribe(
      ['telemetry', 'event', 'status', 'config/ack'].map((t) => `plantsignal/+/${t}`),
      { qos: 1 },
    );
    resendConfigs(false).catch((err) => console.error('Could not resend settings:', err.message));
  });
  broker.on('error', (err) => console.error('MQTT error:', err.message));
  // Handles messages one by one. Mosquitto gets its confirmation only after the data is saved.
  broker.handleMessage = (packet, done) => { receive(packet).then(() => done()); };
}

async function receive(packet) {
  const text = packet.payload.toString();
  for (let attempt = 1; ; attempt++) {
    try {
      await handle(packet.topic, text, packet.retain);
      console.log(packet.topic, text);
      return;
    } catch (err) {
      // SQLSTATE 22/23 = bad data, SyntaxError = not JSON: trying again wouldn't help.
      const badMessage = err instanceof SyntaxError || err instanceof TypeError || /^2[23]/.test(err.code ?? '');
      if (badMessage || attempt === 5) {
        console.error(`Message dropped, ${packet.topic}: ${err.message}`);
        return;
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

async function handle(topic, text, retained) {
  const [, deviceId, ...rest] = topic.split('/');
  const kind = rest.join('/');
  const { rows: [device] } = await db.query(
    `SELECT d.id, d.online, p.id AS "potId", p.created_at AS "potSince"
     FROM device d LEFT JOIN pot p ON p.device_id = d.id WHERE d.id = $1`,
    [deviceId],
  );
  if (!device) return console.warn(`Unknown device ${deviceId}: register it with "npm run add-device"`);
  if (kind === 'status') {
    if (text === 'online' || text === 'offline') await setOnline(device, text === 'online', !retained);
    return;
  }
  const m = JSON.parse(text);
  if (kind === 'telemetry') await onTelemetry(device, m);
  else if (kind === 'event') await onEvent(device, m);
  else if (kind === 'config/ack') await onConfigAck(device, m);
}

export async function setOnline(device, online, seenNow) {
  await db.query(
    `UPDATE device SET
       offline_since = CASE WHEN $2 THEN NULL WHEN online THEN now() ELSE COALESCE(offline_since, now()) END,
       online = $2,
       last_seen = CASE WHEN $2 AND $3 THEN now() ELSE last_seen END
     WHERE id = $1`,
    [device.id, online, seenNow],
  );
  if (!device.potId) return;
  if (online) await resolveAlerts(device.potId, 'offline');
  if (online !== device.online) await notifyPot(device.potId, { type: 'status', online });
}

// The ESP32 sends whole seconds, so its first message after a claim can look up to a second older than
// the pot and would be hidden as a previous owner's. The 1 ms is for the microseconds a Date drops.
function messageTime(device, ts) {
  const early = ts && device.potSince ? device.potSince - new Date(ts) : -1;
  return early >= 0 && early <= 2000 ? new Date(+device.potSince + 1) : ts ?? null;
}

async function onTelemetry(device, m) {
  // Without a calibration the device's moisture is only a guess, so only the raw value is kept.
  const moisture = m.calibrated === false ? null : m.moisture ?? null;
  const tankOk = m.tankOk ?? null;
  const { rows: [last] } = await db.query(
    'SELECT tank_ok FROM reading WHERE device_id = $1 ORDER BY ts DESC LIMIT 1',
    [device.id],
  );
  const { rows: [reading] } = await db.query(
    `INSERT INTO reading (device_id, ts, raw, moisture, tank_ok, rssi)
     VALUES ($1, COALESCE($2::timestamptz, now()), $3, $4, $5, $6) RETURNING ts`,
    [device.id, messageTime(device, m.ts), m.raw ?? null, moisture, tankOk, m.rssi ?? null],
  );
  await db.query('UPDATE device SET firmware_version = COALESCE($2, firmware_version) WHERE id = $1', [device.id, m.fw ?? null]);
  await setOnline(device, true, true);
  if (!device.potId) return;

  await notifyPot(device.potId, { type: 'reading', ts: reading.ts, raw: m.raw ?? null, moisture, tankOk, rssi: m.rssi ?? null });
  if (tankOk === true) await resolveAlerts(device.potId, 'tank_low');
  // Only on the change to empty: an alert the user closed shouldn't return every 5 minutes.
  if (tankOk === false && last?.tank_ok !== false) await raiseAlert(device.potId, 'tank_low');
  if (moisture !== null) {
    const { rows } = await db.query(
      `SELECT 1 FROM alert WHERE pot_id = $1 AND type = 'dry' AND resolved_at IS NULL
       AND (data->>'below')::real <= $2::real`,
      [device.potId, moisture],
    );
    if (rows.length) await resolveAlerts(device.potId, 'dry');
  }
}

async function onEvent(device, e) {
  const { rows: [saved] } = await db.query(
    `INSERT INTO watering_event (event_id, device_id, ts, type, cause, ml, reason, payload)
     VALUES ($1, $2, COALESCE($3::timestamptz, now()), $4, $5, $6, $7, $8)
     ON CONFLICT DO NOTHING RETURNING ts`,
    [e.id, device.id, messageTime(device, e.ts), e.type, e.cause ?? null, e.ml ?? null, e.reason ?? null, e],
  );
  // A duplicate, or something that happened before this owner had the pot.
  if (!saved || !device.potId || saved.ts < device.potSince) return;

  await notifyPot(device.potId, { type: 'event', event: { ...e, ts: saved.ts } });
  switch (e.type) {
    case 'tank_low': return raiseAlert(device.potId, 'tank_low');
    case 'tank_refilled': return resolveAlerts(device.potId, 'tank_low');
    case 'sensor_fault': return raiseAlert(device.potId, 'fault', { raw: e.raw ?? null });
    case 'sensor_ok': return resolveAlerts(device.potId, 'fault');
    case 'watered': return resolveAlerts(device.potId, 'dry');
    case 'dry': {
      const { rows: [d] } = await db.query(`SELECT config->'manual'->'remindBelow' AS below FROM device WHERE id = $1`, [device.id]);
      return raiseAlert(device.potId, 'dry', { moisture: e.moisture ?? null, below: d.below });
    }
  }
}

async function onConfigAck(device, { version, ok, error }) {
  await db.query('UPDATE device SET config_ack_version = $2 WHERE id = $1', [device.id, version]);
  if (!device.potId) return;
  const { rowCount } = await db.query(
    `UPDATE settings_version SET confirmed_at = CASE WHEN $3 THEN now() END, error = $4
     WHERE pot_id = $1 AND version = $2 AND confirmed_at IS NULL`,
    [device.potId, version, ok === true, ok === true ? null : error ?? 'rejected'],
  );
  if (rowCount) await notifyPot(device.potId, { type: 'config', version, ok: ok === true, error });
}

// ---------- server → device ----------

// While the broker is unreachable this does nothing: the settings are in the database and
// resendConfigs() sends them after the next connect.
export async function publishConfig(deviceId) {
  const { rows: [d] } = await db.query('SELECT config FROM device WHERE id = $1', [deviceId]);
  if (d?.config && broker.connected) {
    broker.publish(`plantsignal/${deviceId}/config`, JSON.stringify(d.config), { qos: 1, retain: true });
  }
}

export async function resendConfigs(onlineOnly) {
  const { rows } = await db.query(
    `SELECT id FROM device WHERE config IS NOT NULL AND config_ack_version IS DISTINCT FROM config_version
     AND (online OR NOT $1)`,
    [onlineOnly],
  );
  for (const { id } of rows) await publishConfig(id);
}

// Commands are never kept for later: the device must be online now.
export function sendCommand(deviceId, command) {
  if (!broker.connected) throw fail(503, 'broker_unavailable', 'The server cannot reach the base units right now.');
  const cmd = {
    id: `c-${randomUUID().slice(0, 13)}`,
    ...command,
    expiresAt: new Date(Date.now() + 2 * 60_000).toISOString(),
  };
  broker.publish(`plantsignal/${deviceId}/cmd`, JSON.stringify(cmd), { qos: 1 });
  return { commandId: cmd.id, expiresAt: cmd.expiresAt };
}
