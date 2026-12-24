import { useEffect, useState } from 'react';

/** the phone layout: the panel is a bottom sheet */
export const PHONE = '(max-width: 767px)';
/** phones, and any device whose main pointer is a finger (same rule in index.css) */
export const PHONE_OR_TOUCH = '(max-width: 767px), (pointer: coarse)';

/** true while the media query matches */
export function useMediaQuery(q: string) {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [q]);
  return m;
}
