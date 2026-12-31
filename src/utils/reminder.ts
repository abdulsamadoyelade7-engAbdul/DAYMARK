import type { HabitReminder } from '../types/habit';

export interface ParsedTiming {
  kind: 'countdown' | 'clock';
  /** Raw duration in milliseconds (for countdowns) */
  durationMs: number;
  /** Actual alarm delay in milliseconds (includes early heads-up buffer) */
  triggerDelayMs: number;
  /** Readable label such as "in 10 min" or "at 3:30 PM" */
  label: string;
  /** Short human string for the early alarm timing, e.g. "9.9 min" */
  earlyDelayLabel: string;
}

const RELATIVE_TIME_REGEX =
  /\bin\s+(\d+(?:\.\d+)?)\s*(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h)\b/i;

const CLOCK_TIME_REGEX =
  /\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i;

/**
 * Formats a delay in milliseconds into a crisp human string.
 * Shows decimal minutes like "9.9 min" for the early heads-up preview.
 */
function formatEarlyDelay(ms: number): string {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  if (totalSeconds < 60) {
    return `${totalSeconds}s`;
  }
  const minutes = ms / 60_000;
  if (minutes >= 60) {
    const hours = minutes / 60;
    const roundedHours = Number(hours.toFixed(1));
    return `${roundedHours} hr`;
  }
  const roundedMin = Number(minutes.toFixed(1));
  return `${roundedMin} min`;
}

function formatClockTime(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

/**
 * Computes the early heads-up delay so countdown alarms fire slightly before
 * the deadline (e.g., 10 min -> 9.9 min = 9m 54s).
 */
export function applyEarlyBuffer(durationMs: number): number {
  if (durationMs >= 60_000) {
    // 1% early buffer capped between 6s and 60s
    const bufferMs = Math.min(60_000, Math.max(6_000, Math.round(durationMs * 0.01)));
    return Math.max(5_000, durationMs - bufferMs);
  }
  // Very short second-based timers ring 1s early (floor 3s)
  return Math.max(3_000, durationMs - 1_000);
}

/**
 * Detects timing phrases inside a habit name, such as:
 * - "Drink water in 10 mins"
 * - "Stretch in 30 sec"
 * - "Take vitamins at 8:30 pm"
 * - "Walk at 18:00"
 */
export function parseHabitTiming(
  text: string,
  now: Date = new Date(),
): ParsedTiming | null {
  const relMatch = text.match(RELATIVE_TIME_REGEX);
  if (relMatch) {
    const amount = Number.parseFloat(relMatch[1]);
    const unitRaw = relMatch[2].toLowerCase();

    if (!Number.isFinite(amount) || amount <= 0) {
      return null;
    }

    let durationMs = 0;
    let unitLabel = 'min';

    if (unitRaw.startsWith('s')) {
      durationMs = amount * 1000;
      unitLabel = amount === 1 ? 'sec' : 'sec';
    } else if (unitRaw.startsWith('h')) {
      durationMs = amount * 3_600_000;
      unitLabel = amount === 1 ? 'hr' : 'hrs';
    } else {
      durationMs = amount * 60_000;
      unitLabel = 'min';
    }

    // Clamp unreasonably huge durations (> 24 hours)
    if (durationMs > 24 * 3_600_000 || durationMs < 3_000) {
      return null;
    }

    const triggerDelayMs = applyEarlyBuffer(durationMs);

    return {
      kind: 'countdown',
      durationMs,
      triggerDelayMs,
      label: `in ${Number(amount.toFixed(1))} ${unitLabel}`,
      earlyDelayLabel: formatEarlyDelay(triggerDelayMs),
    };
  }

  const clockMatch = text.match(CLOCK_TIME_REGEX);
  if (clockMatch) {
    let hour = Number.parseInt(clockMatch[1], 10);
    const minute = clockMatch[2] ? Number.parseInt(clockMatch[2], 10) : 0;
    const meridiem = clockMatch[3]?.toLowerCase();

    if (minute < 0 || minute > 59) {
      return null;
    }

    if (meridiem) {
      if (hour < 1 || hour > 12) {
        return null;
      }
      if (meridiem === 'pm' && hour < 12) {
        hour += 12;
      } else if (meridiem === 'am' && hour === 12) {
        hour = 0;
      }
    } else {
      // Without AM/PM, require explicit :MM or valid 24-hour clock format
      if (!clockMatch[2] && hour > 23) {
        return null;
      }
      if (hour < 0 || hour > 23) {
        return null;
      }
    }

    const target = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      hour,
      minute,
      0,
      0,
    );

    // If that clock time already passed today, schedule for tomorrow
    if (target.getTime() <= now.getTime() + 5_000) {
      target.setDate(target.getDate() + 1);
    }

    const durationMs = target.getTime() - now.getTime();
    const triggerDelayMs = durationMs;

    return {
      kind: 'clock',
      durationMs,
      triggerDelayMs,
      label: `at ${formatClockTime(target)}`,
      earlyDelayLabel: formatClockTime(target),
    };
  }

  return null;
}

/**
 * Builds a concrete HabitReminder object from a parsed timing phrase.
 */
export function createReminderFromTiming(
  timing: ParsedTiming,
  now: Date = new Date(),
): HabitReminder {
  const nowMs = now.getTime();
  return {
    triggerAt: new Date(nowMs + timing.triggerDelayMs).toISOString(),
    targetAt: new Date(nowMs + timing.durationMs).toISOString(),
    label: timing.label.slice(0, 40),
    dismissed: false,
  };
}

export type CustomAlarmUnit = 'sec' | 'min' | 'hr';

/**
 * Computes the actual delay in milliseconds for a custom countdown.
 */
export function computeCustomCountdownMs(
  amount: number,
  unit: CustomAlarmUnit,
  useEarlyBuffer: boolean,
): { durationMs: number; triggerDelayMs: number } | null {
  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  let durationMs = 0;
  if (unit === 'sec') {
    durationMs = amount * 1000;
  } else if (unit === 'hr') {
    durationMs = amount * 3_600_000;
  } else {
    durationMs = amount * 60_000;
  }

  // Allow 3 seconds up to 24 hours
  if (durationMs < 3_000 || durationMs > 24 * 3_600_000) {
    return null;
  }

  const triggerDelayMs = useEarlyBuffer
    ? applyEarlyBuffer(durationMs)
    : durationMs;

  return { durationMs, triggerDelayMs };
}

/**
 * Builds a readable preview label for a delay in milliseconds (e.g., "9.9 min", "45s", "1.5 hr").
 */
export function formatDelayPreview(ms: number): string {
  return formatEarlyDelay(ms);
}

/**
 * Creates a countdown reminder from a custom user amount and unit.
 */
export function createCustomCountdownReminder(
  amount: number,
  unit: CustomAlarmUnit,
  useEarlyBuffer: boolean,
  now: Date = new Date(),
): HabitReminder | null {
  const computed = computeCustomCountdownMs(amount, unit, useEarlyBuffer);
  if (!computed) {
    return null;
  }

  const unitLabel = unit === 'hr' ? (amount === 1 ? 'hr' : 'hrs') : unit;
  const nowMs = now.getTime();
  return {
    triggerAt: new Date(nowMs + computed.triggerDelayMs).toISOString(),
    targetAt: new Date(nowMs + computed.durationMs).toISOString(),
    label: `in ${Number(amount.toFixed(1))} ${unitLabel}`.slice(0, 40),
    dismissed: false,
  };
}

/**
 * Creates a reminder for an exact local clock time (today, or tomorrow if passed).
 */
export function createClockTimeReminder(
  hours: number,
  minutes: number,
  now: Date = new Date(),
): { reminder: HabitReminder; isTomorrow: boolean } | null {
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }

  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hours,
    minutes,
    0,
    0,
  );

  let isTomorrow = false;
  if (target.getTime() <= now.getTime() + 5_000) {
    target.setDate(target.getDate() + 1);
    isTomorrow = true;
  }

  const timeText = formatClockTime(target);
  return {
    reminder: {
      triggerAt: target.toISOString(),
      targetAt: target.toISOString(),
      label: `at ${timeText}${isTomorrow ? ' (tomorrow)' : ''}`.slice(0, 40),
      dismissed: false,
    },
    isTomorrow,
  };
}

/**
 * Creates a countdown reminder from explicit minutes (with early buffer).
 */
export function createCountdownReminder(
  minutes: number,
  now: Date = new Date(),
): HabitReminder {
  const durationMs = Math.max(5_000, minutes * 60_000);
  const triggerDelayMs = applyEarlyBuffer(durationMs);
  const nowMs = now.getTime();
  return {
    triggerAt: new Date(nowMs + triggerDelayMs).toISOString(),
    targetAt: new Date(nowMs + durationMs).toISOString(),
    label: `in ${Number(minutes.toFixed(1))} min`.slice(0, 40),
    dismissed: false,
  };
}

/**
 * Creates a snoozed reminder for X minutes from now.
 */
export function createSnoozeReminder(
  minutes: number,
  now: Date = new Date(),
): HabitReminder {
  const nowMs = now.getTime();
  const delayMs = minutes * 60_000;
  return {
    triggerAt: new Date(nowMs + delayMs).toISOString(),
    targetAt: new Date(nowMs + delayMs).toISOString(),
    label: `snoozed ${minutes} min`,
    dismissed: false,
  };
}

/**
 * Formats the remaining time until triggerAt for a compact live row readout.
 */
export function formatRemainingCountdown(
  triggerAtIso: string,
  nowMs: number,
): string {
  const diffMs = new Date(triggerAtIso).getTime() - nowMs;
  if (diffMs <= 0) {
    return 'Alarm ringing';
  }

  const totalSeconds = Math.ceil(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m left`;
  }
  if (minutes > 0) {
    return `${minutes}m ${String(seconds).padStart(2, '0')}s left`;
  }
  return `${seconds}s left`;
}

/**
 * Validates and sanitizes an unknown reminder loaded from storage or Firestore.
 */
export function sanitizeReminder(raw: unknown): HabitReminder | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const candidate = raw as Record<string, unknown>;
  const triggerAt =
    typeof candidate.triggerAt === 'string' ? candidate.triggerAt.trim() : '';
  const targetAt =
    typeof candidate.targetAt === 'string' ? candidate.targetAt.trim() : '';
  const label =
    typeof candidate.label === 'string' ? candidate.label.trim() : '';
  const dismissed = candidate.dismissed === true;

  if (!triggerAt || !targetAt || !label) {
    return null;
  }

  if (
    Number.isNaN(Date.parse(triggerAt)) ||
    Number.isNaN(Date.parse(targetAt))
  ) {
    return null;
  }

  return {
    triggerAt: triggerAt.slice(0, 40),
    targetAt: targetAt.slice(0, 40),
    label: label.slice(0, 40),
    dismissed,
  };
}
