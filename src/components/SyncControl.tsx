import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Cloud, CloudOff, LogOut } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface SyncControlProps {
  user: User | null;
  emailVerified: boolean;
  authReady: boolean;
  isSigningIn: boolean;
  syncError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

function getUserInitials(user: User): string {
  const source = user.displayName || user.email || 'D';
  const parts = source.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 1).toUpperCase();
}

export function SyncControl({
  user,
  emailVerified,
  authReady,
  isSigningIn,
  syncError,
  onSignIn,
  onSignOut,
}: SyncControlProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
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

  if (!authReady) {
    return <div className="h-9 w-9 shrink-0" aria-hidden="true" />;
  }

  if (!user) {
    return (
      <motion.button
        type="button"
        onClick={onSignIn}
        disabled={isSigningIn}
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.96 }}
        transition={{ duration: 0.14 }}
        className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[#DDD8CD] bg-[#FFFEFC] px-3 py-1.5 text-xs font-medium text-[#242522] transition-colors hover:border-[#426B55] hover:bg-[#F4F9F5] disabled:opacity-60 whitespace-nowrap"
      >
        <Cloud className="h-3.5 w-3.5 text-[#426B55]" aria-hidden="true" />
        <span>{isSigningIn ? 'Signing in…' : 'Sign in'}</span>
      </motion.button>
    );
  }

  const initials = getUserInitials(user);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <motion.button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.95 }}
        transition={{ duration: 0.14 }}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`Account menu for ${user.displayName || user.email || 'signed-in user'}`}
        className={`flex h-9 w-9 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
          menuOpen
            ? 'border-[#426B55] bg-[#426B55] text-[#FFFEFC]'
            : 'border-[#C7DACB] bg-[#E3EDE5] text-[#2F503E] hover:border-[#426B55]'
        }`}
      >
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full rounded-full object-cover"
          />
        ) : (
          <span>{initials}</span>
        )}
      </motion.button>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, scale: 0.96, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 top-[calc(100%+8px)] z-50 w-60 origin-top-right rounded-2xl border border-[#E6E2D8] bg-[#FFFEFC] p-3 shadow-[0_12px_32px_rgba(36,37,34,0.1)]"
          >
            <div className="px-1.5 pb-2.5">
              <p className="truncate text-sm font-semibold text-[#242522]">
                {user.displayName || 'Daymark account'}
              </p>
              {user.email && (
                <p className="mt-0.5 truncate text-xs text-[#5E5F57]">
                  {user.email}
                </p>
              )}

              <div className="mt-2.5 flex items-center gap-1.5 text-xs text-[#5E5F57]">
                {!emailVerified ? (
                  <>
                    <CloudOff className="h-3.5 w-3.5 text-[#9C5336]" aria-hidden="true" />
                    <span className="text-[#9C5336]">Verify email to sync</span>
                  </>
                ) : syncError ? (
                  <>
                    <CloudOff className="h-3.5 w-3.5 text-[#9C5336]" aria-hidden="true" />
                    <span className="text-[#9C5336]">Sync interrupted</span>
                  </>
                ) : (
                  <>
                    <Cloud className="h-3.5 w-3.5 text-[#426B55]" aria-hidden="true" />
                    <span>Cloud sync active</span>
                  </>
                )}
              </div>
            </div>

            <div className="border-t border-[#ECE8DE] pt-2">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onSignOut();
                }}
                className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm font-medium text-[#242522] transition-colors hover:bg-[#F7F5F0]"
              >
                <LogOut className="h-4 w-4 text-[#5E5F57]" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
