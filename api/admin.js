// SHE administrator only. Every action except signing in and out needs a valid session.
import { Bad, check, checkId, gaps, merge, notFuture, sheet, sheetId } from '../lib/clean.js';
import { place } from '../lib/config.js';
import { count, limited, mergeKit, q, tx } from '../lib/db.js';
import { body, fail, isAdmin, json, route, same, signIn, signOut, who } from '../lib/http.js';
import { notify } from '../lib/mail.js';

const noKey = ({ key, ...d }) => d;

export const GET = route(async req => {
  if (!isAdmin(req)) return fail(401, 'Sila log masuk.', 'login');
  const [checks, sheets] = await Promise.all([q('select id,data,emailed_at from inspections'), q('select id,data from kits')]);
  return json({
    checks: Object.fromEntries(checks.map(r => [r.id, noKey(r.data)])),
    sheets: Object.fromEntries(sheets.map(r => [r.id, r.data])),
    unsent: checks.filter(r => r.data.done && !r.emailed_at).map(r => r.id),
  });
});

export const POST = route(async req => {
  const b = await body(req);
  if (b.action === 'login') {
    const k = 'login:' + who(req);
    if (await limited(k, 10, 15)) return fail(429, 'Terlalu banyak cubaan. Cuba lagi dalam 15 minit.', 'limit');
    if (!same(String(b.password ?? '').trim(), process.env.ADMIN_PASSWORD.trim())) { await count(k); return fail(401, 'Kata laluan salah.', 'password'); }
    return json({ ok: true }, 200, { 'set-cookie': signIn(req) });
  }
  if (b.action === 'logout') return json({ ok: true }, 200, { 'set-cookie': signOut(req) });
  if (!isAdmin(req)) return fail(401, 'Sila log masuk.', 'login');

  if (b.action === 'save' && b.col === 'sheets') {
    const { id } = sheetId(b.id), patch = sheet(b.patch);
    return json({ data: await tx(run => mergeKit(run, id, patch)) });
  }
  if (b.action === 'save' && b.col === 'checks') {
    const { id, loc, date } = checkId(b.id), patch = check(b.patch);
    if (!notFuture(date)) throw new Bad('Tarikh pemeriksaan tidak boleh pada masa depan.');
    const r = await tx(async run => {
      await run(`insert into inspections(id,loc,date,data,version) values($1,$2,$3,$4,0) on conflict do nothing`, [id, loc, date, { date }]);
      const [old] = await run('select data from inspections where id=$1 for update', [id]);
      const data = merge(old.data, { ...patch, ...place(loc) }), g = gaps(data), closed = data.done && !old.data.done;
      if (closed && g.length) throw new Bad('Belum lengkap: ' + g.join(', ') + '.');
      await run(`update inspections set data=$2, version=version+1, updated_at=now(), emailed_at=case when $3 then null else emailed_at end where id=$1`, [id, data, closed]);
      return { data, closed };
    });
    return json({ data: noKey(r.data), ...(r.closed ? { emailed: await notify(id, req) } : {}) });
  }
  if (b.action === 'delete') {
    await q('delete from inspections where id=$1', [checkId(b.id).id]);
    return json({ ok: true });
  }
  if (b.action === 'notify') return json({ emailed: await notify(checkId(b.id).id, req) });
  throw new Bad('Permintaan tidak dikenali.');
});
