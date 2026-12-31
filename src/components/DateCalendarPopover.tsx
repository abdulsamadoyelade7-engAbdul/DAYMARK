import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Habit } from '../types/habit';
import {
  formatMonthYear,
  getCalendarGrid,
  parseLocalDateKey,
} from '../utils/dates';

interface DateCalendarPopoverProps {
  isOpen: boolean;
  selectedDateKey: string;
  todayKey: string;
  habits: Habit[];
  onSelectDate: (dateKey: string) => void;
  onClose: () => void;
}

const WEEKDAY_HEADERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function DateCalendarPopover({
  isOpen,
  selectedDateKey,
  todayKey,
  habits,
  onSelectDate,
  onClose,
}: DateCalendarPopoverProps) {
  const initialDate = parseLocalDateKey(selectedDateKey);
  const [viewYear, setViewYear] = useState(() => initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => initialDate.getMonth());
  const [direction, setDirection] = useState(0);

  // Sync viewed month when reopening the calendar
  useEffect(() => {
    if (isOpen) {
      const target = parseLocalDateKey(selectedDateKey);
      setViewYear(target.getFullYear());
      setViewMonth(target.getMonth());
      setDirection(0);
    }
  }, [isOpen, selectedDateKey]);

  const cells = useMemo(
    () => getCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const monthLabel = formatMonthYear(viewYear, viewMonth);

  const todayDate = parseLocalDateKey(todayKey);
  const isViewingCurrentMonthOrLater =
    viewYear > todayDate.getFullYear() ||
    (viewYear === todayDate.getFullYear() &&
      viewMonth >= todayDate.getMonth());

  const handleStepMonth = (delta: number) => {
    setDirection(delta);
    const nextDate = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(nextDate.getFullYear());
    setViewMonth(nextDate.getMonth());
  };

  const selectedCompletedCount = useMemo(
    () =>
      habits.reduce(
        (count, habit) =>
          habit.completedDates[selectedDateKey] ? count + 1 : count,
        0,
      ),
    [habits, selectedDateKey],
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-label="Choose a date to view or update"
          initial={{ opacity: 0, y: -8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.97 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-[min(320px,calc(100vw-2rem))] origin-top-right rounded-2xl border border-[#E6E2D8] bg-[#FFFEFC] p-4 shadow-[0_14px_36px_rgba(36,37,34,0.1)]"
        >
          {/* Month navigation header */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleStepMonth(-1)}
              aria-label="Previous month"
              className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-[#5E5F57] transition-colors hover:bg-[#F7F5F0] hover:text-[#242522]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={`${viewYear}-${viewMonth}`}
                initial={{ opacity: 0, x: direction * 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -10 }}
                transition={{ duration: 0.15 }}
                className="font-serif text-base font-medium text-[#242522]"
              >
                {monthLabel}
              </motion.span>
            </AnimatePresence>

            <button
              type="button"
              disabled={isViewingCurrentMonthOrLater}
              onClick={() => handleStepMonth(1)}
              aria-label="Next month"
              className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-[#5E5F57] transition-colors hover:bg-[#F7F5F0] hover:text-[#242522] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Weekday headings */}
          <div className="mb-1 grid grid-cols-7 text-center">
            {WEEKDAY_HEADERS.map((day, idx) => (
              <span
                key={`${day}-${idx}`}
                className="py-1 text-[11px] font-medium text-[#77786F]"
              >
                {day}
              </span>
            ))}
          </div>

          {/* Calendar day cells */}
          <div className="grid grid-cols-7 gap-1">
            {cells.map((cell) => {
              const isFuture = cell.dateKey > todayKey;
              const isSelected = cell.dateKey === selectedDateKey;
              const isToday = cell.dateKey === todayKey;

              const completedCount = habits.reduce(
                (count, habit) =>
                  habit.completedDates[cell.dateKey] ? count + 1 : count,
                0,
              );
              const hasAnyCompletion = completedCount > 0;
              const allComplete =
                habits.length > 0 && completedCount === habits.length;

              return (
                <motion.button
                  key={cell.dateKey}
                  type="button"
                  disabled={isFuture}
                  whileTap={isFuture ? undefined : { scale: 0.9 }}
                  onClick={() => {
                    onSelectDate(cell.dateKey);
                    onClose();
                  }}
                  aria-label={`${cell.fullLabel}${
                    habits.length > 0
                      ? `, ${completedCount} of ${habits.length} complete`
                      : ''
                  }`}
                  aria-pressed={isSelected}
                  className={`relative flex min-h-[38px] flex-col items-center justify-center rounded-xl text-xs font-medium tabular-nums transition-colors ${
                    isSelected
                      ? 'bg-[#426B55] text-[#FFFEFC]'
                      : isFuture
                        ? 'cursor-not-allowed text-[#C0BEB4]'
                        : !cell.inCurrentMonth
                          ? 'text-[#9A9B92] hover:bg-[#F7F5F0]'
                          : isToday
                            ? 'border border-[#C77A5A] bg-[#FBF5F2] text-[#242522] hover:bg-[#F6E8E2]'
                            : 'text-[#242522] hover:bg-[#F7F5F0]'
                  }`}
                >
                  <span>{cell.dayNumber}</span>

                  {/* Subtle activity indicator dot */}
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 h-1 w-1 rounded-full transition-opacity ${
                      hasAnyCompletion
                        ? isSelected
                          ? 'bg-[#E3EDE5]'
                          : allComplete
                            ? 'bg-[#426B55]'
                            : 'bg-[#8CB09B]'
                        : 'opacity-0'
                    }`}
                  />
                </motion.button>
              );
            })}
          </div>

          {/* Footer summary + quick jump to today */}
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#ECE8DE] pt-2.5 text-xs">
            <span className="text-[#5E5F57] tabular-nums">
              {habits.length === 0
                ? 'Tap any past day to browse'
                : `${selectedCompletedCount} of ${habits.length} logged`}
            </span>

            {selectedDateKey !== todayKey && (
              <button
                type="button"
                onClick={() => {
                  onSelectDate(todayKey);
                  onClose();
                }}
                className="rounded-lg px-2 py-1 font-medium text-[#426B55] transition-colors hover:bg-[#E3EDE5]/70"
              >
                Jump to today
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
