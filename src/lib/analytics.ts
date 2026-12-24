/**
 * Google Analytics 4 (gtag.js).
 *
 * Off unless the build has VITE_GA_ID set to a measurement id (G-XXXXXXXXXX), and never in
 * `npm run dev`, so local testing does not count as visits.
 *
 * Screens live in the URL hash (#ashanti/kumasi), which GA4 drops from the address by default,
 * so page views are sent from here with the route as a path (…/ashanti/kumasi). In the GA web
 * stream, turn off Enhanced measurement › Page views › "Page changes based on browser history
 * events", or each screen is counted twice.
 *
 * Privacy: only regions, assemblies and app actions are sent. Searched text, place names and
 * coordinates (search results and "Where you are now") never leave the device.
 */
type Gtag = (...args: unknown[]) => void;

const ID = (import.meta.env.VITE_GA_ID as string | undefined)?.trim();
let gtag: Gtag | null = null;
let lastPath: string | null = null;

export function initAnalytics() {
  if (gtag || !import.meta.env.PROD || !ID || !/^G-[A-Z0-9]+$/i.test(ID)) return;
  const w = window as unknown as { dataLayer?: unknown[] };
  const layer = (w.dataLayer = w.dataLayer || []);
  // gtag.js reads `arguments` objects from the data layer, not arrays
  gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    layer.push(arguments);
  };
  gtag('js', new Date());
  gtag('config', ID, { send_page_view: false });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ID)}`;
  document.head.appendChild(s);
}

/** a screen was shown: `path` is the route without the place, e.g. "ashanti/kumasi/info" */
export function trackPage(path: string, title: string) {
  if (!gtag || path === lastPath) return;
  lastPath = path;
  // the folder the app is served from (GitHub Pages: /repo), without index.html
  const base = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, '');
  gtag('event', 'page_view', { page_location: `${base}/${path}`, page_title: title });
}

/** an app action, e.g. track('quiz_start', { kind: 'region' }). Never pass text the user typed. */
export function track(event: string, params: Record<string, string | number | boolean> = {}) {
  gtag?.('event', event, params);
}
