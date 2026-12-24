import type { ReactNode } from 'react';
import type { AssemblyInfo, Mmda, OfficialsData, Region } from '../../types';
import { REGION_COLORS } from '../../lib/colors';
import { usePage } from './context';
import { CE_ROLE, fmtInt, isListed, mpAnchor, roleOf } from './format';
import { ArrowDownIcon, CARD, Cite, FOCUS, Skeleton } from './ui';

/** same look as the side panel's Stat, with room for a footnote and a loading state */
function StatTile({ value, label, loading, note }: { value?: string | number; label: string; loading?: boolean; note?: ReactNode }) {
  return (
    <div className="rounded-xl bg-slate-100/80 px-2 py-3 text-center">
      {loading ? (
        <Skeleton className="mx-auto my-1 h-6 w-20" />
      ) : value == null ? (
        <span className="block py-0.5 text-[15px] font-semibold leading-7 text-slate-500">Not listed</span>
      ) : (
        <b className="block text-xl font-bold leading-7 tabular-nums text-slate-900">{value}</b>
      )}
      <span className="text-[11px] text-slate-500">{label}{note}</span>
    </div>
  );
}

interface FactsProps {
  mmda: Mmda;
  region: Region;
  info?: AssemblyInfo;
  loading: boolean;
  onOpenRegion: (id: string) => void;
}

export function FactsCard({ mmda, region, info, loading, onOpenRegion }: FactsProps) {
  const { mobile } = usePage();
  const n = mmda.constituencies.length;
  const pop = info?.population2021;
  return (
    <section aria-labelledby="ap-facts" className={`${CARD} p-5`}>
      <h2 id="ap-facts" className="text-base font-bold text-slate-900">Quick facts</h2>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatTile value={n} label={n === 1 ? 'Parliamentary seat' : 'Parliamentary seats'} />
        <StatTile value={pop ? fmtInt(pop.value) : undefined} label="Population (2021)" loading={loading} note={pop && <Cite ids={pop.sources} />} />
      </div>
      <dl className="mt-3 divide-y divide-slate-100 text-sm">
        <div className="flex items-center justify-between gap-3 py-2.5">
          <dt className="text-slate-500">Region</dt>
          <dd>
            <button
              type="button"
              onClick={() => onOpenRegion(region.id)}
              className={`-mr-1.5 inline-flex items-center gap-2 rounded-md px-1.5 font-semibold text-emerald-800 hover:bg-emerald-50 hover:underline ${mobile ? 'min-h-11' : 'min-h-8'} ${FOCUS}`}
            >
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ background: REGION_COLORS[region.id] }} />
              {region.name}
            </button>
          </dd>
        </div>
        <Row label="Capital" value={mmda.capital} />
        <Row label="Type" value={`${mmda.type} Assembly`} />
        <Row label="Led by" value={ledBy(info, mmda)} />
      </dl>
    </section>
  );
}

/** "Sample Name (DCE)" when the chief executive is known, otherwise the role title */
function ledBy(info: AssemblyInfo | undefined, mmda: Mmda): string {
  const ce = info?.chiefExecutive;
  if (!isListed(ce)) return CE_ROLE[mmda.type].replace(/ \(.*\)$/, '');
  const short = /\(([^)]+)\)\s*$/.exec(roleOf(ce, mmda.type))?.[1] ?? /\(([^)]+)\)$/.exec(CE_ROLE[mmda.type])![1];
  return `${ce.name} (${short})`;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <dt className="flex-none text-slate-500">{label}</dt>
      <dd className="text-right font-semibold text-slate-800">{value}</dd>
    </div>
  );
}

interface ConstProps {
  mmda: Mmda;
  officials: OfficialsData | null;
}

/** Each constituency links down to its MP card. */
export function ConstituenciesCard({ mmda, officials }: ConstProps) {
  const { jump, mobile } = usePage();
  const n = mmda.constituencies.length;
  return (
    <section aria-labelledby="ap-const" className={`${CARD} p-5`}>
      <h2 id="ap-const" className="flex items-center gap-2 text-base font-bold text-slate-900">
        Constituencies
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-600">{n}</span>
      </h2>
      <p className="mt-0.5 text-sm text-slate-500">Select one to see its MP.</p>
      <ul className="-mx-2 mt-2">
        {mmda.constituencies.map(c => {
          const mp = officials?.mps[c];
          const sub = !officials ? null : isListed(mp) ? `MP: ${mp.name}` : mp?.status === 'vacant' ? 'Seat vacant' : 'MP not yet listed';
          return (
            <li key={c}>
              <a
                href={`#${mpAnchor(c)}`}
                onClick={e => { e.preventDefault(); jump(mpAnchor(c)); }}
                className={`group flex items-center gap-3 rounded-lg px-2 ${mobile ? 'min-h-[52px] py-2' : 'py-2'} transition hover:bg-slate-50 ${FOCUS}`}
              >
                <span aria-hidden="true" className="h-2 w-2 flex-none rounded-full bg-amber-400 ring-1 ring-amber-500" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-800">{c}</span>
                  {sub == null
                    ? <Skeleton className="mt-1 h-3 w-28" />
                    : <span className="block truncate text-xs text-slate-500">{sub}</span>}
                </span>
                <ArrowDownIcon className="h-4 w-4 flex-none text-slate-400 transition group-hover:translate-y-0.5 group-hover:text-emerald-700" />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
