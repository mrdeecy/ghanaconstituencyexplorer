import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppData, OfficialsData, SearchEntry } from './types';
import { loadAppData, loadOfficials, officialsSearchEntries } from './lib/data';
import { routeHash, useHashRoute, type RoutePlace } from './hooks/useHashRoute';
import { Toast } from './components/Toast';
import { QuizPanel } from './components/QuizPanel';
import { QuizCta } from './components/QuizCta';
import { useQuiz } from './hooks/useQuiz';
import { usePwa } from './hooks/usePwa';
import { ShortcutsHelp } from './components/ShortcutsHelp';
import { GhanaMap } from './components/GhanaMap';
import { Breadcrumb } from './components/Breadcrumb';
import { shortName } from './lib/names';
import { SidePanel, PANEL_MARGIN, PANEL_WIDTH } from './components/SidePanel';
import { SearchBox } from './components/SearchBox';
import { RegionList } from './components/RegionList';
import { RegionDetail } from './components/RegionDetail';
import { PlaceResult, type Pin } from './components/PlaceResult';
import { locatePoint, type Place } from './lib/geocode';
import type { AssemblyPageProps } from './components/AssemblyPage';
import { toggleTheme } from './hooks/useTheme';
import { track, trackPage } from './lib/analytics';
import { PHONE, useMediaQuery } from './hooks/useMediaQuery';

// the assembly info page is its own chunk: it is not needed for the first paint
const AssemblyPage = lazy(() => import('./components/AssemblyPage').catch(() => ({
  default: ({ onBack }: AssemblyPageProps) => (
    <main className="fixed inset-0 z-40 grid place-items-center bg-slate-50 p-6 text-center text-sm text-slate-600">
      <div>
        <p>This page could not be loaded. Check your connection and try again.</p>
        <button type="button" onClick={onBack} className="mt-3 rounded-lg bg-accent px-3 py-1.5 font-semibold text-white hover:bg-accent-strong">Back to the map</button>
      </div>
    </main>
  ),
})));

export default function App() {
  const [app, setApp] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { route, nonce, navigate, openInfo, closeInfo, replace } = useHashRoute();
  const mobile = useMediaQuery(PHONE);

  const [panelHoverMmda, setPanelHoverMmda] = useState<string | null>(null);
  const [panelHoverRegion, setPanelHoverRegion] = useState<string | null>(null);
  const [mapHoverMmda, setMapHoverMmda] = useState<string | null>(null);
  const [pendingConst, setPendingConst] = useState<string | null>(null);
  const [pin, setPin] = useState<Pin | null>(null);
  /** bumped when a place is picked or found: the phone sheet docks, so the map and pin show */
  const [dockNonce, setDockNonce] = useState(0);
  /** height of the sheet docked by a place pick, for the map to frame the place above it */
  const dockedH = useRef<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ mmda: string | null; constituency: string | null; nonce: number; scroll?: boolean }>({ mmda: null, constituency: null, nonce: 0 });
  // MPs, chief executives, websites: loaded alongside the map data, never blocking it (null if missing)
  const [officials, setOfficials] = useState<OfficialsData | null>(null);

  useEffect(() => {
    loadAppData().then(setApp).catch(e => setError(String(e.message ?? e)));
    loadOfficials().then(setOfficials);
  }, []);

  const region = app && route.region ? app.regionById.get(route.region) ?? null : null;

  // route -> focus (deep links, search results, map clicks)
  const prevRoute = useRef<typeof route | null>(null);
  useEffect(() => {
    if (!app) return;
    const valid = !!route.mmda && app.mmdaById.get(route.mmda)?.region.id === route.region;
    if (route.page === 'info' && !valid) {
      // an info link to an unknown assembly: show its region instead
      replace(route.region && app.regionById.has(route.region) ? route.region : null, null, route.place);
      return;
    }
    const prev = prevRoute.current;
    prevRoute.current = route;
    // opening an assembly's page from its row, or closing it again, leaves the list where it was
    const quiet = !!prev && prev.region === route.region && (
      (route.page === 'info' && prev.page !== 'info') ||
      (prev.page === 'info' && route.page !== 'info' && prev.mmda === route.mmda));
    setFocus({ mmda: valid ? route.mmda : null, constituency: valid ? pendingConst : null, nonce, scroll: !quiet });
    setPendingConst(null);
    if (route.place) {
      // searched places live in the URL, so they survive reloads and can be shared
      const { lat, lon, name } = route.place;
      const hit = locatePoint(app, lon, lat);
      setPin({ label: name, lat, lon, source: 'osm', mmdaId: hit?.mmdaId ?? null, regionId: hit?.regionId ?? null });
    } else {
      // GPS pins are never put in the URL (privacy); keep one while browsing its own region
      setPin(p => (p?.source === 'gps' && p.regionId === route.region ? p : null));
    }
    setPanelHoverMmda(null);
    setPanelHoverRegion(null);
    setMapHoverMmda(null);
    const info = route.page === 'info' && route.mmda ? app.mmdaById.get(route.mmda) : null;
    document.title = info ? `${info.mmda.name} · ${info.region.name} Region · Ghana Constituency Explorer`
      : region ? `${region.name} Region · Ghana Constituency Explorer` : 'Ghana Constituency Explorer';
    // the route as a path, without the searched place (it stays private)
    const mmdaId = region && route.mmda && app.mmdaById.has(route.mmda) ? route.mmda : null;
    const picked = mmdaId && !info ? app.mmdaById.get(mmdaId) : null;
    trackPage([region?.id, mmdaId, mmdaId && route.page].filter(Boolean).join('/'),
      picked ? `${picked.mmda.name} · ${picked.region.name} Region · Ghana Constituency Explorer` : document.title);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app, route, nonce]);

  const onPick = useCallback((e: SearchEntry) => {
    setPendingConst(e.constituency ?? null);
    track('search_pick', { kind: e.kind === 'const' ? 'constituency' : e.kind === 'mmda' ? 'assembly' : 'region' });
    navigate(e.region, e.mmda ?? null);
  }, [navigate]);

  const showPlace = useCallback((p: Place) => {
    if (!app) return;
    const hit = locatePoint(app, p.lon, p.lat);
    setLocateError(null);
    setDockNonce(n => n + 1);
    track('place_found', { source: p.source === 'gps' ? 'my_location' : 'search', in_ghana: !!hit });
    const consts = hit ? app.mmdaById.get(hit.mmdaId)?.mmda.constituencies ?? [] : [];
    setPendingConst(consts.length === 1 ? consts[0] : null);
    if (p.source === 'osm') {
      navigate(hit?.regionId ?? null, hit?.mmdaId ?? null, { lat: p.lat, lon: p.lon, name: p.label });
    } else {
      setPin({ label: p.label, lon: p.lon, lat: p.lat, source: 'gps', mmdaId: hit?.mmdaId ?? null, regionId: hit?.regionId ?? null });
      if (hit) navigate(hit.regionId, hit.mmdaId);
    }
  }, [app, navigate]);

  /** navigation from map / panel: a searched place stays pinned while you browse its region */
  const go = useCallback((r: string | null, m: string | null = null) => {
    const keep: RoutePlace | null = pin?.source === 'osm' && r && r === pin.regionId ? { lat: pin.lat, lon: pin.lon, name: pin.label } : null;
    navigate(r, m, keep);
  }, [navigate, pin]);

  const goHome = useCallback(() => go(null), [go]);
  // the assembly currently focused in the panel (route, map click, search), for the breadcrumb
  const openMmda = region && focus.mmda ? region.mmdas.find(m => m.id === focus.mmda) ?? null : null;
  const closeMmda = useCallback(() => { if (region) go(region.id); }, [go, region]);
  const openRegion = useCallback((id: string) => navigate(id), [navigate]);
  const searchIndex = useMemo(
    () => (app && officials ? [...app.searchIndex, ...officialsSearchEntries(app, officials)] : app?.searchIndex ?? []),
    [app, officials],
  );

  const clearPin = useCallback(() => {
    setPin(null);
    if (route.place) {
      const h = routeHash(route.region, route.mmda);
      history.replaceState(null, '', window.location.pathname + window.location.search + h);
    }
  }, [route]);

  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
  const share = useCallback(async () => {
    if (!app) return;
    const hit = pin?.mmdaId ? app.mmdaById.get(pin.mmdaId) : null;
    const m = route.mmda ? app.mmdaById.get(route.mmda) : null;
    const text = route.page === 'info' && m
      ? `${m.mmda.name}, ${m.region.name} Region: MPs, chief executive, website and contacts`
      : pin && hit && pin.source === 'osm'
      ? `${pin.label} is in ${hit.mmda.name}, ${hit.region.name} Region (constituency: ${hit.mmda.constituencies.join(' / ')})`
      : m ? `${m.mmda.name}, ${m.region.name} Region: ${m.mmda.constituencies.join(', ')}`
      : region ? `${region.name} Region: its assemblies and constituencies`
      : "Find your region, assembly and constituency in Ghana";
    const url = window.location.href;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        track('share', { method: 'native' });
        await navigator.share({ title: 'Ghana Constituency Explorer', text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      track('share', { method: 'copy_link' });
      setToast({ text: pin?.source === 'gps' ? 'Link copied. Your exact location is not included.' : 'Link copied to clipboard', id: Date.now() });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setToast({ text: 'Could not share. Copy the address bar instead.', id: Date.now() });
    }
  }, [app, pin, route, region]);

  const locateMe = useCallback(() => {
    if (!('geolocation' in navigator)) { setLocateError('Location is not available in this browser.'); return; }
    setLocating(true);
    setLocateError(null);
    navigator.geolocation.getCurrentPosition(
      pos => { setLocating(false); showPlace({ label: 'Where you are now', sub: '', lon: pos.coords.longitude, lat: pos.coords.latitude, source: 'gps' }); },
      err => {
        setLocating(false);
        track('locate_failed', { reason: err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable' });
        setLocateError(err.code === err.PERMISSION_DENIED
          ? 'Location permission was denied. Allow it in your browser, or search for a nearby place instead.'
          : 'Could not get your location. Try again, or search for a nearby place.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }, [showPlace]);

  const { quiz, start: startQuiz, answer: quizAnswer, skip: quizSkip, quit: quizQuit } = useQuiz(app);
  // leaving the quiz's map (search pick, back button, deep link) ends the quiz
  useEffect(() => {
    if (!quiz) return;
    if (route.page === 'info' || (quiz.kind === 'region' && route.region) || (quiz.kind === 'district' && route.region !== quiz.regionId)) quizQuit();
  }, [route, quiz, quizQuit]);
  const playRegions = useCallback(() => { setPin(null); navigate(null); startQuiz('region'); }, [navigate, startQuiz]);
  const playDistricts = useCallback((id: string) => { setPin(null); navigate(id); startQuiz('district', id); }, [navigate, startQuiz]);
  const mapQuiz = useMemo(
    () => (quiz && !quiz.done ? { kind: quiz.kind, correct: quiz.reveal?.correct ?? null, wrong: quiz.reveal?.wrong ?? null } : null),
    [quiz],
  );

  const insets = useMemo(
    () => (mobile ? { right: 0, bottom: Math.round(window.innerHeight * 0.55) } : { right: PANEL_WIDTH + PANEL_MARGIN * 2, bottom: 0 }),
    [mobile],
  );
  const mapFocus = useMemo(() => ({ mmda: focus.mmda, nonce: focus.nonce }), [focus]);

  // ---- offline ----
  const pwa = usePwa();
  useEffect(() => {
    if (pwa.offlineReady) setToast({ text: 'Ready to work offline ✓', id: Date.now() });
  }, [pwa.offlineReady]);

  // ---- keyboard shortcuts (map keys live in GhanaMap) ----
  const searchRef = useRef<HTMLInputElement>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  // the info page over everything (only for a known assembly, never during a quiz)
  const pageMmda = app && !quiz && route.page === 'info' && route.region && route.mmda
    && app.mmdaById.get(route.mmda)?.region.id === route.region ? route.mmda : null;
  const keys = useRef({ quiz, quizQuit, route, go, page: !!pageMmda, closeInfo });
  keys.current = { quiz, quizQuit, route, go, page: !!pageMmda, closeInfo };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      // the info page handles its own keys; Esc closes it if the page left it alone
      if (keys.current.page) { if (e.key === 'Escape') keys.current.closeInfo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault(); searchRef.current?.focus(); searchRef.current?.select(); return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) {
        if (e.key === 'Escape' && t === searchRef.current && !searchRef.current.value) searchRef.current.blur();
        return;
      }
      const k = keys.current;
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus(); return; }
      if (e.key === '?') { e.preventDefault(); setHelpOpen(true); return; }
      if (e.key === 'd' || e.key === 'D') { e.preventDefault(); toggleTheme(); return; }
      if (e.key === 'Escape') {
        if (k.quiz) { k.quizQuit(); return; }
        if (k.route.mmda) k.go(k.route.region);
        else if (k.route.region) k.go(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // while the info page is open: pause the map's window-level shortcuts (zoom keys, Space
  // hand tool) by stopping keys at the document, after the page's own React handlers ran
  useEffect(() => {
    if (!pageMmda) return;
    const stop = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return;
      e.stopPropagation();
      // D still flips the theme here, unless the page used the key or it is typed into a field
      const t = e.target;
      const typing = t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      if ((e.key === 'd' || e.key === 'D') && !e.defaultPrevented && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) toggleTheme();
    };
    document.addEventListener('keydown', stop);
    return () => document.removeEventListener('keydown', stop);
  }, [pageMmda]);

  // the map and panel stay mounted under the page (so the list keeps its scroll), but inert;
  // when the page closes, focus goes back to its assembly's row
  const underRef = useRef<HTMLDivElement>(null);
  const lastPage = useRef<string | null>(null);
  useEffect(() => {
    if (underRef.current) underRef.current.inert = !!pageMmda;
    if (pageMmda) { lastPage.current = pageMmda; return; }
    const id = lastPage.current;
    lastPage.current = null;
    if (id) document.querySelector<HTMLElement>(`[data-mmda-row="${id}"]`)?.focus({ preventScroll: true });
  }, [pageMmda]);

  if (error) {
    return <div className="map-bg grid h-full place-items-center p-6 text-center text-slate-600">Could not load map data ({error}).</div>;
  }
  if (!app) {
    return <div className="map-bg grid h-full place-items-center text-slate-500">Loading map…</div>;
  }

  return (
    <div className="relative h-full w-full">
      <div ref={underRef} className="contents">
      <GhanaMap
        app={app}
        selectedRegion={region?.id ?? null}
        focus={mapFocus}
        panelHoverMmda={panelHoverMmda}
        panelHoverRegion={panelHoverRegion}
        pin={pin}
        insets={insets}
        dockedH={dockedH}
        onRegionClick={id => go(id)}
        onDistrictHover={setMapHoverMmda}
        onDistrictClick={id => go(route.region, id)}
        quiz={mapQuiz}
        onQuizPick={quizAnswer}
        onHelp={mobile ? undefined : () => setHelpOpen(true)}
        onHome={goHome}
        onBack={route.mmda ? closeMmda : goHome}
        backTitle={route.mmda && region ? `Back to ${region.name} Region` : 'Back to all 16 regions'}
        onDistrictOpen={id => { if (route.region && !quiz) openInfo(route.region, id); }}
      />
      <SidePanel
        mobile={mobile}
        search={<SearchBox index={searchIndex} onPick={onPick} onPickPlace={showPlace} onLocateMe={locateMe} locating={locating} online={pwa.online} inputRef={searchRef} />}
        onHome={region && !quiz ? goHome : undefined}
        breadcrumb={region && !quiz ? (
          <Breadcrumb
            onHome={goHome}
            trail={[
              { label: `${region.name} Region`, onClick: openMmda ? closeMmda : undefined },
              ...(openMmda ? [{ label: shortName(openMmda.name) }] : []),
            ]}
          />
        ) : undefined}
        onShare={share}
        offline={!pwa.online}
        viewKey={quiz ? `quiz-${quiz.kind}` : region?.id ?? 'ghana'}
        raiseKey={`${focus.mmda ?? ''}|${focus.nonce}`}
        dockNonce={dockNonce}
        dockedH={dockedH}
        notice={({ docked, expand }) => <>
          {pwa.updateReady && (
            <div role="status" className="mt-3 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              <span className="flex-1">A new version of the app is ready.</span>
              <button type="button" onClick={pwa.applyUpdate} className="rounded-lg bg-accent px-2.5 py-1 font-semibold text-white hover:bg-accent-strong">Reload</button>
            </div>
          )}
          {locateError && (
            <p role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">{locateError}</p>
          )}
          {pin && <PlaceResult app={app} pin={pin} compact={mobile} docked={docked} onExpand={expand} onClear={clearPin} />}
        </>}
      >
        {quiz ? (
          <QuizPanel
            app={app}
            quiz={quiz}
            onSkip={quizSkip}
            onQuit={quizQuit}
            onAgain={() => startQuiz(quiz.kind, quiz.regionId)}
          />
        ) : region ? (
          <>
          <QuizCta compact regionId={region.id} label={`Can you find ${region.name}’s assemblies?`} onPlay={() => playDistricts(region.id)} />
          <RegionDetail
            key={region.id}
            region={region}
            focus={focus}
            hoverMmda={mapHoverMmda ?? panelHoverMmda}
            officials={officials}
            onMmdaHover={setPanelHoverMmda}
            onMmdaOpen={id => openInfo(region.id, id)}
          />
          </>
        ) : (
          <>
            <QuizCta label="Test yourself: can you find all 16 regions?" onPlay={playRegions} />
            <RegionList data={app.data} onPick={id => go(id)} onHover={setPanelHoverRegion} />
          </>
        )}
      </SidePanel>
      </div>
      {pageMmda && route.region && (
        <Suspense fallback={<div className="fixed inset-0 z-40 grid place-items-center bg-slate-50 text-sm text-slate-500">Loading…</div>}>
          <AssemblyPage
            key={pageMmda}
            app={app}
            officials={officials}
            regionId={route.region}
            mmdaId={pageMmda}
            mobile={mobile}
            onBack={closeInfo}
            onOpenRegion={openRegion}
            onShare={share}
          />
        </Suspense>
      )}
      <Toast toast={toast} onDone={clearToast} />
      <ShortcutsHelp open={helpOpen} onClose={closeHelp} />
    </div>
  );
}
