// Public: the expiry dates on record for each kit. No names, remarks, signatures or inspections.
import { q } from '../lib/db.js';
import { json, route } from '../lib/http.js';

export const GET = route(async () => {
  const rows = await q('select id, data from kits');
  return json({ sheets: Object.fromEntries(rows.map(r => [r.id, { exp: r.data.exp || {} }])) });
});
