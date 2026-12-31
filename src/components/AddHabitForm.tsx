import { useMemo, useState, type FormEvent } from 'react';
import { Bell, BellOff, Check, Plus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { HabitColorId, HabitReminder } from '../types/habit';
import {
  getNotificationPermission,
  primeAlarmAudio,
  requestNotificationPermission,
} from '../utils/alarmAudio';
import { HABIT_COLORS } from '../utils/colors';
import { createReminderFromTiming, parseHabitTiming } from '../utils/reminder';
import { CustomAlarmModal } from './CustomAlarmModal';

interface AddHabitFormProps {
  existingNames: string[];
  onAddHabit: (
    name: string,
    color: HabitColorId,
    reminder?: HabitReminder | null,
  ) => void;
}

export function AddHabitForm({ existingNames, onAddHabit }: AddHabitFormProps) {
  const [value, setValue] = useState('');
  const [selectedColor, setSelectedColor] = useState<HabitColorId>('sage');
  const [alarmEnabled, setAlarmEnabled] = useState(true);
  const [customReminder, setCustomReminder] = useState<HabitReminder | null>(
    null,
  );
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState(() =>
    getNotificationPermission(),
  );

  const activeTheme =
    HABIT_COLORS.find((c) => c.id === selectedColor) ?? HABIT_COLORS[0];

  const detectedTiming = useMemo(() => parseHabitTiming(value), [value]);

  const handleEnableNotifications = async () => {
    const result = await requestNotificationPermission();
    setNotifPermission(result);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = value.trim();

    if (!trimmed) {
      setError('Enter a habit name to add it to today.');
      return;
    }

    const isDuplicate = existingNames.some(
      (name) => name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (isDuplicate) {
      setError(`“${trimmed}” is already in your habit list.`);
      return;
    }

    let reminder: HabitReminder | null = null;
    if (customReminder) {
      // Shift relative custom reminder start from submit time if it was a countdown
      const origMs =
        new Date(customReminder.targetAt).getTime() -
        new Date(customReminder.triggerAt).getTime();
      const nowMs = Date.now();
      const triggerTime = new Date(customReminder.triggerAt).getTime();
      if (triggerTime > nowMs + 1000) {
        reminder = customReminder;
      } else {
        reminder = {
          ...customReminder,
          triggerAt: new Date(nowMs + 5000).toISOString(),
          targetAt: new Date(nowMs + 5000 + Math.max(0, origMs)).toISOString(),
        };
      }
      primeAlarmAudio();
    } else if (alarmEnabled) {
      const freshTiming = parseHabitTiming(trimmed, new Date());
      if (freshTiming) {
        reminder = createReminderFromTiming(freshTiming, new Date());
        primeAlarmAudio();
      }
    }

    onAddHabit(trimmed, selectedColor, reminder);
    setValue('');
    setAlarmEnabled(true);
    setCustomReminder(null);
    setError(null);
  };

  const showPreview = Boolean(customReminder || detectedTiming);

  return (
    <>
      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
          <label htmlFor="new-habit-input" className="sr-only">
            New habit name
          </label>
          <input
            id="new-habit-input"
            type="text"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) {
                setError(null);
              }
            }}
            placeholder="Add a habit (try: Drink water in 10 mins)"
            maxLength={80}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={error ? 'add-habit-error' : undefined}
            className="min-h-[46px] w-full flex-1 rounded-xl border border-[#DDD8CD] bg-[#FFFEFC] px-4 py-2.5 text-base text-[#242522] placeholder:text-[#77786F] transition-colors focus:border-[#426B55] focus:outline-none"
          />
          <motion.button
            type="submit"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.14 }}
            style={{ backgroundColor: activeTheme.accent }}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium text-[#FFFEFC] shadow-xs transition-opacity hover:opacity-95 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add habit</span>
          </motion.button>
        </div>

        {/* Live detected or custom alarm preview */}
        <AnimatePresence initial={false}>
          {showPreview && (
            <motion.div
              key="timing-preview"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6E2D8] bg-[#FFFEFC] px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2 text-[#242522]">
                {customReminder ? (
                  <Bell
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: activeTheme.accent }}
                    aria-hidden="true"
                  />
                ) : alarmEnabled ? (
                  <Bell
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: activeTheme.accent }}
                    aria-hidden="true"
                  />
                ) : (
                  <BellOff
                    className="h-3.5 w-3.5 shrink-0 text-[#77786F]"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {customReminder ? (
                    <>
                      Custom alarm:{' '}
                      <strong className="font-semibold tabular-nums">
                        {customReminder.label}
                      </strong>
                    </>
                  ) : alarmEnabled && detectedTiming ? (
                    detectedTiming.kind === 'countdown' ? (
                      <>
                        Alarm set for{' '}
                        <strong className="font-semibold tabular-nums">
                          {detectedTiming.earlyDelayLabel}
                        </strong>{' '}
                        <span className="text-[#5E5F57]">
                          (just before {detectedTiming.label.replace(/^in\s+/, '')})
                        </span>
                      </>
                    ) : (
                      <>
                        Alarm set for{' '}
                        <strong className="font-semibold tabular-nums">
                          {detectedTiming.earlyDelayLabel}
                        </strong>
                      </>
                    )
                  ) : (
                    <span className="text-[#5E5F57]">
                      Alarm off — adding as a regular habit
                    </span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-3">
                {(customReminder || alarmEnabled) &&
                  notifPermission === 'default' && (
                    <button
                      type="button"
                      onClick={() => {
                        void handleEnableNotifications();
                      }}
                      className="font-medium text-[#426B55] hover:underline whitespace-nowrap"
                    >
                      Enable alerts
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => setCustomModalOpen(true)}
                  className="font-medium text-[#242522] underline-offset-2 hover:underline whitespace-nowrap"
                >
                  Customize
                </button>

                {customReminder ? (
                  <button
                    type="button"
                    onClick={() => setCustomReminder(null)}
                    aria-label="Remove custom alarm"
                    className="inline-flex items-center gap-0.5 font-medium text-[#5E5F57] transition-colors hover:text-[#9C5336] whitespace-nowrap"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAlarmEnabled((prev) => !prev)}
                    className="font-medium text-[#5E5F57] transition-colors hover:text-[#242522] whitespace-nowrap"
                  >
                    {alarmEnabled ? 'No alarm' : 'Turn alarm on'}
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tactile 6-color ink selector + custom alarm trigger */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex items-center gap-1.5"
            role="group"
            aria-label="Choose habit color"
          >
            <span className="mr-1 text-xs font-medium text-[#5E5F57]">
              Color:
            </span>
            {HABIT_COLORS.map((theme) => {
              const isSelected = theme.id === selectedColor;
              return (
                <motion.button
                  key={theme.id}
                  type="button"
                  onClick={() => setSelectedColor(theme.id)}
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ duration: 0.14 }}
                  aria-label={`${theme.label} color`}
                  aria-pressed={isSelected}
                  title={theme.label}
                  className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full transition-colors hover:bg-[#ECE8DE]/70"
                >
                  <span
                    style={{
                      backgroundColor: theme.accent,
                      boxShadow: isSelected
                        ? `0 0 0 2px #F7F5F0, 0 0 0 4px ${theme.accent}`
                        : 'none',
                    }}
                    className="flex h-5 w-5 items-center justify-center rounded-full text-[#FFFEFC] transition-shadow duration-150"
                  >
                    {isSelected && (
                      <motion.span
                        initial={{ scale: 0.4, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.15 }}
                      >
                        <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                      </motion.span>
                    )}
                  </span>
                </motion.button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-[#77786F] sm:inline">
              {activeTheme.label}
            </span>

            {!showPreview && (
              <button
                type="button"
                onClick={() => setCustomModalOpen(true)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E6E2D8] bg-[#FFFEFC] px-2.5 py-1 text-xs font-medium text-[#5E5F57] transition-colors hover:border-[#426B55] hover:text-[#242522] whitespace-nowrap"
              >
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Set alarm</span>
              </button>
            )}
          </div>
        </div>

        {error && (
          <motion.p
            id="add-habit-error"
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            className="text-sm font-medium text-[#9C5336]"
          >
            {error}
          </motion.p>
        )}
      </form>

      <CustomAlarmModal
        isOpen={customModalOpen}
        title="Alarm for new habit"
        accentColor={activeTheme.accent}
        hasExistingReminder={Boolean(customReminder)}
        onSave={(reminder) => {
          setCustomReminder(reminder);
          setAlarmEnabled(true);
        }}
        onClear={() => setCustomReminder(null)}
        onClose={() => setCustomModalOpen(false)}
      />
    </>
  );
}
