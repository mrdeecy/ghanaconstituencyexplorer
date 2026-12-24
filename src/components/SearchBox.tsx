import { useEffect, useId, useMemo, useRef, useState, type MouseEvent, type Ref } from 'react';
import type { SearchEntry } from '../types';
import { search } from '../lib/data';
import { geocoder, type Place } from '../lib/geocode';

interface Props {
  index: SearchEntry[];
  onPick: (e: SearchEntry) => void;
  onPickPlace: (p: Place) => void;
  onLocateMe: () => void;
  locating: boolean;
  /** place search needs the network; everything else is local */
  online: boolean;
  inputRef?: Ref<HTMLInputElement>;
}

const KIND_LABEL = { region: 'Region', mmda: 'Assembly', const: 'Constituency' } as const;

type Option =
  | { type: 'entry'; e: SearchEntry }
  | { type: 'run-places' }
  | { type: 'place'; p: Place };

type PlaceState =
  | { status: 'idle' }
  | { status: 'loading'; q: string }
  | { status: 'done'; q: string; places: Place[] }
  | { status: 'error'; q: string; message: string };

export function SearchBox({ index, onPick, onPickPlace, onLocateMe, locating, online, inputRef }: Props) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [places, setPlaces] = useState<PlaceState>({ status: 'idle' });
  const listId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);
  const results = useMemo(() => search(index, q, 8), [index, q]);
  const trimmed = q.trim();

  // place results belong to the query they were run for
  const placesForQ = places.status !== 'idle' && places.q === trimmed ? places : null;

  const options: Option[] = useMemo(() => {
    const o: Option[] = results.map(e => ({ type: 'entry', e }));
    if (trimmed.length >= 3) {
      if (placesForQ?.status === 'done') placesForQ.places.forEach(p => o.push({ type: 'place', p }));
      else o.push({ type: 'run-places' });
    }
    return o;
  }, [results, trimmed, placesForQ]);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    const onDoc = (e: globalThis.MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => { document.removeEventListener('mousedown', onDoc); abort.current?.abort(); };
  }, []);

  const runPlaces = async () => {
    if (trimmed.length < 3 || placesForQ?.status === 'loading' || !online) return;
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    const query = trimmed;
    setPlaces({ status: 'loading', q: query });
    try {
      const found = await geocoder.search(query, ac.signal);
      setPlaces({ status: 'done', q: query, places: found });
      setActive(results.length); // jump to the first place result
    } catch (err) {
      if (ac.signal.aborted) return;
      setPlaces({ status: 'error', q: query, message: err instanceof Error ? err.message : 'Place search failed' });
    }
  };

  const choose = (o: Option | undefined) => {
    if (!o) return;
    if (o.type === 'run-places') { void runPlaces(); return; }
    if (o.type === 'entry') { setQ(o.e.label); onPick(o.e); }
    else { setQ(o.p.label); onPickPlace(o.p); }
    setOpen(false);
  };

  const placeRows = options.filter(o => o.type !== 'entry').length;

  return (
    <div ref={wrap} className="relative">
      <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="9" cy="9" r="6" /><path d="m14 14 4 4" strokeLinecap="round" />
      </svg>
      <input
        ref={inputRef}
        type="search"
        value={q}
        placeholder="Constituency, district, town or landmark…"
        aria-label="Search a constituency, assembly, region, town or landmark"
        role="combobox"
        aria-expanded={open && !!trimmed}
        aria-controls={listId}
        autoComplete="off"
        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-11 text-sm outline-none transition focus:border-emerald-600 focus:bg-surface focus:ring-2 focus:ring-emerald-600/20"
        onChange={e => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={e => {
          if (e.key === 'Escape') { setOpen(false); return; }
          if (!options.length) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(a => (a + 1) % options.length); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => (a - 1 + options.length) % options.length); }
          else if (e.key === 'Enter') { e.preventDefault(); setOpen(true); choose(options[active]); }
        }}
      />
      <button
        type="button"
        onClick={onLocateMe}
        disabled={locating}
        title="Use my location"
        aria-label="Use my location"
        className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-60"
      >
        {locating ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
        ) : (
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </svg>
        )}
      </button>
      {open && trimmed && (
        <ul id={listId} role="listbox" className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-[22rem] overflow-y-auto rounded-xl border border-slate-200 bg-surface-raised p-1 shadow-xl">
          {options.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">No matches. Type at least 3 letters to search towns and landmarks.</li>}
          {options.map((o, i) => {
            const cls = `cursor-pointer rounded-lg px-3 py-2 text-sm ${i === active ? 'bg-emerald-50' : ''}`;
            const common = { role: 'option' as const, 'aria-selected': i === active, className: cls, onMouseEnter: () => setActive(i),
              onMouseDown: (e: MouseEvent) => { e.preventDefault(); choose(o); } };
            if (o.type === 'entry') {
              const r = o.e;
              return (
                <li key={`${r.kind}-${r.label}-${r.mmda ?? r.region}`} {...common}>
                  <span className="flex items-center gap-2">
                    <span className="font-medium text-slate-800">{r.label}</span>
                    <span className="ml-auto text-[10px] font-semibold uppercase tracking-wide text-slate-500">{r.badge ?? KIND_LABEL[r.kind]}</span>
                  </span>
                  <span className="block text-xs text-slate-500">{r.sub}</span>
                </li>
              );
            }
            if (o.type === 'run-places') {
              const loading = placesForQ?.status === 'loading';
              return (
                <li key="run-places" {...common} aria-disabled={!online} className={`${cls} ${results.length ? 'mt-1 border-t border-slate-100' : ''} ${online ? '' : 'cursor-not-allowed opacity-70'}`}>
                  <span className="flex items-center gap-2 text-emerald-800">
                    {loading
                      ? <span className="h-3.5 w-3.5 flex-none animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
                      : <span aria-hidden="true">📍</span>}
                    <span className="font-medium">{loading ? 'Searching places…' : <>Find the place “{trimmed}”</>}</span>
                    {!loading && online && <kbd className="ml-auto rounded border border-slate-200 px-1 text-[10px] text-slate-400">Enter</kbd>}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {!online
                      ? 'You are offline. Place search needs the internet; names above still work.'
                      : placesForQ?.status === 'error' ? `${placesForQ.message}. Try again.` : 'Towns, neighbourhoods, schools and landmarks (OpenStreetMap)'}
                  </span>
                </li>
              );
            }
            return (
              <li key={`place-${o.p.lat},${o.p.lon}-${i}`} {...common}>
                <span className="flex items-center gap-2">
                  <span aria-hidden="true">📍</span>
                  <span className="font-medium text-slate-800">{o.p.label}</span>
                  <span className="ml-auto text-[10px] font-semibold uppercase tracking-wide text-slate-400">Place</span>
                </span>
                <span className="block pl-6 text-xs text-slate-500">{o.p.sub || 'Ghana'}</span>
              </li>
            );
          })}
          {placesForQ?.status === 'done' && placesForQ.places.length === 0 && (
            <li className="px-3 py-2 text-sm text-slate-500">No places found for “{trimmed}”. Try a nearby town or a different spelling.</li>
          )}
          {placeRows > 0 && placesForQ?.status === 'done' && (
            <li className="px-3 pb-1 pt-1.5 text-[10px] text-slate-400">Place search: {geocoder.attribution}</li>
          )}
        </ul>
      )}
    </div>
  );
}
