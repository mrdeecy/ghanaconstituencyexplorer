import { toggleTheme, useTheme } from '../hooks/useTheme';

const LOOK = {
  /** the map's floating glass buttons */
  glass: 'h-9 w-9 rounded-xl border border-glass bg-surface/90 shadow-md backdrop-blur',
  /** a plain header button (info page) */
  plain: 'rounded-lg',
};

/** Sun/moon button that flips light and dark mode (also the D key). The label names the action. */
export function ThemeToggle({ look = 'glass', className = '' }: { look?: keyof typeof LOOK; className?: string }) {
  const { theme } = useTheme();
  const toDark = theme === 'light';
  const label = toDark ? 'Switch to dark mode' : 'Switch to light mode';
  return (
    <button type="button" onClick={toggleTheme} aria-label={label} title={`${label} (D)`} data-theme-toggle=""
            className={`grid flex-none place-items-center text-slate-600 transition ${LOOK[look]} hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/60 ${className}`}>
      {toDark ? (
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
          <path d="M16.5 12.2A6.8 6.8 0 0 1 7.8 3.5a6.8 6.8 0 1 0 8.7 8.7Z" />
        </svg>
      ) : (
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="10" cy="10" r="3.4" />
          <path d="M10 2.2v1.9M10 15.9v1.9M2.2 10h1.9M15.9 10h1.9M4.5 4.5l1.3 1.3M14.2 14.2l1.3 1.3M4.5 15.5l1.3-1.3M14.2 5.8l1.3-1.3" />
        </svg>
      )}
    </button>
  );
}
