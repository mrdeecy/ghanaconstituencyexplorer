import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { AssemblyInfo } from '../../types';
import { usePage } from './context';
import { telHref } from './format';
import {
  BuildingIcon, CARD, CheckIcon, Cite, CopyIcon, ExtLink, FOCUS, GridPinIcon, MailIcon, PhoneIcon, Skeleton,
} from './ui';

type Contact = NonNullable<AssemblyInfo['contact']>;

interface Props {
  contact?: Contact;
  loading: boolean;
}

const LINK = 'font-medium text-emerald-800 underline decoration-emerald-700/30 underline-offset-2 hover:decoration-emerald-700';

export function ContactCard({ contact, loading }: Props) {
  const { website } = usePage();
  const rows: { key: string; label: string; copy: string; icon: ReactNode; value: string; show: ReactNode }[] = [];
  if (contact?.address) {
    rows.push({ key: 'address', label: 'Office address', copy: 'Copy address', icon: <BuildingIcon className="h-[18px] w-[18px]" />,
      value: contact.address, show: <span className="whitespace-pre-line">{contact.address}</span> });
  }
  if (contact?.phone) {
    const numbers = contact.phone.split(/\s*[/,;]\s*/).filter(Boolean);
    rows.push({ key: 'phone', label: 'Phone', copy: 'Copy phone number', icon: <PhoneIcon className="h-[18px] w-[18px]" />,
      value: contact.phone,
      show: numbers.map((n, i) => (
        <span key={n} className={i > 0 ? 'mt-1 block' : 'block'}><a href={telHref(n)} className={`${LINK} whitespace-nowrap`}>{n}</a></span>
      )) });
  }
  if (contact?.email) {
    rows.push({ key: 'email', label: 'Email', copy: 'Copy email address', icon: <MailIcon className="h-[18px] w-[18px]" />,
      value: contact.email, show: <a href={`mailto:${contact.email}`} className={`${LINK} break-all`}>{contact.email}</a> });
  }
  if (contact?.digitalAddress) {
    rows.push({ key: 'gps', label: 'GhanaPost digital address', copy: 'Copy digital address', icon: <GridPinIcon className="h-[18px] w-[18px]" />,
      value: contact.digitalAddress, show: <span className="font-mono text-[14.5px] tracking-wide">{contact.digitalAddress}</span> });
  }

  return (
    <section aria-labelledby="ap-contact" className={`${CARD} p-5`}>
      <h2 id="ap-contact" className="text-base font-bold text-slate-900">
        Contact the assembly{rows.length > 0 && <Cite ids={contact?.sources} />}
      </h2>
      <p className="mt-0.5 text-sm text-slate-500">Office contacts as published by official sources.</p>

      {loading ? (
        <div aria-hidden="true" className="mt-4 space-y-4">
          {[0, 1, 2].map(i => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 flex-none rounded-lg" />
              <div className="flex-1 space-y-2"><Skeleton className="h-3 w-20" /><Skeleton className="h-4 w-56 max-w-full" /></div>
            </div>
          ))}
        </div>
      ) : rows.length ? (
        <dl className="mt-3 divide-y divide-slate-100">
          {rows.map(r => (
            <div key={r.key} className="flex items-center gap-3 py-3 last:pb-0">
              <span aria-hidden="true" className="grid h-9 w-9 flex-none place-items-center rounded-lg bg-slate-100 text-slate-500">{r.icon}</span>
              <div className="min-w-0 flex-1">
                <dt className="text-xs font-medium text-slate-500">{r.label}</dt>
                <dd className="mt-0.5 break-words text-[15px] leading-snug text-slate-900">{r.show}</dd>
              </div>
              <CopyButton value={r.value} label={r.copy} />
            </div>
          ))}
        </dl>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3.5 text-sm leading-relaxed text-slate-600">
          <p className="font-semibold text-slate-700">No office contacts listed yet</p>
          <p className="mt-0.5">
            {website ? (
              <>The <ExtLink href={website} className={LINK}>assembly’s official website ↗</ExtLink> is the best place to find them.</>
            ) : (
              'We only show contacts that an official source publishes, and none has been found so far.'
            )}
          </p>
        </div>
      )}
    </section>
  );
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // older browsers / insecure contexts: a hidden textarea and execCommand
    const active = document.activeElement as HTMLElement | null;
    try {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    } finally {
      active?.focus();
    }
  }
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const { mobile, reduced } = usePage();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    if (!(await copyText(value))) return;
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="relative flex-none">
      <button
        type="button"
        onClick={copy}
        aria-label={label}
        title={label}
        className={`grid place-items-center rounded-lg transition ${mobile ? 'h-11 w-11' : 'h-9 w-9'} ${copied ? 'bg-emerald-50 text-emerald-700' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'} ${FOCUS}`}
      >
        {copied ? <CheckIcon className="h-[18px] w-[18px]" /> : <CopyIcon className="h-[18px] w-[18px]" />}
      </button>
      <span className="pointer-events-none absolute inset-y-0 right-full mr-1.5 flex items-center">
        <AnimatePresence>
          {copied && (
            <motion.span
              initial={reduced ? { opacity: 0 } : { opacity: 0, x: 6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="whitespace-nowrap rounded-md bg-tooltip px-2 py-1 text-xs font-semibold text-white shadow"
            >
              Copied
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <span role="status" className="sr-only">{copied ? `${label.replace(/^Copy /, '')} copied` : ''}</span>
    </div>
  );
}
