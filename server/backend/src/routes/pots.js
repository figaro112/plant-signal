import { requireUser } from '../auth.js';
import { db, transaction } from '../db.js';
import { fail } from '../errors.js';
import { notifyPot, notifyUsers, potUserIds } from '../live.js';
import { publishConfig, sendCommand } from '../mqtt.js';
import { potSummaries, requirePot } from '../pots.js';
import { changeConfig, configSchema, doseMl, goodRange as rangeFor, storeDeviceConfig, TIME_ZONE } from '../settings.js';

const uuid = { type: 'string', format: 'uuid' };
const params = { type: 'object', properties: { id: uuid, userId: uuid } };
const schema = { params };
const object = (properties, required = []) => ({ type: 'object', additionalProperties: false, required, properties });
const raw = { type: 'integer', minimum: 0, maximum: 4095 };
const percent = { type: 'integer', minimum: 0, maximum: 100 };

async function requireOnline(pot) {
  const { rows: [d] } = await db.query('SELECT online FROM device WHERE id = $1', [pot.device_id]);
  if (!d.online) throw fail(409, 'device_offline', 'The base unit is offline.');
}

// A change of the tank is reported at once as an event; the next reading can be 5 minutes away.
async function tankIsLow(pot) {
  const { rows: [tank] } = await db.query(
    `SELECT low FROM (
       (SELECT ts, NOT tank_ok AS low FROM reading
        WHERE device_id = $1 AND tank_ok IS NOT NULL ORDER BY ts DESC LIMIT 1)
       UNION ALL
       (SELECT ts, type = 'tank_low' FROM watering_event
        WHERE device_id = $1 AND type IN ('tank_low', 'tank_refilled') ORDER BY ts DESC, id DESC LIMIT 1)
     ) t ORDER BY ts DESC LIMIT 1`,
    [pot.device_id],
  );
  return tank?.low === true;
}

export async function potRoutes(app) {
  app.addHook('onRequest', requireUser);

  app.get('/pots', async (req) => potSummaries(req.user.id));

  // The summary plus the last 2 days for the chart.
  app.get('/pots/:id', { schema }, async (req) => {
    const pot = await requirePot(req.user.id, req.params.id);
    const [summary] = await potSummaries(req.user.id, pot.id);
    const { rows: moisture } = await db.query(
      `SELECT date_bin('30 minutes', ts, 'epoch') AS ts, round(avg(moisture)::numeric, 1)::real AS moisture
       FROM reading WHERE device_id = $1 AND moisture IS NOT NULL AND ts >= GREATEST($2, now() - interval '2 days')
       GROUP BY 1 ORDER BY 1`,
      [pot.device_id, pot.created_at],
    );
    const { rows: waterings } = await db.query(
      `SELECT ts, ml, cause FROM watering_event
       WHERE device_id = $1 AND type = 'watered' AND ts >= GREATEST($2, now() - interval '2 days') ORDER BY ts`,
      [pot.device_id, pot.created_at],
    );
    return { ...summary, history: { moisture, waterings } };
  });

  // Fields that aren't sent keep their values. A new species brings its own good range, unless one is sent.
  app.put('/pots/:id', {
    schema: {
      params,
      body: object({
        name: { type: 'string', minLength: 1, maxLength: 60, pattern: '\\S' },
        species: { type: 'string', maxLength: 100 },
        location: { type: 'string', maxLength: 100 },
        goodRange: object({ min: percent, max: percent }, ['min', 'max']),
        calibration: object({ dry: raw, wet: raw }, ['dry', 'wet']),
      }),
    },
  }, async (req) => {
    const pot = await requirePot(req.user.id, req.params.id, { owner: true });
    const { name, species, location, calibration } = req.body;
    let { goodRange } = req.body;
    if (!goodRange && species !== undefined && species !== pot.species) {
      const [min, max] = rangeFor(species);
      goodRange = { min, max };
    }
    if (goodRange && goodRange.min >= goodRange.max) {
      throw fail(400, 'bad_range', 'The range minimum must be below its maximum.');
    }
    if (calibration && calibration.dry - calibration.wet < 300) {
      throw fail(400, 'bad_calibration', 'The dry value must be at least 300 above the wet value.');
    }
    await db.query(
      `UPDATE pot SET name = COALESCE($2, name), species = COALESCE($3, species), location = COALESCE($4, location),
         good_min = COALESCE($5, good_min), good_max = COALESCE($6, good_max),
         cal_dry = COALESCE($7, cal_dry), cal_wet = COALESCE($8, cal_wet)
       WHERE id = $1`,
      [pot.id, name?.trim(), species, location, goodRange?.min, goodRange?.max, calibration?.dry, calibration?.wet],
    );
    if (calibration) await changeConfig(pot.id, {}, req.user.id);   // the device needs the new calibration
    await notifyPot(pot.id, { type: 'pot_changed' });
    return (await potSummaries(req.user.id, pot.id))[0];
  });

  // Frees the base unit for a new owner and deletes its history. "released" makes the unit delete its
  // watering settings and Wi-Fi and wait for Bluetooth setup. An offline unit gets it when it reconnects.
  app.delete('/pots/:id', { schema }, async (req, reply) => {
    const pot = await requirePot(req.user.id, req.params.id, { owner: true });
    const users = await potUserIds(pot.id);
    await transaction(async (tx) => {
      const { rowCount } = await tx.query('DELETE FROM pot WHERE id = $1', [pot.id]);
      if (!rowCount) throw fail(404, 'not_found', 'Pot not found.');
      await tx.query('DELETE FROM reading WHERE device_id = $1', [pot.device_id]);
      await tx.query('DELETE FROM watering_event WHERE device_id = $1', [pot.device_id]);
      await storeDeviceConfig(tx, pot.device_id, { released: true });
    });
    await publishConfig(pot.device_id);
    notifyUsers(users, { type: 'pot_removed', potId: pot.id });
    return reply.code(204).send();
  });

  // 202: saved and sent. The WebSocket sends {"type":"config"} when the device has answered.
  app.put('/pots/:id/config', { schema: { params, body: configSchema } }, async (req, reply) => {
    const pot = await requirePot(req.user.id, req.params.id);
    const version = await changeConfig(pot.id, req.body, req.user.id);
    await notifyPot(pot.id, { type: 'config_pending', version });
    reply.code(202);
    return { version, status: 'pending' };
  });

  // 202: sent. The result comes as a "watered" or "blocked" event with cmd = commandId.
  app.post('/pots/:id/water', {
    schema: { params, body: { ...object({ ml: doseMl }), type: ['object', 'null'] } },
  }, async (req, reply) => {
    const pot = await requirePot(req.user.id, req.params.id);
    await requireOnline(pot);
    if (await tankIsLow(pot)) throw fail(409, 'tank_low', 'Refill the water tank first.');
    reply.code(202);
    return sendCommand(pot.device_id, { type: 'water', ...req.body });
  });

  app.post('/pots/:id/reset-wifi', { schema }, async (req, reply) => {
    const pot = await requirePot(req.user.id, req.params.id, { owner: true });
    await requireOnline(pot);
    reply.code(202);
    return sendCommand(pot.device_id, { type: 'reset_wifi' });
  });

  app.get('/pots/:id/stats', {
    schema: { params, querystring: object({ period: { enum: ['week', 'month'] } }) },
  }, async (req) => {
    const pot = await requirePot(req.user.id, req.params.id);
    const period = req.query.period ?? 'week';
    const days = period === 'week' ? 7 : 30;
    // Whole local days, today included.
    const { rows: [{ from }] } = await db.query(
      `SELECT GREATEST($1::timestamptz,
         (date_trunc('day', now() AT TIME ZONE $2) - ($3::int - 1) * interval '1 day') AT TIME ZONE $2) AS from`,
      [pot.created_at, TIME_ZONE, days],
    );
    const { rows: [totals] } = await db.query(
      `SELECT COALESCE(sum(ml) FILTER (WHERE type = 'watered'), 0)::int AS "waterMl",
              count(*) FILTER (WHERE type = 'watered')::int AS waterings,
              count(*) FILTER (WHERE type = 'blocked')::int AS blocked,
              (extract(epoch FROM max(ts) FILTER (WHERE type = 'watered') - min(ts) FILTER (WHERE type = 'watered')) / 3600
                / NULLIF(count(*) FILTER (WHERE type = 'watered') - 1, 0))::real AS "avgHoursBetween"
       FROM watering_event WHERE device_id = $1 AND ts >= $2`,
      [pot.device_id, from],
    );
    const { rows: perDay } = await db.query(
      `SELECT to_char(day, 'YYYY-MM-DD') AS date, COALESCE(sum(e.ml), 0)::int AS ml, count(e.id)::int AS waterings
       FROM generate_series(date_trunc('day', now() AT TIME ZONE $2) - ($3::int - 1) * interval '1 day',
                            date_trunc('day', now() AT TIME ZONE $2), interval '1 day') AS day
       LEFT JOIN watering_event e ON e.device_id = $1 AND e.type = 'watered' AND e.ts >= $4
         AND date_trunc('day', e.ts AT TIME ZONE $2) = day
       GROUP BY day ORDER BY day`,
      [pot.device_id, TIME_ZONE, days, from],
    );
    const { rows: moisture } = await db.query(
      `SELECT date_bin($3::interval, ts, 'epoch') AS ts, round(avg(moisture)::numeric, 1)::real AS moisture
       FROM reading WHERE device_id = $1 AND ts >= $2 AND moisture IS NOT NULL GROUP BY 1 ORDER BY 1`,
      [pot.device_id, from, period === 'week' ? '3 hours' : '12 hours'],
    );
    const { rows: doses } = await db.query(
      `SELECT ts, ml, cause FROM watering_event WHERE device_id = $1 AND type = 'watered' AND ts >= $2 ORDER BY ts`,
      [pot.device_id, from],
    );
    const { rows: [{ avg }] } = await db.query(
      'SELECT round(avg(moisture)::numeric, 1)::real AS avg FROM reading WHERE device_id = $1 AND ts >= $2',
      [pot.device_id, from],
    );
    return { period, ...totals, avgMoisture: avg, perDay, moisture, doses };
  });

  // Newest first, 50 at a time. For the next page, pass the last event's id as ?before=.
  app.get('/pots/:id/events', {
    schema: { params, querystring: object({ before: { type: 'string', pattern: '^[0-9]{1,15}$' } }) },
  }, async (req) => {
    const pot = await requirePot(req.user.id, req.params.id);
    const { rows } = await db.query(
      `SELECT id, ts, type, cause, ml, reason, payload FROM watering_event
       WHERE device_id = $1 AND ts >= $2
         AND ($3::bigint IS NULL OR (ts, id) < (SELECT ts, id FROM watering_event WHERE id = $3 AND device_id = $1))
       ORDER BY ts DESC, id DESC LIMIT 50`,
      [pot.device_id, pot.created_at, req.query.before ?? null],
    );
    return rows;
  });

  app.get('/pots/:id/members', { schema }, async (req) => {
    const pot = await requirePot(req.user.id, req.params.id, { owner: true });
    const { rows } = await db.query(
      `SELECT u.id, u.username, u.email, m.role, m.added_at AS "addedAt"
       FROM pot_member m JOIN app_user u ON u.id = m.user_id WHERE m.pot_id = $1 ORDER BY m.role, m.added_at`,
      [pot.id],
    );
    return rows;
  });

  app.delete('/pots/:id/members/:userId', { schema }, async (req, reply) => {
    const pot = await requirePot(req.user.id, req.params.id, { owner: true });
    const { rowCount } = await db.query(
      `DELETE FROM pot_member WHERE pot_id = $1 AND user_id = $2 AND role = 'shared'`,
      [pot.id, req.params.userId],
    );
    if (!rowCount) throw fail(404, 'not_found', 'This person has no shared access.');
    notifyUsers([req.params.userId], { type: 'pot_removed', potId: pot.id });
    return reply.code(204).send();
  });

  // PREPARED, NOT BUILT: the care assistant (photo + question). The provider call goes here.
  app.post('/pots/:id/advice', { schema }, async (req) => {
    await requirePot(req.user.id, req.params.id);
    throw fail(503, 'advice_unavailable', 'The care assistant is not available yet.');
  });

  // "Needs action" (not resolved) and recent activity, for all my pots.
  app.get('/alerts', async (req) => {
    const { rows: alerts } = await db.query(
      `SELECT a.id, a.pot_id AS "potId", p.name AS "potName", a.type, a.data, a.created_at AS "createdAt"
       FROM alert a JOIN pot p ON p.id = a.pot_id JOIN pot_member m ON m.pot_id = p.id AND m.user_id = $1
       WHERE a.resolved_at IS NULL AND (a.type <> 'share_request' OR m.role = 'owner')
       ORDER BY (a.type = 'share_request') DESC, a.created_at DESC`,
      [req.user.id],
    );
    const { rows: activity } = await db.query(
      `SELECT p.id AS "potId", p.name AS "potName", e.id, e.ts, e.type, e.cause, e.ml, e.reason
       FROM watering_event e JOIN pot p ON p.device_id = e.device_id AND e.ts >= p.created_at
       JOIN pot_member m ON m.pot_id = p.id AND m.user_id = $1
       WHERE e.type <> 'boot' ORDER BY e.ts DESC LIMIT 30`,
      [req.user.id],
    );
    return { alerts, activity };
  });

  app.post('/alerts/:id/resolve', { schema }, async (req, reply) => {
    const { rows: [alert] } = await db.query(
      `SELECT a.* FROM alert a JOIN pot_member m ON m.pot_id = a.pot_id AND m.user_id = $2
       WHERE a.id = $1 AND (a.type <> 'share_request' OR m.role = 'owner')`,
      [req.params.id, req.user.id],
    );
    if (!alert) throw fail(404, 'not_found', 'Alert not found.');
    if (alert.type === 'share_request') throw fail(409, 'answer_request', 'Approve or decline the request instead.');
    await db.query('UPDATE alert SET resolved_at = COALESCE(resolved_at, now()) WHERE id = $1', [alert.id]);
    await notifyPot(alert.pot_id, { type: 'alert_resolved', alertId: alert.id });
    return reply.code(204).send();
  });
}
