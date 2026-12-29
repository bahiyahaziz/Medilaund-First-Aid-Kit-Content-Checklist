// Needs a Postgres it may write to: TEST_DATABASE_URL=postgres://… npm test
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:net';

const mails = [];
const smtp = createServer(s => { let d = false, b = ''; s.write('220 t\r\n'); s.on('error', () => {}); s.on('data', x => { b += x; if (d) { if (b.endsWith('\r\n.\r\n')) { mails.push(b); b = ''; d = false; s.write('250 ok\r\n'); } return; } let i; while ((i = b.indexOf('\r\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 2); if (/^DATA/i.test(l)) { d = true; s.write('354 go\r\n'); } else if (/^QUIT/i.test(l)) s.end('221 bye\r\n'); else { if (/^RCPT/i.test(l)) mails.rcpt = [...(mails.rcpt || []), l]; s.write('250 ok\r\n'); } } }); });
Object.assign(process.env, { DATABASE_URL: process.env.TEST_DATABASE_URL, ADMIN_PASSWORD: 'ujian-kata-laluan', INSPECTION_PIN: '4821', NOTIFY_TO: 'a@example.com, b@example.com' });
const [{ GET: kit }, { POST: submit }, admin, { ITEMS, LOCS, today }, db] = await Promise.all(['../api/kit.js', '../api/submit.js', '../api/admin.js', '../lib/config.js', '../lib/db.js'].map(f => import(f)));
const post = (fn, body, h = {}) => fn(new Request('https://t/api', { method: 'POST', headers: { 'content-type': 'application/json', 'x-nf-client-connection-ip': '1.1.1.1', ...h }, body: JSON.stringify(body) }));
const items = (o = {}) => ({ ...Object.fromEntries(ITEMS.map(i => [i.k, { s: 'ok', n: null }])), ...o });
const form = (o = {}) => ({ id: 'qc-2026-01-15', key: 'k'.repeat(20), pin: '4821', check: { items: items({ i2: { s: 'low', n: 1 } }), by: 'Ali', sig: ['1 1 9 9'] }, sheet: { exp: { i16: '2026-02-01' }, rem: { i2: 'Dah pesan' } }, ...o });
let cookie;
before(async () => { await new Promise(r => smtp.listen(0, '127.0.0.1', r)); process.env.SMTP_URL = `smtp://127.0.0.1:${smtp.address().port}?ignoreTLS=true`; await db.q('truncate inspections, kits, attempts'); });
after(async () => { await db.close(); smtp.close(); });

test('item and location lists match the page', async () => {
  const js = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const its = new Function('return ' + /const ITEMS=(\[\[.*?\]\])\.map/.exec(js)[1])(), locs = new Function('return ' + /const LOCS=(\[\[.*?\]\]);/.exec(js)[1])();
  assert.deepEqual(its, ITEMS.map(i => [i.n, i.q])); assert.deepEqual(Object.fromEntries(locs), LOCS);
});
test('refuses a wrong PIN, gaps, future dates and bad input', async () => {
  assert.equal((await post(submit, form({ pin: '0000' }))).status, 401);
  assert.equal((await post(submit, form({ check: { items: {}, by: 'Ali', sig: ['1 1'] } }))).status, 400);
  assert.equal((await post(submit, form({ id: 'qc-' + today(2) }))).status, 400);
  assert.equal((await post(submit, form({ id: 'toString-2026-01-15' }))).status, 400);
  assert.equal((await post(submit, form({ id: 'qc-2026-02-31' }))).status, 400);
  assert.equal((await post(submit, form({ check: { ...form().check, sig: ['<b>'] } }))).status, 400);
  assert.equal((await db.q('select 1 from inspections')).length, 0);
});
test('saves a submission, emails both people, and never overwrites it', async () => {
  assert.equal((await post(submit, form())).status, 200);
  assert.equal(mails.length, 1); assert.equal(mails.rcpt.length, 2);
  assert.match(mails[0], /QC Room/); assert.match(mails[0], /Kurang, ada 1 daripada 2 \(Dah pesan\)/);
  assert.equal((await post(submit, form())).status, 200, 'same phone, repeated'); assert.equal(mails.length, 1);
  assert.equal((await post(submit, form({ key: 'x'.repeat(20), check: { ...form().check, by: 'Orang lain' } }))).status, 409);
  assert.equal((await db.q('select data from inspections'))[0].data.by, 'Ali');
});
test('two people submitting the same form at once: one is kept', async () => {
  const r = await Promise.all(['a', 'b', 'c'].map(k => post(submit, form({ id: 'boiler-2026-01-15', key: k.repeat(20) }))));
  assert.deepEqual(r.map(x => x.status).sort(), [200, 409, 409]);
});
test('the public sees expiry dates only', async () => {
  const t = await (await kit(new Request('http://t/api/kit'))).text();
  assert.match(t, /2026-02-01/); assert.doesNotMatch(t, /Ali|pesan|sig/);
});
test('admin data needs a login', async () => {
  assert.equal((await admin.GET(new Request('http://t/api/admin'))).status, 401);
  for (const b of [{ action: 'save', col: 'checks', id: 'qc-2026-01-15', patch: { by: 'x' } }, { action: 'delete', id: 'qc-2026-01-15' }, { action: 'notify', id: 'qc-2026-01-15' }]) assert.equal((await post(admin.POST, b)).status, 401);
  assert.equal((await post(admin.POST, { action: 'login', password: 'salah' })).status, 401);
  assert.equal((await post(admin.POST, { action: 'delete', id: 'qc-2026-01-15' }, { cookie: `fa_admin=${Date.now() + 1e6}.${'a'.repeat(64)}` })).status, 401);
  const r = await post(admin.POST, { action: 'login', password: 'ujian-kata-laluan' }); assert.equal(r.status, 200);
  cookie = r.headers.get('set-cookie').split(';')[0]; assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Strict.*; Secure/);
  const o = await (await admin.GET(new Request('http://t/api/admin', { headers: { cookie } }))).json();
  assert.equal(o.checks['qc-2026-01-15'].by, 'Ali'); assert.equal(o.checks['qc-2026-01-15'].key, undefined); assert.deepEqual(o.unsent, []);
});
test('admin reopens, corrects and confirms again, with a new email', async () => {
  const save = patch => post(admin.POST, { action: 'save', col: 'checks', id: 'qc-2026-01-15', patch }, { cookie }), n = mails.length;
  await save({ done: false }); await save({ items: { i2: { s: 'ok', n: null } } });
  const o = await (await save({ done: true })).json();
  assert.equal(o.emailed, true); assert.equal(o.data.items.i2.s, 'ok'); assert.equal(o.data.items.i3.s, 'ok'); assert.equal(mails.length, n + 1);
});
test('a failed email keeps the record and is listed', async () => {
  const u = process.env.SMTP_URL; process.env.SMTP_URL = 'smtp://127.0.0.1:1';
  assert.equal((await post(submit, form({ id: 'wwtp-2026-01-15' }))).status, 200); process.env.SMTP_URL = u;
  const o = await (await admin.GET(new Request('http://t/api/admin', { headers: { cookie } }))).json(); assert.deepEqual(o.unsent, ['wwtp-2026-01-15']);
  assert.equal((await (await post(admin.POST, { action: 'notify', id: 'wwtp-2026-01-15' }, { cookie })).json()).emailed, true);
});
test('repeated wrong PINs and passwords are stopped', async () => {
  const h = { 'x-nf-client-connection-ip': '9.9.9.9' }; for (let i = 0; i < 10; i++) { await post(submit, form({ pin: 'x' }), h); await post(admin.POST, { action: 'login', password: 'x' }, h); }
  assert.equal((await post(submit, form(), h)).status, 429); assert.equal((await post(admin.POST, { action: 'login', password: 'ujian-kata-laluan' }, h)).status, 429);
});
test('names the settings that are missing', async () => {
  const p = process.env.INSPECTION_PIN; delete process.env.INSPECTION_PIN;
  const r = await post(submit, form()); process.env.INSPECTION_PIN = p; assert.equal(r.status, 503); assert.match((await r.json()).error, /INSPECTION_PIN/);
});
test('explains database set-up mistakes without showing the address', async () => {
  const u = process.env.DATABASE_URL, ask = async v => { await db.close(); process.env.DATABASE_URL = v; const r = await kit(new Request('https://t/api/kit')); return [r.status, (await r.json()).error || 'ok']; };
  try {
    assert.deepEqual(await ask(`psql '${u}'`), [200, 'ok']);
    const [s, m] = await ask('postgresql://u:rahsia@tiada.invalid/db'); assert.equal(s, 500); assert.match(m, /tidak dijumpai|tidak menjawab|Kod/); assert.doesNotMatch(m, /rahsia|invalid/);
    assert.match((await ask('salah'))[1], /bermula dengan postgresql/);
    assert.match((await ask(u.replace(/[^/]+$/, 'tiada_db')))[1], /tidak wujud/);
  } finally { await db.close(); process.env.DATABASE_URL = u; }
});
