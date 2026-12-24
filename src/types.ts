import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';

export type MmdaType = 'Metropolitan' | 'Municipal' | 'District';

export interface Mmda {
  id: string;
  name: string;
  type: MmdaType;
  capital: string;
  constituencies: string[];
  hasShape: boolean;
}

export interface Region {
  id: string;
  name: string;
  capital: string;
  mmdas: Mmda[];
}

export interface GhanaData {
  meta: { title: string; sources: string[]; notes: string[] };
  regions: Region[];
}

export type RegionFeature = Feature<Polygon | MultiPolygon, { id: string; name: string }>;
export type DistrictFeature = Feature<Polygon | MultiPolygon, { id: string; region: string; name: string }>;

export interface AppData {
  data: GhanaData;
  regionsGeo: FeatureCollection<Polygon | MultiPolygon, RegionFeature['properties']>;
  districtsGeo: FeatureCollection<Polygon | MultiPolygon, DistrictFeature['properties']>;
  regionById: Map<string, Region>;
  mmdaById: Map<string, { mmda: Mmda; region: Region }>;
  searchIndex: SearchEntry[];
}

export interface SearchEntry {
  kind: 'region' | 'mmda' | 'const';
  label: string;
  sub: string;
  key: string;
  region: string;
  mmda?: string;
  constituency?: string;
  badge?: string;   // overrides the kind label in results, e.g. "MP", "DCE"
}

export type Hovered = { kind: 'region' | 'district'; id: string } | null;

// ---- Round 6: assembly info pages (officials, websites, contacts) ----
// Built by scripts/data-build/build_officials.mjs into public/data/officials.json.
// Every fact points at entries of OfficialsData.sources by index. Unknown = field left out.

export interface Official {
  name: string;
  party?: string;            // short label as published, e.g. "NDC", "NPP", "Independent"
  role: string;              // e.g. "Member of Parliament", "District Chief Executive (DCE)"
  since?: string;            // ISO date or year, e.g. "2025-01-07"
  status?: 'confirmed' | 'nominated' | 'vacant';
  note?: string;             // e.g. "Won the 2025 by-election"
  sources: number[];
}

export interface AssemblyInfo {
  chiefExecutive?: Official;
  website?: { url: string; checked: string };          // checked = ISO date it was seen loading
  contact?: { address?: string; email?: string; phone?: string; digitalAddress?: string; sources: number[] };
  population2021?: { value: number; sources: number[] };
}

export interface OfficialsData {
  meta: { asOf: string; notes: string[] };
  sources: { url: string; title: string; accessed: string }[];
  mps: Record<string, Official>;              // key: constituency name exactly as in ghana.json
  assemblies: Record<string, AssemblyInfo>;   // key: Mmda.id
}
