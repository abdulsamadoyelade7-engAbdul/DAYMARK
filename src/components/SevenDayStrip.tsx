import { Check } from 'lucide-react';
import { motion } from 'motion/react';
import type { DaySlot } from '../types/habit';
import type { HabitColorTheme } from '../utils/colors';

interface SevenDayStripProps {
  days: DaySlot[];
  activeDateKey: string;
  completedDates: Record<string, boolean>;
  theme: HabitColorTheme;
  habitName: string;
  onToggleDate: (dateKey: string) => void;
}

export function SevenDayStrip({
  days,
  activeDateKey,
  completedDates,
  theme,
  habitName,
  onToggleDate,
}: SevenDayStripProps) {
  const completedCount = days.reduce(
    (count, day) => (completedDates[day.dateKey] ? count + 1 : count),
    0,
  );

  return (
    <div className="flex items-center gap-2.5">
      <div
        className="flex items-center gap-1"
        role="group"
        aria-label={`7-day window for ${habitName}: ${completedCount} of 7 completed`}
      >
        {days.map((day, index) => {
          const isCompleted = Boolean(completedDates[day.dateKey]);
          const isFocusedDay = day.dateKey === activeDateKey;

          return (
            <motion.button
              key={day.dateKey}
              type="button"
              onClick={() => onToggleDate(day.dateKey)}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.18,
                delay: index * 0.025,
                ease: [0.16, 1, 0.3, 1],
              }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.9 }}
              title={`${day.fullLabel} — Click to toggle`}
              aria-pressed={isCompleted}
              aria-label={`${habitName} on ${day.fullLabel}: ${
                isCompleted ? 'Completed' : 'Not completed'
              }`}
              className="group flex min-h-[44px] w-8 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1 transition-colors hover:bg-[#EFECE3]/70 sm:w-9"
            >
              <motion.span
                animate={
                  isCompleted && isFocusedDay
                    ? { y: [0, -2, 0] }
                    : { y: 0 }
                }
                transition={{ duration: 0.25 }}
                style={{
                  color: isFocusedDay || day.isToday
                    ? theme.accent
                    : isCompleted
                      ? theme.inkText
                      : '#77786F',
                }}
                className={`text-[11px] leading-none transition-colors ${
                  isFocusedDay || day.isToday ? 'font-semibold' : 'font-medium'
                }`}
              >
                {day.shortLabel}
              </motion.span>

              <motion.span
                animate={
                  isCompleted
                    ? { scale: [0.92, 1.08, 1] }
                    : { scale: 1 }
                }
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                style={
                  isCompleted
                    ? isFocusedDay
                      ? {
                          backgroundColor: theme.accent,
                          borderColor: theme.accent,
                          color: '#FFFEFC',
                        }
                      : {
                          backgroundColor: theme.softBg,
                          borderColor: theme.softBorder,
                          color: theme.inkText,
                        }
                    : isFocusedDay
                      ? {
                          backgroundColor: '#FFFEFC',
                          borderColor: theme.accent,
                          color: theme.accent,
                        }
                      : {
                          backgroundColor: '#F5F2EB',
                          borderColor: '#E6E2D8',
                          color: '#77786F',
                        }
                }
                className="flex h-6 w-6 items-center justify-center rounded-md border transition-colors duration-150"
              >
                {isCompleted ? (
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                ) : (
                  <span className="text-[10px] font-medium tabular-nums opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                    {day.dayNumber}
                  </span>
                )}
              </motion.span>
            </motion.button>
          );
        })}
      </div>

      <span className="text-xs font-medium text-[#5E5F57] tabular-nums whitespace-nowrap">
        {completedCount}/7
      </span>
    </div>
  );
}
