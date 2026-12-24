import type { Official } from '../../types';
import { usePage } from './context';
import { formatDate, isListed } from './format';
import { Avatar, CARD, EMPTY_CARD, Cite, ExtLink, PartyPill, Skeleton, StatusPill } from './ui';

interface Props {
  official?: Official;
  /** small caps line above the name: the role, or "MP for {constituency}" */
  eyebrow: string;
  size: 'lg' | 'md';
  /** shown when the post is vacant, e.g. "Seat vacant" */
  vacantLabel: string;
  showParty?: boolean;
  id?: string;
}

/** A chief executive or an MP: initials avatar, name, pills and note; or a friendly empty state. */
export function PersonCard({ official, eyebrow, size, vacantLabel, showParty, id }: Props) {
  const lg = size === 'lg';
  const listed = isListed(official);
  const vacant = official?.status === 'vacant';
  const since = formatDate(official?.since);

  return (
    <article
      id={id}
      tabIndex={id ? -1 : undefined}
      className={`${listed ? CARD : EMPTY_CARD} scroll-mt-24 focus:outline-none ${lg ? 'p-5' : 'p-4'}`}
    >
      <div className={`flex items-start ${lg ? 'gap-4' : 'gap-3.5'}`}>
        <Avatar name={listed ? official.name : undefined} size={size} />
        <div className="min-w-0 flex-1">
          <h3 className="text-[11px] font-semibold uppercase leading-4 tracking-wider text-slate-500">{eyebrow}</h3>
          {listed ? (
            <>
              <p className={`mt-1 font-bold leading-snug text-slate-900 ${lg ? 'text-xl' : 'text-[17px]'}`}>
                {official.name}<Cite ids={official.sources} />
              </p>
              {(since || official.status || (showParty && official.party)) && (
                <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[13px] text-slate-600">
                  {showParty && official.party && <PartyPill>{official.party}</PartyPill>}
                  {official.status && <StatusPill status={official.status} />}
                  {since && <span>Since {since}</span>}
                </div>
              )}
              {official.note && <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{official.note}</p>}
            </>
          ) : vacant ? (
            <>
              <p className={`mt-1 font-semibold text-slate-800 ${lg ? 'text-lg' : 'text-base'}`}>
                {vacantLabel}<Cite ids={official?.sources} />
              </p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {official?.note ?? 'No one holds this post at the moment.'}
                {since && <> Since {since}.</>}
              </p>
            </>
          ) : (
            <EmptyNote lg={lg} />
          )}
        </div>
      </div>
    </article>
  );
}

function EmptyNote({ lg }: { lg: boolean }) {
  const { website } = usePage();
  return (
    <>
      <p className={`mt-1 font-semibold text-slate-700 ${lg ? 'text-lg' : 'text-base'}`}>Not yet listed</p>
      <p className="mt-1 text-sm leading-relaxed text-slate-500">
        {website ? (
          <>Check the{' '}
            <ExtLink href={website} className="font-medium text-emerald-700 underline decoration-emerald-700/30 underline-offset-2 hover:decoration-emerald-700">
              assembly’s official website ↗
            </ExtLink>
          </>
        ) : (
          'We’ll add this once an official source confirms it.'
        )}
      </p>
    </>
  );
}

export function PersonSkeleton({ size }: { size: 'lg' | 'md' }) {
  const lg = size === 'lg';
  return (
    <div aria-hidden="true" className={`${CARD} ${lg ? 'p-5' : 'p-4'}`}>
      <div className={`flex items-start ${lg ? 'gap-4' : 'gap-3.5'}`}>
        <Skeleton className={`flex-none rounded-full ${lg ? 'h-14 w-14' : 'h-11 w-11'}`} />
        <div className="flex-1 space-y-2.5 pt-0.5">
          <Skeleton className="h-3 w-28" />
          <Skeleton className={`${lg ? 'h-5' : 'h-4'} w-44 max-w-full`} />
          <Skeleton className="h-5 w-32" />
        </div>
      </div>
    </div>
  );
}
