import nodemailer from 'nodemailer';
import { ITEMS, LOCS, dmy, place, today } from './config.js';
import { q } from './db.js';

export function message(row, kits, site) {
  const p = place(row.loc), c = row.data, year = +row.date.slice(0, 4), t = { ok: 0, low: 0, no: 0 }, bad = [], due = [];
  const rem = kits[`${row.loc}-${year}`]?.rem || {};
  const exp = k => { for (let y = year; y > year - 6; y--) { const e = kits[`${row.loc}-${y}`]?.exp?.[k]; if (e != null) return e; } return ''; };
  for (const i of ITEMS) {
    const x = c.items?.[i.k] || {}, note = rem[i.k] ? ` (${rem[i.k]})` : '', e = exp(i.k);
    if (x.s in t) t[x.s]++;
    if (x.s === 'low') bad.push(`- ${i.no}. ${i.n}: Kurang${x.n != null ? `, ada ${x.n} daripada ${i.q}` : ''}${note}`);
    if (x.s === 'no') bad.push(`- ${i.no}. ${i.n}: Tiada, perlu ${i.q}${note}`);
    if (e && e <= today(90)) due.push(`- ${i.no}. ${i.n}: ${e < today() ? 'sudah luput' : 'akan luput'} ${dmy(e)}`);
  }
  return {
    subject: `First Aid inspection: ${LOCS[row.loc].sub.short}, ${p.cawangan}, ${p.lokasi}, ${dmy(row.date)}${bad.length ? ` (${bad.length} isu)` : ''}`,
    text: [
      'Pemeriksaan first aid kit telah dihantar.', '',
      `Subsidiari: ${p.subsidiari}`, `Cawangan: ${p.cawangan}`, `Lokasi pemeriksaan: ${p.lokasi}`, `Tarikh pemeriksaan: ${dmy(row.date)}`, `Diperiksa oleh: ${c.by}`, '',
      `Cukup: ${t.ok}`, `Kurang: ${t.low}`, `Tiada: ${t.no}`, '',
      'Perlu tindakan:', ...(bad.length ? bad : ['- Tiada']), '',
      'Luput atau akan luput dalam 90 hari:', ...(due.length ? due : ['- Tiada']), '',
      `Rekod penuh (login admin): ${site}/admin`, `Ref: ${row.id} v${row.version}`,
    ].join('\n'),
  };
}

/** Sends the notification. Never throws: the inspection is already saved, and the admin page lists what was not sent. */
export async function notify(id, req) {
  try {
    const { GMAIL_USER, GMAIL_APP_PASSWORD, NOTIFY_TO, SMTP_URL, URL: site } = process.env;
    if (!NOTIFY_TO || !(SMTP_URL || (GMAIL_USER && GMAIL_APP_PASSWORD))) throw Error('GMAIL_USER, GMAIL_APP_PASSWORD atau NOTIFY_TO belum ditetapkan');
    const [row] = await q('select * from inspections where id=$1', [id]);
    if (!row?.data.done) return false;
    const kits = Object.fromEntries((await q('select id,data from kits where id like $1', [row.loc + '-%'])).map(k => [k.id, k.data]));
    const wait = { connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000 };
    const tr = SMTP_URL ? nodemailer.createTransport({ url: SMTP_URL, ...wait })
      : nodemailer.createTransport({ service: 'gmail', auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD.replace(/\s/g, '') }, ...wait });
    await tr.sendMail({ from: { name: 'First Aid Checklist', address: GMAIL_USER || 'test@localhost' }, to: NOTIFY_TO.split(',').map(s => s.trim()).filter(Boolean), ...message(row, kits, site || new globalThis.URL(req.url).origin) });
    await q('update inspections set emailed_at=now() where id=$1 and version=$2', [id, row.version]);
    return true;
  } catch (e) { console.error('Email tidak dihantar:', id, e.message); return false; }
}
