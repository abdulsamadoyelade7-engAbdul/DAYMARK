import { useEffect, useState, type FormEvent } from 'react';
import { Mail, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';

type EmailMode = 'password-signin' | 'password-signup' | 'email-link';

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function AuthModal() {
  const {
    authModalOpen,
    closeAuthModal,
    isSigningIn,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithEmailPassword,
    signUpWithEmailPassword,
    sendPasswordReset,
    sendMagicEmailLink,
  } = useAuth();

  const [emailMode, setEmailMode] = useState<EmailMode>('password-signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!authModalOpen) {
      return;
    }

    setLocalError(null);
    setNotice(null);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [authModalOpen, closeAuthModal]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    setNotice(null);
    clearAuthError();

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setLocalError('Please enter your email address.');
      return;
    }

    if (emailMode === 'email-link') {
      const result = await sendMagicEmailLink(trimmedEmail);
      if (result.ok) {
        if (result.message) {
          setNotice(result.message);
        }
      } else if (result.message) {
        setLocalError(result.message);
      }
      return;
    }

    if (!password) {
      setLocalError('Please enter your password.');
      return;
    }

    if (emailMode === 'password-signup') {
      const result = await signUpWithEmailPassword(trimmedEmail, password);
      if (!result.ok && result.message) {
        setLocalError(result.message);
      }
      return;
    }

    const result = await signInWithEmailPassword(trimmedEmail, password);
    if (!result.ok && result.message) {
      setLocalError(result.message);
    }
  };

  const handleResetPassword = async () => {
    setLocalError(null);
    setNotice(null);
    const result = await sendPasswordReset(email);
    if (result.ok && result.message) {
      setNotice(result.message);
    } else if (!result.ok && result.message) {
      setLocalError(result.message);
    }
  };

  const displayedError = localError || authError;

  return (
    <AnimatePresence>
      {authModalOpen && (
        <motion.div
          key="auth-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={closeAuthModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#242522]/35 px-4 backdrop-blur-[2px]"
        >
          <motion.div
            key="auth-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[410px] rounded-2xl border border-[#E6E2D8] bg-[#FFFEFC] p-5 shadow-xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="auth-modal-title"
                  className="font-serif text-xl font-semibold text-[#242522]"
                >
                  Sync Daymark
                </h2>
                <p className="mt-0.5 text-xs text-[#5E5F57]">
                  Sign in to keep your habits and alarms synced across devices.
                </p>
              </div>
              <button
                type="button"
                onClick={closeAuthModal}
                aria-label="Close sign-in dialog"
                className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-[#77786F] transition-colors hover:bg-[#F7F5F0] hover:text-[#242522]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Google sign-in button */}
            <div className="mt-5">
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => {
                  setLocalError(null);
                  setNotice(null);
                  void signInWithGoogle();
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#DDD8CD] bg-[#FFFEFC] px-4 text-sm font-medium text-[#242522] transition-colors hover:bg-[#F7F5F0] disabled:opacity-60"
              >
                <GoogleMark />
                <span>Continue with Google</span>
              </button>
            </div>

            {/* Divider */}
            <div className="my-4 flex items-center gap-3 text-xs text-[#77786F]">
              <span className="h-px flex-1 bg-[#ECE8DE]" />
              <span>or with email</span>
              <span className="h-px flex-1 bg-[#ECE8DE]" />
            </div>

            {/* Email mode selector */}
            <div
              className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-[#F2EFE8] p-1"
              role="tablist"
              aria-label="Email sign-in method"
            >
              <button
                type="button"
                role="tab"
                aria-selected={emailMode !== 'email-link'}
                onClick={() => {
                  setEmailMode('password-signin');
                  setLocalError(null);
                  setNotice(null);
                }}
                className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors ${
                  emailMode !== 'email-link'
                    ? 'bg-[#FFFEFC] text-[#242522] shadow-xs'
                    : 'text-[#5E5F57] hover:text-[#242522]'
                }`}
              >
                Password
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={emailMode === 'email-link'}
                onClick={() => {
                  setEmailMode('email-link');
                  setLocalError(null);
                  setNotice(null);
                }}
                className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors ${
                  emailMode === 'email-link'
                    ? 'bg-[#FFFEFC] text-[#242522] shadow-xs'
                    : 'text-[#5E5F57] hover:text-[#242522]'
                }`}
              >
                Email link
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-3">
              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1 block text-xs font-medium text-[#5E5F57]"
                >
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="min-h-[44px] w-full rounded-xl border border-[#DDD8CD] bg-[#FFFEFC] px-3.5 py-2 text-sm text-[#242522] placeholder:text-[#77786F] focus:border-[#426B55] focus:outline-none"
                />
              </div>

              {emailMode !== 'email-link' && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="text-xs font-medium text-[#5E5F57]"
                    >
                      Password
                    </label>
                    {emailMode === 'password-signin' && (
                      <button
                        type="button"
                        onClick={() => void handleResetPassword()}
                        className="text-xs font-medium text-[#426B55] hover:underline"
                      >
                        Forgot?
                      </button>
                    )}
                  </div>
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={
                      emailMode === 'password-signup'
                        ? 'new-password'
                        : 'current-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="min-h-[44px] w-full rounded-xl border border-[#DDD8CD] bg-[#FFFEFC] px-3.5 py-2 text-sm text-[#242522] placeholder:text-[#77786F] focus:border-[#426B55] focus:outline-none"
                  />
                </div>
              )}

              {displayedError && (
                <p role="alert" className="text-xs font-medium text-[#9C5336]">
                  {displayedError}
                </p>
              )}

              {notice && (
                <p
                  role="status"
                  className="rounded-xl border border-[#C7DACB] bg-[#F4F9F5] px-3 py-2 text-xs font-medium text-[#2F503E]"
                >
                  {notice}
                </p>
              )}

              <button
                type="submit"
                disabled={isSigningIn}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#426B55] px-4 text-sm font-medium text-[#FFFEFC] transition-colors hover:bg-[#355845] disabled:opacity-60"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isSigningIn
                    ? 'Please wait…'
                    : emailMode === 'email-link'
                      ? 'Send sign-in link'
                      : emailMode === 'password-signup'
                        ? 'Create account'
                        : 'Sign in'}
                </span>
              </button>

              {emailMode !== 'email-link' && (
                <p className="text-center text-xs text-[#5E5F57]">
                  {emailMode === 'password-signin' ? (
                    <>
                      New to Daymark?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setEmailMode('password-signup');
                          setLocalError(null);
                          setNotice(null);
                        }}
                        className="font-medium text-[#426B55] hover:underline"
                      >
                        Create an account
                      </button>
                    </>
                  ) : (
                    <>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setEmailMode('password-signin');
                          setLocalError(null);
                          setNotice(null);
                        }}
                        className="font-medium text-[#426B55] hover:underline"
                      >
                        Sign in
                      </button>
                    </>
                  )}
                </p>
              )}
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
