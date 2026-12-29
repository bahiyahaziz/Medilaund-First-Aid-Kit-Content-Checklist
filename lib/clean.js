// Everything a browser sends passes through here: only known fields, in known shapes, are kept.
import { ITEMS, LOCS, today } from './config.js';

export class Bad extends Error {}
const KEYS = new Set(ITEMS.map(i => i.k));
const isObj = o => o !== null && typeof o === 'object' && !Array.isArray(o);

export function isDate(s) {
  if (typeof s !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}
const text = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, max);

export function checkId(id) {
  const m = /^([a-z0-9]+)-(\d{4}-\d\d-\d\d)$/.exec(id || '');
  if (!m || !Object.hasOwn(LOCS, m[1]) || !isDate(m[2])) throw new Bad('Lokasi atau tarikh tidak sah.');
  return { id, loc: m[1], date: m[2] };
}
export function sheetId(id) {
  const m = /^([a-z0-9]+)-(20\d\d)$/.exec(id || '');
  if (!m || !Object.hasOwn(LOCS, m[1])) throw new Bad('Lokasi atau tahun tidak sah.');
  return { id, loc: m[1], year: +m[2] };
}

/** A partial inspection: unknown fields are dropped, wrong values are refused. */
export function check(p) {
  if (!isObj(p)) throw new Bad('Data tidak sah.');
  const o = {};
  if (p.items !== undefined) {
    if (!isObj(p.items)) throw new Bad('Senarai item tidak sah.');
    o.items = {};
    for (const [k, x] of Object.entries(p.items)) {
      if (!KEYS.has(k) || !isObj(x)) throw new Bad('Item tidak sah.');
      const r = (o.items[k] = {});
      if (x.s !== undefined) {
        if (![null, 'ok', 'low', 'no'].includes(x.s)) throw new Bad('Status item tidak sah.');
        r.s = x.s;
      }
      if (x.n !== undefined) {
        if (x.n !== null && !(typeof x.n === 'number' && x.n >= 0 && x.n <= 9999)) throw new Bad('Baki item tidak sah.');
        r.n = x.n;
      }
    }
  }
  if (p.by !== undefined) o.by = text(p.by, 80);
  if (p.sig !== undefined) {
    if (!Array.isArray(p.sig) || p.sig.length > 200 || !p.sig.every(s => typeof s === 'string' && /^-?\d{1,4}( -?\d{1,4})*$/.test(s)) || p.sig.join().length > 60000)
      throw new Bad('Tandatangan tidak sah atau terlalu panjang.');
    o.sig = p.sig;
  }
  if (p.done !== undefined) o.done = p.done === true;
  return o;
}

/** Expiry dates and remarks for one location and year. */
export function sheet(p) {
  if (!isObj(p)) throw new Bad('Data tidak sah.');
  const o = {};
  for (const f of ['exp', 'rem']) {
    if (p[f] === undefined) continue;
    if (!isObj(p[f])) throw new Bad('Data tidak sah.');
    o[f] = {};
    for (const [k, x] of Object.entries(p[f])) {
      if (!KEYS.has(k)) throw new Bad('Item tidak sah.');
      if (f === 'exp' && x !== '' && !isDate(x)) throw new Bad('Tarikh luput tidak sah.');
      o[f][k] = f === 'exp' ? x : text(x, 200);
    }
  }
  return o;
}

/** What still stops an inspection from being submitted. */
export function gaps(c) {
  const left = ITEMS.filter(i => !['ok', 'low', 'no'].includes(c.items?.[i.k]?.s)).length, out = [];
  if (left) out.push(`${left} item belum disemak`);
  if (!c.by) out.push('nama pemeriksa');
  if (!c.sig?.length) out.push('tandatangan');
  return out;
}
export const notFuture = d => d <= today();
export const merge = (a, b) => {
  const r = { ...(isObj(a) ? a : {}) };
  for (const k of Object.keys(b)) r[k] = isObj(b[k]) ? merge(r[k], b[k]) : b[k];
  return r;
};
