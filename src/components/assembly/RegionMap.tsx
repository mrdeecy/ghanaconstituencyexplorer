import { useMemo } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type { AppData } from '../../types';
import { REGION_COLORS, shade, mapPalette } from '../../lib/colors';
import { useTheme } from '../../hooks/useTheme';

interface Props {
  app: AppData;
  regionId: string;
  mmdaId: string;
  hasShape: boolean;
  width: number;
  height: number;
  label: string;
}

const INSET_W = 46, INSET_H = 60;

/**
 * The region drawn with d3-geo: other districts muted, this assembly in the region colour,
 * and a small locator of Ghana in the corner. Without a boundary every district stays muted and
 * the region gets a dashed outline in its colour (the caption explains why).
 */
export function RegionMap({ app, regionId, mmdaId, hasShape, width, height, label }: Props) {
  const color = REGION_COLORS[regionId] ?? '#94a3b8';
  const pal = mapPalette(useTheme().theme);

  const g = useMemo(() => {
    const region = app.regionsGeo.features.find(f => f.properties.id === regionId);
    const districts = app.districtsGeo.features.filter(f => f.properties.region === regionId);
    const fit: FeatureCollection<Polygon | MultiPolygon> = region
      ? { type: 'FeatureCollection', features: [region] }
      : { type: 'FeatureCollection', features: districts };
    const pad = Math.round(Math.min(width, height) * 0.08);
    const path = geoPath(geoMercator().fitExtent([[pad, pad], [width - pad, height - pad]], fit));
    const inset = geoPath(geoMercator().fitExtent([[2, 2], [INSET_W - 2, INSET_H - 2]], app.regionsGeo));
    const sel = districts.find(f => f.properties.id === mmdaId);
    let ring: { x: number; y: number; r: number } | null = null;
    if (sel) {
      // a small assembly (e.g. a city inside a large region) gets a locator ring so it can be found
      const [[x0, y0], [x1, y1]] = path.bounds(sel);
      const size = Math.max(x1 - x0, y1 - y0);
      if (size < 22) ring = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: Math.max(11, size / 2 + 7) };
    }
    return {
      ring,
      region: region ? path(region) ?? '' : '',
      districts: districts.map(f => ({ id: f.properties.id, d: path(f) ?? '' })),
      ghana: app.regionsGeo.features.map(f => ({ id: f.properties.id, d: inset(f) ?? '' })),
    };
  }, [app, regionId, mmdaId, width, height]);

  const selected = hasShape ? g.districts.find(d => d.id === mmdaId) : undefined;

  return (
    <div className="relative h-full w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="block h-full w-full" role="img" aria-label={label}>
        <g className="ghana-shadow">
          {g.districts.map(d => d.id === mmdaId ? null : (
            <path key={d.id} d={d.d} fill={pal.muted} stroke={pal.edge} strokeWidth={0.9} strokeLinejoin="round" />
          ))}
          {g.region && (
            <path d={g.region} fill="none" stroke={hasShape ? pal.insetEdge : shade(color, -0.35)} strokeWidth={hasShape ? 0.9 : 1.8}
                  strokeDasharray={hasShape ? undefined : '4 3'} strokeLinejoin="round" />
          )}
          {selected && (
            <path d={selected.d} fill={color} stroke={shade(color, -0.45)} strokeWidth={1.4} strokeLinejoin="round" />
          )}
        </g>
        {selected && g.ring && (
          <g aria-hidden="true" fill="none">
            <circle cx={g.ring.x} cy={g.ring.y} r={g.ring.r} stroke={pal.edge} strokeWidth={4} opacity={0.9} />
            <circle cx={g.ring.x} cy={g.ring.y} r={g.ring.r} stroke={shade(color, -0.45)} strokeWidth={1.6} />
          </g>
        )}
      </svg>
      <svg
        viewBox={`0 0 ${INSET_W} ${INSET_H}`}
        width={INSET_W}
        height={INSET_H}
        className="absolute right-2 top-2 rounded-md bg-surface/80 p-0.5 shadow-sm ring-1 ring-slate-200/80"
        aria-hidden="true"
      >
        {g.ghana.map(r => (
          <path key={r.id} d={r.d} fill={r.id === regionId ? shade(color, -0.2) : pal.inset} stroke={pal.edge} strokeWidth={0.35} />
        ))}
      </svg>
    </div>
  );
}
