import { useEffect, useRef } from 'react';
import { ShieldAlert } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Habit } from '../types/habit';

interface DeleteConfirmModalProps {
  habit: Habit | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteConfirmModal({
  habit,
  onConfirm,
  onCancel,
}: DeleteConfirmModalProps) {
  const keepButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!habit) {
      return;
    }

    // Focus the safe "Keep habit" button by default to prevent accidental deletion
    keepButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [habit, onCancel]);

  const totalCompletedDays = habit
    ? Object.values(habit.completedDates).filter(Boolean).length
    : 0;

  return (
    <AnimatePresence>
      {habit && (
        <motion.div
          key="delete-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onCancel}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#242522]/35 px-4 backdrop-blur-[2px]"
        >
          <motion.div
            key="delete-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            aria-describedby="delete-modal-desc"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] rounded-2xl border border-[#E6E2D8] bg-[#FFFEFC] p-6 shadow-xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F6E8E2] text-[#9C5336]">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              </div>

              <div className="min-w-0 flex-1">
                <h2
                  id="delete-modal-title"
                  className="text-base font-semibold text-[#242522]"
                >
                  Delete “{habit.name}”?
                </h2>
                <p
                  id="delete-modal-desc"
                  className="mt-1.5 text-sm leading-relaxed text-[#5E5F57]"
                >
                  {totalCompletedDays > 0
                    ? `You have ${totalCompletedDays} completed ${
                        totalCompletedDays === 1 ? 'day' : 'days'
                      } saved on this habit. Are you sure you want to remove it?`
                    : 'This will remove the habit from your daily list. You can still undo right after deleting.'}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                ref={keepButtonRef}
                type="button"
                onClick={onCancel}
                className="min-h-[44px] rounded-xl border border-[#DDD8CD] bg-[#F7F5F0] px-4 py-2 text-sm font-medium text-[#242522] transition-colors hover:bg-[#ECE8DE]"
              >
                Keep habit
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="min-h-[44px] rounded-xl bg-[#C77A5A] px-4 py-2 text-sm font-medium text-[#FFFEFC] transition-colors hover:bg-[#B26849]"
              >
                Delete habit
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
