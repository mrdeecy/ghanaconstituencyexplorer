import { useCallback, useEffect, useRef, useState } from 'react';

/** A searched place carried in the URL, e.g. #ashanti/kumasi?at=6.69561,-1.62468&name=Kejetia */
export interface RoutePlace { lat: number; lon: number; name: string }
/** a full-screen page over the map: the assembly info page, e.g. #central/asikuma-odoben-brakwa/info */
export type Page = 'info';
export interface Route { region: string | null; mmda: string | null; place: RoutePlace | null; page: Page | null }

function parse(): Route {
  const [path, query = ''] = window.location.hash.slice(1).split('?');
  const [region, mmda, sub] = decodeURIComponent(path).split('/');
  const q = new URLSearchParams(query);
  const at = q.get('at')?.split(',').map(Number);
  const place = at && at.length === 2 && at.every(Number.isFinite)
    ? { lat: at[0], lon: at[1], name: q.get('name') || 'Shared place' }
    : null;
  return {
    region: region || null, mmda: mmda || null, place,
    page: region && mmda && sub === 'info' ? 'info' : null,
  };
}

export function routeHash(region: string | null, mmda: string | null, place: RoutePlace | null = null, page: Page | null = null) {
  if (!region && !place) return '';
  const h = `#${region ?? ''}${region && mmda ? '/' + mmda + (page ? '/' + page : '') : ''}`;
  const q = new URLSearchParams();
  if (place) { q.set('at', `${place.lat.toFixed(5)},${place.lon.toFixed(5)}`); q.set('name', place.name); }
  const qs = q.toString();
  return qs ? `${h}?${qs}` : h;
}

/** URL hash state: #<region>[/<mmda>[/info]][?at=lat,lon&name=…]. */
export function useHashRoute() {
  const [route, setRoute] = useState<Route>(parse);
  // bumps on every navigation, even to the same hash, so effects can re-run (e.g. re-focus)
  const [nonce, setNonce] = useState(0);
  // set while closeInfo's history.back() is on its way, so a second close does not go back twice
  const closing = useRef(false);

  useEffect(() => {
    const onChange = () => { closing.current = false; setRoute(parse()); setNonce(n => n + 1); };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  /** push a new history entry (or just re-run effects when the hash is the same) */
  const push = useCallback((hash: string) => {
    if (window.location.hash === hash) {
      setRoute(parse()); setNonce(n => n + 1);
    } else if (hash === '') {
      history.pushState(null, '', window.location.pathname + window.location.search);
      setRoute(parse()); setNonce(n => n + 1);
    } else {
      window.location.hash = hash;
    }
  }, []);

  /** go somewhere */
  const navigate = useCallback((region: string | null, mmda: string | null = null, place: RoutePlace | null = null) => {
    push(routeHash(region, mmda, place));
  }, [push]);

  /** change the current history entry without adding one (fires no hashchange) */
  const replace = useCallback((region: string | null, mmda: string | null, place: RoutePlace | null) => {
    history.replaceState(null, '', window.location.pathname + window.location.search + routeHash(region, mmda, place));
    setRoute(parse()); setNonce(n => n + 1);
  }, []);

  /** open an assembly's info page as a new history entry, so the browser Back button closes it */
  const openInfo = useCallback((region: string, mmda: string) => {
    const r = parse();
    const from = window.location.hash;
    const hash = routeHash(region, mmda, r.region === region ? r.place : null, 'info');
    if (from === hash) { setRoute(parse()); setNonce(n => n + 1); return; }
    // remember where we came from, so closing can step back instead of adding an entry
    history.pushState({ gceInfoFrom: from }, '', window.location.pathname + window.location.search + hash);
    setRoute(parse()); setNonce(n => n + 1);
  }, []);

  /** close the info page onto its assembly's row (#region/mmda) */
  const closeInfo = useCallback(() => {
    const r = parse();
    if (r.page !== 'info' || closing.current) return;
    const target = routeHash(r.region, r.mmda, r.place);
    if ((history.state as { gceInfoFrom?: string } | null)?.gceInfoFrom === target) {
      // opened from that very row: step back, so the history does not fill up with copies
      closing.current = true;
      window.setTimeout(() => { closing.current = false; }, 1000);
      history.back();
    } else {
      replace(r.region, r.mmda, r.place);
    }
  }, [replace]);

  return { route, nonce, navigate, openInfo, closeInfo, replace };
}
