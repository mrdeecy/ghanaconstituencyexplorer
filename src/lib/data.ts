import { geoArea } from 'd3-geo';
import type { Feature, FeatureCollection, GeoJsonProperties, MultiPolygon, Polygon, Position } from 'geojson';
import type { AppData, GhanaData, Mmda, OfficialsData, SearchEntry } from '../types';

const base = import.meta.env.BASE_URL;

async function loadJSON<T>(file: string): Promise<T> {
  const res = await fetch(`${base}data/${file}`);
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  return res.json() as Promise<T>;
}

/**
 * The files follow RFC 7946 (counter-clockwise outer rings); d3-geo expects the opposite.
 * Reverse rings of any feature whose spherical area covers more than a hemisphere.
 */
function rewind<P extends GeoJsonProperties>(fc: FeatureCollection<Polygon | MultiPolygon, P>) {
  const rev = (rings: Position[][]) => rings.map(r => [...r].reverse());
  for (const f of fc.features as Feature<Polygon | MultiPolygon, P>[]) {
    if (geoArea(f) <= 2 * Math.PI) continue;
    const g = f.geometry;
    if (g.type === 'Polygon') g.coordinates = rev(g.coordinates);
    else g.coordinates = g.coordinates.map(rev);
  }
  return fc;
}

export const normalize = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export const constCount = (r: { mmdas: { constituencies: string[] }[] }) =>
  r.mmdas.reduce((s, m) => s + m.constituencies.length, 0);

export async function loadAppData(): Promise<AppData> {
  const [data, regionsGeo, districtsGeo] = await Promise.all([
    loadJSON<GhanaData>('ghana.json'),
    loadJSON<AppData['regionsGeo']>('regions.geojson'),
    loadJSON<AppData['districtsGeo']>('districts.geojson'),
  ]);
  rewind(regionsGeo);
  rewind(districtsGeo);

  const regionById = new Map(data.regions.map(r => [r.id, r]));
  const mmdaById: AppData['mmdaById'] = new Map();
  const searchIndex: SearchEntry[] = [];
  for (const region of data.regions) {
    searchIndex.push({ kind: 'region', label: `${region.name} Region`, sub: `Capital: ${region.capital}`, key: '', region: region.id });
    for (const mmda of region.mmdas) {
      mmdaById.set(mmda.id, { mmda, region });
      searchIndex.push({ kind: 'mmda', label: mmda.name, sub: `${mmda.type} Assembly · ${region.name} Region`, key: '', region: region.id, mmda: mmda.id });
      for (const c of mmda.constituencies) {
        searchIndex.push({ kind: 'const', label: c, sub: `Constituency · ${mmda.name} · ${region.name}`, key: '', region: region.id, mmda: mmda.id, constituency: c });
      }
    }
  }
  searchIndex.forEach(e => { e.key = normalize(e.label); });
  return { data, regionsGeo, districtsGeo, regionById, mmdaById, searchIndex };
}

/**
 * Officials (MPs, chief executives, websites, contacts) for the assembly info pages.
 * Loaded on its own, after the map data, so it never holds up the first paint; null if missing.
 */
export async function loadOfficials(): Promise<OfficialsData | null> {
  try {
    return await loadJSON<OfficialsData>('officials.json');
  } catch {
    return null;
  }
}

/** "MCE" or "DCE", the short title of an assembly's chief executive */
export const ceShort = (type: Mmda['type']) => (type === 'District' ? 'DCE' : 'MCE');

/** search entries for MPs (like a constituency) and chief executives (like an assembly) */
export function officialsSearchEntries(app: AppData, officials: OfficialsData): SearchEntry[] {
  const out: SearchEntry[] = [];
  for (const region of app.data.regions) {
    for (const mmda of region.mmdas) {
      for (const c of mmda.constituencies) {
        const mp = officials.mps[c];
        if (mp?.name && mp.status !== 'vacant') {
          out.push({ kind: 'const', label: mp.name, sub: `MP · ${c} · ${mmda.name}`, key: normalize(mp.name), region: region.id, mmda: mmda.id, constituency: c, badge: 'MP' });
        }
      }
      const ce = officials.assemblies[mmda.id]?.chiefExecutive;
      if (ce?.name && ce.status !== 'vacant') {
        out.push({ kind: 'mmda', label: ce.name, sub: `${ceShort(mmda.type)} · ${mmda.name}`, key: normalize(ce.name), region: region.id, mmda: mmda.id, badge: ceShort(mmda.type) });
      }
    }
  }
  return out;
}

export function search(index: SearchEntry[], query: string, limit = 12): SearchEntry[] {
  const q = normalize(query);
  if (!q) return [];
  return index
    .map(e => ({ e, score: e.key.startsWith(q) ? 0 : e.key.includes(' ' + q) ? 1 : e.key.includes(q) ? 2 : 9 }))
    .filter(x => x.score < 9)
    .sort((a, b) => a.score - b.score || a.e.label.localeCompare(b.e.label))
    .slice(0, limit)
    .map(x => x.e);
}
