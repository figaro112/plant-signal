import { db } from './db.js';
import { notifyPot, notifyUsers, potUserIds } from './live.js';
import { sendPush } from './push.js';

// Does nothing when the same kind of alert is already open for this pot.
export async function raiseAlert(potId, type, data = {}) {
  const { rows: [alert] } = await db.query(
    `INSERT INTO alert (pot_id, type, data) VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING RETURNING id, type, data, created_at AS "createdAt"`,
    [potId, type, data],
  );
  if (!alert) return;
  const users = await potUserIds(potId, type === 'share_request');
  notifyUsers(users, { type: 'alert', potId, alert });
  await sendPush(users, { potId, alert });
}

export async function resolveAlerts(potId, type) {
  const { rows } = await db.query(
    'UPDATE alert SET resolved_at = now() WHERE pot_id = $1 AND type = $2 AND resolved_at IS NULL RETURNING id',
    [potId, type],
  );
  for (const { id } of rows) await notifyPot(potId, { type: 'alert_resolved', alertId: id });
}

export async function resolveShareAlert(requestId) {
  await db.query(
    `UPDATE alert SET resolved_at = now()
     WHERE type = 'share_request' AND data->>'requestId' = $1 AND resolved_at IS NULL`,
    [requestId],
  );
}
