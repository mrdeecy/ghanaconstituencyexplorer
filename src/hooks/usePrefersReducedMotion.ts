import { useEffect, useState } from 'react';

const Q = '(prefers-reduced-motion: reduce)';

/** true when the user asked the system for less motion (lifts and fly-ins then cut straight across) */
export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia(Q).matches);
  useEffect(() => {
    const mq = window.matchMedia(Q);
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}
