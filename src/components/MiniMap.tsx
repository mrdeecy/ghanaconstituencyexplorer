import { useEffect, useMemo, useRef } from 'react';
import { geoMercator, geoPath, type GeoProjection } from 'd3-geo';
import type { ZoomTransform } from 'd3-zoom';
import { AnimatePresence, motion } from 'framer-motion';
import type { AppData } from '../types';
import { REGION_COLORS, mapPalette } from '../lib/colors';
import { useTheme } from '../hooks/useTheme';

export type ViewListener = (t: ZoomTransform) => void;

interface Props {
  app: AppData;
  /** the main map's projection */
  projection: GeoProjection;
  /** visible map area in screen px (excludes the panel) */
  area: { w: number; h: number };
  selectedRegion: string | null;
  visible: boolean;
  listeners: Set<ViewListener>;
  initial: ZoomTransform;
  /** centre the main map on a point in its projected coordinates */
  onCenter: (x: number, y: number) => void;
}

const W = 104, H = 132, P = 6;

/**
 * Small overview of Ghana with a rectangle for the part currently on screen.
 * The rectangle follows the zoom through a listener, so panning never re-renders the main map.
 */
export function MiniMap({ app, projection, area, selectedRegion, visible, listeners, initial, onCenter }: Props) {
  const theme = useTheme().theme;
  const pal = mapPalette(theme);
  const rectRef = useRef<SVGRectElement>(null);

  const mini = useMemo(() => {
    const proj = geoMercator().fitExtent([[P, P], [W - P, H - P]], app.regionsGeo);
    const path = geoPath(proj);
    // main-projected coords -> mini coords is linear (both Mercator): solve from two points
    const a = projection.invert!([0, 0])!, b = projection.invert!([1000, 1000])!;
    const ma = proj(a)!, mb = proj(b)!;
    const s = (mb[0] - ma[0]) / 1000;
    const toMini = (x: number, y: number): [number, number] => [ma[0] + x * s, ma[1] + y * s];
    const fromMini = (x: number, y: number): [number, number] => [(x - ma[0]) / s, (y - ma[1]) / s];
    return { regions: app.regionsGeo.features.map(f => ({ id: f.properties.id, d: path(f) ?? '' })), toMini, fromMini };
  }, [app, projection]);

  useEffect(() => {
    const update: ViewListener = t => {
      const r = rectRef.current;
      if (!r) return;
      const [x0, y0] = mini.toMini(...t.invert([0, 0]));
      const [x1, y1] = mini.toMini(...t.invert([area.w, area.h]));
      r.setAttribute('x', String(x0));
      r.setAttribute('y', String(y0));
      r.setAttribute('width', String(Math.max(2, x1 - x0)));
      r.setAttribute('height', String(Math.max(2, y1 - y0)));
    };
    update(initial);
    listeners.add(update);
    return () => { listeners.delete(update); };
  }, [mini, area, listeners, initial, visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.94 }}
          transition={{ duration: 0.18 }}
          className="absolute z-[5] origin-bottom-left overflow-hidden rounded-xl border border-glass bg-surface/85 shadow-md backdrop-blur"
          style={{ left: 16, top: area.h - H - 16 }}
        >
          <svg
            width={W}
            height={H}
            className="block cursor-pointer"
            role="button"
            aria-label="Overview map: click to move the main map there"
            onClick={e => {
              const r = e.currentTarget.getBoundingClientRect();
              onCenter(...mini.fromMini(e.clientX - r.left, e.clientY - r.top));
            }}
          >
            {mini.regions.map(r => (
              <path key={r.id} d={r.d} stroke={pal.edge} strokeWidth={0.5}
                    fill={!selectedRegion || r.id === selectedRegion ? REGION_COLORS[r.id] : pal.muted} />
            ))}
            <rect ref={rectRef} fill={theme === 'dark' ? 'rgba(226,232,240,.1)' : 'rgba(15,23,42,.08)'} stroke={pal.viewport} strokeWidth={1.25} rx={1.5} pointerEvents="none" />
          </svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
