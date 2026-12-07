import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { db } from './db.js';
import { fail } from './errors.js';

const scryptAsync = promisify(scrypt);

// Used for passwords and pairing codes.
export async function hashSecret(secret) {
  const salt = randomBytes(16);
  const key = await scryptAsync(secret, salt, 32);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

const DUMMY_HASH = await hashSecret(randomBytes(16).toString('hex'));

// With no stored hash it still does the work, so timing doesn't reveal what exists.
export async function checkSecret(secret, stored) {
  const [salt, key] = (stored ?? DUMMY_HASH).split(':').map((s) => Buffer.from(s, 'hex'));
  const same = timingSafeEqual(await scryptAsync(secret, salt, 32), key);
  return same && Boolean(stored);
}

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export async function createSession(userId) {
  const token = randomBytes(32).toString('base64url');
  const { rows: [s] } = await db.query(
    `INSERT INTO session (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + interval '90 days') RETURNING expires_at`,
    [hashToken(token), userId],
  );
  return { token, expiresAt: s.expires_at };
}

export async function findSession(token) {
  const { rows: [s] } = await db.query(
    `SELECT s.token_hash AS "tokenHash", u.id, u.username, u.email
     FROM session s JOIN app_user u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [hashToken(token)],
  );
  return s && { tokenHash: s.tokenHash, user: { id: s.id, username: s.username, email: s.email } };
}

// Fastify hook for every route that needs a signed-in user.
export async function requireUser(req) {
  const token = /^Bearer (.+)$/i.exec(req.headers.authorization ?? '')?.[1];
  const session = token && await findSession(token);
  if (!session) throw fail(401, 'unauthorized', 'Please sign in.');
  req.user = session.user;
  req.tokenHash = session.tokenHash;
}
