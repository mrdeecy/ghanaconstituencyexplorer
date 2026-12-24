import type { ReactNode, SVGProps } from 'react';
import type { MmdaType, Official } from '../../types';
import { usePage } from './context';
import { initials, srcAnchor } from './format';

export const CARD =
  'rounded-2xl border border-slate-200/80 bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-20px_rgba(15,23,42,0.28)]';

/** quieter card for empty and vacant states: no lift, so filled cards lead the eye */
export const EMPTY_CARD = 'rounded-2xl border border-slate-200/90 bg-surface/65';

export const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/70 focus-visible:ring-offset-2 focus-visible:ring-offset-surface';

/** same colours as the badges in the side panel (MmdaItem) */
export const TYPE_BADGE: Record<MmdaType, string> = {
  Metropolitan: 'bg-red-50 text-red-800',
  Municipal: 'bg-amber-50 text-amber-800',
  District: 'bg-emerald-50 text-emerald-800',
};

export function TypeBadge({ type }: { type: MmdaType }) {
  return (
    <span className={`inline-flex items-center rounded px-2 py-1 text-[11px] font-bold uppercase leading-none tracking-wide ${TYPE_BADGE[type]}`}>
      {type}
    </span>
  );
}

/** Footnote markers such as [1][3] that jump to the numbered source list. */
export function Cite({ ids }: { ids?: number[] }) {
  const { cites, jump } = usePage();
  const nums = [...new Set((ids ?? []).map(cites.num).filter((n): n is number => n != null))].sort((a, b) => a - b);
  if (!nums.length) return null;
  return (
    <sup className="relative -top-[0.55em] ml-0.5 whitespace-nowrap align-baseline text-[max(0.62em,10px)] font-semibold leading-none">
      {nums.map(n => (
        <a
          key={n}
          href={`#${srcAnchor(n)}`}
          onClick={e => { e.preventDefault(); jump(srcAnchor(n)); }}
          aria-label={`Source ${n}`}
          className="rounded-sm px-px text-emerald-700 hover:text-emerald-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/70"
        >
          [{n}]
        </a>
      ))}
    </sup>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  const round = /\brounded/.test(className) ? '' : 'rounded-md';
  return <span aria-hidden="true" className={`block bg-slate-200/80 motion-safe:animate-pulse ${round} ${className}`} />;
}

export function Avatar({ name, size }: { name?: string; size: 'lg' | 'md' }) {
  const dim = size === 'lg' ? 'h-14 w-14 text-lg' : 'h-11 w-11 text-[15px]';
  if (!name) {
    return (
      <span aria-hidden="true" className={`${dim} grid flex-none place-items-center rounded-full border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400`}>
        <PersonIcon className={size === 'lg' ? 'h-6 w-6' : 'h-5 w-5'} />
      </span>
    );
  }
  const tone = size === 'lg'
    ? 'bg-gradient-to-br from-emerald-50 to-emerald-100 text-emerald-800 ring-emerald-600/15'
    : 'bg-gradient-to-br from-slate-50 to-slate-100 text-slate-700 ring-slate-400/20';
  return (
    <span aria-hidden="true" className={`${dim} grid flex-none place-items-center rounded-full font-bold tracking-wide ring-1 ring-inset ${tone}`}>
      {initials(name)}
    </span>
  );
}

export function StatusPill({ status }: { status: NonNullable<Official['status']> }) {
  const s = {
    confirmed: { cls: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20', dot: 'bg-emerald-500', label: 'Confirmed' },
    nominated: { cls: 'bg-amber-50 text-amber-800 ring-amber-600/25', dot: 'bg-amber-500', label: 'Nominated' },
    vacant: { cls: 'bg-slate-100 text-slate-700 ring-slate-400/30', dot: 'bg-slate-400', label: 'Vacant' },
  }[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-none ring-1 ring-inset ${s.cls}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

/** party label: deliberately neutral grey, never party colours */
export function PartyPill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold leading-none text-slate-700 ring-1 ring-inset ring-slate-300/70">
      <span className="sr-only">Party: </span>{children}
    </span>
  );
}

/** external link: new tab, no opener, with a visually hidden hint for screen readers */
export function ExtLink({ href, className = '', children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}<span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

type IconProps = SVGProps<SVGSVGElement>;
const base = (p: IconProps) => ({
  viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2,
  strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, ...p,
});

export const PersonIcon = (p: IconProps) => <svg {...base(p)}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>;
export const ArrowLeftIcon = (p: IconProps) => <svg {...base(p)}><path d="M15 18 9 12l6-6" /></svg>;
export const ChevronIcon = (p: IconProps) => <svg {...base(p)}><path d="m9 6 6 6-6 6" /></svg>;
export const ShareIcon = (p: IconProps) => <svg {...base(p)}><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>;
export const ExternalIcon = (p: IconProps) => <svg {...base(p)}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>;
export const CopyIcon = (p: IconProps) => <svg {...base(p)}><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>;
export const CheckIcon = (p: IconProps) => <svg {...base(p)}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;
export const PinIcon = (p: IconProps) => <svg {...base(p)}><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>;
export const PhoneIcon = (p: IconProps) => <svg {...base(p)}><path d="M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5L16 14l4 1.5V19a1.5 1.5 0 0 1-1.6 1.5C10.6 20 4 13.4 3.5 5.6A1.5 1.5 0 0 1 5 4Z" /></svg>;
export const MailIcon = (p: IconProps) => <svg {...base(p)}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>;
export const BuildingIcon = (p: IconProps) => <svg {...base(p)}><path d="M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6" /></svg>;
export const GridPinIcon = (p: IconProps) => <svg {...base(p)}><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M3 9h18M9 3v18" /></svg>;
export const InfoIcon = (p: IconProps) => <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>;
export const ArrowDownIcon = (p: IconProps) => <svg {...base(p)}><path d="M12 5v14M6 13l6 6 6-6" /></svg>;
