import { createContext, useContext } from 'react';
import type { AssemblyInfo, Mmda, OfficialsData } from '../../types';
import type { Source } from './format';

export interface Citations {
  /** page-local footnote number (1-based) for an index into OfficialsData.sources */
  num: (index: number) => number | undefined;
  /** the cited sources in footnote order */
  list: { n: number; source: Source }[];
}

/**
 * Numbers only the sources this page actually shows, in reading order:
 * chief executive, MPs (constituency order), contact, population.
 */
export function buildCitations(officials: OfficialsData | null, info: AssemblyInfo | undefined, mmda: Mmda): Citations {
  const nums = new Map<number, number>();
  const list: Citations['list'] = [];
  const add = (ids?: number[]) => ids?.forEach(i => {
    const source = officials?.sources[i];
    if (!source || nums.has(i)) return;
    nums.set(i, list.length + 1);
    list.push({ n: list.length + 1, source });
  });
  if (officials) {
    add(info?.chiefExecutive?.sources);
    mmda.constituencies.forEach(c => add(officials.mps[c]?.sources));
    add(info?.contact?.sources);
    add(info?.population2021?.sources);
  }
  return { num: i => nums.get(i), list };
}

export interface PageContext {
  mobile: boolean;
  reduced: boolean;
  cites: Citations;
  /** scroll to an element of the page, focus it and flash it briefly */
  jump: (id: string) => void;
  /** the assembly's official website, used by the empty states */
  website?: string;
}

export const PageCtx = createContext<PageContext | null>(null);

export function usePage(): PageContext {
  const ctx = useContext(PageCtx);
  if (!ctx) throw new Error('usePage outside AssemblyPage');
  return ctx;
}
