import { useMemo, useState } from 'react';
import type { GhanaData, MmdaType } from '../types';
import { REGION_COLORS } from '../lib/colors';
import { constCount } from '../lib/data';
import { Stat } from './Stat';

interface Props {
  data: GhanaData;
  onPick: (id: string) => void;
  onHover: (id: string | null) => void;
}

// validated as a set (dataviz validator: CVD ΔE ≥ 13, normal-vision ΔE ≥ 24); amber's low
// contrast is relieved by the always-visible count labels
const TYPE_COLORS: Record<MmdaType, string> = { Metropolitan: '#dc2626', Municipal: '#f59e0b', District: '#059669' };
const TYPES: MmdaType[] = ['Metropolitan', 'Municipal', 'District'];

export function RegionList({ data, onPick, onHover }: Props) {
  const [sort, setSort] = useState<'name' | 'seats'>('name');
  const [hoverType, setHoverType] = useState<MmdaType | null>(null);

  const stats = useMemo(() => {
    const types = { Metropolitan: 0, Municipal: 0, District: 0 };
    data.regions.forEach(r => r.mmdas.forEach(m => types[m.type]++));
    const rows = data.regions.map(r => ({ r, seats: constCount(r) }));
    return {
      types,
      nM: data.regions.reduce((s, r) => s + r.mmdas.length, 0),
      nC: rows.reduce((s, x) => s + x.seats, 0),
      maxSeats: Math.max(...rows.map(x => x.seats)),
      rows,
    };
  }, [data]);

  const rows = useMemo(
    () => [...stats.rows].sort((a, b) => (sort === 'name' ? a.r.name.localeCompare(b.r.name) : b.seats - a.seats || a.r.name.localeCompare(b.r.name))),
    [stats, sort],
  );

  return (
    <div>
      <p className="mb-4 text-sm leading-relaxed text-slate-600">
        Ghana has <b className="text-slate-800">16 regions</b>. Each region is made up of Metropolitan, Municipal and
        District Assemblies (<b className="text-slate-800">MMDAs</b>), and each assembly holds one or more{' '}
        <b className="text-slate-800">parliamentary constituencies</b>. Pick a region, or search for your town.
      </p>
      <div className="mb-5 grid grid-cols-3 gap-2">
        <Stat value={16} label="Regions" />
        <Stat value={stats.nM} label="MMDAs" />
        <Stat value={stats.nC} label="Constituencies" />
      </div>

      {/* National mix of assembly types: one stacked bar, direct-labelled legend */}
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Types of assembly</h3>
      <div className="mb-2 flex h-3 gap-[2px]" role="img"
           aria-label={TYPES.map(t => `${stats.types[t]} ${t}`).join(', ')}>
        {TYPES.map(t => (
          <div
            key={t}
            className="rounded-[4px] transition-opacity"
            style={{ flexGrow: stats.types[t], background: TYPE_COLORS[t], opacity: hoverType && hoverType !== t ? 0.35 : 1 }}
            onMouseEnter={() => setHoverType(t)}
            onMouseLeave={() => setHoverType(null)}
          />
        ))}
      </div>
      {/* fixed 3-column grid; hover only changes colour, never size (text growing on hover made it wrap and jitter) */}
      <ul className="mb-5 grid grid-cols-3 gap-x-2 text-xs text-slate-600">
        {TYPES.map(t => (
          <li key={t} className={`min-w-0 rounded-md px-1 py-0.5 transition-colors ${hoverType === t ? 'bg-slate-100 text-slate-900' : ''}`}
              onMouseEnter={() => setHoverType(t)} onMouseLeave={() => setHoverType(null)}>
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 flex-none rounded-[3px]" style={{ background: TYPE_COLORS[t] }} />
              <b className="tabular-nums text-slate-800">{stats.types[t]}</b>
              <span className="tabular-nums text-slate-500">{Math.round((stats.types[t] / stats.nM) * 100)}%</span>
            </span>
            <span className="block truncate pl-4">{t}</span>
          </li>
        ))}
      </ul>

      <div className="mb-2 flex items-center">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Constituencies by region</h3>
        <div className="ml-auto flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold" role="group" aria-label="Sort regions">
          {(['name', 'seats'] as const).map(s => (
            <button key={s} type="button" aria-pressed={sort === s} onClick={() => setSort(s)}
                    className={`rounded-md px-2 py-0.5 transition ${sort === s ? 'bg-surface-raised text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
              {s === 'name' ? 'A–Z' : 'Most seats'}
            </button>
          ))}
        </div>
      </div>
      <ul className="grid gap-0.5" onMouseLeave={() => onHover(null)}>
        {rows.map(({ r, seats }) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => onPick(r.id)}
              onMouseEnter={() => onHover(r.id)}
              onFocus={() => onHover(r.id)}
              onBlur={() => onHover(null)}
              className="group w-full rounded-lg px-2.5 py-2 text-left text-sm text-slate-800 transition hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-none"
            >
              <span className="flex items-center gap-3">
                <span className="h-3 w-3 flex-none rounded" style={{ background: REGION_COLORS[r.id] }} />
                <span className="font-medium">{r.name}</span>
                <span className="ml-auto text-xs text-slate-500">
                  {r.mmdas.length} MMDAs · <b className="tabular-nums text-slate-700">{seats}</b> seats
                </span>
                <span className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" aria-hidden="true">›</span>
              </span>
              <span className="ml-6 mr-4 mt-1.5 block h-1 rounded-full bg-slate-100" aria-hidden="true">
                <span className="block h-1 rounded-full bg-emerald-600/80 transition-[width] duration-500"
                      style={{ width: `${(seats / stats.maxSeats) * 100}%` }} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
