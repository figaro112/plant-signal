// Registers a base unit, or changes its pairing code, so that it can be added in the app.
//
//   npm run add-device -- PLANT_4D43F0 abcd2345
//
// The firmware prints both values at boot ("PoP" in the Serial Monitor).
// The device also needs its password in Mosquitto: docs/SERVER_SETUP.en.md, startup guide.
import { hashSecret } from '../src/auth.js';
import { db, migrate } from '../src/db.js';

const [id, pop] = process.argv.slice(2);
if (!/^PLANT_[0-9A-F]{6}$/.test(id ?? '') || !pop) {
  console.error('Usage: npm run add-device -- PLANT_XXXXXX <pairing code>');
  process.exit(1);
}
await migrate();
await db.query(
  'INSERT INTO device (id, pop_hash) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET pop_hash = EXCLUDED.pop_hash',
  [id, await hashSecret(pop)],
);
console.log(`${id} is registered.`);
await db.end();
