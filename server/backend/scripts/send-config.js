// Sends watering settings to a base unit (retained .../config) and waits for its ack.
//
//   npm run send-config -- auto              automatic, water below 35 %
//   npm run send-config -- schedule 07:30    every day at 07:30
//   npm run send-config -- manual            reminder below 30 %, no automatic watering
//   npm run send-config -- file my.json      any JSON file (version is added)
//
// Device: DEV_DEVICE_ID from server/.env. Logs in as the "backend" MQTT user.
import { readFileSync } from 'node:fs';
import mqtt from 'mqtt';

const id = process.env.DEV_DEVICE_ID;
const [preset = 'auto', arg] = process.argv.slice(2);

const common = {
  limits: { maxRuntimeS: 20, settleMin: 1, maxPerDay: 3 },   // settleMin 1 = quick tests
  calib: { dry: 3090, wet: 900 },                            // bench calibration
};
const presets = {
  auto:     { mode: 'auto', auto: { waterBelow: 35, doseMl: 35 } },
  schedule: { mode: 'schedule', schedule: { days: [1, 2, 3, 4, 5, 6, 7], time: arg ?? '07:30', doseMl: 40, skipIfAbove: 55 } },
  manual:   { mode: 'manual', manual: { remindBelow: 30 } },
};

let config;
if (preset === 'file') {
  config = JSON.parse(readFileSync(arg, 'utf8'));
} else if (presets[preset]) {
  config = { ...presets[preset], ...common };
} else {
  console.error('Usage: npm run send-config -- auto | schedule HH:MM | manual | file <path>');
  process.exit(1);
}
config.version = Math.floor(Date.now() / 1000);   // always new, always increasing

const c = mqtt.connect(process.env.MQTT_URL, {
  username: 'backend',
  password: process.env.MQTT_BACKEND_PASSWORD,
  clientId: `backend-tool-${process.pid}`,
});
let done = false;
const finish = () => { done = true; c.end(); };
c.on('error', (err) => { if (done) return; console.error(err.message); process.exit(1); });
c.on('connect', () => {
  c.subscribe(`plantsignal/${id}/config/ack`, { qos: 1 }, () => {
    c.publish(`plantsignal/${id}/config`, JSON.stringify(config), { qos: 1, retain: true });
    console.log(`Sent to ${id}:`, JSON.stringify(config));
    console.log('Waiting for the device to confirm (20 s)...');
  });
});
c.on('message', (_topic, payload) => {
  const ack = JSON.parse(payload.toString());
  if (done || ack.version !== config.version) return;
  console.log(ack.ok ? 'Confirmed by device ✔' : `Rejected by device: ${ack.error}`);
  finish();
});
setTimeout(() => {
  console.log('No answer. Device offline? It will get the settings when it reconnects (retained).');
  finish();
}, 20000).unref();
