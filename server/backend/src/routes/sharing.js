import { raiseAlert, resolveShareAlert } from '../alerts.js';
import { checkSecret, requireUser } from '../auth.js';
import { db, transaction } from '../db.js';
import { fail } from '../errors.js';
import { notifyUsers } from '../live.js';
import { publishConfig } from '../mqtt.js';
import { potSummaries } from '../pots.js';
import { sendPush } from '../push.js';
import { defaultConfig, goodRange, mode, storeConfig } from '../settings.js';

const params = { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } };
const text = (maxLength) => ({ type: 'string', maxLength });
const slow = { rateLimit: { max: 10, timeWindow: '1 minute' } };

// An unknown device and a wrong pairing code give the same answer.
async function checkPairingCode(deviceId, pop) {
  const { rows: [d] } = await db.query('SELECT pop_hash FROM device WHERE id = $1', [deviceId]);
  if (!await checkSecret(pop, d?.pop_hash)) throw fail(403, 'bad_pairing_code', 'Unknown base unit or wrong pairing code.');
}

// A unit can be added only while it is connected, and not before it has handled the "released" message
// of its last owner. So after a removal someone must set it up over Bluetooth again.
const READY = `d.online AND (d.config->'released' IS NULL OR d.config_ack_version IS NOT DISTINCT FROM d.config_version)`;

export async function sharingRoutes(app) {
  app.addHook('onRequest', requireUser);

  // Right after the QR scan. ready = the unit is connected and can be claimed without Wi-Fi setup.
  app.post('/devices/check', {
    config: slow,
    schema: {
      body: {
        type: 'object',
        additionalProperties: false,
        required: ['deviceId', 'pop'],
        properties: { deviceId: text(32), pop: text(64) },
      },
    },
  }, async (req) => {
    await checkPairingCode(req.body.deviceId, req.body.pop);
    const { rows: [d] } = await db.query(
      `SELECT p.id AS "potId", m.role, ${READY} AS ready FROM device d
       LEFT JOIN pot p ON p.device_id = d.id LEFT JOIN pot_member m ON m.pot_id = p.id AND m.user_id = $2
       WHERE d.id = $1`,
      [req.body.deviceId, req.user.id],
    );
    if (d.role) return { status: 'yours', potId: d.potId };
    if (d.potId) return { status: 'owned' };
    return { status: 'free', ready: d.ready };
  });

  app.post('/devices/claim', {
    config: slow,
    schema: {
      body: {
        type: 'object',
        additionalProperties: false,
        required: ['deviceId', 'pop', 'name', 'mode'],
        properties: {
          deviceId: text(32),
          pop: text(64),
          name: { ...text(60), minLength: 1, pattern: '\\S' },
          species: text(100),
          location: text(100),
          mode,
        },
      },
    },
  }, async (req, reply) => {
    const { deviceId, pop, name, species = '', location = '' } = req.body;
    await checkPairingCode(deviceId, pop);
    const range = goodRange(species);
    const potId = await transaction(async (tx) => {
      const { rows: [device] } = await tx.query(`SELECT ${READY} AS ready FROM device d WHERE id = $1 FOR UPDATE`, [deviceId]);
      const { rows: [taken] } = await tx.query(
        'SELECT m.role FROM pot p LEFT JOIN pot_member m ON m.pot_id = p.id AND m.user_id = $2 WHERE p.device_id = $1',
        [deviceId, req.user.id],
      );
      if (taken?.role) throw fail(409, 'already_yours', 'This pot is already in your list.');
      if (taken) throw fail(409, 'already_owned', 'This pot already has an owner.');
      if (!device.ready) throw fail(409, 'device_offline', 'The base unit is not connected. Set up its Wi-Fi first.');
      const { rows: [pot] } = await tx.query(
        `INSERT INTO pot (device_id, name, species, location, good_min, good_max)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [deviceId, name.trim(), species, location, ...range],
      );
      await tx.query(`INSERT INTO pot_member (pot_id, user_id, role) VALUES ($1, $2, 'owner')`, [pot.id, req.user.id]);
      await storeConfig(tx, pot, defaultConfig(req.body.mode, range), req.user.id);
      return pot.id;
    });
    await publishConfig(deviceId);
    reply.code(201);
    return (await potSummaries(req.user.id, potId))[0];
  });

  app.post('/devices/:deviceId/share-requests', {
    config: slow,
    schema: {
      body: {
        type: 'object',
        additionalProperties: false,
        required: ['pop'],
        properties: { pop: text(64), message: text(300) },
      },
    },
  }, async (req, reply) => {
    const { deviceId } = req.params;
    const { pop, message = '' } = req.body;
    await checkPairingCode(deviceId, pop);
    const { rows: [pot] } = await db.query(
      'SELECT p.id, m.role FROM pot p LEFT JOIN pot_member m ON m.pot_id = p.id AND m.user_id = $2 WHERE p.device_id = $1',
      [deviceId, req.user.id],
    );
    if (!pot) throw fail(409, 'not_owned', 'This base unit has no owner. Add it as your own pot.');
    if (pot.role) throw fail(409, 'already_yours', 'This pot is already in your list.');
    const { rows: [request] } = await db.query(
      `INSERT INTO share_request (pot_id, requester_id, message) VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING RETURNING id, status, expires_at AS "expiresAt"`,
      [pot.id, req.user.id, message],
    );
    if (!request) throw fail(409, 'already_requested', 'You have already asked. The owner has not answered yet.');
    const { username, email } = req.user;
    await raiseAlert(pot.id, 'share_request', { requestId: request.id, username, email, message });
    reply.code(201);
    return request;
  });

  // Requests I have sent. Nothing about the owner.
  app.get('/share-requests', async (req) => {
    const { rows } = await db.query(
      `SELECT s.id, p.device_id AS "deviceId", s.status, s.created_at AS "createdAt", s.expires_at AS "expiresAt"
       FROM share_request s JOIN pot p ON p.id = s.pot_id WHERE s.requester_id = $1 ORDER BY s.created_at DESC LIMIT 20`,
      [req.user.id],
    );
    return rows;
  });

  app.delete('/share-requests/:id', { schema: { params } }, async (req, reply) => {
    const { rowCount } = await db.query(
      `UPDATE share_request SET status = 'cancelled', answered_at = now()
       WHERE id = $1 AND requester_id = $2 AND status = 'pending'`,
      [req.params.id, req.user.id],
    );
    if (!rowCount) throw fail(404, 'not_found', 'There is no open request to cancel.');
    await resolveShareAlert(req.params.id);
    return reply.code(204).send();
  });

  for (const [action, status] of [['approve', 'approved'], ['decline', 'declined']]) {
    app.post(`/share-requests/:id/${action}`, { schema: { params } }, async (req, reply) => {
      const request = await transaction(async (tx) => {
        const { rows: [r] } = await tx.query(
          `UPDATE share_request s SET status = $3, answered_at = now() FROM pot_member m
           WHERE s.id = $1 AND m.pot_id = s.pot_id AND m.user_id = $2 AND m.role = 'owner'
             AND s.status = 'pending' AND s.expires_at > now()
           RETURNING s.id, s.pot_id, s.requester_id`,
          [req.params.id, req.user.id, status],
        );
        if (!r) throw fail(404, 'not_found', 'There is no open request to answer.');
        if (status === 'approved') {
          await tx.query(`INSERT INTO pot_member (pot_id, user_id, role) VALUES ($1, $2, 'shared')`, [r.pot_id, r.requester_id]);
        }
        return r;
      });
      await resolveShareAlert(request.id);
      const message = { type: 'share_request', requestId: request.id, status };
      notifyUsers([request.requester_id], message);
      await sendPush([request.requester_id], message);
      return reply.code(204).send();
    });
  }
}
