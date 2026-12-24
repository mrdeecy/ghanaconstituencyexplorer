import type { AppData, AssemblyInfo, OfficialsData } from '../../types';
import { usePage } from './context';
import { formatDate, hostOf, srcAnchor } from './format';
import { ExtLink, InfoIcon, Skeleton } from './ui';

interface Props {
  app: AppData;
  officials: OfficialsData | null;
  website?: AssemblyInfo['website'];
}

const LINK = 'font-medium text-slate-800 underline decoration-slate-300 underline-offset-2 hover:text-emerald-800 hover:decoration-emerald-700';

/** Numbered list of the sources this page cites, plus the "as of" notice. */
export function SourcesSection({ app, officials, website }: Props) {
  const { cites } = usePage();
  const asOf = formatDate(officials?.meta.asOf);

  return (
    <section aria-labelledby="ap-sources" className="border-t border-slate-300/60 pt-6">
      <h2 id="ap-sources" className="text-base font-bold text-slate-900">Sources</h2>

      {!officials ? (
        <div aria-hidden="true" className="mt-3 space-y-2.5">
          <Skeleton className="h-4 w-72 max-w-full" /><Skeleton className="h-4 w-60 max-w-full" />
        </div>
      ) : cites.list.length ? (
        <ol className="mt-3 grid gap-2.5 text-sm">
          {cites.list.map(({ n, source }) => (
            <li key={n} id={srcAnchor(n)} tabIndex={-1} className="flex scroll-mt-24 gap-2.5 rounded-lg focus:outline-none">
              <span className="w-7 flex-none text-right font-semibold tabular-nums text-slate-500">[{n}]</span>
              <span className="min-w-0 leading-relaxed">
                <ExtLink href={source.url} className={LINK}>{source.title} ↗</ExtLink>
                <span className="block text-xs text-slate-500">
                  {hostOf(source.url)}{source.accessed && <> · accessed {formatDate(source.accessed)}</>}
                </span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2 text-sm text-slate-600">Nothing on this page has a listed source yet, because no official information has been added for this assembly.</p>
      )}

      <ul className="mt-4 space-y-1 text-xs leading-relaxed text-slate-500">
        {website && (
          <li>
            Official website: <ExtLink href={website.url} className={LINK}>{hostOf(website.url)}</ExtLink>
            {website.checked && <>, checked {formatDate(website.checked)}</>}.
          </li>
        )}
        <li>Assemblies, capitals and constituencies: {app.data.meta.sources.join('; ')}. Boundaries are approximate.</li>
      </ul>

      {officials && (
        <p className="mt-4 flex items-start gap-2.5 rounded-xl bg-surface/70 px-4 py-3 text-sm leading-relaxed text-slate-700 ring-1 ring-slate-200">
          <InfoIcon className="mt-0.5 h-4 w-4 flex-none text-slate-500" />
          <span>
            Information as of <b className="font-semibold text-slate-900">{asOf ?? officials.meta.asOf}</b>. Officials can change; confirm on the{' '}
            {website ? <ExtLink href={website.url} className={LINK}>official website</ExtLink> : 'official website'}.
          </span>
        </p>
      )}
    </section>
  );
}
