import { motion } from 'framer-motion';
import type { AppData } from '../types';
import { geocoder, googleMapsLink } from '../lib/geocode';

export interface Pin {
  label: string;
  lon: number;
  lat: number;
  source: 'osm' | 'gps';
  mmdaId: string | null;
  regionId: string | null;
}

interface Props {
  app: AppData;
  pin: Pin;
  /** shorter text for the mobile sheet */
  compact?: boolean;
  /** one line only, for the docked mobile sheet; tapping it calls onExpand */
  docked?: boolean;
  onExpand?: () => void;
  onClear: () => void;
}

/** "You are in …" answer for a searched place or the device's location. */
export function PlaceResult({ app, pin, compact, docked, onExpand, onClear }: Props) {
  const hit = pin.mmdaId ? app.mmdaById.get(pin.mmdaId) : undefined;
  const consts = hit?.mmda.constituencies ?? [];

  if (docked) {
    return (
      <section aria-live="polite" className="mt-3 flex h-10 items-center rounded-xl border border-emerald-200 bg-emerald-50/70 pr-1">
        <button type="button" onClick={onExpand} title="Show details"
                className="flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-xl pl-3 text-left text-[13px] text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/60">
          <span aria-hidden="true">📍</span>
          <span className="truncate"><b className="text-slate-900">{pin.label}</b> · {hit ? hit.mmda.name : "outside Ghana's districts"}</span>
        </button>
        <button type="button" onClick={onClear} aria-label="Clear place"
                className="grid h-8 w-8 flex-none place-items-center rounded-lg text-slate-500 hover:bg-surface hover:text-slate-800">✕</button>
      </section>
    );
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      aria-live="polite"
      className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3"
    >
      <div className="flex items-start gap-2">
        <span className="mt-0.5 text-base" aria-hidden="true">📍</span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
            {pin.source === 'gps' ? 'Your location' : 'Place'}
          </p>
          <p className="truncate text-sm font-semibold text-slate-900">{pin.label}</p>
        </div>
        <button type="button" onClick={onClear} aria-label="Clear place"
                className="-mr-1 -mt-1 grid h-7 w-7 place-items-center rounded-lg text-slate-500 hover:bg-surface hover:text-slate-800">✕</button>
      </div>

      {hit ? (
        <div className="mt-1.5 space-y-1 text-[13px] text-slate-700">
          <p>
            is in <b className="text-slate-900">{hit.mmda.name}</b> ({hit.mmda.type} Assembly), {hit.region.name} Region.
          </p>
          {consts.length === 1 ? (
            <p>Constituency: <b className="text-slate-900">{consts[0]}</b></p>
          ) : (
            <p>
              Constituency: one of <b className="text-slate-900">{consts.join(', ')}</b>.
              {!compact && <span className="mt-0.5 block text-xs text-slate-500">
                This assembly has {consts.length} constituencies. Their exact boundaries aren't published as map data, so the app can't tell which one this spot is in.
              </span>}
            </p>
          )}
        </div>
      ) : (
        <p className="mt-2 text-[13px] text-slate-700">This point is outside Ghana's mapped district boundaries.</p>
      )}

      <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
        <a href={googleMapsLink(pin.lat, pin.lon)} target="_blank" rel="noopener noreferrer"
           className="-my-1 inline-block py-1 font-semibold text-emerald-800 underline-offset-2 hover:underline">Open in Google Maps ↗</a>
        {pin.source === 'osm' && <span className="text-[10px] text-slate-400">{geocoder.attribution}</span>}
      </div>
    </motion.section>
  );
}
