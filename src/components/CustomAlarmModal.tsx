import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Bell, Clock, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { HabitReminder } from '../types/habit';
import { primeAlarmAudio } from '../utils/alarmAudio';
import {
  computeCustomCountdownMs,
  createClockTimeReminder,
  createCustomCountdownReminder,
  formatDelayPreview,
  type CustomAlarmUnit,
} from '../utils/reminder';

interface CustomAlarmModalProps {
  isOpen: boolean;
  title?: string;
  accentColor?: string;
  hasExistingReminder?: boolean;
  onSave: (reminder: HabitReminder) => void;
  onClear?: () => void;
  onClose: () => void;
}

type AlarmMode = 'countdown' | 'clock';

const QUICK_PICKS: Array<{ label: string; amount: number; unit: CustomAlarmUnit }> = [
  { label: '2m', amount: 2, unit: 'min' },
  { label: '5m', amount: 5, unit: 'min' },
  { label: '10m', amount: 10, unit: 'min' },
  { label: '15m', amount: 15, unit: 'min' },
  { label: '30m', amount: 30, unit: 'min' },
  { label: '1h', amount: 1, unit: 'hr' },
];

function getDefaultClockValue(): string {
  const next = new Date(Date.now() + 30 * 60_000);
  const hh = String(next.getHours()).padStart(2, '0');
  const mm = String(next.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function CustomAlarmModal({
  isOpen,
  title = 'Custom alarm',
  accentColor = '#426B55',
  hasExistingReminder = false,
  onSave,
  onClear,
  onClose,
}: CustomAlarmModalProps) {
  const [mode, setMode] = useState<AlarmMode>('countdown');
  const [amountInput, setAmountInput] = useState('10');
  const [unit, setUnit] = useState<CustomAlarmUnit>('min');
  const [useEarlyBuffer, setUseEarlyBuffer] = useState(true);
  const [clockValue, setClockValue] = useState(getDefaultClockValue);
  const [error, setError] = useState<string | null>(null);

  const amountRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setError(null);
    setClockValue(getDefaultClockValue());
    const focusTimer = window.setTimeout(() => {
      amountRef.current?.focus();
      amountRef.current?.select();
    }, 40);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const parsedAmount = Number.parseFloat(amountInput);

  const countdownPreview = useMemo(() => {
    const computed = computeCustomCountdownMs(
      parsedAmount,
      unit,
      useEarlyBuffer,
    );
    if (!computed) {
      return null;
    }

    const triggerLabel = formatDelayPreview(computed.triggerDelayMs);
    const fullLabel = formatDelayPreview(computed.durationMs);
    const leadSeconds = Math.round(
      (computed.durationMs - computed.triggerDelayMs) / 1000,
    );

    if (useEarlyBuffer && leadSeconds > 0) {
      return `Rings in ${triggerLabel} (${leadSeconds}s before ${fullLabel})`;
    }
    return `Rings in exactly ${fullLabel}`;
  }, [parsedAmount, unit, useEarlyBuffer]);

  const clockPreview = useMemo(() => {
    const parts = clockValue.split(':');
    if (parts.length !== 2) {
      return null;
    }
    const hh = Number.parseInt(parts[0], 10);
    const mm = Number.parseInt(parts[1], 10);
    const res = createClockTimeReminder(hh, mm, new Date());
    if (!res) {
      return null;
    }
    const timeLabel = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(res.reminder.triggerAt));

    return res.isTomorrow
      ? `Rings tomorrow at ${timeLabel}`
      : `Rings today at ${timeLabel}`;
  }, [clockValue]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    if (mode === 'countdown') {
      const reminder = createCustomCountdownReminder(
        parsedAmount,
        unit,
        useEarlyBuffer,
        new Date(),
      );
      if (!reminder) {
        setError('Enter a valid time between 3 seconds and 24 hours.');
        return;
      }
      primeAlarmAudio();
      onSave(reminder);
      onClose();
      return;
    }

    const parts = clockValue.split(':');
    if (parts.length !== 2) {
      setError('Choose a valid time.');
      return;
    }
    const hh = Number.parseInt(parts[0], 10);
    const mm = Number.parseInt(parts[1], 10);
    const result = createClockTimeReminder(hh, mm, new Date());
    if (!result) {
      setError('Choose a valid time.');
      return;
    }

    primeAlarmAudio();
    onSave(result.reminder);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="custom-alarm-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#242522]/35 px-4 backdrop-blur-[2px]"
        >
          <motion.div
            key="custom-alarm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="custom-alarm-title"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[410px] rounded-2xl border border-[#E6E2D8] bg-[#FFFEFC] p-5 shadow-xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <div
                  style={{
                    backgroundColor: '#E3EDE5',
                    color: '#2F503E',
                  }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="custom-alarm-title"
                    className="truncate text-base font-semibold text-[#242522]"
                  >
                    {title}
                  </h2>
                  <p className="text-xs text-[#5E5F57]">
                    Pick a countdown or an exact time
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close alarm picker"
                className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-[#77786F] transition-colors hover:bg-[#F7F5F0] hover:text-[#242522]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Mode segmented toggle */}
            <div
              className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-[#F2EFE8] p-1"
              role="tablist"
              aria-label="Alarm timing mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'countdown'}
                onClick={() => {
                  setMode('countdown');
                  setError(null);
                }}
                className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                  mode === 'countdown'
                    ? 'bg-[#FFFEFC] text-[#242522] shadow-xs'
                    : 'text-[#5E5F57] hover:text-[#242522]'
                }`}
              >
                Countdown
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'clock'}
                onClick={() => {
                  setMode('clock');
                  setError(null);
                }}
                className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                  mode === 'clock'
                    ? 'bg-[#FFFEFC] text-[#242522] shadow-xs'
                    : 'text-[#5E5F57] hover:text-[#242522]'
                }`}
              >
                Exact time
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {mode === 'countdown' ? (
                <div className="space-y-3">
                  <div className="flex items-stretch gap-2">
                    <label htmlFor="custom-alarm-amount" className="sr-only">
                      Duration amount
                    </label>
                    <input
                      ref={amountRef}
                      id="custom-alarm-amount"
                      type="number"
                      step="any"
                      min="0.1"
                      max="1440"
                      value={amountInput}
                      onChange={(e) => {
                        setAmountInput(e.target.value);
                        if (error) {
                          setError(null);
                        }
                      }}
                      className="min-h-[44px] w-full flex-1 rounded-xl border border-[#DDD8CD] bg-[#FFFEFC] px-3.5 py-2 text-base font-medium text-[#242522] tabular-nums focus:border-[#426B55] focus:outline-none"
                    />

                    <label htmlFor="custom-alarm-unit" className="sr-only">
                      Duration unit
                    </label>
                    <select
                      id="custom-alarm-unit"
                      value={unit}
                      onChange={(e) => {
                        setUnit(e.target.value as CustomAlarmUnit);
                        if (error) {
                          setError(null);
                        }
                      }}
                      className="min-h-[44px] shrink-0 rounded-xl border border-[#DDD8CD] bg-[#FFFEFC] px-3 py-2 text-sm font-medium text-[#242522] focus:border-[#426B55] focus:outline-none"
                    >
                      <option value="sec">seconds</option>
                      <option value="min">minutes</option>
                      <option value="hr">hours</option>
                    </select>
                  </div>

                  {/* Quick tap chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PICKS.map((pick) => {
                      const active =
                        unit === pick.unit && parsedAmount === pick.amount;
                      return (
                        <button
                          key={pick.label}
                          type="button"
                          onClick={() => {
                            setAmountInput(String(pick.amount));
                            setUnit(pick.unit);
                            setError(null);
                          }}
                          className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#426B55] bg-[#E3EDE5] text-[#2F503E]'
                              : 'border-[#E6E2D8] bg-[#F7F5F0] text-[#5E5F57] hover:text-[#242522]'
                          }`}
                        >
                          {pick.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Early heads-up toggle */}
                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#ECE8DE] bg-[#FAF8F4] px-3 py-2.5 text-xs">
                    <span className="text-[#242522]">
                      Ring slightly early (heads-up)
                    </span>
                    <input
                      type="checkbox"
                      checked={useEarlyBuffer}
                      onChange={(e) => setUseEarlyBuffer(e.target.checked)}
                      className="h-4 w-4 accent-[#426B55]"
                    />
                  </label>

                  {countdownPreview && (
                    <p className="flex items-center gap-1.5 text-xs font-medium text-[#426B55] tabular-nums">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{countdownPreview}</span>
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="custom-alarm-clock"
                      className="mb-1.5 block text-xs font-medium text-[#5E5F57]"
                    >
                      Alarm time
                    </label>
                    <input
                      id="custom-alarm-clock"
                      type="time"
                      value={clockValue}
                      onChange={(e) => {
                        setClockValue(e.target.value);
                        if (error) {
                          setError(null);
                        }
                      }}
                      className="min-h-[46px] w-full rounded-xl border border-[#DDD8CD] bg-[#FFFEFC] px-3.5 py-2 text-base font-medium text-[#242522] tabular-nums focus:border-[#426B55] focus:outline-none"
                    />
                  </div>

                  {clockPreview && (
                    <p className="flex items-center gap-1.5 text-xs font-medium text-[#426B55] tabular-nums">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{clockPreview}</span>
                    </p>
                  )}
                </div>
              )}

              {error && (
                <p role="alert" className="text-xs font-medium text-[#9C5336]">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {hasExistingReminder && onClear ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClear();
                      onClose();
                    }}
                    className="min-h-[42px] rounded-xl px-3 text-xs font-medium text-[#9C5336] transition-colors hover:bg-[#F6E8E2]/70"
                  >
                    Clear alarm
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[42px] rounded-xl border border-[#DDD8CD] bg-[#F7F5F0] px-4 text-sm font-medium text-[#242522] transition-colors hover:bg-[#ECE8DE]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    style={{ backgroundColor: accentColor }}
                    className="min-h-[42px] rounded-xl px-4 text-sm font-medium text-[#FFFEFC] transition-opacity hover:opacity-95"
                  >
                    Set alarm
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
