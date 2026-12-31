import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AddHabitForm } from './components/AddHabitForm';
import { AlarmAlert } from './components/AlarmAlert';
import { AmbientParallax } from './components/AmbientParallax';
import { AuthModal } from './components/AuthModal';
import { CustomAlarmModal } from './components/CustomAlarmModal';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { EmailVerifyBanner } from './components/EmailVerifyBanner';
import { EmptyState } from './components/EmptyState';
import { HabitRow } from './components/HabitRow';
import { Header } from './components/Header';
import { LocalImportBanner } from './components/LocalImportBanner';
import { UndoBanner } from './components/UndoBanner';
import { useAuth } from './context/AuthContext';
import {
  changeHabitColorInCloud,
  createHabitInCloud,
  deleteHabitInCloud,
  importLocalHabitsToCloud,
  renameHabitInCloud,
  setHabitReminderInCloud,
  subscribeToUserHabits,
  toggleHabitDateInCloud,
} from './services/habitsService';
import type { Habit, HabitColorId, HabitReminder } from './types/habit';
import {
  playAlarmChime,
  showBrowserNotification,
} from './utils/alarmAudio';
import { getHabitColor } from './utils/colors';
import {
  formatHeaderDate,
  formatSelectedDayHeading,
  getLastSevenDays,
  getTodayKey,
  parseLocalDateKey,
} from './utils/dates';
import {
  createReminderFromTiming,
  createSnoozeReminder,
  parseHabitTiming,
} from './utils/reminder';
import {
  clearLocalHabits,
  createHabitId,
  loadHabits,
  saveHabits,
} from './utils/storage';

interface DeletedHabitRecord {
  habit: Habit;
  index: number;
  source: 'local' | 'cloud';
}

function extractFriendlySyncError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('Quota exceeded')) {
    return 'Daily cloud sync quota has been reached. Quota resets at midnight Pacific.';
  }
  if (raw.includes('Missing or insufficient permissions')) {
    return 'Cloud sync could not verify your permissions. Please sign in again.';
  }
  return 'Could not sync your latest change. Please check your connection and try again.';
}

export default function App() {
  const {
    user,
    emailVerified,
    authReady,
    isSigningIn,
    authError,
    openAuthModal,
    resendVerificationEmail,
    refreshUserVerification,
    signOutUser,
    clearAuthError,
  } = useAuth();

  // Only sync with Firestore once the signed-in account has a verified email
  const uid = user && emailVerified ? user.uid : null;

  const [localHabits, setLocalHabits] = useState<Habit[]>(() => loadHabits());
  const [cloudHabits, setCloudHabits] = useState<Habit[]>([]);
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [importDismissedForUid, setImportDismissedForUid] = useState<
    string | null
  >(null);
  const [isImporting, setIsImporting] = useState(false);

  const [todayKey, setTodayKey] = useState<string>(() => getTodayKey());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() =>
    getTodayKey(),
  );
  const [habitPendingDelete, setHabitPendingDelete] = useState<Habit | null>(
    null,
  );
  const [habitEditingAlarm, setHabitEditingAlarm] = useState<Habit | null>(
    null,
  );
  const [deletedRecord, setDeletedRecord] = useState<DeletedHabitRecord | null>(
    null,
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isAlarmMuted, setIsAlarmMuted] = useState(false);

  const undoTimerRef = useRef<number | null>(null);
  const notifiedAlarmsRef = useRef<Set<string>>(new Set());

  // Persist local habits strictly when signed out
  useEffect(() => {
    if (!authReady || uid) {
      return;
    }
    saveHabits(localHabits);
  }, [authReady, uid, localHabits]);

  // Attach live Firestore subscription when signed in
  useEffect(() => {
    if (!authReady || !uid) {
      setCloudHabits([]);
      setCloudLoaded(false);
      setSyncError(null);
      return;
    }

    setCloudLoaded(false);
    setSyncError(null);

    const unsubscribe = subscribeToUserHabits(
      uid,
      (nextHabits) => {
        setCloudHabits(nextHabits);
        setCloudLoaded(true);
        setSyncError(null);
      },
      (error) => {
        setCloudLoaded(true);
        setSyncError(extractFriendlySyncError(error));
      },
    );

    return unsubscribe;
  }, [authReady, uid]);

  // Keep the active calendar day current if the tab stays open past midnight
  useEffect(() => {
    const syncDate = () => {
      const latestKey = getTodayKey();
      setTodayKey((prevToday) => {
        if (prevToday === latestKey) {
          return prevToday;
        }
        setSelectedDateKey((prevSelected) =>
          prevSelected === prevToday ? latestKey : prevSelected,
        );
        return latestKey;
      });
    };

    const intervalId = window.setInterval(syncDate, 60_000);
    window.addEventListener('focus', syncDate);
    document.addEventListener('visibilitychange', syncDate);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncDate);
      document.removeEventListener('visibilitychange', syncDate);
    };
  }, []);

  // Clean up pending undo timer on unmount
  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const habits = uid ? cloudHabits : localHabits;
  const isInitialCloudLoading = Boolean(uid) && !cloudLoaded;

  const hasActiveReminders = useMemo(
    () => habits.some((habit) => habit.reminder && !habit.reminder.dismissed),
    [habits],
  );

  // Tick once per second strictly while at least one alarm is active
  useEffect(() => {
    if (!hasActiveReminders) {
      return;
    }
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasActiveReminders]);

  const ringingHabits = useMemo(
    () =>
      habits.filter((habit) => {
        if (!habit.reminder || habit.reminder.dismissed) {
          return false;
        }
        return new Date(habit.reminder.triggerAt).getTime() <= nowMs;
      }),
    [habits, nowMs],
  );

  // Fire chime & browser notification once when an alarm starts ringing
  useEffect(() => {
    if (ringingHabits.length === 0) {
      return;
    }

    let firedNew = false;
    for (const habit of ringingHabits) {
      const alarmKey = `${habit.id}:${habit.reminder?.triggerAt ?? ''}`;
      if (!notifiedAlarmsRef.current.has(alarmKey)) {
        notifiedAlarmsRef.current.add(alarmKey);
        firedNew = true;
        showBrowserNotification(
          'Daymark Reminder',
          `${habit.name}${habit.reminder?.label ? ` (${habit.reminder.label})` : ''}`,
        );
      }
    }

    if (firedNew && !isAlarmMuted) {
      playAlarmChime();
    }
  }, [ringingHabits, isAlarmMuted]);

  // Gently repeat chime every 15 seconds while an alarm remains un-dismissed
  useEffect(() => {
    if (ringingHabits.length === 0 || isAlarmMuted) {
      return;
    }
    const id = window.setInterval(() => {
      playAlarmChime();
    }, 15_000);
    return () => window.clearInterval(id);
  }, [ringingHabits.length, isAlarmMuted]);

  // Count local habits not already present in the signed-in user's cloud list
  const importableLocalCount = useMemo(() => {
    if (!uid || !cloudLoaded || importDismissedForUid === uid) {
      return 0;
    }
    const cloudNames = new Set(
      cloudHabits.map((habit) => habit.name.trim().toLowerCase()),
    );
    return localHabits.filter(
      (habit) => !cloudNames.has(habit.name.trim().toLowerCase()),
    ).length;
  }, [uid, cloudLoaded, importDismissedForUid, cloudHabits, localHabits]);

  const sevenDays = useMemo(
    () => getLastSevenDays(parseLocalDateKey(selectedDateKey)),
    [selectedDateKey],
  );

  const headerDate = useMemo(
    () => formatHeaderDate(parseLocalDateKey(selectedDateKey)),
    [selectedDateKey],
  );

  const mainHeading = useMemo(
    () => formatSelectedDayHeading(selectedDateKey, todayKey),
    [selectedDateKey, todayKey],
  );

  const isViewingToday = selectedDateKey === todayKey;

  const completedActiveCount = useMemo(
    () =>
      habits.reduce(
        (count, habit) =>
          habit.completedDates[selectedDateKey] ? count + 1 : count,
        0,
      ),
    [habits, selectedDateKey],
  );

  const totalHabits = habits.length;
  const completionRatio =
    totalHabits > 0 ? completedActiveCount / totalHabits : 0;
  const allComplete =
    totalHabits > 0 && completedActiveCount === totalHabits;

  const handleImportLocalHabits = async () => {
    if (!uid || isImporting) {
      return;
    }
    setIsImporting(true);
    setSyncError(null);
    try {
      await importLocalHabitsToCloud(uid, localHabits, cloudHabits);
      clearLocalHabits();
      setLocalHabits([]);
      setImportDismissedForUid(uid);
    } catch (error) {
      setSyncError(extractFriendlySyncError(error));
    } finally {
      setIsImporting(false);
    }
  };

  const handleAddHabit = (
    name: string,
    color: HabitColorId = 'sage',
    reminder: HabitReminder | null = null,
  ) => {
    const trimmed = name.trim();
    if (!trimmed) {
      return;
    }

    const exists = habits.some(
      (habit) => habit.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (exists) {
      return;
    }

    const newHabit: Habit = {
      id: createHabitId(),
      name: trimmed,
      color,
      createdAt: new Date().toISOString(),
      completedDates: {},
      ...(reminder ? { reminder } : {}),
    };

    if (reminder) {
      setNowMs(Date.now());
    }

    if (uid) {
      setSyncError(null);
      void createHabitInCloud(uid, newHabit).catch((error) => {
        setSyncError(extractFriendlySyncError(error));
      });
      return;
    }

    setLocalHabits((prev) => [...prev, newHabit]);
  };

  const handleToggleDate = (habitId: string, dateKey: string) => {
    const target = habits.find((habit) => habit.id === habitId);
    if (!target) {
      return;
    }

    const shouldComplete = !target.completedDates[dateKey];
    const shouldDismissReminder =
      shouldComplete &&
      dateKey === todayKey &&
      target.reminder &&
      !target.reminder.dismissed;
    const nextReminder = shouldDismissReminder
      ? { ...target.reminder!, dismissed: true }
      : undefined;

    if (uid) {
      setSyncError(null);
      void toggleHabitDateInCloud(
        uid,
        habitId,
        dateKey,
        shouldComplete,
        nextReminder,
      ).catch((error) => {
        setSyncError(extractFriendlySyncError(error));
      });
      return;
    }

    setLocalHabits((prev) =>
      prev.map((habit) => {
        if (habit.id !== habitId) {
          return habit;
        }

        const nextDates = { ...habit.completedDates };
        if (shouldComplete) {
          nextDates[dateKey] = true;
        } else {
          delete nextDates[dateKey];
        }

        return {
          ...habit,
          completedDates: nextDates,
          ...(nextReminder !== undefined ? { reminder: nextReminder } : {}),
        };
      }),
    );
  };

  const handleSetReminder = (
    habitId: string,
    reminder: HabitReminder | null,
  ) => {
    if (reminder) {
      setNowMs(Date.now());
    }

    if (uid) {
      setSyncError(null);
      void setHabitReminderInCloud(uid, habitId, reminder).catch((error) => {
        setSyncError(extractFriendlySyncError(error));
      });
      return;
    }

    setLocalHabits((prev) =>
      prev.map((habit) =>
        habit.id === habitId
          ? { ...habit, reminder: reminder ?? undefined }
          : habit,
      ),
    );
  };

  const handleChangeColor = (habitId: string, color: HabitColorId) => {
    if (uid) {
      setSyncError(null);
      void changeHabitColorInCloud(uid, habitId, color).catch((error) => {
        setSyncError(extractFriendlySyncError(error));
      });
      return;
    }

    setLocalHabits((prev) =>
      prev.map((habit) => (habit.id === habitId ? { ...habit, color } : habit)),
    );
  };

  const handleRenameHabit = (habitId: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) {
      return;
    }

    // Re-parse timing automatically if user adds/edits a time phrase while renaming
    const parsedTiming = parseHabitTiming(trimmed, new Date());
    const reminderUpdate = parsedTiming
      ? createReminderFromTiming(parsedTiming, new Date())
      : undefined;

    if (reminderUpdate) {
      setNowMs(Date.now());
    }

    if (uid) {
      setSyncError(null);
      void renameHabitInCloud(uid, habitId, trimmed, reminderUpdate).catch(
        (error) => {
          setSyncError(extractFriendlySyncError(error));
        },
      );
      return;
    }

    setLocalHabits((prev) =>
      prev.map((habit) =>
        habit.id === habitId
          ? {
              ...habit,
              name: trimmed,
              ...(reminderUpdate !== undefined
                ? { reminder: reminderUpdate }
                : {}),
            }
          : habit,
      ),
    );
  };

  const handleAlarmComplete = (habit: Habit) => {
    const dismissedReminder = habit.reminder
      ? { ...habit.reminder, dismissed: true }
      : undefined;

    if (habit.completedDates[todayKey]) {
      // Already completed today — just silence the alarm
      handleSetReminder(habit.id, dismissedReminder ?? null);
      return;
    }

    handleToggleDate(habit.id, todayKey);
  };

  const handleAlarmSnooze = (habit: Habit) => {
    handleSetReminder(habit.id, createSnoozeReminder(5, new Date()));
  };

  const handleAlarmDismiss = (habit: Habit) => {
    if (!habit.reminder) {
      return;
    }
    handleSetReminder(habit.id, { ...habit.reminder, dismissed: true });
  };

  const handleConfirmDelete = () => {
    if (!habitPendingDelete) {
      return;
    }

    const index = habits.findIndex((h) => h.id === habitPendingDelete.id);
    if (index === -1) {
      setHabitPendingDelete(null);
      return;
    }

    const habitToRemove = habits[index];
    setHabitPendingDelete(null);

    if (uid) {
      setSyncError(null);
      void deleteHabitInCloud(uid, habitToRemove.id).catch((error) => {
        setSyncError(extractFriendlySyncError(error));
      });
    } else {
      setLocalHabits((prev) => prev.filter((h) => h.id !== habitToRemove.id));
    }

    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }

    setDeletedRecord({
      habit: habitToRemove,
      index,
      source: uid ? 'cloud' : 'local',
    });
    undoTimerRef.current = window.setTimeout(() => {
      setDeletedRecord(null);
      undoTimerRef.current = null;
    }, 8000);
  };

  const handleUndoDelete = () => {
    if (!deletedRecord) {
      return;
    }

    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }

    const { habit, index, source } = deletedRecord;
    setDeletedRecord(null);

    if (source === 'cloud' && uid) {
      setSyncError(null);
      void createHabitInCloud(uid, habit).catch((error) => {
        setSyncError(extractFriendlySyncError(error));
      });
      return;
    }

    setLocalHabits((prev) => {
      if (prev.some((existing) => existing.id === habit.id)) {
        return prev;
      }
      const next = [...prev];
      const insertAt = Math.min(index, next.length);
      next.splice(insertAt, 0, habit);
      return next;
    });
  };

  const handleDismissUndo = () => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setDeletedRecord(null);
  };

  const bannerMessage = authError || syncError;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-dvh bg-[#F7F5F0] text-[#242522]">
        <AmbientParallax />

        <div className="relative z-10">
          <Header
            formattedDate={headerDate}
            selectedDateKey={selectedDateKey}
            todayKey={todayKey}
            habits={habits}
            onSelectDate={setSelectedDateKey}
            user={user}
            emailVerified={emailVerified}
            authReady={authReady}
            isSigningIn={isSigningIn}
            syncError={syncError}
            onSignIn={openAuthModal}
            onSignOut={() => {
              handleDismissUndo();
              void signOutUser();
            }}
          />

          <main className="mx-auto max-w-[720px] px-4 pt-8 pb-28 sm:px-6 sm:pt-10">
            {/* Email verification prompt for unverified email/password accounts */}
            {user && !emailVerified && (
              <EmailVerifyBanner
                email={user.email}
                onResend={resendVerificationEmail}
                onRefresh={refreshUserVerification}
              />
            )}

            {/* Auth / Sync feedback notice */}
            <AnimatePresence>
              {bannerMessage && (
                <motion.div
                  key="status-error"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  role="alert"
                  className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-[#E5C3B5] bg-[#FBF5F2] px-4 py-3 text-sm text-[#8C492E]"
                >
                  <span>{bannerMessage}</span>
                  <button
                    type="button"
                    onClick={() => {
                      clearAuthError();
                      setSyncError(null);
                    }}
                    aria-label="Dismiss message"
                    className="flex min-h-[28px] min-w-[28px] shrink-0 items-center justify-center rounded-lg text-[#8C492E]/80 hover:bg-[#F6E8E2] hover:text-[#8C492E]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Offer to import existing browser habits after signing in */}
            <LocalImportBanner
              count={importableLocalCount}
              isImporting={isImporting}
              onImport={() => {
                void handleImportLocalHabits();
              }}
              onDismiss={() => {
                if (uid) {
                  setImportDismissedForUid(uid);
                }
              }}
            />

            {/* Active day heading and rolling progress summary */}
            <section aria-labelledby="active-day-heading" className="mb-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.h1
                      key={selectedDateKey}
                      id="active-day-heading"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="text-[26px] font-semibold tracking-tight text-[#242522] sm:text-[30px]"
                    >
                      {mainHeading}
                    </motion.h1>
                  </AnimatePresence>

                  {!isViewingToday && (
                    <motion.button
                      type="button"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setSelectedDateKey(todayKey)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E6E2D8] bg-[#FFFEFC] px-2.5 py-1 text-xs font-medium text-[#426B55] transition-colors hover:border-[#426B55] hover:bg-[#E3EDE5]/60"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Back to today</span>
                    </motion.button>
                  )}
                </div>

                <div
                  aria-live="polite"
                  className={`flex items-center gap-1.5 text-sm font-medium tabular-nums ${
                    allComplete ? 'text-[#426B55]' : 'text-[#5E5F57]'
                  }`}
                >
                  {isInitialCloudLoading ? (
                    <span>Syncing…</span>
                  ) : totalHabits === 0 ? (
                    <span>No habits tracked yet</span>
                  ) : (
                    <>
                      <span className="inline-flex h-5 items-center overflow-hidden">
                        <AnimatePresence mode="popLayout" initial={false}>
                          <motion.span
                            key={`${selectedDateKey}-${completedActiveCount}`}
                            initial={{ y: 10, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: -10, opacity: 0 }}
                            transition={{
                              duration: 0.18,
                              ease: [0.16, 1, 0.3, 1],
                            }}
                            className="inline-block"
                          >
                            {completedActiveCount}
                          </motion.span>
                        </AnimatePresence>
                      </span>
                      <span>
                        of {totalHabits} complete
                        {allComplete ? ' · All done' : ''}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {totalHabits > 0 && (
                <div
                  className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#E6E2D8]"
                  role="progressbar"
                  aria-valuenow={completedActiveCount}
                  aria-valuemin={0}
                  aria-valuemax={totalHabits}
                  aria-label={`${mainHeading} habit completion progress`}
                >
                  <motion.div
                    className="h-full w-full origin-left rounded-full bg-[#426B55]"
                    initial={false}
                    animate={{ scaleX: completionRatio }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              )}

              {!uid && authReady && (
                <p className="mt-2.5 text-xs text-[#77786F]">
                  Saved on this browser · Sign in above to sync across devices
                </p>
              )}
            </section>

            {/* Add habit form */}
            <section aria-label="Add a habit" className="mb-6">
              <AddHabitForm
                existingNames={habits.map((h) => h.name)}
                onAddHabit={handleAddHabit}
              />
            </section>

            {/* Habit list, loading skeleton, or empty state */}
            <section aria-label="Daily habits">
              {isInitialCloudLoading ? (
                <div
                  className="space-y-3"
                  aria-busy="true"
                  aria-label="Loading synced habits"
                >
                  {[0, 1, 2].map((item) => (
                    <div
                      key={item}
                      className="h-[74px] animate-pulse rounded-xl border border-[#E6E2D8] bg-[#FFFEFC]/70"
                    />
                  ))}
                </div>
              ) : totalHabits === 0 ? (
                <EmptyState onAddSuggestion={handleAddHabit} />
              ) : (
                <ul className="space-y-3">
                  <AnimatePresence initial={false}>
                    {habits.map((habit) => (
                      <HabitRow
                        key={habit.id}
                        habit={habit}
                        activeDateKey={selectedDateKey}
                        activeDateLabel={mainHeading}
                        sevenDays={sevenDays}
                        existingNames={habits.map((h) => h.name)}
                        nowMs={nowMs}
                        onToggleDate={handleToggleDate}
                        onChangeColor={handleChangeColor}
                        onRenameHabit={handleRenameHabit}
                        onSetReminder={handleSetReminder}
                        onOpenCustomAlarm={setHabitEditingAlarm}
                        onRequestDelete={setHabitPendingDelete}
                      />
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </section>
          </main>
        </div>

        <AuthModal />

        <CustomAlarmModal
          isOpen={Boolean(habitEditingAlarm)}
          title={
            habitEditingAlarm
              ? `Alarm for “${habitEditingAlarm.name}”`
              : 'Custom alarm'
          }
          accentColor={
            habitEditingAlarm
              ? getHabitColor(habitEditingAlarm.color).accent
              : '#426B55'
          }
          hasExistingReminder={Boolean(
            habitEditingAlarm?.reminder &&
              !habitEditingAlarm.reminder.dismissed,
          )}
          onSave={(reminder) => {
            if (habitEditingAlarm) {
              handleSetReminder(habitEditingAlarm.id, reminder);
            }
          }}
          onClear={() => {
            if (habitEditingAlarm) {
              handleSetReminder(habitEditingAlarm.id, null);
            }
          }}
          onClose={() => setHabitEditingAlarm(null)}
        />

        <DeleteConfirmModal
          habit={habitPendingDelete}
          onConfirm={handleConfirmDelete}
          onCancel={() => setHabitPendingDelete(null)}
        />

        {deletedRecord ? (
          <UndoBanner
            habitName={deletedRecord.habit.name}
            onUndo={handleUndoDelete}
            onDismiss={handleDismissUndo}
          />
        ) : (
          <AlarmAlert
            ringingHabits={ringingHabits}
            isMuted={isAlarmMuted}
            onToggleMute={() => setIsAlarmMuted((prev) => !prev)}
            onComplete={handleAlarmComplete}
            onSnooze={handleAlarmSnooze}
            onDismiss={handleAlarmDismiss}
          />
        )}
      </div>
    </MotionConfig>
  );
}
