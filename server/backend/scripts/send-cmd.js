// Sends a one-off command to a base unit (.../cmd) and prints what the device reports.
//
//   npm run send-cmd -- water          "Water now" with the mode's dose
//   npm run send-cmd -- water 20       "Water now", 20 ml
//   npm run send-cmd -- reset_wifi     turn Bluetooth Wi-Fi setup on (old Wi-Fi kept 10 min)
//
// The command expires after 2 minutes, so a late delivery never waters.
import mqtt from 'mqtt';

const id = process.env.DEV_DEVICE_ID;
const [type = 'water', ml] = process.argv.slice(2);
if (!['water', 'reset_wifi'].includes(type)) {
  console.error('Usage: npm run send-cmd -- water [ml] | reset_wifi');
  process.exit(1);
}

const cmd = {
  id: `c-${Date.now()}`,
  type,
  expiresAt: new Date(Date.now() + 2 * 60 * 1000).toISOString(),
};
if (type === 'water' && ml) cmd.ml = Number(ml);

const c = mqtt.connect(process.env.MQTT_URL, {
  username: 'backend',
  password: process.env.MQTT_BACKEND_PASSWORD,
  clientId: `backend-tool-${process.pid}`,
});
let done = false;
const finish = () => { done = true; c.end(); };
c.on('error', (err) => { if (done) return; console.error(err.message); process.exit(1); });
c.on('connect', () => {
  c.subscribe(`plantsignal/${id}/event`, { qos: 1 }, () => {
    c.publish(`plantsignal/${id}/cmd`, JSON.stringify(cmd), { qos: 1 });
    console.log(`Sent to ${id}:`, JSON.stringify(cmd));
    console.log('Device events for 40 s:');
  });
});
c.on('message', (_topic, payload) => {
  const ev = JSON.parse(payload.toString());
  if (ev.cmd === cmd.id) console.log(' ', payload.toString());
});
setTimeout(finish, 40000).unref();
