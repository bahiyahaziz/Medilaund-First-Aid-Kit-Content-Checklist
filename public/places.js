// Subsidiary > branch > inspection location. The page and the server both read this one list.
// Location ids are part of saved records: never change or reuse one. Letters and digits only.
export const PLACES = [
  { k: 'medilaund', n: 'Medilaund (M) Sdn. Bhd.', short: 'Medilaund', branches: [
    { k: 'tpg', n: 'Teluk Panglima Garang', locs: [['office', 'Office'], ['qc', 'QC Room'], ['seamstress', 'Seamstress'], ['panglima1', 'Panglima 1'], ['panglima2', 'Panglima 2'], ['distribution', 'Distribution'], ['maintenance', 'Maintenance'], ['wwtp', 'WWTP'], ['boiler', 'Boiler Room']] },
    // An empty list means the locations have not been given yet: the form says so and cannot be filled in
    { k: 'damansara', n: 'LIC Damansara Kuantan', locs: [] },
    { k: 'chepa', n: 'LIC Pengkalan Chepa', locs: [] },
  ] },
  { k: 'clinwaste', n: 'Clinwaste (M) Sdn. Bhd.', short: 'Clinwaste', branches: [
    { k: 'tpg', n: 'Teluk Panglima Garang', locs: [['cwoffice', 'Office'], ['cwmaintenance', 'Maintenance Room'], ['cwmicrowave', 'Microwave'], ['cwcontrol', 'Control Room']] },
    { k: 'kalong', n: 'Teluk Kalong', locs: [] },
  ] },
];
/** Every location by id: {k, n, sub, br} */
export const LOCS = Object.fromEntries(PLACES.flatMap(sub => sub.branches.flatMap(br => br.locs.map(([k, n]) => [k, { k, n, sub, br }]))));
/** The three names saved with each inspection. */
export const place = k => ({ subsidiari: LOCS[k].sub.n, cawangan: LOCS[k].br.n, lokasi: LOCS[k].n });
