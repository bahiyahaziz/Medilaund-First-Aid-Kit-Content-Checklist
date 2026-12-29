import pg from 'pg';
import { dbUrl } from './config.js';
import { merge } from './clean.js';

let pool, ready;
const SCHEMA = `
create table if not exists inspections(
  id text primary key, loc text not null, date text not null, data jsonb not null,
  version int not null default 1, created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(), emailed_at timestamptz);
create table if not exists kits(
  id text primary key, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists attempts(k text not null, at timestamptz not null default now());
create index if not exists attempts_k on attempts(k, at);`;

/** Tables are made on first use, so there is no set-up command to run. */
async function open() {
  if (!pool) {
    pool = new pg.Pool({ connectionString: dbUrl(), max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 });
    pool.on('error', () => {}); // an idle connection that drops is replaced on next use
  }
  ready ??= setup();
  try { await ready; } catch (e) { ready = null; throw e; }
  return pool;
}
async function setup() {
  const c = await pool.connect();
  try {
    // Two first requests at once must not both create the tables
    await c.query('begin'); await c.query('select pg_advisory_xact_lock(7291)');
    await c.query(SCHEMA); await c.query('commit');
  } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
}
export const q = async (sql, args) => (await (await open()).query(sql, args)).rows;
export async function tx(fn) {
  const c = await (await open()).connect();
  try {
    await c.query('begin');
    const r = await fn(async (s, a) => (await c.query(s, a)).rows);
    await c.query('commit');
    return r;
  } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
}
export const close = async () => { await pool?.end(); pool = ready = null; };

export async function mergeKit(run, id, patch) {
  await run(`insert into kits(id,data) values($1,'{}') on conflict do nothing`, [id]);
  const [row] = await run('select data from kits where id=$1 for update', [id]);
  const data = merge(row.data, patch);
  await run('update kits set data=$2, updated_at=now() where id=$1', [id, data]);
  return data;
}

/** True when this key has been used `max` times in the last `minutes`. */
export async function limited(k, max, minutes) {
  await q(`delete from attempts where at < now() - interval '1 day'`);
  const [r] = await q(`select count(*)::int n from attempts where k=$1 and at > now() - make_interval(mins => $2)`, [k, minutes]);
  return r.n >= max;
}
export const count = k => q('insert into attempts(k) values($1)', [k]);
