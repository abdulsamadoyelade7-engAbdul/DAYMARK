import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bell, Check, MoreHorizontal, Pencil, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { DaySlot, Habit, HabitColorId, HabitReminder } from '../types/habit';
import { primeAlarmAudio } from '../utils/alarmAudio';
import { getHabitColor, HABIT_COLORS } from '../utils/colors';
import { getCurrentStreak } from '../utils/dates';
import {
  createCountdownReminder,
  formatRemainingCountdown,
} from '../utils/reminder';
import { SevenDayStrip } from './SevenDayStrip';

interface HabitRowProps {
  habit: Habit;
  activeDateKey: string;
  activeDateLabel: string;
  sevenDays: DaySlot[];
  existingNames: string[];
  nowMs: number;
  onToggleDate: (habitId: string, dateKey: string) => void;
  onChangeColor: (habitId: string, color: HabitColorId) => void;
  onRenameHabit: (habitId: string, newName: string) => void;
  onSetReminder: (habitId: string, reminder: HabitReminder | null) => void;
  onOpenCustomAlarm: (habit: Habit) => void;
  onRequestDelete: (habit: Habit) => void;
}

const BURST_ANGLES = [0, 60, 120, 180, 240, 300];
const REMINDER_PRESETS = [
  { label: '5m', minutes: 5 },
  { label: '10m', minutes: 10 },
  { label: '30m', minutes: 30 },
  { label: '1h', minutes: 60 },
];

export function HabitRow({
  habit,
  activeDateKey,
  activeDateLabel,
  sevenDays,
  existingNames,
  nowMs,
  onToggleDate,
  onChangeColor,
  onRenameHabit,
  onSetReminder,
  onOpenCustomAlarm,
  onRequestDelete,
}: HabitRowProps) {
  const theme = getHabitColor(habit.color);
  const isCompletedForActiveDate = Boolean(habit.completedDates[activeDateKey]);
  const streak = getCurrentStreak(habit.completedDates, activeDateKey);

  const hasActiveReminder = Boolean(
    habit.reminder && !habit.reminder.dismissed,
  );
  const isAlarmRinging =
    hasActiveReminder &&
    new Date(habit.reminder!.triggerAt).getTime() <= nowMs;

  const [menuOpen, setMenuOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(habit.name);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [burstCount, setBurstCount] = useState(0);

  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const editInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (isEditing) {
      editInputRef.current?.focus();
      editInputRef.current?.select();
    }
  }, [isEditing]);

  const handleToggleActiveDayClick = () => {
    if (!isCompletedForActiveDate) {
      setBurstCount((prev) => prev + 1);
    }
    onToggleDate(habit.id, activeDateKey);
  };

  const handleStartRename = () => {
    setMenuOpen(false);
    setDraftName(habit.name);
    setRenameError(null);
    setIsEditing(true);
  };

  const handleSaveRename = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = draftName.trim();

    if (!trimmed) {
      setRenameError('Name cannot be blank.');
      return;
    }

    const isDuplicate = existingNames.some(
      (name) =>
        name.toLowerCase() !== habit.name.toLowerCase() &&
        name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (isDuplicate) {
      setRenameError('That habit name already exists.');
      return;
    }

    onRenameHabit(habit.id, trimmed);
    setIsEditing(false);
    setRenameError(null);
  };

  const handleCancelRename = () => {
    setIsEditing(false);
    setDraftName(habit.name);
    setRenameError(null);
  };

  const handleSetPreset = (minutes: number) => {
    primeAlarmAudio();
    onSetReminder(habit.id, createCountdownReminder(minutes, new Date()));
    setMenuOpen(false);
  };

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.98 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      style={{
        backgroundColor: isCompletedForActiveDate ? theme.cardDoneBg : '#FFFEFC',
        borderColor: isAlarmRinging
          ? theme.accent
          : isCompletedForActiveDate
            ? theme.softBorder
            : '#E6E2D8',
      }}
      className={`relative rounded-xl border transition-colors duration-200 hover:shadow-[0_4px_16px_rgba(36,37,34,0.04)] ${
        menuOpen ? 'z-30' : 'z-0'
      }`}
    >
      <div className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-3.5">
        {/* Left side: Active day toggle + Habit title + metadata */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="relative shrink-0">
            <motion.button
              type="button"
              onClick={handleToggleActiveDayClick}
              whileTap={{ scale: 0.88 }}
              animate={
                isCompletedForActiveDate ? { scale: [1, 1.08, 1] } : { scale: 1 }
              }
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              aria-pressed={isCompletedForActiveDate}
              aria-label={
                isCompletedForActiveDate
                  ? `Mark “${habit.name}” incomplete for ${activeDateLabel}`
                  : `Mark “${habit.name}” complete for ${activeDateLabel}`
              }
              className="relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors hover:bg-[#EFECE3]/60"
            >
              <span
                style={
                  isCompletedForActiveDate
                    ? {
                        backgroundColor: theme.accent,
                        borderColor: theme.accent,
                        color: '#FFFEFC',
                      }
                    : {
                        backgroundColor: '#FFFEFC',
                        borderColor: '#C6C1B5',
                        color: 'transparent',
                      }
                }
                className="flex h-7 w-7 items-center justify-center rounded-lg border-2 transition-colors duration-150"
              >
                <AnimatePresence initial={false}>
                  {isCompletedForActiveDate && (
                    <svg
                      viewBox="0 0 16 16"
                      className="h-4 w-4 fill-none stroke-current stroke-[2.5]"
                      aria-hidden="true"
                    >
                      <motion.path
                        d="M3.5 8.5L6.5 11.5L12.5 4.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        exit={{ pathLength: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </svg>
                  )}
                </AnimatePresence>
              </span>
            </motion.button>

            {/* Subtle ink-spark burst when checking off */}
            <AnimatePresence>
              {burstCount > 0 && isCompletedForActiveDate && (
                <div
                  key={burstCount}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  {BURST_ANGLES.map((angle) => {
                    const rad = (angle * Math.PI) / 180;
                    const x = Math.cos(rad) * 20;
                    const y = Math.sin(rad) * 20;
                    return (
                      <motion.span
                        key={angle}
                        initial={{ x: 0, y: 0, scale: 1, opacity: 0.9 }}
                        animate={{ x, y, scale: 0.2, opacity: 0 }}
                        transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
                        style={{ backgroundColor: theme.accent }}
                        className="absolute h-1.5 w-1.5 rounded-full"
                      />
                    );
                  })}
                </div>
              )}
            </AnimatePresence>
          </div>

          <div className="min-w-0 flex-1">
            {isEditing ? (
              <form onSubmit={handleSaveRename} className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <label htmlFor={`rename-${habit.id}`} className="sr-only">
                    Edit habit name
                  </label>
                  <input
                    id={`rename-${habit.id}`}
                    ref={editInputRef}
                    type="text"
                    value={draftName}
                    maxLength={80}
                    onChange={(e) => {
                      setDraftName(e.target.value);
                      if (renameError) {
                        setRenameError(null);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        handleCancelRename();
                      }
                    }}
                    className="min-h-[38px] w-full rounded-lg border border-[#C6C1B5] bg-[#FFFEFC] px-2.5 py-1 text-sm font-medium text-[#242522] focus:border-[#426B55] focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Save habit name"
                    className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg bg-[#426B55] text-[#FFFEFC] hover:bg-[#355845]"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelRename}
                    aria-label="Cancel rename"
                    className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg border border-[#DDD8CD] bg-[#F7F5F0] text-[#5E5F57] hover:text-[#242522]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                {renameError && (
                  <p className="text-xs font-medium text-[#9C5336]">
                    {renameError}
                  </p>
                )}
              </form>
            ) : (
              <div>
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: theme.accent }}
                    className="h-2 w-2 shrink-0 rounded-full"
                  />
                  <p
                    style={{
                      color: isCompletedForActiveDate ? theme.inkText : '#242522',
                    }}
                    className="break-words text-base font-medium leading-snug transition-colors duration-150"
                  >
                    {habit.name}
                  </p>
                </div>

                {(streak >= 2 || hasActiveReminder) && (
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 pl-4 text-xs font-medium tabular-nums">
                    {streak >= 2 && (
                      <span style={{ color: theme.inkText }}>
                        {streak}-day streak
                      </span>
                    )}

                    {streak >= 2 && hasActiveReminder && (
                      <span aria-hidden="true" className="text-[#C6C1B5]">
                        ·
                      </span>
                    )}

                    {hasActiveReminder && habit.reminder && (
                      <span
                        className="inline-flex items-center gap-0.5"
                        style={{
                          color: isAlarmRinging ? '#9C5336' : theme.inkText,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => onOpenCustomAlarm(habit)}
                          title="Edit alarm time"
                          className="inline-flex items-center gap-1 rounded px-1 py-0.5 transition-colors hover:bg-[#ECE8DE]/70"
                        >
                          <Bell className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>
                            {formatRemainingCountdown(
                              habit.reminder.triggerAt,
                              nowMs,
                            )}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetReminder(habit.id, null)}
                          aria-label={`Cancel alarm for ${habit.name}`}
                          className="rounded p-0.5 text-[#77786F] transition-colors hover:bg-[#ECE8DE] hover:text-[#242522]"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right side: 7-day interactive strip + Protected options menu */}
        <div className="flex items-center justify-between gap-1.5 pl-[50px] sm:shrink-0 sm:pl-0">
          <SevenDayStrip
            days={sevenDays}
            activeDateKey={activeDateKey}
            completedDates={habit.completedDates}
            theme={theme}
            habitName={habit.name}
            onToggleDate={(dateKey) => onToggleDate(habit.id, dateKey)}
          />

          <div ref={menuContainerRef} className="relative shrink-0">
            <motion.button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              whileTap={{ scale: 0.92 }}
              transition={{ duration: 0.12 }}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={`Options for ${habit.name}`}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#77786F] transition-colors hover:bg-[#EFECE3] hover:text-[#242522]"
            >
              <MoreHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
            </motion.button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -4 }}
                  transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute right-0 top-12 z-40 w-60 origin-top-right rounded-xl border border-[#E6E2D8] bg-[#FFFEFC] p-2 shadow-lg"
                >
                  <div className="px-2 py-1.5">
                    <p className="mb-2 text-xs font-medium text-[#5E5F57]">
                      Habit color
                    </p>
                    <div className="flex items-center justify-between gap-1">
                      {HABIT_COLORS.map((colorOption) => {
                        const isSelected = colorOption.id === theme.id;
                        return (
                          <button
                            key={colorOption.id}
                            type="button"
                            onClick={() => {
                              onChangeColor(habit.id, colorOption.id);
                            }}
                            aria-label={`Set color to ${colorOption.label}`}
                            title={colorOption.label}
                            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F7F5F0]"
                          >
                            <span
                              style={{
                                backgroundColor: colorOption.accent,
                                boxShadow: isSelected
                                  ? `0 0 0 2px #FFFEFC, 0 0 0 3.5px ${colorOption.accent}`
                                  : 'none',
                              }}
                              className="flex h-5 w-5 items-center justify-center rounded-full text-[#FFFEFC]"
                            >
                              {isSelected && (
                                <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="my-1.5 border-t border-[#ECE8DE]" />

                  <div className="px-2 py-1.5">
                    <div className="mb-1.5 flex items-center justify-between">
                      <p className="text-xs font-medium text-[#5E5F57]">
                        Quick alarm
                      </p>
                      {hasActiveReminder && (
                        <button
                          type="button"
                          onClick={() => {
                            onSetReminder(habit.id, null);
                            setMenuOpen(false);
                          }}
                          className="text-[11px] font-medium text-[#9C5336] hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {REMINDER_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => handleSetPreset(preset.minutes)}
                          className="min-h-[34px] rounded-lg border border-[#E6E2D8] bg-[#F7F5F0] text-xs font-medium text-[#242522] transition-colors hover:border-[#426B55] hover:bg-[#E3EDE5]/60"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenCustomAlarm(habit);
                      }}
                      className="mt-1.5 flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#DDD8CD] bg-[#FFFEFC] text-xs font-medium text-[#242522] transition-colors hover:border-[#426B55] hover:bg-[#F4F9F5]"
                    >
                      <Bell className="h-3 w-3 text-[#426B55]" aria-hidden="true" />
                      <span>Custom time…</span>
                    </button>
                  </div>

                  <div className="my-1.5 border-t border-[#ECE8DE]" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleStartRename}
                    className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-[#242522] transition-colors hover:bg-[#F7F5F0]"
                  >
                    <Pencil className="h-4 w-4 text-[#5E5F57]" aria-hidden="true" />
                    <span>Rename habit</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onRequestDelete(habit);
                    }}
                    className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-[#9C5336] transition-colors hover:bg-[#F6E8E2]/70"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Delete habit…</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.li>
  );
}
