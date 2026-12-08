import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import Fastify from 'fastify';
import { db, migrate } from './db.js';
import { fail } from './errors.js';
import { startJobs } from './jobs.js';
import { liveRoute } from './live.js';
import { broker, startMqtt } from './mqtt.js';
import { devRoutes } from './routes/dev.js';
import { potRoutes } from './routes/pots.js';
import { sharingRoutes } from './routes/sharing.js';
import { passwordResetRoute, publicUserRoutes, userRoutes } from './routes/users.js';

await migrate();
startMqtt();

const app = Fastify({
  // true behind Caddy (HTTPS, later): the real client address is then in a header.
  trustProxy: process.env.TRUST_PROXY === 'true',
  // Wrong input is an error. By default Fastify would turn null into 0 and drop unknown fields.
  ajv: { customOptions: { coerceTypes: false, removeAdditional: false, allowUnionTypes: true } },
});

app.setErrorHandler((err, req, reply) => {
  const status = err.statusCode ?? 500;
  if (status >= 500 && !err.expected) {
    console.error(`${req.method} ${req.url}:`, err);
    return reply.code(500).send({ error: 'server_error', message: 'Something went wrong on the server.' });
  }
  const code = err.validation ? 'bad_request' : status === 429 ? 'too_many_requests' : err.code ?? 'error';
  return reply.code(status).send({ error: code, message: err.message });
});
app.setNotFoundHandler(async () => { throw fail(404, 'not_found', 'No such address.'); });

await app.register(rateLimit, { global: false });
await app.register(websocket, { options: { maxPayload: 4096 } });

app.get('/health', async () => {
  await db.query('SELECT 1');
  return { ok: true, mqtt: broker.connected };
});
app.register(async (scope) => liveRoute(scope));
app.register(publicUserRoutes);
app.register(passwordResetRoute);
app.register(userRoutes);
app.register(potRoutes);
app.register(sharingRoutes);
if (process.env.DEV_ENDPOINTS === 'true') app.register(devRoutes);

const port = Number(process.env.PORT ?? 3000);
await app.listen({ host: '0.0.0.0', port });
console.log(`HTTP on http://localhost:${port}`);
const jobs = startJobs(Number(process.env.JOBS_INTERVAL_MS ?? 60_000));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    clearInterval(jobs);
    await app.close();
    await broker.endAsync();
    await db.end();
    process.exit(0);
  });
}
