import { forwardRef } from 'react';
import type { CSSProperties } from 'react';
import type { Mmda } from '../types';
import { regionTint } from '../lib/colors';
import { useTheme } from '../hooks/useTheme';

const BADGE: Record<Mmda['type'], string> = {
  Metropolitan: 'text-red-800',
  Municipal: 'text-amber-800',
  District: 'text-emerald-800',
};
const BADGE_BG: Record<Mmda['type'], string> = {
  Metropolitan: 'bg-red-50',
  Municipal: 'bg-amber-50',
  District: 'bg-emerald-50',
};

interface Props {
  mmda: Mmda;
  /** region the list belongs to: its colour tints the selected / hovered card */
  regionId: string;
  /** hovered on the map or in the list (an outline only: the card keeps its fill) */
  highlighted: boolean;
  /** the focused assembly (map click, search, deep link) */
  selected: boolean;
  matchConstituency: string | null;
  /** one line from officials.json, e.g. "MP: … · DCE: …" (null when nothing is listed yet) */
  preview: string | null;
  onOpen: () => void;
  onHover: (on: boolean) => void;
}

/** One assembly in the region list: the whole row is a button that opens its info page. */
export const MmdaItem = forwardRef<HTMLLIElement, Props>(function MmdaItem(
  { mmda, regionId, highlighted, selected, matchConstituency, preview, onOpen, onHover }, ref,
) {
  const n = mmda.constituencies.length;
  // the selected row fills the whole card with a tint of the region's map colour; a hovered one
  // keeps its fill and gets a 2px outline in the region's tone (box-shadow, so nothing moves)
  const tint = regionTint(regionId, useTheme().theme);
  const style: CSSProperties | undefined = selected
    ? { background: tint.selFill, borderColor: tint.selBorder }
    : highlighted ? { borderColor: tint.hoverBorder, boxShadow: `0 0 0 1px ${tint.hoverBorder}` } : undefined;
  return (
    <li
      ref={ref}
      data-hl={highlighted || undefined}
      className={`min-w-0 rounded-xl border transition-[border-color,box-shadow,background-color] ${selected ? '' : 'bg-surface-raised'} ${style ? '' : 'border-slate-200'}`}
      style={style}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
    >
      <button
        type="button"
        data-mmda-row={mmda.id}
        aria-current={selected ? 'true' : undefined}
        onClick={onOpen}
        onFocus={() => onHover(true)}
        onBlur={() => onHover(false)}
        className={`group flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-emerald-600`}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-800">{mmda.name}</span>
          {matchConstituency && (
            <span className="block truncate text-xs font-semibold text-amber-800">
              <span aria-hidden="true" className="text-amber-500">◆</span> {matchConstituency}
            </span>
          )}
          <span className={`block text-xs ${selected ? 'text-slate-600' : 'text-slate-500'}`}>Capital: {mmda.capital}</span>
          {preview && <span className="block truncate text-xs text-slate-600" title={preview}>{preview}</span>}
          {!mmda.hasShape && <span className="block text-[11px] text-slate-500">Boundary not yet available on the map</span>}
        </span>
        <span className={`flex-none rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${BADGE[mmda.type]} ${selected ? 'bg-surface-raised/90' : BADGE_BG[mmda.type]}`}>
          {mmda.type === 'Metropolitan' ? 'Metro' : mmda.type}
        </span>
        <span className={`w-11 flex-none text-right text-xs ${selected ? 'text-slate-600' : 'text-slate-500'}`}>{n} seat{n === 1 ? '' : 's'}</span>
        <span className="sr-only">Open page</span>
        <span aria-hidden="true" className="-mr-0.5 flex-none text-lg leading-none text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[var(--ink)]" style={{ '--ink': tint.ink, ...(selected ? { color: tint.ink } : null) } as CSSProperties}>›</span>
      </button>
    </li>
  );
});
