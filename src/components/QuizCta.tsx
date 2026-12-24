import type { CSSProperties } from 'react';
import { regionTint } from '../lib/colors';
import { useTheme } from '../hooks/useTheme';

/** Target icon drawn as SVG (the 🎯 emoji sits off-centre in some fonts, e.g. Segoe UI Emoji). */
function TargetIcon({ color, size }: { color: string; size: number }) {
  return (
    <svg data-quiz-target width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="10" fill="none" stroke={color} strokeWidth="2.2" />
      <circle cx="12" cy="12" r="6" fill="none" stroke={color} strokeWidth="2.2" />
      <circle cx="12" cy="12" r="2.4" fill={color} />
    </svg>
  );
}

/**
 * Invitation to start a "find it on the map" quiz. With `regionId` the banner and its Play
 * button take the region's colour; without it (all of Ghana) it stays amber.
 */
export function QuizCta({ label, onPlay, compact, regionId }: { label: string; onPlay: () => void; compact?: boolean; regionId?: string }) {
  const theme = useTheme().theme;
  const t = regionId ? regionTint(regionId, theme) : null;
  const shell = t
    ? 'border hover:shadow-sm'
    : 'border border-amber-200/80 bg-gradient-to-r from-amber-50 to-yellow-50 hover:border-amber-300 hover:shadow-sm';
  const shellStyle: CSSProperties | undefined = t
    ? { backgroundImage: `linear-gradient(to right, ${t.bgFrom}, ${t.bgTo})`, borderColor: t.border }
    : undefined;
  const play = t
    ? 'bg-[var(--acc)] text-white group-hover:bg-[var(--acc-h)]'
    : 'bg-amber-400 text-on-warning group-hover:bg-amber-300';
  const playStyle = t ? ({ '--acc': t.accent, '--acc-h': t.accentHover } as CSSProperties) : undefined;
  return (
    <button
      type="button"
      onClick={onPlay}
      data-quiz-cta={regionId ?? 'national'}
      style={shellStyle}
      className={`group mb-4 flex w-full items-center gap-3 rounded-2xl text-left transition ${shell} ${compact ? 'px-3 py-2' : 'px-3.5 py-3'}`}
    >
      <span data-quiz-tile className={`grid flex-none place-items-center rounded-xl bg-surface-raised shadow-sm ${compact ? 'h-8 w-8' : 'h-10 w-10'}`}>
        <TargetIcon color={t ? t.ink : '#d97706'} size={compact ? 18 : 22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block font-semibold text-slate-900 ${compact ? 'text-[13px]' : 'text-sm'}`}>{label}</span>
        {!compact && <span className="block text-xs text-slate-500">A quick map quiz: 10 questions</span>}
      </span>
      <span data-quiz-play className={`rounded-lg px-2.5 py-1 text-xs font-bold shadow-sm transition ${play}`} style={playStyle}>Play</span>
    </button>
  );
}
