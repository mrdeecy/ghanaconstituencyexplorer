import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MutableRefObject, type PointerEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/** what the notice needs to know: show it in one line while the sheet is docked */
export interface NoticeState { docked: boolean; expand: () => void }

interface Props {
  mobile: boolean;
  search: ReactNode;
  /** pinned under the search box, outside the scrolling list (place result, errors) */
  notice?: ReactNode | ((s: NoticeState) => ReactNode);
  /** shown between the title and the search box when inside a region */
  breadcrumb?: ReactNode;
  /** set inside a region: the flag and title then lead back to all regions */
  onHome?: () => void;
  onShare: () => void;
  offline?: boolean;
  viewKey: string;
  /** changes when something new is picked (region, district): a sheet docked at the bottom rises to half */
  raiseKey?: string;
  /** goes up when a place was picked: the sheet docks, so the map and its pin are in view */
  dockNonce?: number;
  /** kept at the docked height while a place pick holds the sheet down, null otherwise */
  dockedH?: MutableRefObject<number | null>;
  children: ReactNode;
}

/** mobile sheet resting points, bottom to top */
type Snap = 'peek' | 'half' | 'full';
const SNAPS: Snap[] = ['peek', 'half', 'full'];
const HALF = 0.55; // App.tsx fits the map above this share of the screen
const SLIM_NOTICE = 52; // px: the one-line place row of a docked sheet, with its margin
const FLICK = 0.5; // px/ms: a faster release moves one resting point in its direction

export const PANEL_WIDTH = 384;
export const PANEL_MARGIN = 16;

/** Floating card on the right (desktop) or a bottom sheet (mobile). */
export function SidePanel({ mobile, search, notice, breadcrumb, onHome, onShare, offline, viewKey, raiseKey, dockNonce = 0, dockedH, children }: Props) {
  const [snap, setSnap] = useState<Snap>('half');
  const [dragH, setDragH] = useState<number | null>(null);
  const [peekH, setPeekH] = useState(160);
  const asideRef = useRef<HTMLElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y0: number; h0: number; moved: boolean; pts: { y: number; t: number }[] } | null>(null);
  const noClickUntil = useRef(0);

  // the notice stays in its one-line form while a docked sheet is dragged up, and swaps on release
  const slim = mobile && snap === 'peek';

  // docked at the bottom the sheet is exactly the handle and the header (title, breadcrumb, search,
  // one-line notice). While the notice is shown in full, count it as one line all the same
  useLayoutEffect(() => {
    if (!mobile) return;
    const measure = () => {
      const h = (handleRef.current?.offsetHeight ?? 0) + (headerRef.current?.offsetHeight ?? 0) + 1 // + top border
        - (slim ? 0 : Math.max(0, (noticeRef.current?.offsetHeight ?? 0) - SLIM_NOTICE));
      setPeekH(Math.min(Math.ceil(h), Math.round(window.innerHeight * 0.45)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (handleRef.current) ro.observe(handleRef.current);
    if (headerRef.current) ro.observe(headerRef.current);
    window.addEventListener('resize', measure);
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
  }, [mobile, slim]);

  // a place was picked: dock, and close the keyboard. Its navigation reaches this panel a few
  // renders later (hash, route, focus) and must not raise the sheet again, so it stays docked until
  // the next tap or key press
  const hold = useRef(false);
  useEffect(() => {
    if (!dockNonce || !mobile) return;
    hold.current = true;
    if (dockedH) dockedH.current = peekH;
    setSnap('peek');
    const a = document.activeElement;
    if (a instanceof HTMLInputElement && headerRef.current?.contains(a)) a.blur();
    const release = () => { hold.current = false; if (dockedH) dockedH.current = null; };
    window.addEventListener('pointerdown', release, { capture: true, once: true });
    window.addEventListener('keydown', release, { capture: true, once: true });
    return () => { window.removeEventListener('pointerdown', release, true); window.removeEventListener('keydown', release, true); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dockNonce]);

  useLayoutEffect(() => { if (hold.current && dockedH) dockedH.current = peekH; }, [peekH, dockedH]);

  // something new was picked while docked: show it
  useEffect(() => {
    if (hold.current) return;
    setSnap(s => (s === 'peek' ? 'half' : s));
  }, [viewKey, raiseKey]);

  const heightOf = (s: Snap) => (s === 'peek' ? peekH : s === 'half' ? window.innerHeight * HALF : window.innerHeight);
  const step = (dir: 1 | -1) => setSnap(s => SNAPS[Math.max(0, Math.min(SNAPS.length - 1, SNAPS.indexOf(s) + dir))]);

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const h0 = asideRef.current?.getBoundingClientRect().height ?? heightOf(snap);
    drag.current = { y0: e.clientY, h0, moved: false, pts: [{ y: e.clientY, t: e.timeStamp }] };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.y0;
    if (!d.moved && Math.abs(dy) < 6) return; // still a tap
    d.moved = true;
    d.pts.push({ y: e.clientY, t: e.timeStamp });
    while (d.pts.length > 2 && e.timeStamp - d.pts[0].t > 100) d.pts.shift();
    setDragH(Math.max(peekH, Math.min(window.innerHeight, d.h0 - dy)));
  };
  const onPointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return; // a tap: onClick handles it
    noClickUntil.current = performance.now() + 400;
    const h = Math.max(peekH, Math.min(window.innerHeight, d.h0 - (e.clientY - d.y0)));
    const a = d.pts[0], b = d.pts[d.pts.length - 1];
    const v = b.t > a.t ? (b.y - a.y) / (b.t - a.t) : 0; // + is downwards
    const by = SNAPS.map(s => ({ s, h: heightOf(s) }));
    let target: Snap;
    if (v < -FLICK) target = by.find(x => x.h > h + 1)?.s ?? 'full';
    else if (v > FLICK) target = [...by].reverse().find(x => x.h < h - 1)?.s ?? 'peek';
    else target = by.reduce((best, x) => (Math.abs(x.h - h) < Math.abs(best.h - h) ? x : best)).s;
    setSnap(target);
    setDragH(null);
  };
  const onPointerCancel = () => { drag.current = null; setDragH(null); };
  const onClick = () => {
    if (performance.now() < noClickUntil.current) return; // the end of a drag
    setSnap(s => (s === 'half' ? 'peek' : 'half'));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); step(-1); }
  };

  const docked = mobile && snap === 'peek' && dragH === null;
  const full = mobile && dragH === null && snap === 'full';
  // overflow-clip, not hidden: a hidden box can still be scrolled by scrollIntoView (the selected
  // row), which slid the handle and title out of a short sheet
  const shell = mobile
    ? `fixed inset-x-0 bottom-0 ${full ? '' : 'rounded-t-3xl'} ${dragH === null ? 'transition-[height] duration-300' : ''}`
    : 'fixed bottom-4 right-4 top-4 rounded-3xl';
  const style: CSSProperties = mobile
    ? { height: dragH ?? (snap === 'peek' ? peekH : snap === 'half' ? `${HALF * 100}dvh` : '100dvh'),
        paddingTop: full ? 'env(safe-area-inset-top)' : undefined }
    : { width: PANEL_WIDTH };

  return (
    <aside
      ref={asideRef}
      aria-label="Region details"
      className={`${shell} z-10 flex flex-col overflow-clip border border-glass bg-surface/90 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.35)] backdrop-blur-xl`}
      style={style}
    >
      {mobile && (
        <button
          ref={handleRef}
          type="button"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onClick={onClick}
          onKeyDown={onKeyDown}
          aria-label={snap === 'peek' ? 'Expand panel' : 'Collapse panel'}
          title="Drag to resize, or tap"
          className="flex w-full flex-none cursor-grab touch-none justify-center py-3 active:cursor-grabbing"
        >
          <span className="h-1.5 w-12 rounded-full bg-slate-300" />
        </button>
      )}
      <header ref={headerRef}
              onFocusCapture={e => { if ((e.target as HTMLElement).tagName === 'INPUT') setSnap(s => (s === 'peek' ? 'half' : s)); }}
              className={`flex-none border-b border-slate-200/80 px-5 pb-4 ${mobile ? 'pt-0' : 'pt-5'}`}>
        <div className="mb-3 flex items-center gap-3">
          {(() => {
            const brand = (
              <>
                <span className="relative flex h-6 w-9 flex-none flex-col overflow-hidden rounded-[4px] shadow-sm" aria-hidden="true">
                  <i className="flex-1 bg-[#ce1126]" /><i className="flex-1 bg-[#fcd116]" /><i className="flex-1 bg-[#006b3f]" />
                  <span className="absolute inset-0 grid place-items-center text-[9px] leading-none text-black">★</span>
                </span>
                <span className="min-w-0 flex-1">
                  <h1 className="text-[15px] font-bold leading-tight text-slate-900">Ghana Constituency Explorer</h1>
                  {offline ? (
                    <span className="flex items-center gap-1.5 text-xs font-medium leading-tight text-amber-700" role="status" title="The map and search still work offline">
                      <span className="h-1.5 w-1.5 flex-none rounded-full bg-amber-500" aria-hidden="true" />
                      Offline · map and search still work
                    </span>
                  ) : (
                    <span className="block text-xs text-slate-500">Know your region, assembly and constituency</span>
                  )}
                </span>
              </>
            );
            // inside a region the brand doubles as a "home" link
            return onHome ? (
              <button type="button" onClick={onHome} title="Back to all regions"
                      className="-m-1 flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 text-left transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/60">
                {brand}
              </button>
            ) : (
              <div className="flex min-w-0 flex-1 items-center gap-3">{brand}</div>
            );
          })()}
          <button
            type="button"
            onClick={onShare}
            aria-label="Share this view"
            title="Share this view"
            className="grid h-8 w-8 flex-none place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
            </svg>
          </button>
        </div>
        {breadcrumb}
        {search}
        <div ref={noticeRef} className="flow-root">
          {typeof notice === 'function' ? notice({ docked: slim, expand: () => setSnap('half') }) : notice}
        </div>
      </header>

      <div className={`relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 py-4 ${docked ? 'hidden' : ''}`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={viewKey}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </div>

      <footer className={`border-t border-slate-200/80 px-5 py-2.5 ${docked ? 'hidden' : ''} text-[10.5px] leading-snug text-slate-500`}>
        Sources: Electoral Commission of Ghana (276 constituencies, 2024), Wikipedia, OCHA HDX boundaries. Boundaries are approximate. Officials, websites and contacts: sources are listed on each assembly’s page.
      </footer>
    </aside>
  );
}
