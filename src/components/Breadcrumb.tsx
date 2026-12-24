import { motion } from 'framer-motion';

interface Crumb { label: string; onClick?: () => void }

interface Props {
  onHome: () => void;
  /** region, then optionally the open assembly; the last one is the current page */
  trail: Crumb[];
}

const Chevron = () => (
  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 flex-none text-slate-300" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 3.5 10.5 8 6 12.5" />
  </svg>
);

/** "‹ All regions › Ashanti › Kumasi": a large, obvious way back up from a region. */
export function Breadcrumb({ onHome, trail }: Props) {
  return (
    <motion.nav
      aria-label="Breadcrumb"
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="mb-3"
    >
      <ol className="flex min-w-0 items-center gap-1 text-[13px]">
        <li className="flex-none">
          <button
            type="button"
            onClick={onHome}
            title="Back to the map of all 16 regions (Esc)"
            className="flex h-9 items-center gap-1 rounded-lg bg-slate-100 pl-2 pr-3 font-semibold text-slate-700 transition hover:bg-slate-200 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/60"
          >
            <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 3.5 5.5 8l4.5 4.5" />
            </svg>
            All regions
          </button>
        </li>
        {trail.map((c, i) => {
          const last = i === trail.length - 1;
          return (
            <li key={i} className={`flex min-w-0 items-center gap-1 ${last ? 'flex-1' : 'flex-none max-w-[45%]'}`}>
              <Chevron />
              {last || !c.onClick ? (
                <span aria-current={last ? 'page' : undefined} className="truncate px-1 font-semibold text-slate-900" title={c.label}>{c.label}</span>
              ) : (
                <button type="button" onClick={c.onClick} title={`Back to ${c.label}`}
                        className="truncate rounded-md px-1.5 py-1 font-medium text-emerald-800 underline-offset-2 transition hover:bg-emerald-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/60">
                  {c.label}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </motion.nav>
  );
}
