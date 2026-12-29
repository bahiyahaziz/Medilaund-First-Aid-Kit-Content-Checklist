// Items and locations as public/app.js lists them; test/api.test.js checks that the two match.
export const ITEMS = [['Triangular bandages 130cm x 90cm x 90cm',5],['Sterile eye pads',2],['Non-sterile 4x4" gauze pads',1],['Sterile 4x4" gauze pads',1],['Sterile 10x10" gauze pads',1],['Elastic bandage',1],['Roller bandages 7.5 cm',4],['Roller bandages 3 cm',4],['Roller bandages 2.5 cm',4],['Cold pack compress gel',1],['Burn sheet/dressing',1],['Pairs of gloves (disposable/non sterile)',1],['Stainless steel bandage scissors',1],['Adhesive tape',1],['Sterile multi-trauma dressing/gauze',1],['Alcohol prep pads',1],['Cetavlon (Bacidin)',1],['Cotton buds',1],['Barrier device for CPR (pocket mask, face shield)',1],['Elastoplasts/sterile adhesive dressing',10],['Safety pin for triangular bandages',2],['Thermometer',1],['First Aid Manual',1],['Waterproof Waste Bag',1],['Inventory of box contents (Checklist)',1]]
  .map(([n, q], i) => ({ k: 'i' + (i + 1), no: i + 1, n, q }));
export const LOCS = { office: 'Office', qc: 'QC Room', seamstress: 'Seamstress', panglima1: 'Panglima 1', panglima2: 'Panglima 2', distribution: 'Distribution', maintenance: 'Maintenance', wwtp: 'WWTP', boiler: 'Boiler Room' };

/** The connection address alone, even when it was pasted with quotes or Neon's leading psql command. */
export const dbUrl = () => /postgres(?:ql)?:\/\/[^\s'"]+/.exec(process.env.DATABASE_URL || '')?.[0];

/** Names of the settings that are missing or too weak to run with. */
export function missing() {
  const e = process.env, out = [];
  if (!dbUrl()) out.push(e.DATABASE_URL ? 'DATABASE_URL (perlu bermula dengan postgresql://)' : 'DATABASE_URL');
  if ((e.ADMIN_PASSWORD || '').length < 12) out.push('ADMIN_PASSWORD (sekurang-kurangnya 12 aksara)');
  if ((e.INSPECTION_PIN || '').length < 4) out.push('INSPECTION_PIN (sekurang-kurangnya 4 aksara)');
  return out;
}

/** Today in Malaysia as yyyy-mm-dd, whatever the server's own time zone. */
export const today = (plusDays = 0) =>
  new Date(Date.now() + 8 * 3600e3 + plusDays * 864e5).toISOString().slice(0, 10);
export const dmy = s => (s ? s.split('-').reverse().join('/') : '');
