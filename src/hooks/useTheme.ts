import { useSyncExternalStore } from 'react';
import type { Theme } from '../lib/colors';
import { track } from '../lib/analytics';

export type { Theme };
type Pref = Theme | null; // null: follow the device setting

/** localStorage key; index.html reads the same key before first paint (no flash) */
const KEY = 'gh-theme';
const META = { light: '#006b3f', dark: '#0b1220' };

const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function readPref(): Pref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch { return null; }
}

let pref: Pref = readPref();
let snap = { theme: resolve(pref), pref };
const listeners = new Set<() => void>();

function resolve(p: Pref): Theme { return p ?? (media?.matches ? 'dark' : 'light'); }

function apply(theme: Theme) {
  const html = document.documentElement;
  html.classList.toggle('dark', theme === 'dark');
  html.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[theme]);
}

/** switch without the 500 ms map-fill and panel transitions running unevenly; cross-fade where supported */
function commit(next: Pref) {
  const theme = resolve(next);
  const changed = theme !== snap.theme;
  pref = next;
  snap = { theme, pref };
  const run = () => {
    const html = document.documentElement;
    html.classList.add('theme-switching');
    apply(theme);
    requestAnimationFrame(() => requestAnimationFrame(() => html.classList.remove('theme-switching')));
    listeners.forEach(l => l());
  };
  type VT = { ready: Promise<void>; finished: Promise<void>; updateCallbackDone: Promise<void> };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => VT };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (changed && doc.startViewTransition && !reduced) {
    // a quick second switch skips the running cross-fade (its update still runs): not an error
    const t = doc.startViewTransition(run);
    for (const pr of [t.ready, t.finished, t.updateCallbackDone]) pr?.catch(() => {});
  } else run();
}

if (typeof window !== 'undefined') {
  apply(snap.theme);
  media?.addEventListener('change', () => { if (pref === null) commit(null); });
  // another tab changed the choice
  window.addEventListener('storage', e => { if (e.key === KEY) commit(readPref()); });
}

function save(p: Pref) {
  try { if (p) localStorage.setItem(KEY, p); else localStorage.removeItem(KEY); } catch { /* private mode */ }
}

/** flip light/dark and remember the choice */
export function toggleTheme() {
  const next: Theme = snap.theme === 'dark' ? 'light' : 'dark';
  save(next);
  commit(next);
  track('theme_change', { theme: next });
}

/** forget the choice and follow the device again */
export function followDeviceTheme() {
  save(null);
  commit(null);
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const get = () => snap;

/** current theme (resolved) and the saved choice (null when following the device) */
export function useTheme(): { theme: Theme; pref: Pref } {
  return useSyncExternalStore(subscribe, get, get);
}
