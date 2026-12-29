// Public: one complete inspection in, nothing else out. It can add a record but never change one.
import { Bad, check, checkId, gaps, notFuture, sheet } from '../lib/clean.js';
import { place } from '../lib/config.js';
import { count, limited, mergeKit, q, tx } from '../lib/db.js';
import { body, fail, json, route, same, who } from '../lib/http.js';
import { notify } from '../lib/mail.js';

export const POST = route(async req => {
  const b = await body(req), ip = who(req);
  if (await limited('pin:' + ip, 10, 15)) return fail(429, 'Terlalu banyak PIN salah. Cuba lagi dalam 15 minit.', 'limit');
  if (!same(String(b.pin ?? '').trim(), process.env.INSPECTION_PIN)) { await count('pin:' + ip); return fail(401, 'PIN pemeriksaan salah.', 'pin'); }
  if (await limited('sub:' + ip, 60, 60)) return fail(429, 'Terlalu banyak borang dihantar. Cuba lagi dalam sejam.', 'limit');

  const { id, loc, date } = checkId(b.id), c = { ...check(b.check), ...place(loc), date, done: true }, g = gaps(c);
  if (g.length) throw new Bad('Belum lengkap: ' + g.join(', ') + '.');
  if (!notFuture(date)) throw new Bad('Tarikh pemeriksaan tidak boleh pada masa depan.');
  if (typeof b.key !== 'string' || !/^[\w-]{16,64}$/.test(b.key)) throw new Bad('Data tidak sah.');
  c.key = b.key;
  const s = sheet(b.sheet || {});
  await count('sub:' + ip);

  const added = await tx(async run => {
    const r = await run('insert into inspections(id,loc,date,data) values($1,$2,$3,$4) on conflict do nothing returning id', [id, loc, date, c]);
    if (r.length && (s.exp || s.rem)) await mergeKit(run, `${loc}-${date.slice(0, 4)}`, s);
    return r.length > 0;
  });
  if (!added) {
    // The same phone sending again after a lost reply is a success, not a clash
    const [old] = await q(`select data->>'key' as key from inspections where id=$1`, [id]);
    if (old?.key === b.key) return json({ ok: true });
    return fail(409, 'Lokasi ini sudah ada pemeriksaan untuk tarikh ini. Pilih tarikh lain atau hubungi admin SHE.', 'exists');
  }
  await notify(id, req);
  return json({ ok: true });
});
