/* Service worker for Ghana Constituency Explorer.
 *
 * This file is a template: at build time the `pwa` plugin in vite.config.ts fills
 * in the version and precache placeholders (every file of the build) and writes it
 * to dist/sw.js.
 *
 * Strategy
 *  - App shell + data are precached on install, so after the first visit the whole
 *    app (map, every region, MMDA and constituency, search, quiz) works offline.
 *  - Precached files are served cache-first. They are versioned as a set: a new
 *    deploy produces a new VERSION, the new worker waits, and the page offers a reload.
 *  - Other same-origin GETs: network first, falling back to the cache. This is how
 *    code that is only loaded on demand works offline later.
 *    Older builds' copies of that code are pruned when a new worker activates.
 *  - Cross-origin requests (OpenStreetMap place search) are never touched or cached.
 */
const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
/** build files that are loaded on demand (not precached) */
const LAZY = __LAZY__;
const CACHE = `gce-${VERSION}`;
const RUNTIME = 'gce-runtime';

const scope = self.registration.scope;
const abs = (p) => new URL(p, scope).href;
const PRECACHE_URLS = new Set(['./', ...PRECACHE].map(abs));
const LAZY_URLS = new Set(LAZY.map(abs));
const ASSETS = abs('./assets/');

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll([...PRECACHE_URLS])),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('gce-') && key !== CACHE && key !== RUNTIME) await caches.delete(key);
      }
      // drop runtime copies of build files from older deploys
      const runtime = await caches.open(RUNTIME);
      for (const req of await runtime.keys()) {
        const u = new URL(req.url);
        const key = u.origin + u.pathname;
        if (key.startsWith(ASSETS) && !LAZY_URLS.has(key)) await runtime.delete(req);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // leave OpenStreetMap etc. alone

  // Page loads: the hash route never reaches the server, so every navigation is the
  // same index.html.
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match(abs('./'), { cacheName: CACHE }).then((hit) => hit || fetch(req)),
    );
    return;
  }

  const key = url.origin + url.pathname;
  if (PRECACHE_URLS.has(key)) {
    event.respondWith(
      caches.match(key, { cacheName: CACHE }).then((hit) => hit || fetch(req)),
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(RUNTIME).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || Response.error())),
  );
});
