import type { MmdaType, Official, OfficialsData } from '../../types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2025-01-07" -> "7 Jan 2025", "2025-03" -> "Mar 2025", "2025" -> "2025"; anything else as given. */
export function formatDate(s?: string): string | null {
  if (!s) return null;
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(s.trim());
  if (!m) return s;
  const [, y, mo, d] = m;
  const mon = mo ? MONTHS[+mo - 1] : undefined;
  if (!mon) return y;
  return d ? `${+d} ${mon} ${y}` : `${mon} ${y}`;
}

const HONORIFIC = /^(hon|dr|mr|mrs|ms|miss|prof|rev|alhaji|hajia|nana|togbe|naa|esq)\.?$/i;

/** Two-letter initials for the avatar, skipping titles such as "Hon." and "Dr." */
export function initials(name: string): string {
  const parts = name.replace(/\(.*?\)/g, ' ').split(/[\s,]+/).filter(p => /^\p{L}/u.test(p) && !HONORIFIC.test(p));
  if (!parts.length) return '?';
  const first = parts[0][0], last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

export const CE_ROLE: Record<MmdaType, string> = {
  Metropolitan: 'Metropolitan Chief Executive (MCE)',
  Municipal: 'Municipal Chief Executive (MCE)',
  District: 'District Chief Executive (DCE)',
};

export const roleOf = (o: Official | undefined, type: MmdaType) => o?.role?.trim() || CE_ROLE[type];

export function hostOf(url: string): string {
  try { return new URL(url).host.replace(/^www\./, ''); } catch { return url; }
}

export const telHref = (p: string) => 'tel:' + p.replace(/[^\d+]/g, '');

export const fmtInt = (n: number) => n.toLocaleString('en-GB');

export const seats = (n: number) => `${n} seat${n === 1 ? '' : 's'}`;

/** DOM id of a constituency's MP card (prefixed so it never meets the app's own ids). */
export const mpAnchor = (constituency: string) =>
  'ap-mp-' + constituency.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const srcAnchor = (n: number) => `ap-src-${n}`;

/** An official counts as listed when there is a name and the post is not vacant. */
export const isListed = (o?: Official): o is Official & { status?: 'confirmed' | 'nominated' } => !!o && o.status !== 'vacant' && !!o.name?.trim();

export type Source = OfficialsData['sources'][number];
