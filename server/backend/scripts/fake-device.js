// Pretends to be a base unit: sends readings, confirms settings, answers commands.
// Development only. Runs next to the real ESP32 and other fake devices, each in its own terminal:
//
//   npm run fake-device           PLANT_FA0001, pairing code fake0001
//   npm run fake-device -- 2      PLANT_FA0002, pairing code fake0002 (up to 99)
//
// It registers itself in the database and logs in as the "backend" MQTT user, so it needs no setup.
//
// Keys (then Enter): e = tank empty, f = tank full, d = dry soil reminder,
//                    x = sensor fault, o = sensor OK, q = quit (goes offline),
//                    b = Bluetooth setup done (after its pot was removed)
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import mqtt from 'mqtt';

const number = process.argv[2] ?? '1';
if (!/^[1-9][0-9]?$/.test(number)) {
  console.error('Usage: npm run fake-device -- [1-99]');
  process.exit(1);
}
const digits = number.padStart(4, '0');
const id = `PLANT_FA${digits}`;
const pop = `fake${digits}`;
execFileSync(process.execPath, [join(import.meta.dirname, 'add-device.js'), id, pop], { stdio: 'inherit' });

const t = (name) => `plantsignal/${id}/${name}`;
const boot = Date.now();
let seq = 0;
let tankOk = true;
let moisture = 50;
let config = null;
let justSetUp = true;      // no settings message since the last Bluetooth setup
let releasedVersion = 0;   // last "released" message handled

const c = mqtt.connect(process.env.MQTT_URL, {
  username: 'backend',
  password: process.env.MQTT_BACKEND_PASSWORD,
  clientId: id,
  will: { topic: t('status'), payload: 'offline', qos: 1, retain: true },
});

function publish(name, m) {
  c.publish(t(name), JSON.stringify(m), { qos: name === 'telemetry' ? 0 : 1 });
  console.log('sent', name, JSON.stringify(m));
}
const sendEvent = (type, extra) => publish('event', { id: `e-${boot}-${++seq}`, ts: new Date().toISOString(), type, ...extra });
const sendReading = () => publish('telemetry', {
  ts: new Date().toISOString(),
  raw: Math.round(3090 - moisture * 21.9),
  moisture,
  calibrated: Boolean(config?.calib),
  tankOk,
  rssi: -50,
  fw: 'fake-0.2',
});

c.on('connect', () => {
  console.log(`connected as ${id}, pairing code ${pop}. Keys + Enter: e/f tank empty/full, d dry, x/o sensor fault/OK, b Bluetooth setup done, q quit`);
  c.subscribe([t('config'), t('cmd')], { qos: 1 });
  c.publish(t('status'), 'online', { qos: 1, retain: true });
  sendReading();
});
c.on('error', (err) => { console.error(err.message); process.exit(1); });

c.on('message', (topic, payload) => {
  const m = JSON.parse(payload.toString());
  console.log('got', topic, JSON.stringify(m));
  if (topic === t('config')) {
    const firstMessage = justSetUp;
    justSetUp = false;
    config = m.released ? null : m;
    publish('config/ack', { version: m.version, ok: true });
    if (!m.released || m.version === releasedVersion) return;
    releasedVersion = m.version;
    if (firstMessage) return;   // like the firmware: keeps the Wi-Fi it has just been given
    c.publish(t('status'), 'offline', { qos: 1, retain: true }, () => c.end());
    console.log('POT REMOVED: offline, waiting for Bluetooth setup. Press b + Enter when the app would send the Wi-Fi.');
  } else if (!config) {
    sendEvent('blocked', { cause: 'cmd', reason: 'no_config', cmd: m.id });
  } else if (m.type === 'water') {
    if (!tankOk) return sendEvent('blocked', { cause: 'cmd', reason: 'tank_low', cmd: m.id });
    const ml = m.ml ?? config?.[config.mode]?.doseMl ?? 30;
    setTimeout(() => {   // the "pump" runs for 2 seconds
      moisture = Math.min(95, moisture + 10);
      sendEvent('watered', { ml, requestedMl: ml, cause: 'cmd', cmd: m.id, stop: 'dose_reached' });
      sendReading();
    }, 2000);
  } else if (m.type === 'reset_wifi') {
    sendEvent('wifi_reset', { cmd: m.id });
  }
});

setInterval(() => {
  moisture = Math.max(5, Math.round((moisture - 0.2) * 10) / 10);
  if (c.connected) sendReading();
}, 10_000);

createInterface({ input: process.stdin }).on('line', (key) => {
  if (key === 'e') { tankOk = false; sendEvent('tank_low'); }
  else if (key === 'f') { tankOk = true; sendEvent('tank_refilled'); }
  else if (key === 'd') { moisture = 20; sendEvent('dry', { moisture }); }
  else if (key === 'x') sendEvent('sensor_fault', { raw: 0 });
  else if (key === 'o') sendEvent('sensor_ok', { raw: 2000 });
  else if (key === 'b' && !c.connected) { justSetUp = true; c.reconnect(); }
  else if (key === 'q' && !c.connected) process.exit(0);
  else if (key === 'q') c.publish(t('status'), 'offline', { qos: 1, retain: true }, () => process.exit(0));
});
