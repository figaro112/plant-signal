import { findSession } from './auth.js';
import { db } from './db.js';

// WS /live. The app's first message must be {"type":"auth","token":"..."}. The token isn't in the
// URL because URLs end up in logs.
const clients = new Map();   // socket -> { userId, tokenHash }

export function liveRoute(app) {
  app.get('/live', { websocket: true }, (socket) => {
    socket.isAlive = true;
    socket.on('pong', () => { socket.isAlive = true; });
    socket.on('error', () => {});
    socket.on('close', () => clients.delete(socket));
    const timeout = setTimeout(() => socket.close(4401, 'unauthorized'), 10_000);
    socket.once('message', async (data) => {
      clearTimeout(timeout);
      try {
        const msg = JSON.parse(data.toString());
        const session = msg.type === 'auth' && typeof msg.token === 'string' && await findSession(msg.token);
        if (!session) return socket.close(4401, 'unauthorized');
        if (socket.readyState !== socket.OPEN) return;
        clients.set(socket, { userId: session.user.id, tokenHash: session.tokenHash });
        socket.send(JSON.stringify({ type: 'ready' }));
      } catch {
        socket.close(4400, 'bad message');
      }
    });
  });

  // Drops phones that disappeared without closing the connection.
  const heartbeat = setInterval(() => {
    for (const socket of clients.keys()) {
      if (!socket.isAlive) { socket.terminate(); continue; }
      socket.isAlive = false;
      socket.ping();
    }
  }, 30_000);
  app.addHook('onClose', async () => clearInterval(heartbeat));
}

export function notifyUsers(userIds, message) {
  const text = JSON.stringify(message);
  for (const [socket, c] of clients) if (userIds.includes(c.userId)) socket.send(text);
}

export async function potUserIds(potId, ownerOnly = false) {
  const { rows } = await db.query(
    `SELECT user_id FROM pot_member WHERE pot_id = $1 AND (role = 'owner' OR NOT $2)`,
    [potId, ownerOnly],
  );
  return rows.map((r) => r.user_id);
}

export async function notifyPot(potId, message) {
  notifyUsers(await potUserIds(potId), { ...message, potId });
}

// After sign-out or a password change.
export function closeSockets(shouldClose) {
  for (const [socket, c] of clients) if (shouldClose(c)) socket.close(4401, 'signed out');
}
