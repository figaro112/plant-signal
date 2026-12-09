import { readFile } from 'node:fs/promises';
import { db } from '../db.js';
import { fail } from '../errors.js';

// No sign-in! Only for development: on when DEV_ENDPOINTS=true in server/.env.
export async function devRoutes(app) {
  // A page with a button for every endpoint. The file is not in Git, so it can be missing.
  app.get('/test', async (req, reply) => {
    const html = await readFile(new URL('./test-page.html', import.meta.url), 'utf8').catch(() => null);
    if (html === null) throw fail(404, 'not_found', 'src/routes/test-page.html is missing (it is not in Git).');
    return reply.type('text/html; charset=utf-8').send(html);
  });

  app.get('/devices', async () => {
    // pot and owner are null when nobody owns the device.
    const { rows } = await db.query(
      `SELECT d.id, d.online, d.last_seen, d.firmware_version, p.name AS pot, u.username AS owner
       FROM device d
       LEFT JOIN pot p ON p.device_id = d.id
       LEFT JOIN pot_member m ON m.pot_id = p.id AND m.role = 'owner'
       LEFT JOIN app_user u ON u.id = m.user_id
       ORDER BY d.id`,
    );
    return rows;
  });

  app.get('/devices/:id/readings', async (req) => {
    const { rows } = await db.query(
      'SELECT ts, raw, moisture, tank_ok, rssi FROM reading WHERE device_id = $1 ORDER BY ts DESC LIMIT 50',
      [req.params.id],
    );
    return rows;
  });
}
