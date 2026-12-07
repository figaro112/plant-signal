import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

pg.types.setTypeParser(pg.types.builtins.INT8, Number);

export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
// Without this, a database restart would crash the backend.
db.on('error', (err) => console.error('Database connection lost:', err.message));

export async function transaction(fn) {
  const tx = await db.connect();
  try {
    await tx.query('BEGIN');
    const result = await fn(tx);
    await tx.query('COMMIT');
    return result;
  } catch (err) {
    await tx.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    tx.release();
  }
}

// Runs every new file from migrations/ once, in alphabetical order.
// Never edit a file that has already run somewhere: add a new one.
export async function migrate() {
  const dir = new URL('../migrations/', import.meta.url);
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  await transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock(727001)');
    await tx.query('CREATE TABLE IF NOT EXISTS migration (name text PRIMARY KEY, ran_at timestamptz NOT NULL DEFAULT now())');
    const { rows } = await tx.query('SELECT name FROM migration');
    const done = new Set(rows.map((r) => r.name));
    for (const name of files.filter((f) => !done.has(f))) {
      await tx.query(await readFile(new URL(name, dir), 'utf8'));
      await tx.query('INSERT INTO migration (name) VALUES ($1)', [name]);
      console.log('Migration applied:', name);
    }
  });
}
