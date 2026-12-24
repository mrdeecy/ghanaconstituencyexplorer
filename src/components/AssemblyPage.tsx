// Full-screen assembly info page (Round 6). Opened from an assembly row in the side panel;
// App owns the routing (#region/mmda/info) and pauses the map shortcuts while it is open.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import type { AppData, OfficialsData } from '../types';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { REGION_COLORS } from '../lib/colors';
import { buildCitations, PageCtx, type PageContext } from './assembly/context';
import { hostOf, mpAnchor, roleOf, seats } from './assembly/format';
import { RegionMap } from './assembly/RegionMap';
import { ThemeToggle } from './ThemeToggle';
import { PersonCard, PersonSkeleton } from './assembly/People';
import { ContactCard } from './assembly/ContactCard';
import { ConstituenciesCard, FactsCard } from './assembly/Side';
import { SourcesSection } from './assembly/Sources';
import {
  ArrowLeftIcon, CARD, ChevronIcon, ExtLink, FOCUS, InfoIcon, PinIcon, ShareIcon, Skeleton, TypeBadge,
} from './assembly/ui';

export interface AssemblyPageProps {
  app: AppData;
  officials: OfficialsData | null;   // null while officials.json is loading (or failed)
  regionId: string;
  mmdaId: string;
  mobile: boolean;
  onBack: () => void;                // Back button, Esc
  onOpenRegion: (regionId: string) => void; // breadcrumb / region chip
  onShare: () => void;               // Share button (App copies the link / uses navigator.share)
}

/** after this long without officials data, the skeletons give way to a calm notice */
const SLOW_MS = 8000;

export default function AssemblyPage({ app, officials, regionId, mmdaId, mobile, onBack, onOpenRegion, onShare }: AssemblyPageProps) {
  const reduced = usePrefersReducedMotion();
  const hit = app.mmdaById.get(mmdaId);
  const region = hit?.region ?? app.regionById.get(regionId);
  const mmda = hit?.mmda;
  const info = officials?.assemblies[mmdaId];
  const website = info?.website?.url;
  const loading = officials === null;

  const scrollRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Esc goes back (App pauses the map's own shortcuts while this page is open)
  const backRef = useRef(onBack);
  backRef.current = onBack;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
      backRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // a new assembly starts at the top, with focus on its name
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
    titleRef.current?.focus({ preventScroll: true });
  }, [mmdaId]);

  useEffect(() => {
    if (!mmda || !region) return;
    const prev = document.title;
    document.title = `${mmda.name} · ${region.name} Region · Ghana Constituency Explorer`;
    return () => { document.title = prev; };
  }, [mmda, region]);

  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!loading) { setSlow(false); return; }
    const t = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(t);
  }, [loading]);

  const jump = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
    el.animate?.(
      [{ outline: '3px solid rgba(5,150,105,0.55)', outlineOffset: '3px' }, { outline: '3px solid rgba(5,150,105,0)', outlineOffset: '3px' }],
      { duration: 1600, delay: reduced ? 0 : 250, easing: 'ease-out' },
    );
  }, [reduced]);

  const ctx = useMemo<PageContext | null>(
    () => mmda ? { mobile, reduced, jump, website, cites: buildCitations(officials, info, mmda) } : null,
    [mobile, reduced, jump, website, officials, info, mmda],
  );

  const rise = (i: number) => reduced ? {} : {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.32, ease: 'easeOut' as const, delay: 0.05 + i * 0.05 },
  };

  const regionName = region ? `${region.name} Region` : 'the map';

  return (
    <motion.div
      data-testid="assembly-page"
      ref={scrollRef}
      className="map-bg fixed inset-0 z-40 overflow-y-auto overflow-x-hidden overscroll-contain text-slate-800"
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduced ? undefined : { opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      {/* ---------- sticky header ---------- */}
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-surface/85 backdrop-blur-xl">
        <div className={`mx-auto flex max-w-[1040px] items-center gap-3 px-4 md:px-6 ${mobile ? 'h-[60px]' : 'h-16'}`}>
          <button
            type="button"
            onClick={onBack}
            aria-label={`Back to ${regionName}`}
            title={`Back to ${regionName} (Esc)`}
            className={`flex min-w-0 flex-none items-center gap-1 rounded-lg bg-slate-100 pl-2 pr-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-200 hover:text-slate-900 ${mobile ? 'h-11 max-w-[60%]' : 'h-10'} ${FOCUS}`}
          >
            <ArrowLeftIcon className="h-4 w-4 flex-none" strokeWidth={2.4} />
            <span className="truncate">{regionName}</span>
          </button>

          {!mobile && mmda && region && (
            <>
              <span aria-hidden="true" className="h-6 w-px flex-none bg-slate-200" />
              <Crumbs region={region} name={mmda.name} onOpenRegion={onOpenRegion} />
            </>
          )}

          <button
            type="button"
            onClick={onShare}
            aria-label="Share this page"
            title="Share this page"
            className={`ml-auto flex flex-none items-center justify-center gap-2 rounded-lg text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 ${mobile ? 'h-11 w-11' : 'h-10 px-3'} ${FOCUS}`}
          >
            <ShareIcon className="h-[18px] w-[18px]" />
            {!mobile && <span>Share</span>}
          </button>
          <ThemeToggle look="plain" className={mobile ? 'h-11 w-11' : 'h-10 w-10'} />
        </div>
      </header>

      {!mmda || !region || !ctx ? (
        <main className="mx-auto max-w-[1040px] px-4 py-16 text-center md:px-6">
          <h1 ref={titleRef} tabIndex={-1} className="text-2xl font-bold text-slate-900 focus:outline-none">We couldn’t find that assembly</h1>
          <p className="mt-2 text-slate-600">The link may be out of date. Go back to the map to pick an assembly.</p>
        </main>
      ) : (
        <PageCtx.Provider value={ctx}>
          <main className={`mx-auto max-w-[1040px] pb-20 ${mobile ? 'px-4 pt-4' : 'px-6 pt-8'}`}>
            {/* ---------- hero ---------- */}
            <motion.section {...rise(0)} aria-labelledby="ap-title" className={`${CARD} overflow-hidden`}>
              <div className={mobile ? '' : 'grid grid-cols-[minmax(0,1fr)_320px]'}>
                {mobile && (
                  <MapPanel className="h-52 border-b border-slate-200/80" app={app} regionId={region.id} mmda={mmda} regionName={region.name} w={360} h={176} />
                )}
                <div className={mobile ? 'p-5' : 'flex flex-col justify-center p-8'}>
                  {mobile ? (
                    <MobileCrumbs region={region} onOpenRegion={onOpenRegion} />
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2">
                    <TypeBadge type={mmda.type} />
                    {!mobile && (
                      <button
                        type="button"
                        onClick={() => onOpenRegion(region.id)}
                        title={`Open the ${region.name} Region on the map`}
                        className={`inline-flex h-7 items-center gap-1.5 rounded-full bg-surface px-2.5 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-50 hover:ring-slate-300 ${FOCUS}`}
                      >
                        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: REGION_COLORS[region.id] }} />
                        {region.name} Region
                      </button>
                    )}
                  </div>
                  <h1
                    id="ap-title"
                    ref={titleRef}
                    tabIndex={-1}
                    className={`mt-3 font-bold leading-tight tracking-tight text-slate-900 focus:outline-none ${mobile ? 'text-[28px]' : 'text-[36px]'}`}
                  >
                    {mmda.name}
                  </h1>
                  <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-700">
                    <span className="inline-flex items-center gap-1.5">
                      <PinIcon className="h-4 w-4 text-slate-500" />
                      Capital: <b className="font-semibold text-slate-900">{mmda.capital}</b>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber-400 ring-1 ring-amber-500" />
                      {seats(mmda.constituencies.length)} in Parliament
                    </span>
                  </div>

                  <div className={mobile ? 'mt-5' : 'mt-7'}>
                    {loading ? (
                      slow ? null : <Skeleton className={`h-11 rounded-xl ${mobile ? 'w-full' : 'w-60'}`} />
                    ) : website ? (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <ExtLink
                          href={website}
                          className={`inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-5 text-[15px] font-semibold text-white shadow-sm shadow-[#064e3b33] transition hover:bg-accent-strong ${mobile ? 'h-12 w-full' : 'h-11'} ${FOCUS}`}
                        >
                          Visit official website <span aria-hidden="true">↗</span>
                        </ExtLink>
                        <span className="text-sm text-slate-500">{hostOf(website)}</span>
                      </div>
                    ) : (
                      <p className="inline-flex items-center gap-2 text-sm text-slate-500">
                        <InfoIcon className="h-4 w-4" /> No official website listed yet.
                      </p>
                    )}
                  </div>
                </div>
                {!mobile && (
                  <MapPanel className="min-h-[264px] border-l border-slate-200/80" app={app} regionId={region.id} mmda={mmda} regionName={region.name} w={320} h={240} />
                )}
              </div>
            </motion.section>

            {/* ---------- body ---------- */}
            <div className={mobile ? 'mt-7 space-y-7' : 'mt-8 grid grid-cols-[minmax(0,1fr)_320px] items-start gap-6'}>
              <div className={mobile ? 'space-y-7' : 'space-y-6'}>
                <motion.section {...rise(1)} aria-labelledby="ap-reps">
                  <SectionHead id="ap-reps" title="Who represents you"
                    sub={`The assembly’s chief executive and the ${mmda.constituencies.length === 1 ? 'Member of Parliament for its constituency' : `Members of Parliament for its ${mmda.constituencies.length} constituencies`}.`} />
                  {loading && slow ? (
                    <SlowNotice />
                  ) : (
                    <div className="mt-3 space-y-3">
                      {loading
                        ? <PersonSkeleton size="lg" />
                        : <PersonCard official={info?.chiefExecutive} eyebrow={roleOf(info?.chiefExecutive, mmda.type)} size="lg" vacantLabel="Office vacant" />}
                      <div className={`grid gap-3 ${!mobile && mmda.constituencies.length > 1 ? 'grid-cols-2' : ''}`}>
                        {mmda.constituencies.map(c => loading ? (
                          <div key={c} id={mpAnchor(c)} tabIndex={-1} className="scroll-mt-24 focus:outline-none"><PersonSkeleton size="md" /></div>
                        ) : (
                          <PersonCard key={c} id={mpAnchor(c)} official={officials.mps[c]} eyebrow={`MP for ${c}`} size="md" vacantLabel="Seat vacant" showParty />
                        ))}
                      </div>
                    </div>
                  )}
                </motion.section>

                <motion.div {...rise(2)}>
                  <ContactCard contact={info?.contact} loading={loading && !slow} />
                </motion.div>
              </div>

              <motion.div {...rise(mobile ? 3 : 1)} className="space-y-6">
                <FactsCard mmda={mmda} region={region} info={info} loading={loading && !slow} onOpenRegion={onOpenRegion} />
                <ConstituenciesCard mmda={mmda} officials={officials} />
              </motion.div>
            </div>

            <motion.div {...rise(4)} className="mt-10">
              <SourcesSection app={app} officials={officials} website={info?.website} />
            </motion.div>
          </main>
        </PageCtx.Provider>
      )}
    </motion.div>
  );
}

function SectionHead({ id, title, sub }: { id: string; title: string; sub?: ReactNode }) {
  return (
    <header>
      <h2 id={id} className="text-lg font-bold text-slate-900">{title}</h2>
      {sub && <p className="mt-0.5 text-sm text-slate-500">{sub}</p>}
    </header>
  );
}

function SlowNotice() {
  return (
    <div role="status" className="mt-3 flex items-start gap-3 rounded-2xl border border-dashed border-slate-300 bg-surface/70 px-4 py-4 text-sm leading-relaxed text-slate-600">
      <InfoIcon className="mt-0.5 h-4 w-4 flex-none text-slate-500" />
      <span>
        <b className="block font-semibold text-slate-800">Officials information hasn’t loaded</b>
        Check your connection and try again later. The map, capital and constituencies on this page still work.
      </span>
    </div>
  );
}

function MapPanel({ app, regionId, mmda, regionName, w, h, className }: {
  app: AppData; regionId: string; mmda: { id: string; name: string; hasShape: boolean };
  regionName: string; w: number; h: number; className: string;
}) {
  const caption = mmda.hasShape ? `${mmda.name} within the ${regionName} Region` : `Boundary not yet mapped · showing the ${regionName} Region`;
  return (
    <figure className={`relative m-0 flex flex-col bg-slate-50/80 ${className}`}>
      <div className="min-h-0 flex-1 px-2 pt-2">
        <RegionMap
          app={app} regionId={regionId} mmdaId={mmda.id} hasShape={mmda.hasShape} width={w} height={h}
          label={mmda.hasShape ? `Map of the ${regionName} Region with ${mmda.name} highlighted` : `Map of the ${regionName} Region; the boundary of ${mmda.name} is not yet mapped`}
        />
      </div>
      <figcaption className="flex items-center gap-1.5 px-3 pb-2.5 pt-1 text-[11px] font-medium text-slate-600">
        <span
          aria-hidden="true"
          className={`h-2.5 w-2.5 flex-none rounded-sm ${mmda.hasShape ? '' : 'border border-dashed border-slate-500'}`}
          style={mmda.hasShape ? { background: REGION_COLORS[regionId] } : undefined}
        />
        <span className="truncate">{caption}</span>
      </figcaption>
    </figure>
  );
}

function Crumbs({ region, name, onOpenRegion }: { region: { id: string; name: string }; name: string; onOpenRegion: (id: string) => void }) {
  return (
    <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
      <ol className="flex min-w-0 items-center gap-1 text-[13px]">
        <li className="flex-none text-slate-500">All of Ghana</li>
        <li className="flex flex-none items-center gap-1">
          <ChevronIcon className="h-3.5 w-3.5 text-slate-300" />
          <button
            type="button"
            onClick={() => onOpenRegion(region.id)}
            className={`rounded-md px-1.5 py-1 font-medium text-emerald-800 underline-offset-2 transition hover:bg-emerald-50 hover:underline ${FOCUS}`}
          >
            {region.name}
          </button>
        </li>
        <li className="flex min-w-0 items-center gap-1">
          <ChevronIcon className="h-3.5 w-3.5 flex-none text-slate-300" />
          <span aria-current="page" className="truncate px-1 font-semibold text-slate-900" title={name}>{name}</span>
        </li>
      </ol>
    </nav>
  );
}

function MobileCrumbs({ region, onOpenRegion }: { region: { id: string; name: string }; onOpenRegion: (id: string) => void }) {
  return (
    <nav aria-label="Breadcrumb" className="-mt-2 mb-2">
      <ol className="flex items-center gap-1 text-[13px]">
        <li className="text-slate-500">All of Ghana</li>
        <li className="flex items-center gap-1">
          <ChevronIcon className="h-3.5 w-3.5 text-slate-300" />
          <button
            type="button"
            onClick={() => onOpenRegion(region.id)}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-md px-1.5 font-semibold text-emerald-800 ${FOCUS}`}
          >
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: REGION_COLORS[region.id] }} />
            {region.name} Region
          </button>
        </li>
      </ol>
    </nav>
  );
}
