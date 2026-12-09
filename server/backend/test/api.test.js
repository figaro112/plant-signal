// Runs the real backend against docker-compose.test.yaml, with fake base units on MQTT.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { after, before, test } from 'node:test';
import mqtt from 'mqtt';
import pg from 'pg';

process.env.DATABASE_URL = 'postgres://plantsignal:test@127.0.0.1:55432/plantsignal';
const MQTT_URL = 'mqtt://127.0.0.1:51883';
const PORT = 3199;
const env = {
  ...process.env, MQTT_URL, MQTT_BACKEND_PASSWORD: 'test', PORT, JOBS_INTERVAL_MS: 300,
  DEV_ENDPOINTS: '', INSECURE_PASSWORD_RESET: '', TRUST_PROXY: 'true',   // lets each test user have its own address
};
const A = 'PLANT_AAAAAA';
const B = 'PLANT_BBBBBB';
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
let server;
let serverLog = '';
const open = [];

async function until(what, fn) {
  for (let i = 0; i < 100; i++) {
    const value = await fn();
    if (value) return value;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.fail(`Timed out: ${what}\n${serverLog}`);
}

async function startServer() {
  server = spawn(process.execPath, ['src/index.js'], { env });
  for (const s of [server.stdout, server.stderr]) s.on('data', (d) => { serverLog += d; });
  await until('server start', () => fetch(`http://127.0.0.1:${PORT}/health`).then((r) => r.json()).then((h) => h.mqtt, () => false));
}
async function stopServer() {
  const closed = new Promise((r) => server.once('exit', r));
  server.kill();
  await closed;
}

let nextIp = 1;
function client(token) {
  const ip = `10.0.0.${nextIp++}`;
  const call = async (status, method, path, body) => {
    const res = await fetch(`http://127.0.0.1:${PORT}${path}`, {
      method,
      headers: {
        'x-forwarded-for': ip,
        ...(call.token && { authorization: `Bearer ${call.token}` }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    assert.equal(res.status, status, `${method} ${path}: ${text}\n${res.status >= 500 ? serverLog : ''}`);
    return text ? JSON.parse(text) : null;
  };
  call.token = token;
  return call;
}

async function register(name) {
  const api = client();
  const { token, user } = await api(201, 'POST', '/auth/register', { username: name, email: `${name}@Example.com`, password: 'password1' });
  return Object.assign(api, { token, user });
}

async function live(token) {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/live`);
  open.push(() => ws.close());
  const messages = [];
  const state = { messages, closed: null, wait: (type, ok = () => true) => until(`live ${type}`, () => messages.find((m) => m.type === type && ok(m))) };
  ws.onmessage = (e) => messages.push(JSON.parse(e.data));
  ws.onclose = (e) => { state.closed = e.code; };
  await new Promise((r) => { ws.onopen = r; });
  ws.send(JSON.stringify({ type: 'auth', token }));
  return state;
}

async function device(id) {
  const t = (name) => `plantsignal/${id}/${name}`;
  const c = await mqtt.connectAsync(MQTT_URL, {
    username: id, password: 'test', clientId: id, will: { topic: t('status'), payload: 'offline', qos: 1, retain: true },
  });
  open.push(() => c.end(true));
  const d = {
    configs: [], cmds: [], ack: true, client: c,
    send: (name, m) => c.publishAsync(t(name), typeof m === 'string' ? m : JSON.stringify(m), { qos: 1, retain: name === 'status' }),
  };
  c.on('message', (topic, payload) => {
    const m = JSON.parse(payload.toString());
    if (topic.endsWith('/cmd')) return d.cmds.push(m);
    d.configs.push(m);
    if (d.ack) d.send('config/ack', { version: m.version, ok: true });
  });
  await c.subscribeAsync([t('config'), t('cmd')], { qos: 1 });
  await d.send('status', 'online');
  return d;
}

before(async () => {
  // A database as the old db/init scripts left it, with data in it.
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await db.query(`
    CREATE TABLE device (id text PRIMARY KEY, firmware_version text, online boolean NOT NULL DEFAULT false,
      last_seen timestamptz, created_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE reading (id bigserial PRIMARY KEY, device_id text NOT NULL REFERENCES device(id) ON DELETE CASCADE,
      ts timestamptz NOT NULL, raw integer, moisture real, tank_ok boolean, rssi integer);
    CREATE INDEX reading_device_ts ON reading (device_id, ts DESC);
    CREATE TABLE watering_event (id text PRIMARY KEY, device_id text NOT NULL REFERENCES device(id) ON DELETE CASCADE,
      ts timestamptz NOT NULL, type text NOT NULL, cause text, ml integer, reason text, payload jsonb NOT NULL);
    INSERT INTO device (id) VALUES ('${A}');
    INSERT INTO reading (device_id, ts, raw) VALUES ('${A}', now() - interval '1 day', 1234);
    INSERT INTO watering_event (id, device_id, ts, type, ml, payload)
      VALUES ('e-1-1', '${A}', now() - interval '1 day', 'watered', 30, '{"id":"e-1-1"}');`);
  for (const id of [A, B]) execFileSync(process.execPath, ['scripts/add-device.js', id, 'paircode'], { env });
  await startServer();
});

after(async () => {
  for (const close of open) close();
  if (server?.exitCode === null) await stopServer();
  await db.end();
});

test('the upgrade keeps old data', async () => {
  const { rows } = await db.query('SELECT event_id, ml FROM watering_event');
  assert.deepEqual(rows, [{ event_id: 'e-1-1', ml: 30 }]);
  assert.equal((await db.query('SELECT raw FROM reading')).rows[0].raw, 1234);
});

test('accounts', async () => {
  const api = await register('eva');
  await client()(409, 'POST', '/auth/register', { username: 'x', email: 'EVA@example.com', password: 'password1' });
  await client()(400, 'POST', '/auth/register', { username: 'x', email: 'x@example.com', password: 'short' });
  await client()(401, 'GET', '/pots');
  await client('nonsense')(401, 'GET', '/me');
  await client()(404, 'GET', '/devices');   // development only
  await client()(401, 'POST', '/auth/login', { email: 'eva@example.com', password: 'wrong' });
  await client()(401, 'POST', '/auth/login', { email: 'nobody@example.com', password: 'wrong' });

  const second = client((await client()(200, 'POST', '/auth/login', { email: 'Eva@example.com', password: 'password1' })).token);
  const ws = await live(second.token);
  await ws.wait('ready');
  assert.equal((await api(200, 'PUT', '/me', { username: 'Eva N', email: 'eva@example.com' })).username, 'Eva N');
  await api(403, 'POST', '/me/password', { currentPassword: 'wrong', newPassword: 'password2' });
  await api(204, 'POST', '/me/password', { currentPassword: 'password1', newPassword: 'password2' });
  await second(401, 'GET', '/me');                             // other phones are signed out
  await until('socket closed', () => ws.closed === 4401);
  await api(200, 'GET', '/me');
  await api(204, 'POST', '/auth/logout');
  await api(401, 'GET', '/me');

  // --- forgot password: off by default, testing only
  const reset = { email: 'EVA@example.com', newPassword: 'password3' };
  assert.equal((await client()(503, 'POST', '/auth/reset-password', reset)).error, 'reset_unavailable');
  const { token } = await client()(200, 'POST', '/auth/login', { email: 'eva@example.com', password: 'password2' });
  await stopServer();
  env.INSECURE_PASSWORD_RESET = 'true';
  await startServer();
  const phone = await live(token);
  await phone.wait('ready');
  await client()(404, 'POST', '/auth/reset-password', { ...reset, email: 'nobody@example.com' });
  await client()(204, 'POST', '/auth/reset-password', reset);
  await client(token)(401, 'GET', '/me');
  await until('signed out', () => phone.closed === 4401);
  await client()(401, 'POST', '/auth/login', { email: 'eva@example.com', password: 'password2' });
  await client()(200, 'POST', '/auth/login', { email: 'eva@example.com', password: 'password3' });

  const guesser = client();
  for (let i = 0; i < 10; i++) await guesser(401, 'POST', '/auth/login', { email: 'eva@example.com', password: 'x' });
  await guesser(429, 'POST', '/auth/login', { email: 'eva@example.com', password: 'x' });
  const bad = await live('nonsense');
  await until('bad token refused', () => bad.closed === 4401);
});

test('a pot from claim to delete', async () => {
  const owner = await register('owner');
  const friend = await register('friend');
  const ws = await live(owner.token);
  await ws.wait('ready');
  const scan = { deviceId: A, pop: 'paircode' };
  const claim = { ...scan, name: 'Basil', species: 'Ocimum basilicum', mode: 'auto' };
  await owner(403, 'POST', '/devices/check', { ...scan, pop: 'wrong' });
  assert.deepEqual(await owner(200, 'POST', '/devices/check', scan), { status: 'free', ready: false });
  assert.equal((await owner(409, 'POST', '/devices/claim', claim)).error, 'device_offline');
  const esp = await device(A);
  await until('online', async () => (await db.query('SELECT online FROM device WHERE id = $1', [A])).rows[0].online);

  // --- claim
  assert.deepEqual(await owner(200, 'POST', '/devices/check', scan), { status: 'free', ready: true });
  await owner(403, 'POST', '/devices/claim', { ...claim, pop: 'wrong' });
  await owner(403, 'POST', '/devices/claim', { ...claim, deviceId: 'PLANT_000000' });
  const pot = await owner(201, 'POST', '/devices/claim', claim);
  const url = `/pots/${pot.id}`;
  assert.deepEqual(pot.goodRange, { min: 45, max: 70 });
  assert.equal(pot.reading, null);          // the previous owner's data stays hidden
  assert.equal(pot.lastWatering, null);
  assert.deepEqual(pot.calibration, { dry: 3090, wet: 900 });
  assert.deepEqual(await owner(200, 'POST', '/devices/check', scan), { status: 'yours', potId: pot.id });
  assert.deepEqual(await friend(200, 'POST', '/devices/check', scan), { status: 'owned' });
  await ws.wait('config', (m) => m.ok);
  assert.deepEqual(esp.configs.at(-1).calib, { dry: 3090, wet: 900 });
  assert.equal((await owner(409, 'POST', '/devices/claim', claim)).error, 'already_yours');
  assert.equal((await friend(409, 'POST', '/devices/claim', claim)).error, 'already_owned');
  await friend(404, 'GET', url);

  // --- calibration and Water now
  assert.deepEqual((await owner(200, 'PUT', url, { species: 'Monstera deliciosa' })).goodRange, { min: 30, max: 55 });
  assert.deepEqual((await owner(200, 'PUT', url, { species: 'Ocimum basilicum' })).goodRange, { min: 45, max: 70 });
  await owner(400, 'PUT', url, { calibration: { dry: 1000, wet: 900 } });
  await owner(200, 'PUT', url, { calibration: { dry: 3000, wet: 900 }, location: 'Kitchen' });
  await until('calibration sent', () => esp.configs.at(-1).calib?.dry === 3000);
  const { commandId } = await owner(202, 'POST', `${url}/water`, { ml: 20 });
  await until('command', () => esp.cmds.length === 1);
  assert.equal(esp.cmds[0].id, commandId);
  assert.equal(esp.cmds[0].ml, 20);
  assert.ok(commandId.length < 32);         // buffer size in the firmware
  await owner(202, 'POST', `${url}/water`);
  await owner(400, 'POST', `${url}/water`, { ml: 301 });
  await owner(202, 'POST', `${url}/reset-wifi`);
  await until('reset command', () => esp.cmds.at(-1).type === 'reset_wifi');

  // --- events: a duplicate counts once, the same id with other content is a new event
  const watered = { id: 'e-1-1', ts: new Date().toISOString(), type: 'watered', ml: 20, cause: 'cmd', cmd: commandId };
  await esp.send('event', watered);
  await esp.send('event', watered);
  await esp.send('event', { ...watered, ml: 25, ts: new Date(Date.now() + 1).toISOString() });
  await esp.send('event', 'not json');
  await esp.send('event', { id: 'e-9', ts: 'rubbish', type: 'watered' });
  await ws.wait('event', (m) => m.event.ml === 25);
  const stats = await owner(200, 'GET', `${url}/stats?period=week`);
  assert.equal(stats.waterMl, 45);
  assert.equal(stats.waterings, 2);
  assert.equal(stats.perDay.length, 7);
  assert.equal(stats.doses.length, 2);
  assert.equal(stats.perDay.at(-1).ml, 45);
  assert.equal((await owner(200, 'GET', `${url}/stats?period=month`)).perDay.length, 30);
  await owner(400, 'GET', `${url}/stats?period=year`);
  const events = await owner(200, 'GET', `${url}/events`);
  assert.deepEqual(events.map((e) => e.ml), [25, 20]);
  assert.deepEqual((await owner(200, 'GET', `${url}/events?before=${events[0].id}`)).map((e) => e.ml), [20]);

  // --- readings and the tank alert
  const telemetry = (m) => esp.send('telemetry', { raw: 2000, moisture: 50, calibrated: true, tankOk: true, rssi: -50, fw: '0.1.0', ...m });
  await telemetry({ tankOk: false });
  const { alert } = await ws.wait('alert', (m) => m.alert.type === 'tank_low');
  assert.equal((await owner(409, 'POST', `${url}/water`)).error, 'tank_low');
  await owner(204, 'POST', `/alerts/${alert.id}/resolve`);
  await telemetry({ tankOk: false, raw: 2001 });
  await ws.wait('reading', (m) => m.raw === 2001);
  assert.equal((await owner(200, 'GET', '/alerts')).alerts.length, 0);   // a closed alert stays closed
  await esp.send('event', { id: 'e-1-5', type: 'tank_refilled' });
  await ws.wait('event', (m) => m.event.type === 'tank_refilled');
  assert.equal((await owner(200, 'GET', url)).reading.tankOk, true, 'the event is newer than the reading');
  await owner(202, 'POST', `${url}/water`);                              // known before the next reading
  await telemetry({ raw: 2002 });
  await ws.wait('reading', (m) => m.raw === 2002);

  // --- the estimate for automatic mode: 60 -> 50 in 10 hours, watering point 45 -> about 5 h left
  await db.query(`UPDATE pot SET created_at = now() - interval '3 days' WHERE id = $1`, [pot.id]);
  await db.query(`DELETE FROM watering_event WHERE device_id = $1`, [A]);
  await db.query(`DELETE FROM reading WHERE device_id = $1`, [A]);
  await db.query(
    `INSERT INTO reading (device_id, ts, moisture, tank_ok) SELECT $1, now() - h * interval '1 hour', 50 + h, true FROM generate_series(0, 10) h`,
    [A],
  );
  const full = await owner(200, 'GET', url);
  assert.ok(Math.abs(new Date(full.nextWatering.at) - Date.now() - 5 * 3600_000) < 600_000, JSON.stringify(full.nextWatering));
  assert.equal(full.history.moisture.length, 11);

  // --- settings
  await owner(400, 'PUT', `${url}/config`, { mode: 'auto', auto: { waterBelow: 0, doseMl: 35, maxPerDay: 2 } });
  await owner(400, 'PUT', `${url}/config`, { mode: 'schedule', schedule: { days: [1], time: '07:30', doseMl: 40, skipIfAbove: null } });
  await owner(400, 'PUT', `${url}/config`, { mode: 'schedule', schedule: { days: [1], time: '7:30', doseMl: 40, skipIfAbove: -1 } });
  const { version } = await owner(202, 'PUT', `${url}/config`, { mode: 'manual', manual: { remindBelow: 40 } });
  await ws.wait('config', (m) => m.version === version && m.ok);
  assert.ok(JSON.stringify(esp.configs.at(-1)).length < 900);            // firmware buffer: 1024 with the topic
  const { config } = await owner(200, 'GET', url);
  assert.equal(config.status, 'confirmed');
  assert.ok(config.confirmedAt);
  assert.equal(config.auto.waterBelow, 45);                              // the other modes keep their settings

  // --- the dry reminder closes itself
  await esp.send('event', { id: 'e-1-6', type: 'dry', moisture: 38 });
  const dry = await ws.wait('alert', (m) => m.alert.type === 'dry');
  await telemetry({ moisture: 39 });
  await telemetry({ moisture: 41 });
  await ws.wait('alert_resolved', (m) => m.alertId === dry.alert.id);

  // --- sharing
  const ask = { pop: 'paircode', message: 'Hi' };
  await friend(403, 'POST', `/devices/${A}/share-requests`, { pop: 'wrong' });
  const first = await friend(201, 'POST', `/devices/${A}/share-requests`, ask);
  assert.equal((await friend(409, 'POST', `/devices/${A}/share-requests`, ask)).error, 'already_requested');
  await friend(204, 'DELETE', `/share-requests/${first.id}`);
  await owner(404, 'POST', `/share-requests/${first.id}/approve`);
  const late = await friend(201, 'POST', `/devices/${A}/share-requests`, ask);
  await db.query(`UPDATE share_request SET expires_at = now() WHERE id = $1`, [late.id]);
  await until('expired', async () => (await friend(200, 'GET', '/share-requests'))[0].status === 'expired');
  await until('expired alert closed', async () => (await owner(200, 'GET', '/alerts')).alerts.length === 0);
  const request = await friend(201, 'POST', `/devices/${A}/share-requests`, ask);
  const [shareAlert] = (await owner(200, 'GET', '/alerts')).alerts;
  assert.equal(shareAlert.data.username, 'friend');
  await owner(409, 'POST', `/alerts/${shareAlert.id}/resolve`);
  await friend(404, 'POST', `/share-requests/${request.id}/approve`);    // can't approve yourself
  await owner(204, 'POST', `/share-requests/${request.id}/approve`);

  const friendWs = await live(friend.token);
  await friendWs.wait('ready');
  assert.equal((await friend(200, 'GET', '/pots'))[0].role, 'shared');
  await friend(202, 'POST', `${url}/water`);
  await friend(202, 'PUT', `${url}/config`, { mode: 'manual' });
  for (const [method, path, body] of [
    ['PUT', '', { name: 'X' }], ['DELETE', ''], ['GET', '/members'], ['POST', '/reset-wifi'], ['DELETE', `/members/${owner.user.id}`],
  ]) await friend(403, method, url + path, body);
  await friend(503, 'POST', `${url}/advice`);
  assert.equal((await owner(200, 'GET', `${url}/members`)).length, 2);
  await owner(404, 'DELETE', `${url}/members/${owner.user.id}`);         // the owner can't be removed
  await owner(204, 'DELETE', `${url}/members/${friend.user.id}`);
  await friendWs.wait('pot_removed');
  await friend(404, 'GET', url);

  // --- events sent while the backend is down are not lost
  await stopServer();
  await esp.send('event', { id: 'e-2-1', ts: new Date().toISOString(), type: 'watered', ml: 77 });
  await startServer();
  await until('event after restart', async () => (await owner(200, 'GET', url)).lastWatering?.ml === 77);

  // --- offline: Last Will, alert after 30 minutes (once), settings wait for the device
  esp.client.stream.destroy();
  esp.client.end(true);
  await until('offline', async () => !(await owner(200, 'GET', url)).device.online);
  assert.equal((await owner(409, 'POST', `${url}/water`)).error, 'device_offline');
  assert.equal((await owner(200, 'GET', '/alerts')).alerts.length, 0);
  await db.query(`UPDATE device SET offline_since = now() - interval '31 minutes' WHERE id = $1`, [A]);
  const offline = await until('offline alert', async () => (await owner(200, 'GET', '/alerts')).alerts[0]);
  assert.equal(offline.type, 'offline');
  await owner(204, 'POST', `/alerts/${offline.id}/resolve`);
  await owner(202, 'PUT', `${url}/config`, {
    mode: 'schedule', schedule: { days: [1, 2, 3, 4, 5, 6, 7], time: '07:30', doseMl: 40, skipIfAbove: -1 },
  });
  assert.equal((await owner(200, 'GET', url)).config.status, 'pending');
  await new Promise((r) => setTimeout(r, 700));
  assert.equal((await owner(200, 'GET', '/alerts')).alerts.length, 0);
  const back = await device(A);
  const confirmed = await until('confirmed', async () => {
    const p = await owner(200, 'GET', url);
    return p.config.status === 'confirmed' && p.device.online && p;
  });
  assert.match(confirmed.nextWatering.date, /^\d{4}-\d\d-\d\d$/);

  // --- delete: the unit is released, and can be added again only after it has handled that
  back.ack = false;
  await owner(204, 'DELETE', url);
  await until('released', () => back.configs.at(-1).released);
  assert.deepEqual(Object.keys(back.configs.at(-1)).sort(), ['released', 'version']);
  assert.deepEqual(await friend(200, 'POST', '/devices/check', scan), { status: 'free', ready: false });
  assert.equal((await owner(409, 'POST', '/devices/claim', claim)).error, 'device_offline');
  await back.send('config/ack', { version: back.configs.at(-1).version, ok: true });
  await back.send('status', 'offline');     // waiting for Bluetooth setup
  const ready = async () => (await friend(200, 'POST', '/devices/check', scan)).ready;
  await until('unit offline', async () => !(await db.query('SELECT online FROM device WHERE id = $1', [A])).rows[0].online);
  assert.equal(await ready(), false);
  await back.send('status', 'online');      // set up again
  await until('unit online', async () => (await db.query('SELECT online FROM device WHERE id = $1', [A])).rows[0].online);
  assert.equal(await ready(), true);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM reading WHERE device_id = $1', [A])).rows[0].n, 0);
  const lastVersion = back.configs.at(-1).version;
  const again = await friend(201, 'POST', '/devices/claim', claim);
  assert.ok(again.config.version > lastVersion);

  // The ESP32 sends whole seconds: its first reading can look slightly older than the pot.
  const { rows: [{ since }] } = await db.query('SELECT created_at AS since FROM pot WHERE id = $1', [again.id]);
  const reading = (msBefore, raw) => back.send('telemetry', { ts: new Date(since - msBefore).toISOString(), raw, moisture: 40, tankOk: true });
  await reading(60_000, 1111);
  await reading(900, 2222);
  await until('both saved', async () => (await db.query('SELECT 1 FROM reading WHERE device_id = $1', [A])).rowCount === 2);
  assert.equal((await friend(200, 'GET', `/pots/${again.id}`)).reading.raw, 2222);
  await db.query('DELETE FROM reading WHERE raw = 2222');
  assert.equal((await friend(200, 'GET', `/pots/${again.id}`)).reading, null);
});

test('two people claiming the same unit: only one wins', async () => {
  const users = await Promise.all(['ann', 'bob'].map(register));
  await device(B);
  await until('online', async () => (await db.query('SELECT online FROM device WHERE id = $1', [B])).rows[0].online);
  const results = await Promise.allSettled(users.map((u) =>
    u(201, 'POST', '/devices/claim', { deviceId: B, pop: 'paircode', name: 'Race', mode: 'manual' })));
  assert.deepEqual(results.map((r) => r.status).sort(), ['fulfilled', 'rejected']);
});

test('the calibration upgrade sends the estimate to existing pots', async () => {
  const { readFile } = await import('node:fs/promises');
  const sql = await readFile(new URL('../migrations/003_default_calibration.sql', import.meta.url), 'utf8');
  const tx = await db.connect();
  try {
    await tx.query('BEGIN');
    await tx.query('ALTER TABLE pot ALTER cal_dry DROP NOT NULL, ALTER cal_wet DROP NOT NULL');
    await tx.query('UPDATE pot SET cal_dry = NULL, cal_wet = NULL WHERE device_id = $1', [B]);
    await tx.query(`UPDATE device SET config = config - 'calib' WHERE id = $1`, [B]);
    const state = async () => (await tx.query(
      `SELECT d.id, d.config, d.config_version AS v, p.cal_dry,
         (SELECT max(version) FROM settings_version WHERE pot_id = p.id) AS latest
       FROM device d JOIN pot p ON p.device_id = d.id ORDER BY d.id`)).rows;
    const [oldA, oldB] = await state();
    await tx.query(sql);
    const [newA, newB] = await state();
    assert.deepEqual(newA, oldA);           // already calibrated: unchanged
    assert.equal(newB.cal_dry, 3090);
    assert.ok(Number(newB.v) > Number(oldB.v));
    assert.equal(newB.latest, newB.v);
    assert.deepEqual(newB.config, { ...oldB.config, version: Number(newB.v), calib: { dry: 3090, wet: 900 } });
  } finally {
    await tx.query('ROLLBACK');
    tx.release();
  }
});

test('next scheduled watering uses local time', async () => {
  const { nextSchedule } = await import('../src/pots.js');
  const at = (iso, days, time) => nextSchedule({ days, time }, new Date(iso)).date;
  assert.equal(at('2026-12-07T06:00:00Z', [1], '07:30'), '2026-12-07');   // Monday 07:00 in Bratislava
  assert.equal(at('2026-12-07T06:30:00Z', [1], '07:30'), '2026-12-14');   // 07:30: already started
  assert.equal(at('2026-12-06T23:30:00Z', [1], '07:30'), '2026-12-07');   // already Monday there
  const { db: pool } = await import('../src/db.js');
  await pool.end();
});
