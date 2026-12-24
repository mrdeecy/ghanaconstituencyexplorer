import { useCallback, useEffect, useState } from 'react';

/** set when the user asks for the new version; only then does a controller change reload */
let updateRequested = false;

export interface Pwa {
  online: boolean;
  /** Set once, the first time the service worker finishes caching the app. */
  offlineReady: boolean;
  /** A newer version has been downloaded and is waiting. */
  updateReady: boolean;
  applyUpdate: () => void;
}

/**
 * Registers the offline service worker (production builds only; in dev it would
 * fight with hot reload) and exposes online state and the update prompt.
 * There is deliberately no web app manifest, so the site is not installable.
 */
export function usePwa(): Pwa {
  const [online, setOnline] = useState(() => navigator.onLine);
  const [offlineReady, setOfflineReady] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let cancelled = false;
    const hadController = !!navigator.serviceWorker.controller;

    const track = (sw: ServiceWorker | null) => {
      if (!sw) return;
      const check = () => {
        if (cancelled || sw.state !== 'installed' && sw.state !== 'activated') return;
        // An installed worker while another controls the page is an update.
        if (sw.state === 'installed' && navigator.serviceWorker.controller) setWaiting(sw);
        // The first worker to activate means everything is now cached.
        if (sw.state === 'activated' && !hadController) setOfflineReady(true);
      };
      check();
      sw.addEventListener('statechange', check);
    };

    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        if (cancelled) return;
        if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
        track(reg.installing);
        reg.addEventListener('updatefound', () => track(reg.installing));
        // Look for a new version when the tab comes back into view.
        const onVisible = () => document.visibilityState === 'visible' && reg.update().catch(() => {});
        document.addEventListener('visibilitychange', onVisible);
      })
      .catch(() => {
        /* offline support is a bonus; the app works without it */
      });

    let reloading = false;
    const onControllerChange = () => {
      if (!updateRequested || reloading) return; // first install claims the page: nothing to reload
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  const applyUpdate = useCallback(() => {
    if (!waiting) return;
    updateRequested = true;
    waiting.postMessage('SKIP_WAITING');
    // the new worker normally takes over within a moment; reload regardless
    window.setTimeout(() => window.location.reload(), 3000);
  }, [waiting]);

  return { online, offlineReady, updateReady: !!waiting, applyUpdate };
}
