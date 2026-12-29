import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { dbUrl, missing } from './config.js';
import { Bad } from './clean.js';

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
export const fail = (status, error, code) => json({ error, code }, status);

// Database set-up mistakes, in words the owner can act on. The address and password are never shown.
const DB = {
  '28P01': 'kata laluan dalam DATABASE_URL salah. Salin semula connection string dari Neon dengan kata laluan dipaparkan',
  '3D000': 'nama database dalam DATABASE_URL tidak wujud. Salin semula connection string dari Neon',
  ENOTFOUND: 'alamat dalam DATABASE_URL tidak dijumpai. Salin semula connection string dari Neon',
  ERR_INVALID_URL: 'DATABASE_URL tidak lengkap. Salin semula connection string dari Neon',
  ECONNREFUSED: 'server pangkalan data menolak sambungan',
};
const trouble = e => {
  const hint = DB[e.code] || (/timeout|terminated/i.test(e.message) ? 'pangkalan data tidak menjawab. Cuba lagi sebentar' : '');
  return hint ? `Masalah pangkalan data: ${hint}.` : `Ralat pada server. Cuba lagi sebentar.${/^[A-Z0-9_]{4,40}$/.test(e.code || '') ? ` (Kod ${e.code})` : ''}`;
};

/** Wraps a handler: settings are checked, and errors become clear messages without inner detail. */
export const route = fn => async req => {
  try {
    const m = missing();
    if (m.length) return fail(503, 'Tetapan belum lengkap di Netlify: ' + m.join(', '), 'config');
    return await fn(req);
  } catch (e) {
    if (e instanceof Bad) return fail(400, e.message, 'bad');
    console.error(e);
    return fail(500, trouble(e), 'server');
  }
};
/** One Netlify function from handlers named by method. */
export const serve = by => req => by[req.method]?.(req) ?? fail(405, 'Kaedah tidak dibenarkan.', 'method');
export async function body(req) {
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) throw new Bad('Data tidak sah.');
  const t = await req.text();
  if (t.length > 150000) throw new Bad('Data terlalu besar.');
  try { const o = JSON.parse(t); if (o && typeof o === 'object') return o; } catch {}
  throw new Bad('Data tidak sah.');
}
/** A one-way code for the caller's address: enough to limit repeats, without storing the address. */
export const who = req => createHash('sha256')
  .update((req.headers.get('x-nf-client-connection-ip') || 'local') + dbUrl()).digest('hex').slice(0, 24);

const mac = (k, s) => createHmac('sha256', k).update(s).digest();
export const same = (a, b) => timingSafeEqual(mac('cmp', String(a ?? '')), mac('cmp', String(b ?? '')));

// The session key comes from the admin password and the database address, so changing the password signs everyone out.
const key = () => mac(dbUrl(), 'session:' + process.env.ADMIN_PASSWORD);
const HOURS = 12;
const secure = req => (new URL(req.url).hostname === 'localhost' ? '' : '; Secure');
export const signIn = req => {
  const t = String(Date.now() + HOURS * 3600e3);
  return `fa_admin=${t}.${mac(key(), t).toString('hex')}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${HOURS * 3600}${secure(req)}`;
};
export const signOut = req => `fa_admin=; Path=/api; HttpOnly; SameSite=Strict; Max-Age=0${secure(req)}`;
export function isAdmin(req) {
  const m = /(?:^|;\s*)fa_admin=(\d+)\.([0-9a-f]{64})/.exec(req.headers.get('cookie') || '');
  return !!m && +m[1] > Date.now() && same(m[2], mac(key(), m[1]).toString('hex'));
}
