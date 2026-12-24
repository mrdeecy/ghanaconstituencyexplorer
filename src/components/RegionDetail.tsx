import { useEffect, useRef } from 'react';
import type { Mmda, OfficialsData, Region } from '../types';
import { REGION_COLORS } from '../lib/colors';
import { ceShort, constCount } from '../lib/data';
import { MmdaItem } from './MmdaItem';
import { Stat } from './Stat';

interface Props {
  region: Region;
  /** scroll: false keeps the list where it is (e.g. coming back from an assembly's page) */
  focus: { mmda: string | null; constituency: string | null; nonce: number; scroll?: boolean };
  hoverMmda: string | null;
  officials: OfficialsData | null;
  onMmdaHover: (id: string | null) => void;
  onMmdaOpen: (id: string) => void;
}

/** "MP: X · DCE: Y" (or "3 MPs · MCE: Y") from officials.json; null when nothing is listed */
function preview(m: Mmda, o: OfficialsData | null): string | null {
  if (!o) return null;
  const parts: string[] = [];
  const n = m.constituencies.length;
  const mps = m.constituencies.map(c => o.mps[c]).filter(mp => mp?.name && mp.status !== 'vacant');
  if (n === 1 && mps.length) parts.push(`MP: ${mps[0].name}`);
  else if (n > 1 && mps.length) parts.push(mps.length === n ? `${n} MPs` : `${mps.length} of ${n} MPs`);
  const ce = o.assemblies[m.id]?.chiefExecutive;
  if (ce?.status === 'vacant') parts.push(`${ceShort(m.type)}: vacant`);
  else if (ce?.name) parts.push(`${ceShort(m.type)}: ${ce.name}`);
  return parts.length ? parts.join(' · ') : null;
}

export function RegionDetail({ region, focus, hoverMmda, officials, onMmdaHover, onMmdaOpen }: Props) {
  const itemRefs = useRef(new Map<string, HTMLLIElement>());

  const counts = { Metropolitan: 0, Municipal: 0, District: 0 };
  region.mmdas.forEach(m => counts[m.type]++);
  const breakdown = (Object.entries(counts) as [string, number][]).filter(([, n]) => n).map(([t, n]) => `${n} ${t}`).join(', ');

  // scroll to a focused MMDA (search result, map click, deep link); it is highlighted below
  useEffect(() => {
    if (!focus.mmda || focus.scroll === false) return;
    const id = focus.mmda;
    const t = window.setTimeout(() => itemRefs.current.get(id)?.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' }), 120);
    return () => window.clearTimeout(t);
  }, [focus]);

  // (hovering a district on the map only outlines its row: the list moves only when one is
  // clicked or searched, through the focus effect above)

  return (
    <div>
      <div className="mb-4">
        <h2 className="flex items-center gap-2.5 text-xl font-bold text-slate-900">
          <span className="h-4 w-4 rounded" style={{ background: REGION_COLORS[region.id] }} />
          {region.name} Region
        </h2>
        <p className="mt-1 text-sm text-slate-500">Regional capital: <b className="text-slate-700">{region.capital}</b></p>
      </div>
      <div className="mb-5 grid grid-cols-3 gap-2">
        <Stat value={region.mmdas.length} label="MMDAs" />
        <Stat value={constCount(region)} label="Constituencies" />
        <Stat value={counts.Metropolitan + counts.Municipal} label="Metro/Municipal" />
      </div>
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Assemblies · {breakdown}</h3>
      {/* minmax(0,1fr): long one-line previews truncate instead of widening the rows past the panel */}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
        {region.mmdas.map(m => (
          <MmdaItem
            key={m.id}
            ref={el => { if (el) itemRefs.current.set(m.id, el); else itemRefs.current.delete(m.id); }}
            mmda={m}
            regionId={region.id}
            highlighted={hoverMmda === m.id}
            selected={focus.mmda === m.id}
            matchConstituency={focus.mmda === m.id ? focus.constituency : null}
            preview={preview(m, officials)}
            onOpen={() => onMmdaOpen(m.id)}
            onHover={on => onMmdaHover(on ? m.id : null)}
          />
        ))}
      </ul>
    </div>
  );
}
