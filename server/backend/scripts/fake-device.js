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
