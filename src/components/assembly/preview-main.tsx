// Preview harness for the assembly page (not part of the app bundle).
// Open /assembly-preview.html?id=accra&loading=1&bare=1 while the dev server runs.
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { AppData } from '../../types';
import { loadAppData } from '../../lib/data';
import AssemblyPage from '../AssemblyPage';
import { FIXTURE_ASSEMBLIES, OFFICIALS_FIXTURE } from './fixture';
import '../../index.css';

function useIsMobile() {
  const q = '(max-width: 767px)';
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return m;
}

function Preview() {
  const params = new URLSearchParams(location.search);
  const [app, setApp] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [id, setId] = useState(params.get('id') ?? FIXTURE_ASSEMBLIES[0].id);
  const [loading, setLoading] = useState(params.get('loading') === '1');
  const [log, setLog] = useState('');
  const bare = params.get('bare') === '1';
  const mobile = useIsMobile();

  useEffect(() => { loadAppData().then(setApp, e => setError(String(e))); }, []);

  if (error) return <p className="p-6">Could not load app data: {error}</p>;
  if (!app) return <p className="p-6 text-slate-500">Loading app data…</p>;
  const hit = app.mmdaById.get(id);
  const say = (s: string) => { setLog(s); console.log('[assembly-preview]', s); };

  return (
    <>
      {hit && (
        <AssemblyPage
          app={app}
          officials={loading ? null : OFFICIALS_FIXTURE}
          regionId={hit.region.id}
          mmdaId={id}
          mobile={mobile}
          onBack={() => say('onBack')}
          onOpenRegion={r => say(`onOpenRegion(${r})`)}
          onShare={() => say('onShare')}
        />
      )}
      {!bare && (
        <div className="fixed bottom-3 left-3 z-[60] flex flex-wrap items-center gap-3 rounded-xl bg-slate-900/90 px-3 py-2 text-xs text-white shadow-lg">
          <label className="flex items-center gap-2">
            Assembly
            <select value={id} onChange={e => setId(e.target.value)} className="rounded bg-slate-800 px-2 py-1">
              {FIXTURE_ASSEMBLIES.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={loading} onChange={e => setLoading(e.target.checked)} /> loading
          </label>
          {log && <span className="text-emerald-300">{log}</span>}
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Preview /></StrictMode>);
