import { checkSecret, createSession, hashSecret, requireUser } from '../auth.js';
import { db } from '../db.js';
import { fail } from '../errors.js';
import { closeSockets } from '../live.js';

const username = { type: 'string', minLength: 1, maxLength: 50, pattern: '\\S' };
const email = { type: 'string', format: 'email', maxLength: 254 };
const newPassword = { type: 'string', minLength: 8, maxLength: 200 };
const anyPassword = { type: 'string', maxLength: 200 };
const body = (properties) => ({
  body: { type: 'object', additionalProperties: false, required: Object.keys(properties), properties },
});
const slow = { rateLimit: { max: 10, timeWindow: '1 minute' } };

const emailTaken = (err) => {
  throw err.code === '23505' ? fail(409, 'email_taken', 'This e-mail is already registered.') : err;
};

export async function publicUserRoutes(app) {
  app.post('/auth/register', { config: slow, schema: body({ username, email, password: newPassword }) }, async (req, reply) => {
    const { rows: [user] } = await db.query(
      'INSERT INTO app_user (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, username, email',
      [req.body.username.trim(), req.body.email.toLowerCase(), await hashSecret(req.body.password)],
    ).catch(emailTaken);
    reply.code(201);
    return { ...await createSession(user.id), user };
  });

  app.post('/auth/login', { config: slow, schema: body({ email, password: anyPassword }) }, async (req) => {
    const { rows: [u] } = await db.query('SELECT * FROM app_user WHERE email = $1', [req.body.email.toLowerCase()]);
    if (!await checkSecret(req.body.password, u?.password_hash)) {
      throw fail(401, 'bad_login', 'Wrong e-mail or password.');
    }
    return { ...await createSession(u.id), user: { id: u.id, username: u.username, email: u.email } };
  });
}

// TESTING ONLY, NOT SECURE: anyone who knows an e-mail can take over the account.
// TO DO: replace it with a reset link sent by e-mail.
const resetAllowed = process.env.INSECURE_PASSWORD_RESET === 'true';
if (resetAllowed) console.warn('WARNING: INSECURE_PASSWORD_RESET is on. Never use it on a public server.');

export async function passwordResetRoute(app) {
  app.post('/auth/reset-password', { config: slow, schema: body({ email, newPassword }) }, async (req, reply) => {
    if (!resetAllowed) throw fail(503, 'reset_unavailable', 'Password reset is not available yet.');
    const { rows: [user] } = await db.query(
      'UPDATE app_user SET password_hash = $2 WHERE email = $1 RETURNING id',
      [req.body.email.toLowerCase(), await hashSecret(req.body.newPassword)],
    );
    if (!user) throw fail(404, 'not_found', 'No account has this e-mail.');
    await db.query('DELETE FROM session WHERE user_id = $1', [user.id]);
    closeSockets((c) => c.userId === user.id);
    return reply.code(204).send();
  });
}

export async function userRoutes(app) {
  app.addHook('onRequest', requireUser);

  app.post('/auth/logout', async (req, reply) => {
    await db.query('DELETE FROM session WHERE token_hash = $1', [req.tokenHash]);
    closeSockets((c) => c.tokenHash === req.tokenHash);
    return reply.code(204).send();
  });

  app.get('/me', async (req) => req.user);

  app.put('/me', { schema: body({ username, email }) }, async (req) => {
    const { rows: [user] } = await db.query(
      'UPDATE app_user SET username = $2, email = $3 WHERE id = $1 RETURNING id, username, email',
      [req.user.id, req.body.username.trim(), req.body.email.toLowerCase()],
    ).catch(emailTaken);
    return user;
  });

  // Signs out every other phone.
  app.post('/me/password', { config: slow, schema: body({ currentPassword: anyPassword, newPassword }) }, async (req, reply) => {
    const { rows: [u] } = await db.query('SELECT password_hash FROM app_user WHERE id = $1', [req.user.id]);
    if (!await checkSecret(req.body.currentPassword, u.password_hash)) {
      throw fail(403, 'bad_password', 'The current password is wrong.');
    }
    await db.query('UPDATE app_user SET password_hash = $2 WHERE id = $1', [req.user.id, await hashSecret(req.body.newPassword)]);
    await db.query('DELETE FROM session WHERE user_id = $1 AND token_hash <> $2', [req.user.id, req.tokenHash]);
    closeSockets((c) => c.userId === req.user.id && c.tokenHash !== req.tokenHash);
    return reply.code(204).send();
  });
}
