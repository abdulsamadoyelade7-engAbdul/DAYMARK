import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Habit } from '../types/habit';
import { DateCalendarPopover } from './DateCalendarPopover';
import { SyncControl } from './SyncControl';

interface HeaderProps {
  formattedDate: string;
  selectedDateKey: string;
  todayKey: string;
  habits: Habit[];
  onSelectDate: (dateKey: string) => void;
  user: User | null;
  emailVerified: boolean;
  authReady: boolean;
  isSigningIn: boolean;
  syncError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Header({
  formattedDate,
  selectedDateKey,
  todayKey,
  habits,
  onSelectDate,
  user,
  emailVerified,
  authReady,
  isSigningIn,
  syncError,
  onSignIn,
  onSignOut,
}: HeaderProps) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!calendarOpen) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setCalendarOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCalendarOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [calendarOpen]);

  const isViewingPastDate = selectedDateKey !== todayKey;

  return (
    <header className="sticky top-0 z-20 border-b border-[#E6E2D8]/90 bg-[#F7F5F0]/88 backdrop-blur-md">
      <div className="mx-auto flex max-w-[720px] items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <motion.span
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="font-serif text-[22px] font-semibold tracking-[-0.02em] leading-none text-[#242522] whitespace-nowrap shrink-0"
        >
          Daymark
        </motion.span>

        <div className="flex items-center gap-2 shrink-0">
          <div ref={containerRef} className="relative shrink-0">
            <motion.button
              type="button"
              onClick={() => setCalendarOpen((prev) => !prev)}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.15 }}
              aria-haspopup="dialog"
              aria-expanded={calendarOpen}
              aria-label={`Open calendar, selected date ${formattedDate}`}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 sm:gap-2 sm:px-3 ${
                calendarOpen
                  ? 'border-[#426B55] bg-[#FFFEFC] text-[#242522]'
                  : isViewingPastDate
                    ? 'border-[#C77A5A]/60 bg-[#FBF5F2] text-[#8C492E] hover:bg-[#F6E8E2]'
                    : 'border-transparent text-[#5E5F57] hover:bg-[#ECE8DE]/75 hover:text-[#242522]'
              }`}
            >
              <CalendarDays
                className={`h-4 w-4 ${
                  isViewingPastDate ? 'text-[#C77A5A]' : 'text-[#77786F]'
                }`}
                aria-hidden="true"
              />

              <AnimatePresence mode="wait" initial={false}>
                <motion.time
                  key={selectedDateKey}
                  dateTime={selectedDateKey}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                >
                  {formattedDate}
                </motion.time>
              </AnimatePresence>

              <motion.span
                animate={{ rotate: calendarOpen ? 180 : 0 }}
                transition={{ duration: 0.18 }}
                className="flex items-center"
              >
                <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
              </motion.span>
            </motion.button>

            <DateCalendarPopover
              isOpen={calendarOpen}
              selectedDateKey={selectedDateKey}
              todayKey={todayKey}
              habits={habits}
              onSelectDate={onSelectDate}
              onClose={() => setCalendarOpen(false)}
            />
          </div>

          <SyncControl
            user={user}
            emailVerified={emailVerified}
            authReady={authReady}
            isSigningIn={isSigningIn}
            syncError={syncError}
            onSignIn={onSignIn}
            onSignOut={onSignOut}
          />
        </div>
      </div>
    </header>
  );
}
