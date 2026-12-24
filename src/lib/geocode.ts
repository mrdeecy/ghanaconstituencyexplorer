import { geoContains } from 'd3-geo';
import type { AppData } from '../types';

/** A place found by a geocoder (or the device's GPS). */
export interface Place {
  label: string;
  sub: string;
  lon: number;
  lat: number;
  source: 'osm' | 'gps';
}

/**
 * Geocoder interface: swap `nominatim` for a Google Places implementation later
 * without touching the UI.
 */
export interface Geocoder {
  name: string;
  attribution: string;
  search(query: string, signal?: AbortSignal): Promise<Place[]>;
}

// Nominatim usage policy: max 1 request/second, no search-as-you-type, cache results.
const cache = new Map<string, Place[]>();
let lastCall = 0;

export const nominatim: Geocoder = {
  name: 'OpenStreetMap',
  attribution: '© OpenStreetMap contributors',
  async search(query, signal) {
    const q = query.trim();
    const key = q.toLowerCase();
    if (!q) return [];
    if (cache.has(key)) return cache.get(key)!;
    const wait = lastCall + 1100 - Date.now();
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    lastCall = Date.now();
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.search = new URLSearchParams({
      q, format: 'jsonv2', countrycodes: 'gh', limit: '6', addressdetails: '0', 'accept-language': 'en',
    }).toString();
    const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Place search failed (${res.status})`);
    const rows = (await res.json()) as { display_name: string; name?: string; lat: string; lon: string }[];
    const places = rows.map(r => {
      const parts = r.display_name.split(',').map(s => s.trim());
      const label = r.name || parts[0];
      const sub = parts.filter(p => p !== label && p !== 'Ghana').slice(0, 3).join(', ');
      return { label, sub, lon: +r.lon, lat: +r.lat, source: 'osm' as const };
    });
    cache.set(key, places);
    return places;
  },
};

export const geocoder: Geocoder = nominatim;

/** Which district polygon (MMDA) contains a point; null if outside Ghana's mapped districts. */
export function locatePoint(app: AppData, lon: number, lat: number) {
  const f = app.districtsGeo.features.find(f => geoContains(f, [lon, lat]));
  if (!f) return null;
  const hit = app.mmdaById.get(f.properties.id);
  return hit ? { mmdaId: hit.mmda.id, regionId: hit.region.id } : null;
}

export const googleMapsLink = (lat: number, lon: number) =>
  `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lon.toFixed(6)}`;
