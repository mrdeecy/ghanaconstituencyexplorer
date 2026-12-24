import { ThemeToggle } from './ThemeToggle';

interface Props {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  resetLabel: string;
  /** omitted on touch screens, where there is no keyboard */
  onHelp?: () => void;
  /** inside a region: a round back button above the zoom buttons, up one level (like Esc) */
  onBack?: () => void;
  /** where it goes, for its tooltip and screen readers, e.g. "Back to Bono East Region" */
  backTitle?: string;
}

const btn = 'grid h-9 w-9 place-items-center text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:bg-slate-100 focus-visible:outline-none';

/** Zoom buttons, top-left of the map. */
export function MapControls({ onZoomIn, onZoomOut, onReset, resetLabel, onHelp, onBack, backTitle = 'Back' }: Props) {
  return (
    <div className="absolute left-4 top-4 z-[5] flex flex-col items-start gap-2">
      {onBack && (
        <button type="button" onClick={onBack} aria-label={backTitle} title={`${backTitle} (Esc)`}
                className="grid h-10 w-10 place-items-center rounded-full border border-glass bg-surface/90 text-slate-700 shadow-lg backdrop-blur transition hover:bg-surface hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/60">
          <svg viewBox="0 0 16 16" className="h-5 w-5 -translate-x-px" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 3.5 5.5 8l4.5 4.5" />
          </svg>
        </button>
      )}
      <div className="flex flex-col overflow-hidden rounded-xl border border-glass bg-surface/90 shadow-md backdrop-blur">
        <button type="button" className={btn} onClick={onZoomIn} aria-label="Zoom in" title="Zoom in (+)">
          <svg viewBox="0 0 20 20" className="h-4 w-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10 4v12M4 10h12" /></svg>
        </button>
        <span className="h-px bg-slate-200" />
        <button type="button" className={btn} onClick={onZoomOut} aria-label="Zoom out" title="Zoom out (−)">
          <svg viewBox="0 0 20 20" className="h-4 w-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 10h12" /></svg>
        </button>
      </div>
      <button type="button" className={`${btn} rounded-xl border border-glass bg-surface/90 shadow-md backdrop-blur`} onClick={onReset} aria-label={resetLabel} title={`${resetLabel} (0)`}>
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 7V3h4M17 7V3h-4M3 13v4h4M17 13v4h-4" />
        </svg>
      </button>
      <ThemeToggle />
      {/* keyboard shortcuts last (not shown on phones) */}
      {onHelp && (
        <button type="button" className={`${btn} rounded-xl border border-glass bg-surface/90 text-sm font-bold shadow-md backdrop-blur`} onClick={onHelp} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)">
          ?
        </button>
      )}
    </div>
  );
}
