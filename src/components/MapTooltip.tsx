import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface Props {
  container: RefObject<HTMLElement | null>;
  content: ReactNode | null;
}

/**
 * The one and only map tooltip. It tracks the pointer itself (no React re-render per move)
 * and is driven by a single piece of state, so it can never duplicate or linger.
 */
export function MapTooltip({ container, content }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const pos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const place = () => {
      const tip = ref.current;
      if (!tip) return;
      const { x, y } = pos.current;
      const w = tip.offsetWidth, h = tip.offsetHeight;
      const bw = el.clientWidth;
      let left = x - w / 2, top = y - h - 14;
      if (top < 8) top = y + 18;
      left = Math.max(8, Math.min(bw - w - 8, left));
      tip.style.transform = `translate(${left}px, ${top}px)`;
    };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pos.current = { x: e.clientX - r.left, y: e.clientY - r.top };
      place();
    };
    el.addEventListener('pointermove', onMove);
    const raf = requestAnimationFrame(place);
    return () => { el.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf); };
  }, [container, content]);

  return (
    <div ref={ref} className="pointer-events-none absolute left-0 top-0 z-20" aria-hidden="true">
      <AnimatePresence>
        {content && (
          <motion.div
            key="tip"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.08 } }}
            transition={{ duration: 0.14 }}
            className="max-w-[260px] rounded-lg bg-tooltip/90 px-3 py-2 text-xs leading-snug text-white shadow-lg backdrop-blur-sm"
          >
            {content}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
