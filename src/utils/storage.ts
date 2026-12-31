import type { Habit, HabitColorId } from '../types/habit';
import { isHabitColorId } from './colors';
import { sanitizeReminder } from './reminder';

const STORAGE_KEY = 'daymark.habits.v1';
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates and normalizes an unknown value loaded from localStorage
 * into a safe Habit object, or returns null if invalid.
 */
function sanitizeHabit(raw: unknown): Habit | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const candidate = raw as Record<string, unknown>;
  const id = typeof candidate.id === 'string' ? candidate.id.trim() : '';
  const name = typeof candidate.name === 'string' ? candidate.name.trim() : '';

  if (!id || !name) {
    return null;
  }

  const color: HabitColorId = isHabitColorId(candidate.color)
    ? candidate.color
    : 'sage';

  const createdAt =
    typeof candidate.createdAt === 'string' && candidate.createdAt.trim()
      ? candidate.createdAt
      : new Date().toISOString();

  const completedDates: Record<string, boolean> = {};
  if (candidate.completedDates && typeof candidate.completedDates === 'object') {
    for (const [key, value] of Object.entries(
      candidate.completedDates as Record<string, unknown>,
    )) {
      if (DATE_KEY_PATTERN.test(key) && value === true) {
        completedDates[key] = true;
      }
    }
  }

  const reminder = sanitizeReminder(candidate.reminder);

  return {
    id,
    name,
    color,
    createdAt,
    completedDates,
    ...(reminder ? { reminder } : {}),
  };
}

/**
 * Safely loads habits from localStorage.
 * Returns an empty array if storage is unavailable, empty, or corrupted.
 */
export function loadHabits(): Habit[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return [];
    }

    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    const validHabits: Habit[] = [];

    for (const entry of parsed) {
      const sanitized = sanitizeHabit(entry);
      if (!sanitized) {
        continue;
      }

      const normalizedName = sanitized.name.toLowerCase();
      if (seenIds.has(sanitized.id) || seenNames.has(normalizedName)) {
        continue;
      }

      seenIds.add(sanitized.id);
      seenNames.add(normalizedName);
      validHabits.push(sanitized);
    }

    return validHabits;
  } catch {
    return [];
  }
}

/**
 * Safely persists habits to localStorage without throwing if storage
 * is blocked or full.
 */
export function saveHabits(habits: Habit[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
  } catch {
    // Fail gracefully if storage quota is exceeded or disabled
  }
}

/**
 * Clears locally stored habits (e.g., after importing them into cloud sync).
 */
export function clearLocalHabits(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }

    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Generates a unique ID for a new habit.
 */
export function createHabitId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `habit_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
