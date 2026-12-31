import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  FieldPath,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Habit, HabitColorId, HabitReminder } from '../types/habit';
import { isHabitColorId } from '../utils/colors';
import { sanitizeReminder } from '../utils/reminder';

// ---- Validation constants synced verbatim with firebase-blueprint.json ----
const HABIT_ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MIN_HABIT_NAME_LENGTH = 1;
const MAX_HABIT_NAME_LENGTH = 80;
const MAX_COMPLETED_DATES = 3660;
const MAX_CLOUD_HABITS = 100;

function getHabitsCollectionPath(uid: string): string {
  return `users/${uid}/habits`;
}

function assertValidId(value: string, label: string): string {
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.length > 128 ||
    !HABIT_ID_PATTERN.test(trimmed)
  ) {
    throw new Error(`Invalid ${label}.`);
  }
  return trimmed;
}

function sanitizeName(name: string): string {
  const trimmed = name.trim();
  if (
    trimmed.length < MIN_HABIT_NAME_LENGTH ||
    trimmed.length > MAX_HABIT_NAME_LENGTH
  ) {
    throw new Error(
      `Habit name must be between ${MIN_HABIT_NAME_LENGTH} and ${MAX_HABIT_NAME_LENGTH} characters.`,
    );
  }
  return trimmed;
}

function sanitizeCompletedDates(raw: unknown): Record<string, boolean> {
  const cleaned: Record<string, boolean> = {};
  if (!raw || typeof raw !== 'object') {
    return cleaned;
  }

  let count = 0;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= MAX_COMPLETED_DATES) {
      break;
    }
    if (DATE_KEY_PATTERN.test(key) && value === true) {
      cleaned[key] = true;
      count += 1;
    }
  }

  return cleaned;
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return new Date().toISOString();
}

export function subscribeToUserHabits(
  uid: string,
  onHabits: (habits: Habit[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const collectionPath = getHabitsCollectionPath(uid);
  const q = query(
    collection(db, collectionPath),
    where('ownerId', '==', uid),
    limit(MAX_CLOUD_HABITS),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Habit[] = [];

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const name = typeof data.name === 'string' ? data.name.trim() : '';
        if (!name) {
          return;
        }

        const color: HabitColorId = isHabitColorId(data.color)
          ? data.color
          : 'sage';

        const reminder = sanitizeReminder(data.reminder);

        items.push({
          id: docSnap.id,
          name,
          color,
          createdAt: timestampToIso(data.createdAt),
          completedDates: sanitizeCompletedDates(data.completedDates),
          ...(reminder ? { reminder } : {}),
        });
      });

      // Keep creation order consistent without requiring a composite Firestore index
      items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      onHabits(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, collectionPath);
      } catch (wrappedError) {
        onError(wrappedError);
      }
    },
  );
}

export async function createHabitInCloud(
  uid: string,
  habit: Habit,
): Promise<void> {
  const safeUid = assertValidId(uid, 'user id');
  const safeHabitId = assertValidId(habit.id, 'habit id');
  const safeName = sanitizeName(habit.name);
  const safeColor: HabitColorId = isHabitColorId(habit.color)
    ? habit.color
    : 'sage';
  const safeDates = sanitizeCompletedDates(habit.completedDates);
  const safeReminder = sanitizeReminder(habit.reminder);

  const docPath = `${getHabitsCollectionPath(safeUid)}/${safeHabitId}`;
  try {
    await setDoc(doc(db, docPath), {
      ownerId: safeUid,
      name: safeName,
      color: safeColor,
      completedDates: safeDates,
      ...(safeReminder ? { reminder: safeReminder } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function toggleHabitDateInCloud(
  uid: string,
  habitId: string,
  dateKey: string,
  shouldComplete: boolean,
  dismissedReminder?: HabitReminder | null,
): Promise<void> {
  const safeUid = assertValidId(uid, 'user id');
  const safeHabitId = assertValidId(habitId, 'habit id');
  if (!DATE_KEY_PATTERN.test(dateKey)) {
    throw new Error('Invalid date key.');
  }

  const docPath = `${getHabitsCollectionPath(safeUid)}/${safeHabitId}`;
  try {
    if (dismissedReminder !== undefined) {
      await updateDoc(
        doc(db, docPath),
        new FieldPath('completedDates', dateKey),
        shouldComplete ? true : deleteField(),
        new FieldPath('reminder'),
        sanitizeReminder(dismissedReminder),
        new FieldPath('updatedAt'),
        serverTimestamp(),
      );
      return;
    }

    await updateDoc(
      doc(db, docPath),
      new FieldPath('completedDates', dateKey),
      shouldComplete ? true : deleteField(),
      new FieldPath('updatedAt'),
      serverTimestamp(),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function renameHabitInCloud(
  uid: string,
  habitId: string,
  newName: string,
  reminderUpdate?: HabitReminder | null,
): Promise<void> {
  const safeUid = assertValidId(uid, 'user id');
  const safeHabitId = assertValidId(habitId, 'habit id');
  const safeName = sanitizeName(newName);

  const docPath = `${getHabitsCollectionPath(safeUid)}/${safeHabitId}`;
  try {
    if (reminderUpdate !== undefined) {
      await updateDoc(doc(db, docPath), {
        name: safeName,
        reminder: sanitizeReminder(reminderUpdate),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await updateDoc(doc(db, docPath), {
      name: safeName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function changeHabitColorInCloud(
  uid: string,
  habitId: string,
  color: HabitColorId,
): Promise<void> {
  const safeUid = assertValidId(uid, 'user id');
  const safeHabitId = assertValidId(habitId, 'habit id');
  const safeColor: HabitColorId = isHabitColorId(color) ? color : 'sage';

  const docPath = `${getHabitsCollectionPath(safeUid)}/${safeHabitId}`;
  try {
    await updateDoc(doc(db, docPath), {
      color: safeColor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function setHabitReminderInCloud(
  uid: string,
  habitId: string,
  reminder: HabitReminder | null,
): Promise<void> {
  const safeUid = assertValidId(uid, 'user id');
  const safeHabitId = assertValidId(habitId, 'habit id');
  const safeReminder = sanitizeReminder(reminder);

  const docPath = `${getHabitsCollectionPath(safeUid)}/${safeHabitId}`;
  try {
    await updateDoc(doc(db, docPath), {
      reminder: safeReminder,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteHabitInCloud(
  uid: string,
  habitId: string,
): Promise<void> {
  const safeUid = assertValidId(uid, 'user id');
  const safeHabitId = assertValidId(habitId, 'habit id');

  const docPath = `${getHabitsCollectionPath(safeUid)}/${safeHabitId}`;
  try {
    await deleteDoc(doc(db, docPath));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function importLocalHabitsToCloud(
  uid: string,
  localHabits: Habit[],
  existingCloudHabits: Habit[],
): Promise<number> {
  const safeUid = assertValidId(uid, 'user id');
  const existingNames = new Set(
    existingCloudHabits.map((habit) => habit.name.trim().toLowerCase()),
  );
  const existingIds = new Set(existingCloudHabits.map((habit) => habit.id));

  const remainingCapacity = Math.max(
    0,
    MAX_CLOUD_HABITS - existingCloudHabits.length,
  );
  const toImport = localHabits
    .filter((habit) => !existingNames.has(habit.name.trim().toLowerCase()))
    .slice(0, remainingCapacity);

  if (toImport.length === 0) {
    return 0;
  }

  const batch = writeBatch(db);
  const collectionPath = getHabitsCollectionPath(safeUid);

  for (const habit of toImport) {
    let safeId = habit.id.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
    if (!safeId || existingIds.has(safeId)) {
      safeId = `habit_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    }
    existingIds.add(safeId);

    const safeName = sanitizeName(habit.name);
    const safeColor: HabitColorId = isHabitColorId(habit.color)
      ? habit.color
      : 'sage';
    const safeDates = sanitizeCompletedDates(habit.completedDates);
    const safeReminder = sanitizeReminder(habit.reminder);

    batch.set(doc(db, collectionPath, safeId), {
      ownerId: safeUid,
      name: safeName,
      color: safeColor,
      completedDates: safeDates,
      ...(safeReminder ? { reminder: safeReminder } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return toImport.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionPath);
  }
}
