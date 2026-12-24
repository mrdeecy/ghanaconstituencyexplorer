// Validates data/ghana.json against expected official counts and the boundary files,
// and data/officials.json (assembly info pages) when it is there.
// Usage: node scripts/check-data.mjs
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = f => JSON.parse(readFileSync(join(root, 'public', 'data', f), 'utf8'));
const data = load('ghana.json');
const regionsGeo = load('regions.geojson');
const districtsGeo = load('districts.geojson');

// Electoral Commission of Ghana, 2024 general election (276 seats)
const EXPECTED = {
  'ahafo': 6, 'ashanti': 47, 'bono': 12, 'bono-east': 11, 'central': 23, 'eastern': 33,
  'greater-accra': 34, 'north-east': 6, 'northern': 18, 'oti': 9, 'savannah': 7,
  'upper-east': 15, 'upper-west': 11, 'volta': 18, 'western': 17, 'western-north': 9,
};

let failures = 0;
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) failures++; };

const mmdas = data.regions.flatMap(r => r.mmdas.map(m => ({ ...m, region: r.id })));
const consts = mmdas.flatMap(m => m.constituencies);

check(data.regions.length === 16, `16 regions (got ${data.regions.length})`);
check(mmdas.length === 261, `261 MMDAs (got ${mmdas.length})`);
check(consts.length === 276, `276 constituencies (got ${consts.length})`);

for (const r of data.regions) {
  const n = r.mmdas.reduce((s, m) => s + m.constituencies.length, 0);
  check(EXPECTED[r.id] === n, `${r.name}: ${n} constituencies (expected ${EXPECTED[r.id]})`);
}

const dupC = consts.filter((c, i) => consts.indexOf(c) !== i);
check(dupC.length === 0, `no duplicate constituencies ${dupC.length ? dupC.join(', ') : ''}`);
const ids = mmdas.map(m => m.id);
const dupM = ids.filter((c, i) => ids.indexOf(c) !== i);
check(dupM.length === 0, `MMDA ids unique ${dupM.join(', ')}`);
check(mmdas.every(m => m.constituencies.length > 0), 'every MMDA has at least one constituency');
check(mmdas.every(m => ['Metropolitan', 'Municipal', 'District'].includes(m.type)), 'every MMDA has a valid type');

const regionIds = new Set(data.regions.map(r => r.id));
const geoRegionIds = regionsGeo.features.map(f => f.properties.id);
check(geoRegionIds.length === 16 && geoRegionIds.every(id => regionIds.has(id)), 'all 16 region polygons match region ids');

const mmdaKey = new Map(mmdas.map(m => [m.id, m]));
const orphanPolys = districtsGeo.features.filter(f => {
  const m = mmdaKey.get(f.properties.id);
  return !m || m.region !== f.properties.region;
});
check(orphanPolys.length === 0, `every district polygon matches an MMDA in the same region ${orphanPolys.map(f => f.properties.id).join(', ')}`);

const polyIds = new Set(districtsGeo.features.map(f => f.properties.id));
const noShape = mmdas.filter(m => !polyIds.has(m.id));
const flaggedOk = noShape.every(m => m.hasShape === false) && mmdas.filter(m => m.hasShape === false).length === noShape.length;
check(flaggedOk, `MMDAs without a polygon are flagged hasShape=false (${noShape.map(m => m.name).join(', ') || 'none'})`);

// Spot checks
const where = c => mmdas.find(m => m.constituencies.includes(c))?.name;
for (const [c, m] of [['Odododiodio', 'Accra Metropolitan'], ['Manhyia North', 'Kumasi Metropolitan'],
  ['Tamale Central', 'Tamale Metropolitan'], ['Effiduase-Asokore', 'Sekyere East'], ['Guan', 'Guan']]) {
  check(where(c) === m, `${c} -> ${m} (got ${where(c)})`);
}

// Label anchors: every region/district label point (pole of inaccessibility, as the map
// computes it) must sit inside its own shape and not inside any other district.
const { geoMercator } = await import('d3-geo');
const { labelPoint } = await import('../src/lib/polylabel.ts');
// the files wind rings the RFC 7946 way; d3-geo wants the reverse (src/lib/data.ts rewinds too)
const rewound = {
  ...regionsGeo,
  features: regionsGeo.features.map(f => ({
    ...f,
    geometry: {
      type: f.geometry.type,
      coordinates: f.geometry.type === 'Polygon'
        ? f.geometry.coordinates.map(r => [...r].reverse())
        : f.geometry.coordinates.map(p => p.map(r => [...r].reverse())),
    },
  })),
};
const projection = geoMercator().fitExtent([[24, 24], [976, 1176]], rewound);
const project = p => projection(p);
const ringHas = (ring, [x, y]) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const parts = g => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const geomHas = (g, pt, proj = c => c) =>
  parts(g).some(poly => ringHas(poly[0].map(proj), pt) && !poly.slice(1).some(h => ringHas(h.map(proj), pt)));

const badLabels = [];
for (const [kind, fc] of [['region', regionsGeo], ['district', districtsGeo]]) {
  for (const f of fc.features) {
    const lp = labelPoint(f.geometry, project);
    const pt = lp && [lp.x, lp.y];
    if (!pt || !geomHas(f.geometry, pt, project)) { badLabels.push(`${kind} ${f.properties.id} outside`); continue; }
    if (kind === 'district') {
      const other = districtsGeo.features.find(o => o !== f && geomHas(o.geometry, pt, project));
      if (other) badLabels.push(`${f.properties.id} label lands in ${other.properties.id}`);
    }
  }
}
check(badLabels.length === 0, `every region/district label point is inside its own shape ${badLabels.join('; ')}`);

// Verified capitals (scripts/data-build/capitals.json, from the 2026 audit): each capital's
// coordinates must fall inside the shape that carries its assembly's name.
const capitalsPath = join(root, 'scripts', 'data-build', 'capitals.json');
let capitals = [];
try { capitals = JSON.parse(readFileSync(capitalsPath, 'utf8')); } catch { /* optional */ }
if (capitals.length) {
  const byId = new Map(districtsGeo.features.map(f => [f.properties.id, f]));
  const wrong = capitals.filter(c => {
    const f = byId.get(c.id);
    return !f || !geomHas(f.geometry, [c.lon, c.lat]);
  }).map(c => {
    const inside = districtsGeo.features.find(f => geomHas(f.geometry, [c.lon, c.lat]));
    return `${c.id} (${c.capital}) is in ${inside?.properties.id ?? 'no shape'}`;
  });
  check(wrong.length === 0, `${capitals.length} verified capitals fall inside their own district ${wrong.join('; ')}`);
}

// Officials (scripts/data-build/build_officials.mjs -> public/data/officials.json): keys must
// match ghana.json, every fact must cite a real source, and the coverage is reported.
const officialsPath = join(root, 'public', 'data', 'officials.json');
if (existsSync(officialsPath)) {
  let o = null;
  try { o = JSON.parse(readFileSync(officialsPath, 'utf8')); } catch (e) { check(false, `officials.json parses (${e.message})`); }
  if (o) {
    const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
    const srcs = Array.isArray(o.sources) ? o.sources : [];
    check(isDate(o.meta?.asOf) && Array.isArray(o.meta?.notes), `officials: meta has an ISO asOf date and notes (${o.meta?.asOf})`);
    const badSrc = srcs.map((s, i) => [s, i]).filter(([s]) => !/^https?:\/\//.test(s?.url ?? '') || !s.title || !isDate(s.accessed)).map(([, i]) => i);
    check(badSrc.length === 0, `officials: ${srcs.length} sources each have a URL, a title and an ISO accessed date ${badSrc.join(', ')}`);
    const badRefs = [];
    const refs = (list, where) => {
      if (!Array.isArray(list) || !list.length) { badRefs.push(`${where}: none`); return; }
      for (const i of list) if (!Number.isInteger(i) || i < 0 || i >= srcs.length) badRefs.push(`${where}: ${i}`);
    };
    const constSet = new Set(consts);
    const mps = Object.entries(o.mps ?? {});
    const asm = Object.entries(o.assemblies ?? {});
    const strayMps = mps.filter(([k]) => !constSet.has(k)).map(([k]) => k);
    check(strayMps.length === 0, `officials: every MP key is one of the 276 constituencies ${strayMps.join(', ')}`);
    const strayAsm = asm.filter(([k]) => !mmdaKey.has(k)).map(([k]) => k);
    check(strayAsm.length === 0, `officials: every assembly key is one of the 261 assembly ids ${strayAsm.join(', ')}`);
    const badOfficials = [];
    const official = (x, where, role) => {
      if (!x?.name || typeof x.name !== 'string') badOfficials.push(`${where}: no name`);
      if (role && x?.role !== role) badOfficials.push(`${where}: role ${JSON.stringify(x?.role)}`);
      if (x?.status && !['confirmed', 'nominated', 'vacant'].includes(x.status)) badOfficials.push(`${where}: status ${x.status}`);
      refs(x?.sources, where);
    };
    const CE = { Metropolitan: 'Metropolitan Chief Executive (MCE)', Municipal: 'Municipal Chief Executive (MCE)', District: 'District Chief Executive (DCE)' };
    for (const [k, mp] of mps) official(mp, `mp ${k}`, 'Member of Parliament');
    const badWeb = [], badPop = [];
    for (const [id, a] of asm) {
      if (a.chiefExecutive) official(a.chiefExecutive, `${id} chief executive`, CE[mmdaKey.get(id)?.type]);
      if (a.website && (!/^https:\/\/\S+$/.test(a.website.url ?? '') || !isDate(a.website.checked))) badWeb.push(`${id} ${a.website.url}`);
      if (a.contact) refs(a.contact.sources, `${id} contact`);
      if (a.population2021) {
        if (!Number.isInteger(a.population2021.value) || a.population2021.value <= 0) badPop.push(`${id} ${a.population2021.value}`);
        refs(a.population2021.sources, `${id} population`);
      }
    }
    check(badOfficials.length === 0, `officials: every MP and chief executive has a name, the right role and a valid status ${badOfficials.slice(0, 10).join('; ')}`);
    check(badWeb.length === 0, `officials: every website is https:// with an ISO checked date ${badWeb.join('; ')}`);
    check(badPop.length === 0, `officials: every 2021 population is a positive integer ${badPop.join('; ')}`);
    check(badRefs.length === 0, `officials: every fact cites at least one valid source index ${badRefs.slice(0, 10).join('; ')}${badRefs.length > 10 ? ` (+${badRefs.length - 10} more)` : ''}`);
    const count = k => asm.filter(([, a]) => a[k]).length;
    console.log(`\nOfficials coverage (as of ${o.meta?.asOf}): MPs ${mps.length}/${consts.length} · chief executives ${count('chiefExecutive')}/${mmdas.length}`
      + ` · websites ${count('website')}/${mmdas.length} · contacts ${count('contact')}/${mmdas.length} · populations ${count('population2021')}/${mmdas.length} · sources ${srcs.length}`);
  }
} else {
  console.log('\n(officials.json not built yet: run npm run build-officials)');
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
