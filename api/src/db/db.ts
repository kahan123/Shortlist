import { Pool, types, type PoolClient } from 'pg';
import { SCHEMA } from './schema';

/*
 * All SQL in this project goes through these three calls. With DATABASE_URL it is a real Postgres server;
 * without one it is PGlite, the same Postgres running inside Node, so the project starts with no setup.
 */
export interface Db {
  rows<T = any>(sql: string, args?: unknown[]): Promise<T[]>;
  one<T = any>(sql: string, args?: unknown[]): Promise<T | null>;
  /** Everything inside happens together, or not at all. */
  tx<T>(work: (db: Db) => Promise<T>): Promise<T>;
}

// Counts and marks arrive as numbers, not as text.
types.setTypeParser(20, Number);
types.setTypeParser(1700, Number);

const over = (run: (sql: string, args: unknown[]) => Promise<{ rows: any[] }>, tx: Db['tx']): Db => ({
  rows: async (sql, args = []) => (await run(sql, args)).rows,
  one: async (sql, args = []) => (await run(sql, args)).rows[0] ?? null,
  tx,
});

function server(url: string): Db {
  const pool = new Pool({ connectionString: url, max: 5 });
  const client = (c: PoolClient): Db => {
    const db: Db = over((s, a) => c.query(s, a), (work) => work(db)); // already inside one
    return db;
  };
  return over(
    (s, a) => pool.query(s, a),
    async (work) => {
      const c = await pool.connect();
      try {
        await c.query('begin');
        const out = await work(client(c));
        await c.query('commit');
        return out;
      } catch (e) {
        await c.query('rollback');
        throw e;
      } finally {
        c.release();
      }
    }
  );
}

async function inside(): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  const lite = new PGlite({ parsers: { 20: Number, 1700: Number } });
  return over(
    (s, a) => lite.query(s, a) as Promise<{ rows: any[] }>,
    (work) =>
      lite.transaction(async (t) => {
        const db: Db = over((s, a) => t.query(s, a) as Promise<{ rows: any[] }>, (w) => w(db));
        return work(db);
      }) as Promise<any>
  );
}

let opening: Promise<Db> | null = null;
/** One connection for the whole process. The tables are made on the first use. */
export function openDb(): Promise<Db> {
  return (opening ??= (async () => {
    const db = process.env.DATABASE_URL ? server(process.env.DATABASE_URL) : await inside();
    for (const statement of SCHEMA) await db.rows(statement);
    return db;
  })().catch((e) => {
    opening = null; // The next request tries again.
    throw e;
  }));
}

/**
 * Many rows in one statement: the list travels as JSON and Postgres turns it back into rows.
 * Sixty single inserts to a database in another city take seconds; this takes one trip.
 */
export async function insertMany(db: Db, table: string, columns: Record<string, string>, list: object[]) {
  if (!list.length) return;
  const names = Object.keys(columns).join(', ');
  const typed = Object.entries(columns).map(([n, t]) => `${n} ${t}`).join(', ');
  await db.rows(`insert into ${table} (${names}) select ${names} from jsonb_to_recordset($1::jsonb) as r(${typed})`, [JSON.stringify(list)]);
}
