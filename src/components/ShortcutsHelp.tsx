import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { followDeviceTheme, useTheme } from '../hooks/useTheme';

const ROWS: [string[], string][] = [
  [['/'], 'Search'],
  [['Esc'], 'Go back a level (assembly → region → Ghana), like the map’s ‹ button, or leave the quiz'],
  [['+', '−'], 'Zoom in / out'],
  [['0'], 'Fit the region, or all of Ghana'],
  [['←', '↑', '→', '↓'], 'Move the map'],
  [['Space', 'drag'], 'Hand tool: drag with any mouse button'],
  [['D'], 'Dark / light mode'],
  [['Double-click'], 'On a district or municipality: open its info page'],
  [['Double-click', 'background'], 'On the empty background around the map: back to All of Ghana'],
  [['Tab', 'Enter'], 'Move between regions and open one'],
  [['?'], 'Show these shortcuts'],
];

/** Keyboard shortcuts sheet. Esc or a click outside closes it. */
export function ShortcutsHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const { theme, pref } = useTheme();
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === '?') { e.preventDefault(); e.stopImmediatePropagation(); onClose(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); back?.focus?.(); };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-40 grid place-items-center bg-scrim p-4 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcuts-title"
            className="w-full max-w-md rounded-2xl bg-surface-raised p-5 shadow-2xl"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
          >
            <div className="mb-3 flex items-center">
              <h2 id="shortcuts-title" className="text-base font-bold text-slate-900">Keyboard shortcuts</h2>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="ml-auto grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                ✕
              </button>
            </div>
            <dl className="divide-y divide-slate-100">
              {ROWS.map(([keys, what]) => (
                <div key={what} className="flex items-center gap-4 py-2 text-sm">
                  <dt className="flex w-[8.5rem] flex-none flex-wrap gap-1">
                    {keys.map(k => (
                      <kbd key={k} className="min-w-[1.6rem] rounded-md border border-slate-200 border-b-slate-300 bg-slate-50 px-1.5 py-0.5 text-center font-sans text-xs font-semibold text-slate-700 shadow-[0_1px_0_rgba(15,23,42,0.08)]">
                        {k}
                      </kbd>
                    ))}
                  </dt>
                  <dd className="text-slate-600">{what}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 flex min-h-9 items-center gap-3 border-t border-slate-100 pt-3 text-sm text-slate-600">
              <span>{pref ? `${theme === 'dark' ? 'Dark' : 'Light'} mode, your choice` : `${theme === 'dark' ? 'Dark' : 'Light'} mode, following your device`}</span>
              {pref && (
                <button type="button" onClick={followDeviceTheme}
                        className="ml-auto rounded-lg border border-slate-200 px-3 py-1.5 text-[13px] font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/60">
                  Use device setting
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
