import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior } from 'd3-zoom';
import type { AppData, Hovered } from '../types';
import { REGION_COLORS, districtFill, shade, highlightColors, hoverColors, mapPalette, type MapPalette } from '../lib/colors';
import { useTheme } from '../hooks/useTheme';
import { labelPoint, type LabelPoint } from '../lib/polylabel';
import { constCount } from '../lib/data';
import { MapTooltip } from './MapTooltip';
import { MapControls } from './MapControls';
import { MiniMap, type ViewListener } from './MiniMap';
import { shortName } from '../lib/names';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { useMediaQuery, PHONE_OR_TOUCH } from '../hooks/useMediaQuery';

interface Props {
  app: AppData;
  selectedRegion: string | null;
  /** MMDA to zoom to; nonce re-triggers the zoom for the same id */
  focus: { mmda: string | null; nonce: number };
  /** MMDA highlighted from the side panel */
  panelHoverMmda: string | null;
  /** region highlighted from the side panel (national view) */
  panelHoverRegion?: string | null;
  /** searched place / device location marker */
  pin: { lon: number; lat: number; label: string; mmdaId?: string | null; regionId?: string | null } | null;
  insets: { right: number; bottom: number };
  /** set while a place pick holds the phone sheet docked: zooms then frame the taller map above it */
  dockedH?: RefObject<number | null>;
  onRegionClick: (id: string) => void;
  onDistrictHover: (id: string | null) => void;
  onDistrictClick: (id: string) => void;
  /** quiz mode: names/colours hidden, clicks answer the question */
  quiz?: { kind: 'region' | 'district'; correct: string | null; wrong: string | null } | null;
  onQuizPick?: (id: string) => void;
  onHelp?: () => void;
  /** back to the national view (shown as a button on the map while a region is open) */
  onHome?: () => void;
  /** the map's back button: up one level (district → region → all of Ghana) */
  onBack?: () => void;
  backTitle?: string;
  /** double-click on a district inside the open region: open its info page */
  onDistrictOpen?: (id: string) => void;
}


const PAD = 28;
const MAX_K = 12;
const TOOLTIP_DELAY = 120;
/** hover lift (2.5D) on the national map, in screen px */
const LIFT_HOVER = 3;
/** opening a region: districts start fading in this long after the zoom starts (zoom is 750ms) */
const REVEAL_MS = 700;

type Lift = { id: string; h: number };
/** a region drawn in its own flat colour during a zoom: 'in' also hides its districts until it lands */
type Reveal = { id: string; mode: 'in' | 'out' };

export function GhanaMap({ app, selectedRegion, focus, panelHoverMmda, panelHoverRegion = null, pin, insets, dockedH, onRegionClick, onDistrictHover, onDistrictClick, quiz = null, onQuizPick, onHelp, onHome, onBack, backTitle, onDistrictOpen }: Props) {
  // latest handlers, so memoised layers never call a stale closure
  const pal = mapPalette(useTheme().theme);
  const handlers = useRef({ onRegionClick, onDistrictClick, onQuizPick, quiz, onHome, onDistrictOpen, selectedRegion, focusMmda: focus.mmda });
  handlers.current = { onRegionClick, onDistrictClick, onQuizPick, quiz, onHome, onDistrictOpen, selectedRegion, focusMmda: focus.mmda };
  // Double-click inside an open region. A double-click arrives as click, click, dblclick: the first
  // click acts as usual (select / zoom), the second (detail 2) is ignored, and the dblclick acts on
  // what the FIRST click hit, provided a region was already open then:
  //   a district → its info page · the empty background → All of Ghana · a (grey) region → nothing more
  const firstClick = useRef<{ kind: 'district' | 'region' | 'bg'; id?: string; inRegion: boolean } | null>(null);
  const noteClick = (detail: number, kind: 'district' | 'region' | 'bg', id?: string) => {
    if (detail <= 1) firstClick.current = { kind, id, inRegion: !!handlers.current.selectedRegion };
    return detail >= 2 && !handlers.current.quiz;
  };
  const onDblClick = useCallback(() => {
    const h = handlers.current, f = firstClick.current;
    firstClick.current = null;
    if (spaceRef.current || h.quiz || !h.selectedRegion || !f?.inRegion) return;
    if (f.kind === 'district' && f.id) h.onDistrictOpen?.(f.id);
    else if (f.kind === 'bg') h.onHome?.();
  }, []);
  const regionClick = useCallback((id: string, detail = 1) => {
    if (spaceRef.current || noteClick(detail, 'region', id)) return;
    const h = handlers.current;
    if (id === h.selectedRegion) return; // the open region itself: only counts towards a double-click
    if (h.quiz?.kind === 'region') h.onQuizPick?.(id); else h.onRegionClick(id);
  }, []);
  const districtClick = useCallback((id: string, detail = 1) => {
    if (spaceRef.current) return;
    const h = handlers.current;
    // phones and touch screens: a second tap on the selected district opens its info page, like a
    // double-click with a mouse (harmless if a quick double tap also arrives as a dblclick)
    if (!h.quiz && h.selectedRegion && id === h.focusMmda && window.matchMedia(PHONE_OR_TOUCH).matches) { h.onDistrictOpen?.(id); return; }
    if (noteClick(detail, 'district', id)) return;
    if (h.quiz?.kind === 'district') h.onQuizPick?.(id); else h.onDistrictClick(id);
  }, []);
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  /** a zoom asked for before the zoom behaviour was attached (see zoomToBounds) */
  const pendingZoom = useRef<(() => void) | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [k, setK] = useState(1);
  const transformRef = useRef(zoomIdentity);
  const viewListeners = useRef(new Set<ViewListener>());
  const [hovered, setHovered] = useState<Hovered>(null);
  const [tipFor, setTipFor] = useState<Hovered>(null);
  const tipTimer = useRef<number | undefined>(undefined);
  // Space held = "hand tool": the cursor becomes a grab hand and any mouse button drags the map
  const spaceRef = useRef(false);
  const [spaceDown, setSpaceDown] = useState(false);
  const [dragging, setDragging] = useState(false);
  const reduced = usePrefersReducedMotion();
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  useEffect(() => {
    const typing = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    const down = (e: globalThis.KeyboardEvent) => {
      if (e.code !== 'Space' || typing(e.target)) return;
      e.preventDefault(); // no page scroll / button activation while panning
      if (!spaceRef.current) { spaceRef.current = true; setSpaceDown(true); }
    };
    const up = (e: globalThis.KeyboardEvent) => {
      if (e.code !== 'Space') return;
      spaceRef.current = false; setSpaceDown(false);
    };
    const reset = () => { spaceRef.current = false; setSpaceDown(false); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', reset);
    };
  }, []);

  // ---- size ----
  useEffect(() => {
    const el = wrapRef.current!;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const area = useMemo(() => ({
    w: Math.max(200, size.w - insets.right), h: Math.max(200, size.h - insets.bottom),
  }), [size, insets]);

  // ---- projection + precomputed paths ----
  const geo = useMemo(() => {
    if (!size.w) return null;
    const projection = geoMercator().fitExtent([[PAD, PAD], [area.w - PAD, area.h - PAD]], app.regionsGeo);
    const path = geoPath(projection);
    const project = (p: [number, number]) => projection(p) as [number, number] | null;
    // label anchors: pole of inaccessibility of the largest part, always inside the shape
    // (the centroid of a concave district can fall in its neighbour)
    const anchor = (f: { geometry: { type: string; coordinates: unknown } }, fallback: [number, number]): LabelPoint =>
      labelPoint(f.geometry, project) ?? { x: fallback[0], y: fallback[1], r: 0 };
    const regions = app.regionsGeo.features.map(f => ({
      id: f.properties.id, d: path(f) ?? '', bounds: path.bounds(f), label: anchor(f, path.centroid(f)),
    }));
    const districts = app.districtsGeo.features.map(f => ({
      id: f.properties.id, region: f.properties.region, d: path(f) ?? '', bounds: path.bounds(f),
      label: anchor(f, path.centroid(f)), area: path.area(f),
    }));
    return { regions, districts, projection };
  }, [app, size.w, area]);

  // ---- zoom behaviour ----
  useEffect(() => {
    if (!svgRef.current || !size.w) return;
    const svg = select(svgRef.current);
    const isDrag = (ev: Event | null | undefined) =>
      !!ev && (ev.type === 'mousedown' || ev.type === 'pointerdown' || ev.type === 'touchstart');
    const z = d3zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, MAX_K])
      .translateExtent([[-size.w * 0.3, -size.h * 0.3], [size.w * 1.3, size.h * 1.3]])
      // left drag and wheel as usual; right/middle drag too while Space is held (hand tool)
      .filter((ev: MouseEvent | WheelEvent | TouchEvent) => {
        if (ev.type === 'wheel') return true;
        if (ev.type.startsWith('touch')) return true;
        const b = (ev as MouseEvent).button;
        return b === 0 || b === 1 || (b === 2 && spaceRef.current);
      })
      .on('start', e => { if (isDrag(e.sourceEvent)) { setDragging(true); hover(null, false); } })
      .on('zoom', e => {
        select(gRef.current).attr('transform', e.transform.toString());
        // the lifted slab lives outside the zoomed group (so its rise is in screen px): move it too
        select(svgRef.current).selectAll('[data-zoom]').attr('transform', e.transform.toString());
        transformRef.current = e.transform;
        viewListeners.current.forEach(fn => fn(e.transform));
        setK(prev => (Math.abs(prev - e.transform.k) > 0.05 ? e.transform.k : prev));
      })
      .on('end', () => setDragging(false));
    svg.call(z).on('dblclick.zoom', null);
    svg.on('dblclick.home', (ev: MouseEvent) => { ev.preventDefault(); onDblClick(); });
    // clicks on the sea/background count as "first clicks" too
    svg.on('click.home', (ev: MouseEvent) => { if (ev.target === svgRef.current) noteClick(ev.detail, 'bg'); });
    // no browser context menu while using the hand tool
    svg.on('contextmenu.pan', (ev: MouseEvent) => { if (spaceRef.current) ev.preventDefault(); });
    zoomRef.current = z;
    const pending = pendingZoom.current;
    pendingZoom.current = null;
    pending?.();
    return () => { svg.on('.zoom', null).on('contextmenu.pan', null).on('dblclick.home', null).on('click.home', null); };
  }, [size.w, size.h]);

  const zoomToBounds = useCallback((b: [[number, number], [number, number]] | null, maxK = MAX_K) => {
    const svg = svgRef.current, z = zoomRef.current;
    // first render (a link straight to a region): the zoom behaviour is attached in a passive
    // effect that runs after this layout effect, so keep the request and run it from there
    if (!svg || !z) { pendingZoom.current = () => zoomToBounds(b, maxK); return; }
    pendingZoom.current = null;
    let t = zoomIdentity;
    if (b) {
      const [[x0, y0], [x1, y1]] = b;
      const h = dockedH?.current ? Math.max(area.h, size.h - dockedH.current) : area.h;
      const s = Math.min(maxK, 0.82 / Math.max((x1 - x0) / area.w, (y1 - y0) / h));
      t = zoomIdentity.translate(area.w / 2 - s * (x0 + x1) / 2, h / 2 - s * (y0 + y1) / 2).scale(s);
    }
    select(svg).transition().duration(reducedRef.current ? 0 : 750).call(z.transform, t);
  }, [area, size.h, dockedH]);

  const regionBounds = useCallback(
    () => (selectedRegion && geo ? geo.regions.find(x => x.id === selectedRegion)?.bounds ?? null : null),
    [geo, selectedRegion],
  );
  const zoomBy = useCallback((f: number) => {
    const svg = svgRef.current, z = zoomRef.current;
    if (svg && z) select(svg).transition().duration(300).call(z.scaleBy, f, [area.w / 2, area.h / 2]);
  }, [area]);
  /** centre the view on a point in projected (untransformed) map coordinates */
  const centerOn = useCallback((x: number, y: number) => {
    const svg = svgRef.current, z = zoomRef.current;
    if (!svg || !z) return;
    const kk = transformRef.current.k;
    select(svg).transition().duration(450).call(z.transform, zoomIdentity.translate(area.w / 2 - kk * x, area.h / 2 - kk * y).scale(kk));
  }, [area]);

  // ---- keyboard: + / - zoom, 0 fits, arrows pan (as advertised on the controls) ----
  const keyActions = useRef({ zoomBy, fit: () => zoomToBounds(regionBounds()) });
  keyActions.current = { zoomBy, fit: () => zoomToBounds(regionBounds()) };
  useEffect(() => {
    const PAN = 90;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      const a = keyActions.current;
      if (e.key === '+' || e.key === '=') { e.preventDefault(); a.zoomBy(1.6); return; }
      if (e.key === '-' || e.key === '_') { e.preventDefault(); a.zoomBy(1 / 1.6); return; }
      if (e.key === '0') { e.preventDefault(); a.fit(); return; }
      // arrows only when nothing else wants them (the page itself, or the map)
      const onMap = t === document.body || (t instanceof Node && !!wrapRef.current?.contains(t));
      const d = { ArrowLeft: [PAN, 0], ArrowRight: [-PAN, 0], ArrowUp: [0, PAN], ArrowDown: [0, -PAN] }[e.key];
      if (!d || !onMap) return;
      const svg = svgRef.current, z = zoomRef.current;
      if (!svg || !z) return;
      e.preventDefault();
      const k = transformRef.current.k;
      select(svg).transition().duration(200).call(z.translateBy, d[0] / k, d[1] / k);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // zoom on region change, flat 2D. Opening: the camera moves at once while the picked region
  // keeps its flat colour (the rest fade to grey); as it lands, its districts fade in over it,
  // so the region splits into its districts. Going home: the districts go, the old region shows
  // its flat colour at once and the others colour back in as the map zooms out.
  // Straight cut in a quiz (it would hint at the answer) or with reduced motion.
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const revealTimer = useRef(0);
  const prevSel = useRef<string | null | undefined>(undefined);
  const quizRef = useRef(quiz);
  quizRef.current = quiz;
  useLayoutEffect(() => {
    if (!geo) return;
    const prev = prevSel.current;
    prevSel.current = selectedRegion;
    const r = selectedRegion ? geo.regions.find(x => x.id === selectedRegion) : null;
    const b = r ? r.bounds : null;
    zoomToBounds(b);
    // same region (the map area changed as the panel opened, etc.): only refit, and let a
    // running reveal finish on its own timer
    if (prev === undefined || prev === selectedRegion) return;
    window.clearTimeout(revealTimer.current);
    const id = selectedRegion ?? prev;
    if (!id || reduced || quizRef.current) { setReveal(null); return; }
    setReveal({ id, mode: selectedRegion ? 'in' : 'out' });
    revealTimer.current = window.setTimeout(() => setReveal(null), selectedRegion ? REVEAL_MS : 800);
  }, [geo, selectedRegion, zoomToBounds, reduced]);
  useEffect(() => () => window.clearTimeout(revealTimer.current), []);

  // zoom to a focused MMDA
  const hadFocus = useRef(false);
  useEffect(() => {
    if (!geo) return;
    if (!focus.mmda) {
      // an assembly was closed while staying in the region: fit the region again
      if (hadFocus.current && selectedRegion) zoomToBounds(regionBounds());
      hadFocus.current = false;
      return;
    }
    hadFocus.current = true;
    const d = geo.districts.find(x => x.id === focus.mmda);
    if (!d) return;
    const t = window.setTimeout(() => zoomToBounds(d.bounds, 10), 380);
    return () => window.clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo, focus, zoomToBounds]);

  // ---- hover / tooltip ----
  // (mouse and pen only: a finger covers what it touches, and a tap is a click, not a hover)
  const hover = useCallback((h: Hovered, withTip: boolean) => {
    setHovered(h);
    window.clearTimeout(tipTimer.current);
    if (!h || !withTip) { setTipFor(null); return; }
    setTipFor(prev => (prev ? h : prev)); // already showing: switch content instantly
    tipTimer.current = window.setTimeout(() => setTipFor(h), TOOLTIP_DELAY);
  }, []);

  const districtEnter = useCallback((id: string) => {
    const q = !!handlers.current.quiz;
    hover({ kind: 'district', id }, !q);
    if (!q) onDistrictHover(id);
  }, [hover, onDistrictHover]);
  const districtLeave = useCallback(() => { hover(null, false); onDistrictHover(null); }, [hover, onDistrictHover]);

  useEffect(() => { hover(null, false); }, [selectedRegion, hover]);
  useEffect(() => () => window.clearTimeout(tipTimer.current), []);

  const tipContent = useMemo(() => {
    if (!tipFor) return null;
    if (tipFor.kind === 'region') {
      const r = app.regionById.get(tipFor.id);
      if (!r) return null;
      return (<><b className="block text-[13px]">{r.name} Region</b>{r.mmdas.length} assemblies · {constCount(r)} constituencies</>);
    }
    const m = app.mmdaById.get(tipFor.id);
    if (!m) return null;
    return (<>
      <b className="block text-[13px]">{m.mmda.name}</b>
      <span className="text-white/75">{m.mmda.type} Assembly</span>
      <span className="mt-1 block">{m.mmda.constituencies.join(' · ')}</span>
    </>);
  }, [tipFor, app]);

  // the selected district keeps its deep fill; another one under the pointer (map or panel) only
  // gets an outline in that tone, so the selection stays the one solid shape
  const selDistrict = focus.mmda;
  const selName = selectedRegion && selDistrict ? app.mmdaById.get(selDistrict)?.mmda.name : undefined;
  const touch = useMediaQuery(PHONE_OR_TOUCH);
  const pointedDistrict = (hovered?.kind === 'district' ? hovered.id : null) ?? panelHoverMmda ?? null;
  const hoverDistrict = pointedDistrict && pointedDistrict !== selDistrict ? pointedDistrict : null;
  const hlRegion = (hovered?.kind === 'region' ? hovered.id : null) ?? (selectedRegion ? null : panelHoverRegion);

  // region names, in screen px: a notch smaller on a phone-width map, where the three small
  // northern regions (Upper West, Upper East, North East) otherwise run into each other
  const regionFs = area.w < 480 ? 10.5 : 11.5;

  // a subtle hover lift on the national map
  const hoverLiftId = !selectedRegion && !quiz && !reduced && !dragging ? hlRegion : null;
  const liftView: Lift | null = hoverLiftId ? { id: hoverLiftId, h: LIFT_HOVER } : null;
  // the open region's districts wait while the camera moves, then fade in over its flat colour
  const innerHidden = reveal?.mode === 'in' && reveal.id === selectedRegion;
  const innerStyle: CSSProperties = { opacity: innerHidden ? 0 : 1, transition: innerHidden ? 'none' : 'opacity 250ms ease-out' };

  const regionDistricts = useMemo(
    () => (geo && selectedRegion ? geo.districts.filter(d => d.region === selectedRegion).sort((a, b) => a.id.localeCompare(b.id)) : []),
    [geo, selectedRegion],
  );

  // District names at each shape's label point. The highlighted district (hovered, picked in
  // the panel, or opened) is always named and wins collisions; the rest go largest-first and
  // are skipped where they would overlap or not fit, trying a smaller size once.
  const districtLabels = useMemo(() => {
    if (!selectedRegion) return [];
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const out: { id: string; x: number; y: number; text: string; fs: number }[] = [];
    const BASE = 11; // screen px
    // the selected and the hovered district are always named (selected first, drawn on top)
    const forced = [selDistrict, hoverDistrict].flatMap(id => regionDistricts.filter(d => d.id === id));
    const rest = regionDistricts.filter(d => !forced.includes(d)).sort((a, b) => b.area - a.area);
    for (const d of [...forced, ...rest]) {
      const isForced = forced.includes(d);
      const m = app.mmdaById.get(d.id)?.mmda;
      if (!m) continue;
      const text = shortName(m.name);
      const cx = d.label.x * k, cy = d.label.y * k;
      const boxFor = (fs: number) => {
        const w = text.length * fs * 0.56 + 6, h = fs + 4;
        return { w, h, x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
      };
      const fits = (fs: number) => {
        const b = boxFor(fs);
        return (d.bounds[1][0] - d.bounds[0][0]) * k >= b.w * 0.8 && d.label.r * k >= b.h * 0.5;
      };
      const free = (b: { x0: number; y0: number; x1: number; y1: number }) =>
        !placed.some(p => b.x0 < p.x1 && b.x1 > p.x0 && b.y0 < p.y1 && b.y1 > p.y0);
      let fs = 0;
      if (isForced) fs = fits(BASE) || !fits(BASE * 0.85) ? BASE : BASE * 0.85;
      else if (fits(BASE) && free(boxFor(BASE))) fs = BASE;
      else if (fits(BASE * 0.85) && free(boxFor(BASE * 0.85))) fs = BASE * 0.85;
      if (!fs) continue;
      placed.push(boxFor(fs));
      out.push({ id: d.id, x: d.label.x, y: d.label.y, text, fs });
    }
    return out.reverse(); // forced labels last, so they are drawn on top
  }, [regionDistricts, selectedRegion, k, app, selDistrict, hoverDistrict]);

  const keyActivate = (fn: () => void) => (e: KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); fn(); } // Space is reserved for the hand tool
  };

  return (
    <div
      ref={wrapRef}
      className={`map-bg absolute inset-0 overflow-hidden ${dragging ? 'is-panning' : spaceDown ? 'is-pan-ready' : ''}`}
      onPointerLeave={() => { hover(null, false); onDistrictHover(null); }}
    >
      <svg ref={svgRef} width={size.w} height={size.h} className="ghana-shadow block touch-none select-none" role="img" aria-label="Map of Ghana's 16 regions">
        <g ref={gRef}>
          {geo && (
            <g>
              <RegionLayer
                regions={geo.regions}
                pal={pal}
                selected={selectedRegion}
                quiz={!!quiz}
                hl={!selectedRegion && hlRegion !== hoverLiftId ? hlRegion : null}
                keep={reveal}
                onEnter={id => hover({ kind: 'region', id }, !selectedRegion && !handlers.current.quiz)}
                onLeave={() => hover(null, false)}
                onClick={regionClick}
                keyActivate={keyActivate}
              />
              <g style={innerStyle}>
              <DistrictLayer
                districts={regionDistricts}
                app={app}
                pal={pal}
                quiz={!!quiz}
                onEnter={districtEnter}
                onLeave={districtLeave}
                onClick={districtClick}
                onFocusId={onDistrictHover}
              />
              {/* hovered district (map or panel list): its own fill stays, only its outline turns
                  the region's deep tone, in a quiz too (the region is already known there). The
                  solid deep fill belongs to the selection, drawn on top below */}
              {(() => {
                const d = hoverDistrict ? regionDistricts.find(r => r.id === hoverDistrict) : undefined;
                if (!d) return null;
                return (
                  <path d={d.d} data-id={d.id} pointerEvents="none" fill="none"
                        stroke={hoverColors(d.region).stroke} strokeWidth={2}
                        strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="district-hover" />
                );
              })()}
              {/* selected district: a deep, saturated tone of the region's hue with a thin, darker
                  edge, drawn last so it stays on top while others are hovered */}
              {(() => {
                const d = selDistrict ? regionDistricts.find(r => r.id === selDistrict) : undefined;
                if (!d) return null;
                return (
                  <path d={d.d} data-id={d.id} pointerEvents="none" fill={quiz ? shade(pal.quiz, -0.18) : highlightColors(d.region).fill}
                        stroke={quiz ? pal.quizEdge : highlightColors(d.region).stroke} strokeWidth={1.2}
                        strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="district-hl" />
                );
              })()}
              </g>
              {/* inside a region, a greyed-out neighbour under the pointer shows its own region colour
                  (no dark outline: only the thin white lines separate regions) */}
              {selectedRegion && hlRegion && hlRegion !== selectedRegion && (
                <path d={geo.regions.find(r => r.id === hlRegion)?.d} fill={REGION_COLORS[hlRegion]} stroke={pal.edge} strokeWidth={1}
                      vectorEffect="non-scaling-stroke" pointerEvents="none" />
              )}
              {/* quiz feedback: right answer green, wrong pick red */}
              {quiz && (quiz.correct || quiz.wrong) && (() => {
                const shape = (id: string | null) => !id ? undefined
                  : quiz.kind === 'region' ? geo.regions.find(r => r.id === id)?.d : regionDistricts.find(r => r.id === id)?.d;
                return (
                  <g pointerEvents="none">
                    {quiz.wrong && <path d={shape(quiz.wrong)} className="quiz-flash" fill="rgba(225,29,72,.55)" stroke="#be123c" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />}
                    {quiz.correct && <path d={shape(quiz.correct)} className="quiz-flash" fill="rgba(5,150,105,.6)" stroke="#047857" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />}
                  </g>
                );
              })()}
            </g>
          )}
          {geo && selectedRegion && !quiz && (
            <g pointerEvents="none" style={innerStyle}>
              {districtLabels.map(l => (
                <text key={l.id} data-id={l.id} x={l.x} y={l.y} textAnchor="middle" dominantBaseline="central"
                      className={`district-label ${l.id === selDistrict || l.id === hoverDistrict ? 'is-hl' : ''}`} fontSize={l.fs / k}
                      style={{ strokeWidth: (l.id === selDistrict ? 3 : 2.5) / k }}>
                  {l.text}
                </text>
              ))}
            </g>
          )}
          {geo && pin && !quiz && (() => {
            const xy = geo.projection([pin.lon, pin.lat]);
            if (!xy) return null;
            return (
              <g transform={`translate(${xy[0]},${xy[1]}) scale(${1 / k})`} pointerEvents="none" aria-label={`Pin: ${pin.label}`}>
                <circle r={9} className="pin-pulse" fill="#dc2626" />
                <ellipse cx={0} cy={1} rx={5} ry={2} fill="rgba(15,23,42,.3)" />
                <path d="M0 0 C-2-6-10-10-10-18 a10 10 0 0 1 20 0 C10-10 2-6 0 0Z" fill="#dc2626" stroke="#fff" strokeWidth={2} />
                <circle cy={-18} r={3.6} fill="#fff" />
              </g>
            );
          })()}
          {geo && (
            <g pointerEvents="none" className="transition-opacity duration-300" opacity={selectedRegion || quiz || k > 2.2 ? 0 : 1}>
              {geo.regions.map(r => (
                <text key={r.id} x={r.label.x} y={r.label.y} textAnchor="middle" dominantBaseline="central"
                      className="region-label" fontSize={regionFs / k} opacity={r.id === hoverLiftId ? 0 : undefined}>
                  {app.regionById.get(r.id)?.name}
                </text>
              ))}
            </g>
          )}
        </g>
        {/* The lifted slab, drawn above the map. Each layer is a screen-space offset (CSS, animated
            through --lift) around a copy of the map's zoom transform, which the zoom handler keeps
            in step. Walls and shadow are outlines only: the top face covers their insides, and only
            the band along the lower edge shows. Outlines are cheap to redraw on every zoom frame;
            big fills, blur filters and per-frame CSS variables are not. */}
        {geo && liftView && (() => {
          const r = geo.regions.find(x => x.id === liftView.id);
          if (!r) return null;
          const walls = 2;
          const wall = shade(REGION_COLORS[r.id] ?? '#94a3b8', -0.35);
          const zt = transformRef.current.toString();
          return (
            <g key={`lift-${r.id}`} data-lift={r.id} pointerEvents="none"
               className="lift" style={{ '--lift': liftView.h } as CSSProperties}>
              <g className="lift-shadow">
                <g data-zoom="" transform={zt} fill="none" strokeLinejoin="round">
                  <path d={r.d} stroke="rgba(15,23,42,.13)" strokeWidth={12} vectorEffect="non-scaling-stroke" />
                  <path d={r.d} stroke="rgba(15,23,42,.22)" strokeWidth={5} vectorEffect="non-scaling-stroke" />
                </g>
              </g>
              {Array.from({ length: walls }, (_, i) => (
                <g key={i} className="lift-up" style={{ '--f': i / walls } as CSSProperties}>
                  <path data-zoom="" transform={zt} d={r.d} fill="none" stroke={wall} strokeWidth={2}
                        strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                </g>
              ))}
              <g className="lift-up lift-top">
                <g data-zoom="" transform={zt}>
                  <path d={r.d} fill={REGION_COLORS[r.id]} strokeLinejoin="round" vectorEffect="non-scaling-stroke"
                        stroke={pal.edge} strokeWidth={1.5} />
                  {k <= 2.2 && (
                    <text x={r.label.x} y={r.label.y} textAnchor="middle" dominantBaseline="central"
                          className="region-label" fontSize={regionFs / k}>
                      {app.regionById.get(r.id)?.name}
                    </text>
                  )}
                </g>
              </g>
            </g>
          );
        })()}
      </svg>
      <MapTooltip container={wrapRef} content={tipContent} />
      <MapControls
        onZoomIn={() => zoomBy(1.6)}
        onZoomOut={() => zoomBy(1 / 1.6)}
        onReset={() => zoomToBounds(regionBounds())}
        resetLabel={selectedRegion ? 'Fit region' : 'Show all of Ghana'}
        onHelp={onHelp}
        onBack={selectedRegion && !quiz ? onBack : undefined}
        backTitle={backTitle}
      />
      {/* phones and touch screens: what is selected, and that a second tap opens it */}
      {touch && !quiz && selName && (
        <div className="pointer-events-none absolute left-16 right-4 top-4 z-[5] flex justify-center">
          <button key={selDistrict} type="button" onClick={() => { if (selDistrict) onDistrictOpen?.(selDistrict); }}
                  aria-label={`Open details for ${selName}`}
                  className="tap-chip pointer-events-auto flex h-10 min-w-0 max-w-full items-center gap-1.5 rounded-full border border-glass bg-surface/95 px-3.5 text-xs text-slate-600 shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/60">
            <b className="truncate text-[13px] text-slate-900">{shortName(selName)}</b>
            <span className="flex-none whitespace-nowrap">· Tap again for details ›</span>
          </button>
        </div>
      )}
      {geo && (
        <MiniMap
          app={app}
          projection={geo.projection}
          area={area}
          selectedRegion={selectedRegion}
          visible={k > 1.6 && area.w >= 560 && area.h >= 360} // no room for it on phones
          listeners={viewListeners.current}
          initial={transformRef.current}
          onCenter={centerOn}
        />
      )}
    </div>
  );
}

interface RegionLayerProps {
  regions: { id: string; d: string }[];
  pal: MapPalette;
  selected: string | null;
  quiz: boolean;
  hl: string | null;
  /** a region kept in its flat colour during a zoom (see Reveal) */
  keep: Reveal | null;
  onEnter: (id: string) => void;
  onLeave: () => void;
  onClick: (id: string, detail?: number) => void;
  keyActivate: (fn: () => void) => (e: KeyboardEvent) => void;
}

/** The 16 regions. `hl` (no lift to show it: quiz, reduced motion) brightens one, without an outline. */
const RegionLayer = memo(function RegionLayer({ regions, pal, selected, quiz, hl, keep, onEnter, onLeave, onClick, keyActivate }: RegionLayerProps) {
  return (
    <>
      {regions.map(r => {
        const isSel = r.id === selected;
        const kept = keep?.id === r.id;
        const fill = kept ? REGION_COLORS[r.id] : selected ? pal.muted : quiz ? pal.quiz : REGION_COLORS[r.id];
        return (
          <path
            key={r.id}
            d={r.d}
            fill={fill}
            stroke={pal.edge}
            strokeWidth={selected ? 1 : 1.5}
            vectorEffect="non-scaling-stroke"
            className={`transition-[fill,filter] duration-500 focus:outline-none ${isSel ? '' : 'cursor-pointer'}`}
            style={r.id === hl ? { filter: quiz ? 'brightness(0.94)' : 'brightness(1.08)', transitionDuration: '150ms' } : kept ? { transition: 'none' } : undefined}
            tabIndex={isSel ? -1 : 0}
            role="button"
            aria-label={`${r.id.replace(/-/g, ' ')} region`}
            onPointerEnter={e => { if (!isSel && e.pointerType !== 'touch') onEnter(r.id); }}
            onPointerLeave={onLeave}
            onClick={e => onClick(r.id, e.detail)}
            onKeyDown={keyActivate(() => onClick(r.id))}
          />
        );
      })}
    </>
  );
}, (a, b) => a.regions === b.regions && a.pal === b.pal && a.selected === b.selected && a.quiz === b.quiz && a.hl === b.hl && a.keep === b.keep);

interface DistrictLayerProps {
  districts: { id: string; region: string; d: string }[];
  app: AppData;
  pal: MapPalette;
  quiz: boolean;
  onEnter: (id: string) => void;
  onLeave: () => void;
  onClick: (id: string, detail?: number) => void;
  onFocusId: (id: string | null) => void;
}

/** The open region's districts. Memoised: zooming, hovering and selecting never redraw them. */
const DistrictLayer = memo(function DistrictLayer({ districts, app, pal, quiz, onEnter, onLeave, onClick, onFocusId }: DistrictLayerProps) {
  return (
    <>
      {districts.map((d, i) => (
        <path
          key={d.id}
          data-id={d.id}
          d={d.d}
          fill={quiz ? pal.quiz : districtFill(d.region, i)}
          stroke={pal.edge}
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
          className="cursor-pointer focus:outline-none"
          tabIndex={0}
          role="button"
          aria-label={app.mmdaById.get(d.id)?.mmda.name}
          onPointerEnter={e => { if (e.pointerType !== 'touch') onEnter(d.id); }}
          onPointerLeave={onLeave}
          onClick={e => onClick(d.id, e.detail)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onClick(d.id); } }}
          onFocus={() => onFocusId(d.id)}
          onBlur={() => onFocusId(null)}
        />
      ))}
    </>
  );
});
