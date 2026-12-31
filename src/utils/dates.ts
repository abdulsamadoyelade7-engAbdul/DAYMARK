import type { DaySlot } from '../types/habit';

/**
 * Formats a Date object as a local YYYY-MM-DD string so habits
 * always align with the user's local calendar day.
 */
export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a local YYYY-MM-DD string into a Date at local midnight.
 */
export function parseLocalDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Returns today's local YYYY-MM-DD key.
 */
export function getTodayKey(): string {
  return toLocalDateKey(new Date());
}

/**
 * Formats a compact, readable header date such as "Mon, Dec 14".
 */
export function formatHeaderDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

/**
 * Formats the main section heading ("Today", "Yesterday", or "Thu, Dec 10").
 */
export function formatSelectedDayHeading(
  selectedKey: string,
  todayKey: string,
): string {
  if (selectedKey === todayKey) {
    return 'Today';
  }

  const todayDate = parseLocalDateKey(todayKey);
  const yesterdayDate = new Date(
    todayDate.getFullYear(),
    todayDate.getMonth(),
    todayDate.getDate() - 1,
  );
  if (selectedKey === toLocalDateKey(yesterdayDate)) {
    return 'Yesterday';
  }

  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(parseLocalDateKey(selectedKey));
}

/**
 * Formats a month and year label such as "December 2026".
 */
export function formatMonthYear(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, monthIndex, 1));
}

export interface CalendarCell {
  dateKey: string;
  dayNumber: number;
  fullLabel: string;
  inCurrentMonth: boolean;
}

/**
 * Returns a 6-row (or 5-row) Sunday-start month grid for the given year and monthIndex.
 */
export function getCalendarGrid(
  year: number,
  monthIndex: number,
): CalendarCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startOffset = firstOfMonth.getDay(); // 0 = Sunday
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const fullFormatter = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const cells: CalendarCell[] = [];

  for (let i = 0; i < totalCells; i += 1) {
    const dayOffset = i - startOffset + 1;
    const cellDate = new Date(year, monthIndex, dayOffset);
    cells.push({
      dateKey: toLocalDateKey(cellDate),
      dayNumber: cellDate.getDate(),
      fullLabel: fullFormatter.format(cellDate),
      inCurrentMonth: cellDate.getMonth() === monthIndex,
    });
  }

  return cells;
}

/**
 * Builds an ordered list of the 7 local calendar days ending on referenceDate.
 */
export function getLastSevenDays(referenceDate: Date = new Date()): DaySlot[] {
  const todayKey = getTodayKey();
  const weekdayShortFormatter = new Intl.DateTimeFormat('en-US', {
    weekday: 'narrow',
  });
  const fullDateFormatter = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const days: DaySlot[] = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() - offset,
    );
    const dateKey = toLocalDateKey(date);

    days.push({
      dateKey,
      shortLabel: weekdayShortFormatter.format(date),
      dayNumber: String(date.getDate()),
      fullLabel: fullDateFormatter.format(date),
      isToday: dateKey === todayKey,
    });
  }

  return days;
}

/**
 * Counts consecutive completed days up to referenceKey (or the previous day if referenceKey is unchecked).
 */
export function getCurrentStreak(
  completedDates: Record<string, boolean>,
  referenceKey: string,
): number {
  const refDate = parseLocalDateKey(referenceKey);
  let streak = 0;
  let offset = completedDates[referenceKey] ? 0 : 1;

  while (offset < 365) {
    const checkDate = new Date(
      refDate.getFullYear(),
      refDate.getMonth(),
      refDate.getDate() - offset,
    );
    const key = toLocalDateKey(checkDate);
    if (completedDates[key]) {
      streak += 1;
      offset += 1;
    } else {
      break;
    }
  }

  return streak;
}
