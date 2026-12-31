export type HabitColorId =
  | 'sage'
  | 'terracotta'
  | 'ochre'
  | 'slate'
  | 'plum'
  | 'cedar';

export interface HabitReminder {
  /** ISO timestamp when the alarm should ring (slightly early for countdowns) */
  triggerAt: string;
  /** ISO timestamp of the user's stated target time */
  targetAt: string;
  /** Short readable description such as "in 10 min" or "at 3:00 PM" */
  label: string;
  /** True once the user dismisses, completes, or silences this alarm */
  dismissed: boolean;
}

export interface Habit {
  id: string;
  name: string;
  color: HabitColorId;
  createdAt: string;
  /** Map of YYYY-MM-DD local date strings to true when completed */
  completedDates: Record<string, boolean>;
  /** Optional scheduled alarm derived from timing text or set manually */
  reminder?: HabitReminder | null;
}

export interface DaySlot {
  /** Local date string formatted as YYYY-MM-DD */
  dateKey: string;
  /** Single-letter day abbreviation (e.g. "M", "T") */
  shortLabel: string;
  /** Day of month number (e.g. "14") */
  dayNumber: string;
  /** Full accessible date description (e.g. "Monday, Dec 14") */
  fullLabel: string;
  /** Whether this slot represents the current local day */
  isToday: boolean;
}
