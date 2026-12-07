import { raiseAlert, resolveShareAlert } from './alerts.js';
import { db } from './db.js';
import { notifyUsers } from './live.js';
import { connectedForMs, resendConfigs, setOnline } from './mqtt.js';
import { sendPush } from './push.js';

async function runJobs() {
  // Normally the Last Will reports a lost device. This catches what it misses (e.g. Mosquitto
  // itself crashed): no message for 15 minutes, while readings come every 5.
  if (connectedForMs() > 15 * 60_000) {
    const { rows } = await db.query(
      `SELECT d.id, d.online, p.id AS "potId" FROM device d LEFT JOIN pot p ON p.device_id = d.id
       WHERE d.online AND COALESCE(d.last_seen, '-infinity') < now() - interval '15 minutes'`,
    );
    for (const device of rows) await setOnline(device, false, false);
  }

  // Offline for 30 minutes: one alert per outage, even if the user closes it.
  const { rows: offline } = await db.query(
    `SELECT p.id, d.last_seen FROM pot p JOIN device d ON d.id = p.device_id
     WHERE NOT d.online AND GREATEST(d.offline_since, p.created_at) < now() - interval '30 minutes'
       AND NOT EXISTS (SELECT 1 FROM alert a WHERE a.pot_id = p.id AND a.type = 'offline'
                       AND a.created_at >= GREATEST(d.offline_since, p.created_at))`,
  );
  for (const pot of offline) await raiseAlert(pot.id, 'offline', { lastSeen: pot.last_seen });

  const { rows: expired } = await db.query(
    `UPDATE share_request SET status = 'expired' WHERE status = 'pending' AND expires_at <= now()
     RETURNING id, requester_id`,
  );
  for (const r of expired) {
    await resolveShareAlert(r.id);
    const message = { type: 'share_request', requestId: r.id, status: 'expired' };
    notifyUsers([r.requester_id], message);
    await sendPush([r.requester_id], message);
  }

  await db.query('DELETE FROM session WHERE expires_at <= now()');
  await resendConfigs(true);
}

export function startJobs(intervalMs) {
  let running = false;
  return setInterval(async () => {
    if (running) return;
    running = true;
    await runJobs().catch((err) => console.error('Background job failed:', err.message));
    running = false;
  }, intervalMs);
}
