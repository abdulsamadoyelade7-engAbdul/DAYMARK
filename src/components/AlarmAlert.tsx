import { BellRing, Check, Clock, Volume2, VolumeX, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Habit } from '../types/habit';
import { getHabitColor } from '../utils/colors';

interface AlarmAlertProps {
  ringingHabits: Habit[];
  isMuted: boolean;
  onToggleMute: () => void;
  onComplete: (habit: Habit) => void;
  onSnooze: (habit: Habit) => void;
  onDismiss: (habit: Habit) => void;
}

export function AlarmAlert({
  ringingHabits,
  isMuted,
  onToggleMute,
  onComplete,
  onSnooze,
  onDismiss,
}: AlarmAlertProps) {
  const activeHabit = ringingHabits[0] ?? null;
  const theme = activeHabit ? getHabitColor(activeHabit.color) : null;

  return (
    <div
      aria-live="assertive"
      className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4"
    >
      <AnimatePresence mode="wait">
        {activeHabit && theme && (
          <motion.div
            key={activeHabit.id}
            role="alertdialog"
            aria-modal="false"
            aria-labelledby="alarm-title"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto w-full max-w-[440px] rounded-2xl border border-[#DDD8CD] bg-[#FFFEFC] p-4 shadow-[0_18px_42px_rgba(36,37,34,0.16)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <motion.div
                  animate={{ rotate: [0, -14, 14, -10, 10, 0] }}
                  transition={{
                    duration: 0.7,
                    repeat: Infinity,
                    repeatDelay: 2.2,
                  }}
                  style={{
                    backgroundColor: theme.softBg,
                    color: theme.inkText,
                  }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                >
                  <BellRing className="h-5 w-5" aria-hidden="true" />
                </motion.div>

                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#5E5F57]">
                    Reminder
                    {activeHabit.reminder?.label
                      ? ` · ${activeHabit.reminder.label}`
                      : ''}
                    {ringingHabits.length > 1
                      ? ` · +${ringingHabits.length - 1} more`
                      : ''}
                  </p>
                  <h2
                    id="alarm-title"
                    className="mt-0.5 break-words text-base font-semibold text-[#242522]"
                  >
                    {activeHabit.name}
                  </h2>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={isMuted ? 'Unmute alarm chime' : 'Mute alarm chime'}
                  title={isMuted ? 'Unmute chime' : 'Mute chime'}
                  className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#77786F] transition-colors hover:bg-[#F7F5F0] hover:text-[#242522]"
                >
                  {isMuted ? (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onDismiss(activeHabit)}
                  aria-label="Dismiss alarm"
                  className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#77786F] transition-colors hover:bg-[#F7F5F0] hover:text-[#242522]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onComplete(activeHabit)}
                style={{ backgroundColor: theme.accent }}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium text-[#FFFEFC] transition-opacity hover:opacity-95 whitespace-nowrap"
              >
                <Check className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                <span>Mark complete</span>
              </button>

              <button
                type="button"
                onClick={() => onSnooze(activeHabit)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#DDD8CD] bg-[#F7F5F0] px-3.5 py-2 text-sm font-medium text-[#242522] transition-colors hover:bg-[#ECE8DE] whitespace-nowrap"
              >
                <Clock className="h-3.5 w-3.5 text-[#5E5F57]" aria-hidden="true" />
                <span>Snooze 5m</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
