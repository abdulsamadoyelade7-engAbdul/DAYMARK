import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';

const EMAIL_LINK_STORAGE_KEY = 'daymark.emailForSignIn';

interface AuthActionResult {
  ok: boolean;
  message?: string;
}

interface AuthContextValue {
  user: User | null;
  emailVerified: boolean;
  authReady: boolean;
  isSigningIn: boolean;
  authError: string | null;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  signInWithGoogle: () => Promise<AuthActionResult>;
  signInWithEmailPassword: (
    email: string,
    password: string,
  ) => Promise<AuthActionResult>;
  signUpWithEmailPassword: (
    email: string,
    password: string,
  ) => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<AuthActionResult>;
  sendMagicEmailLink: (email: string) => Promise<AuthActionResult>;
  resendVerificationEmail: () => Promise<AuthActionResult>;
  refreshUserVerification: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getAuthErrorCode(error: unknown): string {
  if (typeof error === 'object' && error && 'code' in error) {
    return String((error as { code: unknown }).code);
  }
  return '';
}

function mapAuthError(error: unknown, fallback: string): string {
  const code = getAuthErrorCode(error);

  switch (code) {
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow pop-ups and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain isn’t authorized in Firebase yet. Add it under Authentication → Settings → Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method isn’t enabled in your Firebase project yet. Enable it under Authentication → Sign-in method.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email. Try signing in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return 'That sign-in link has expired or was already used. Request a new link.';
    default:
      return fallback;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setEmailVerified(Boolean(nextUser?.emailVerified));
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Complete passwordless email-link sign-in if the user arrived from a sign-in email
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    if (!isSignInWithEmailLink(auth, window.location.href)) {
      return;
    }

    const completeLinkSignIn = async () => {
      let email: string | null = null;
      try {
        email = window.localStorage.getItem(EMAIL_LINK_STORAGE_KEY);
      } catch {
        email = null;
      }

      if (!email) {
        setAuthModalOpen(true);
        setAuthError(
          'Enter your email address in the Email link tab to finish signing in.',
        );
        return;
      }

      setIsSigningIn(true);
      try {
        await signInWithEmailLink(auth, email, window.location.href);
        try {
          window.localStorage.removeItem(EMAIL_LINK_STORAGE_KEY);
        } catch {
          // Ignore storage cleanup errors
        }
        window.history.replaceState(null, '', window.location.pathname);
        setAuthError(null);
      } catch (error) {
        setAuthError(
          mapAuthError(error, 'Could not complete email link sign-in.'),
        );
      } finally {
        setIsSigningIn(false);
      }
    };

    void completeLinkSignIn();
  }, []);

  const signInWithGoogle = async (): Promise<AuthActionResult> => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setAuthModalOpen(false);
      return { ok: true };
    } catch (error) {
      const code = getAuthErrorCode(error);
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        return { ok: false };
      }
      const message = mapAuthError(
        error,
        'Could not sign in with Google right now. Please try again.',
      );
      setAuthError(message);
      return { ok: false, message };
    } finally {
      setIsSigningIn(false);
    }
  };

  const signInWithEmailPassword = async (
    email: string,
    password: string,
  ): Promise<AuthActionResult> => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const trimmedEmail = email.trim();
      if (
        typeof window !== 'undefined' &&
        isSignInWithEmailLink(auth, window.location.href)
      ) {
        await signInWithEmailLink(auth, trimmedEmail, window.location.href);
        window.history.replaceState(null, '', window.location.pathname);
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      }
      setAuthModalOpen(false);
      return { ok: true };
    } catch (error) {
      const message = mapAuthError(
        error,
        'Could not sign in with email and password.',
      );
      return { ok: false, message };
    } finally {
      setIsSigningIn(false);
    }
  };

  const signUpWithEmailPassword = async (
    email: string,
    password: string,
  ): Promise<AuthActionResult> => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const credential = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      );
      try {
        await sendEmailVerification(credential.user);
      } catch {
        // User can resend verification from the banner
      }
      setAuthModalOpen(false);
      return {
        ok: true,
        message: 'Account created! Check your email to verify and enable cloud sync.',
      };
    } catch (error) {
      const message = mapAuthError(
        error,
        'Could not create your account right now.',
      );
      return { ok: false, message };
    } finally {
      setIsSigningIn(false);
    }
  };

  const sendPasswordReset = async (
    email: string,
  ): Promise<AuthActionResult> => {
    const trimmed = email.trim();
    if (!trimmed) {
      return { ok: false, message: 'Enter your email address first.' };
    }
    setIsSigningIn(true);
    try {
      await sendPasswordResetEmail(auth, trimmed);
      return {
        ok: true,
        message: `Password reset email sent to ${trimmed}.`,
      };
    } catch (error) {
      const message = mapAuthError(
        error,
        'Could not send password reset email.',
      );
      return { ok: false, message };
    } finally {
      setIsSigningIn(false);
    }
  };

  const sendMagicEmailLink = async (
    email: string,
  ): Promise<AuthActionResult> => {
    const trimmed = email.trim();
    if (!trimmed) {
      return { ok: false, message: 'Enter your email address first.' };
    }

    setIsSigningIn(true);
    try {
      // If user already landed on an email-link URL without stored email, finish sign-in now
      if (
        typeof window !== 'undefined' &&
        isSignInWithEmailLink(auth, window.location.href)
      ) {
        await signInWithEmailLink(auth, trimmed, window.location.href);
        try {
          window.localStorage.removeItem(EMAIL_LINK_STORAGE_KEY);
        } catch {
          // Ignore storage cleanup errors
        }
        window.history.replaceState(null, '', window.location.pathname);
        setAuthModalOpen(false);
        return { ok: true };
      }

      const redirectUrl = `${window.location.origin}${window.location.pathname}`;
      await sendSignInLinkToEmail(auth, trimmed, {
        url: redirectUrl,
        handleCodeInApp: true,
      });
      try {
        window.localStorage.setItem(EMAIL_LINK_STORAGE_KEY, trimmed);
      } catch {
        // Ignore storage errors
      }
      return {
        ok: true,
        message: `Sign-in link sent to ${trimmed}. Open it on this device to sign in.`,
      };
    } catch (error) {
      const message = mapAuthError(
        error,
        'Could not send sign-in link right now.',
      );
      return { ok: false, message };
    } finally {
      setIsSigningIn(false);
    }
  };

  const resendVerificationEmail = async (): Promise<AuthActionResult> => {
    if (!auth.currentUser) {
      return { ok: false, message: 'Please sign in first.' };
    }
    try {
      await sendEmailVerification(auth.currentUser);
      return {
        ok: true,
        message: `Verification link resent to ${auth.currentUser.email || 'your email'}.`,
      };
    } catch (error) {
      const message = mapAuthError(
        error,
        'Could not resend verification email right now.',
      );
      return { ok: false, message };
    }
  };

  const refreshUserVerification = async (): Promise<boolean> => {
    if (!auth.currentUser) {
      return false;
    }
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const verified = Boolean(auth.currentUser?.emailVerified);
      setEmailVerified(verified);
      return verified;
    } catch {
      return false;
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch {
      setAuthError('Could not sign out right now. Please try again.');
    }
  };

  const clearAuthError = () => setAuthError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        emailVerified,
        authReady,
        isSigningIn,
        authError,
        authModalOpen,
        openAuthModal: () => {
          setAuthError(null);
          setAuthModalOpen(true);
        },
        closeAuthModal: () => setAuthModalOpen(false),
        signInWithGoogle,
        signInWithEmailPassword,
        signUpWithEmailPassword,
        sendPasswordReset,
        sendMagicEmailLink,
        resendVerificationEmail,
        refreshUserVerification,
        signOutUser,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
