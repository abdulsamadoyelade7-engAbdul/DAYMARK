import { RotateCcw, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface UndoBannerProps {
  habitName: string | null;
  onUndo: () => void;
  onDismiss: () => void;
}

export function UndoBanner({ habitName, onUndo, onDismiss }: UndoBannerProps) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4"
    >
      <AnimatePresence>
        {habitName && (
          <motion.div
            key="undo-banner"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            className="pointer-events-auto flex w-full max-w-[460px] items-center justify-between gap-3 rounded-xl border border-[#3B3C37] bg-[#242522] px-4 py-2.5 text-sm text-[#FFFEFC] shadow-lg"
          >
            <span className="min-w-0 truncate">
              Removed <span className="font-medium">“{habitName}”</span>
            </span>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={onUndo}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#E3EDE5] transition-colors hover:bg-white/10 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Undo</span>
              </button>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss notification"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#B5B6AE] transition-colors hover:bg-white/10 hover:text-[#FFFEFC]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
