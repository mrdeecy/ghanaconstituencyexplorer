// Merges the officials research files into public/data/officials.json (the OfficialsData
// shape in src/types.ts) for the assembly info pages.
//
//   scripts/data-build/officials/mps.json         MPs, keyed by constituency name
//   scripts/data-build/officials/population.json  2021 census population, keyed by assembly id
//   scripts/data-build/officials/assemblies.json  chief executive, website, contacts, by assembly id
//
// Any of them may be missing or partial. Each has its own `sources` array; the output has one
// deduplicated array (only the sources actually cited) and every index is re-mapped to it.
// Keys that are not in public/data/ghana.json are dropped with a warning, and so is anything
// malformed (a website that is not https://, a population that is not a positive integer).
//
// Usage: node scripts/data-build/build_officials.mjs   (or: npm run build-officials)

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// (OFFICIALS_RAW / OFFICIALS_OUT override the folders, for trying the script on test files)
const rawDir = process.env.OFFICIALS_RAW ?? join(root, 'scripts', 'data-build', 'officials');
const outFile = process.env.OFFICIALS_OUT ?? join(root, 'public', 'data', 'officials.json');

const ghana = JSON.parse(readFileSync(join(root, 'public', 'data', 'ghana.json'), 'utf8'));
const mmdas = ghana.regions.flatMap(r => r.mmdas);
const mmdaById = new Map(mmdas.map(m => [m.id, m]));
const constituencies = mmdas.flatMap(m => m.constituencies);
const constSet = new Set(constituencies);

const ROLE = {
  Metropolitan: 'Metropolitan Chief Executive (MCE)',
  Municipal: 'Municipal Chief Executive (MCE)',
  District: 'District Chief Executive (DCE)',
};
const STATUS = new Set(['confirmed', 'nominated', 'vacant']);

let warnings = 0;
const warn = msg => { warnings++; console.warn(`WARN  ${msg}`); };

function readRaw(name) {
  const p = join(rawDir, name);
  if (!existsSync(p)) { console.log(`skip  ${name} (not there yet)`); return null; }
  try {
    const j = JSON.parse(readFileSync(p, 'utf8'));
    console.log(`read  ${name}`);
    return j;
  } catch (e) {
    warn(`${name} does not parse, skipped (${e.message})`);
    return null;
  }
}

// ---- sources: one global list, deduplicated by URL, in order of first citation ----
const sources = [];
const sourceByUrl = new Map();
const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** maps a file's local source indexes to global ones; drops (and warns about) bad ones */
function remapper(file, list) {
  const local = Array.isArray(list) ? list : [];
  return (idxs, where) => {
    const out = [];
    for (const i of Array.isArray(idxs) ? idxs : []) {
      const s = Number.isInteger(i) ? local[i] : undefined;
      if (!s || typeof s.url !== 'string' || !/^https?:\/\//.test(s.url)) { warn(`${file}: ${where}: bad source index ${JSON.stringify(i)}`); continue; }
      const url = s.url.trim();
      let g = sourceByUrl.get(url);
      if (g === undefined) {
        g = sources.length;
        sources.push({ url, title: String(s.title ?? '').trim() || url, accessed: isDate(s.accessed) ? s.accessed : '' });
        sourceByUrl.set(url, g);
      } else if (isDate(s.accessed) && s.accessed > sources[g].accessed) {
        sources[g].accessed = s.accessed; // keep the latest visit
      }
      if (!out.includes(g)) out.push(g);
    }
    return out;
  };
}

/** an Official in the contract's field order, or null if it has no name or no source */
function official(raw, role, src, file, where) {
  if (!raw || typeof raw !== 'object') return null;
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name) { warn(`${file}: ${where}: no name, skipped`); return null; }
  const o = { name };
  if (typeof raw.party === 'string' && raw.party.trim()) o.party = raw.party.trim();
  o.role = role;
  if (raw.since != null && String(raw.since).trim()) o.since = String(raw.since).trim();
  if (raw.status != null) {
    if (STATUS.has(raw.status)) o.status = raw.status;
    else warn(`${file}: ${where}: unknown status ${JSON.stringify(raw.status)} left out`);
  }
  if (typeof raw.note === 'string' && raw.note.trim()) o.note = raw.note.trim();
  o.sources = src(raw.sources, where);
  if (!o.sources.length) { warn(`${file}: ${where}: no valid source, skipped`); return null; }
  return o;
}

// ---- MPs ----
const mps = {};
const mpsRaw = readRaw('mps.json');
if (mpsRaw) {
  const src = remapper('mps.json', mpsRaw.sources);
  const found = {};
  for (const [key, raw] of Object.entries(mpsRaw.mps ?? {})) {
    if (!constSet.has(key)) { warn(`mps.json: "${key}" is not a constituency in ghana.json, dropped`); continue; }
    const o = official(raw, 'Member of Parliament', src, 'mps.json', key);
    if (o) found[key] = o;
  }
  for (const c of constituencies) if (found[c]) mps[c] = found[c]; // ghana.json order
}

// ---- assemblies: chief executive, website, contact (assemblies.json) + population ----
const info = new Map();
const entry = id => { if (!info.has(id)) info.set(id, {}); return info.get(id); };

const asmRaw = readRaw('assemblies.json');
if (asmRaw) {
  const src = remapper('assemblies.json', asmRaw.sources);
  for (const [id, raw] of Object.entries(asmRaw.assemblies ?? {})) {
    const m = mmdaById.get(id);
    if (!m) { warn(`assemblies.json: "${id}" is not an assembly id in ghana.json, dropped`); continue; }
    if (!raw || typeof raw !== 'object') continue;
    const e = {};
    if (raw.chiefExecutive) {
      const o = official(raw.chiefExecutive, ROLE[m.type], src, 'assemblies.json', `${id}.chiefExecutive`);
      if (o) e.chiefExecutive = o;
    }
    if (raw.website) {
      const url = typeof raw.website.url === 'string' ? raw.website.url.trim() : '';
      if (!/^https:\/\/[^\s/]+\.[^\s]+$/.test(url)) warn(`assemblies.json: ${id}.website ${JSON.stringify(url)} is not an https:// URL, dropped`);
      else if (!isDate(raw.website.checked)) warn(`assemblies.json: ${id}.website has no ISO "checked" date, dropped`);
      else e.website = { url, checked: raw.website.checked };
    }
    if (raw.contact) {
      const c = {};
      for (const k of ['address', 'email', 'phone', 'digitalAddress']) {
        if (typeof raw.contact[k] === 'string' && raw.contact[k].trim()) c[k] = raw.contact[k].trim();
      }
      if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) { warn(`assemblies.json: ${id}.contact.email ${JSON.stringify(c.email)} looks wrong, dropped`); delete c.email; }
      if (Object.keys(c).length) {
        c.sources = src(raw.contact.sources, `${id}.contact`);
        if (c.sources.length) e.contact = c;
        else warn(`assemblies.json: ${id}.contact: no valid source, skipped`);
      }
    }
    if (Object.keys(e).length) Object.assign(entry(id), e);
  }
}

const popRaw = readRaw('population.json');
if (popRaw) {
  const src = remapper('population.json', popRaw.sources);
  for (const [id, raw] of Object.entries(popRaw.population ?? {})) {
    if (!mmdaById.has(id)) { warn(`population.json: "${id}" is not an assembly id in ghana.json, dropped`); continue; }
    const value = raw?.value;
    if (!Number.isInteger(value) || value <= 0) { warn(`population.json: ${id}: ${JSON.stringify(value)} is not a positive integer, dropped`); continue; }
    const s = src(raw.sources, `${id}.population`);
    if (!s.length) { warn(`population.json: ${id}: no valid source, skipped`); continue; }
    entry(id).population2021 = { value, sources: s };
  }
}

// contract field order, ghana.json assembly order
const assemblies = {};
for (const m of mmdas) {
  const e = info.get(m.id);
  if (!e) continue;
  const o = {};
  for (const k of ['chiefExecutive', 'website', 'contact', 'population2021']) if (e[k]) o[k] = e[k];
  assemblies[m.id] = o;
}

// ---- meta ----
const dates = sources.map(s => s.accessed).filter(Boolean).sort();
const asOf = dates.at(-1) ?? new Date().toISOString().slice(0, 10);
const asmList = Object.values(assemblies);
const count = k => asmList.filter(a => a[k]).length;
const coverage = {
  mps: Object.keys(mps).length, ces: count('chiefExecutive'), websites: count('website'),
  contacts: count('contact'), populations: count('population2021'),
};
const notes = [
  `Officials change: MPs and chief executives are listed as found on the cited sources, last checked ${asOf}. By-elections, appointments and reshuffles can make an entry out of date; check the source before relying on it.`,
  'A field that is not listed has not been verified yet. It does not mean the office is vacant.',
  'Contacts are office contacts published by the assembly or a government website. No personal numbers are listed.',
  'Population is the 2021 Population and Housing Census figure as published by the cited source. Assemblies created after the census have none.',
  `Coverage: ${coverage.mps} of ${constituencies.length} MPs, ${coverage.ces} of ${mmdas.length} chief executives, ${coverage.websites} websites, ${coverage.contacts} contacts, ${coverage.populations} populations.`,
];

const out = { meta: { asOf, notes }, sources, mps, assemblies };
// pretty, but with index lists on one line ("sources": [0, 3])
const json = JSON.stringify(out, null, 2).replace(/\[\s+([\d,\s]+?)\s+\]/g, (_, xs) => `[${xs.split(/,\s*/).join(', ')}]`);
writeFileSync(outFile, json + '\n');

for (const [name, raw] of [['mps.json', mpsRaw], ['assemblies.json', asmRaw]]) {
  const u = raw?.uncertain;
  if (Array.isArray(u) && u.length) console.log(`note  ${name}: ${u.length} uncertain item(s) left out for review`);
}
console.log(`\nwrote ${relative(root, outFile).replaceAll('\\', '/')}: ${sources.length} sources, `
  + `${coverage.mps}/${constituencies.length} MPs, ${coverage.ces}/${mmdas.length} chief executives, `
  + `${coverage.websites} websites, ${coverage.contacts} contacts, ${coverage.populations} populations`
  + (warnings ? ` (${warnings} warning(s))` : ''));
