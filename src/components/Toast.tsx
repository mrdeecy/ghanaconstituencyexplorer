import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/** Small status message, centred at the top of the screen. */
export function Toast({ toast, onDone }: { toast: { text: string; id: number } | null; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(onDone, 2600);
    return () => window.clearTimeout(t);
  }, [toast, onDone]);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center" role="status" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="rounded-full bg-tooltip/90 px-4 py-2 text-sm font-medium text-white shadow-lg backdrop-blur"
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
