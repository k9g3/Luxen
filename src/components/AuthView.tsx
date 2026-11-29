import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { ensureUserProfileAndAccount } from '../services/luxenFirebaseService';
import {
  BLUEPRINT_LIMITS,
  checkAbusiveContent,
  checkRateLimit,
  normalizeUsername,
  sanitizeText,
  validateUsername,
} from '../utils/moderation';
import { evaluatePasswordStrength } from '../utils/securityHelpers';

type AuthMode = 'login' | 'signup' | 'reset';

function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'Incorrect email or password. Please verify your credentials.';
  }
  if (code === 'auth/user-not-found') {
    return 'No LUXEN account found with that email address.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Try signing in.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters (8+ recommended).';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a moment before trying again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method -> Email/Password). You can enable it there or use Continue with Google below.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in window was closed before completion.';
  }
  return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
}

export const AuthView: React.FC = () => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    const rate = checkRateLimit(`auth_${mode}_${trimmedEmail.toLowerCase()}`, 10, 60_000);
    if (!rate.allowed) {
      setErrorMsg(`Too many attempts. Please wait ${rate.waitSeconds}s before trying again.`);
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setSuccessMsg(
          `Password reset link sent to ${trimmedEmail}. Check your inbox and spam folder.`
        );
        return;
      }

      if (mode === 'signup') {
        const cleanName = sanitizeText(fullName, BLUEPRINT_LIMITS.FULL_NAME_MAX);
        if (!cleanName) {
          throw new Error('Please enter your full name.');
        }
        const nameMod = checkAbusiveContent(cleanName);
        if (!nameMod.ok) throw new Error(nameMod.reason);

        const cleanHandle = normalizeUsername(username || cleanName.replace(/\s+/g, '.'));
        const unameValidation = validateUsername(cleanHandle);
        if (!unameValidation.valid) {
          throw new Error(unameValidation.error || 'Invalid username.');
        }

        if (password.length < 8) {
          throw new Error('Password must be at least 8 characters for account security.');
        }

        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: cleanName });
        await ensureUserProfileAndAccount(cred.user, {
          fullName: cleanName,
          username: cleanHandle,
        });
        sendEmailVerification(cred.user).catch(() => {});
        return;
      }

      const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      await ensureUserProfileAndAccount(cred.user);
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureUserProfileAndAccount(cred.user);
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6 luxen-page-enter">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-[0.26em] bg-gradient-to-r from-[#38BDF8] via-[#818CF8] to-[#C084FC] bg-clip-text text-transparent">
            LUXEN
          </h1>
          <p className="text-sm text-[#8B9BB8]">
            Private visual society for architecture, horology &amp; modern craft
          </p>
        </div>

        {/* Glass Auth Card */}
        <div className="luxen-glass-elevated rounded-3xl p-6 sm:p-7 shadow-[0_24px_64px_rgba(5,8,22,0.85)] space-y-5">
          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#050816]/85 border border-sky-300/15"
          >
            {(
              [
                { id: 'login', label: 'Log In' },
                { id: 'signup', label: 'Sign Up' },
                { id: 'reset', label: 'Reset' },
              ] as const
            ).map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchMode(tab.id)}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_14px_rgba(99,102,241,0.35)]'
                      : 'text-[#8B9BB8] hover:text-[#F1F5FF]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-400/35 text-xs text-rose-200 leading-relaxed"
            >
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="p-3.5 rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/35 text-xs text-[#7DD3FC] leading-relaxed"
            >
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#8B9BB8] mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.FULL_NAME_MAX}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Elena Vance"
                      className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#8B9BB8] mb-1.5">
                    Username
                  </label>
                  <div className="relative">
                    <span className="text-sm text-[#38BDF8] font-semibold absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                      @
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.USERNAME_MAX}
                      value={username}
                      onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                      placeholder="elena.vance"
                      className="w-full min-h-[44px] pl-9 pr-3.5 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-[#8B9BB8] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="member@luxen.studio"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#8B9BB8]">Password</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs font-medium text-[#7DD3FC] hover:text-[#C084FC] transition-colors"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'signup' ? 'Minimum 8 characters' : 'Enter your password'
                    }
                    className="w-full min-h-[44px] pl-10 pr-11 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-[#8B9BB8] hover:text-[#F1F5FF]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {mode === 'signup' && password.length > 0 && (() => {
                  const strength = evaluatePasswordStrength(password);
                  return (
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#8B9BB8]">Password strength</span>
                        <span
                          className={
                            strength.label === 'Strong'
                              ? 'text-[#38BDF8] font-semibold'
                              : strength.label === 'Fair'
                                ? 'text-[#C084FC] font-semibold'
                                : 'text-rose-300 font-semibold'
                          }
                        >
                          {strength.label}
                        </span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-[#050816] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-200 ${
                            strength.label === 'Strong'
                              ? 'bg-gradient-to-r from-[#38BDF8] to-[#A855F7] w-full'
                              : strength.label === 'Fair'
                                ? 'bg-[#818CF8] w-2/3'
                                : 'bg-rose-400 w-1/3'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white text-sm font-semibold shadow-[0_0_24px_rgba(99,102,241,0.4)] hover:brightness-110 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              {mode === 'reset' && <KeyRound className="w-4 h-4" />}
              <span>
                {submitting
                  ? 'Authenticating...'
                  : mode === 'login'
                    ? 'Sign In to LUXEN'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Send Reset Link'}
              </span>
            </button>
          </form>

          {mode !== 'reset' && (
            <>
              <div className="relative flex items-center justify-center py-1">
                <div className="border-t border-sky-300/15 w-full" />
                <span className="px-3 text-[11px] uppercase tracking-wider text-[#64748B] bg-[#0F1734] shrink-0">
                  or
                </span>
                <div className="border-t border-sky-300/15 w-full" />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={submitting}
                className="w-full min-h-[46px] px-4 rounded-xl luxen-glass hover:border-[#38BDF8]/50 text-sm font-semibold text-[#F1F5FF] flex items-center justify-center gap-2.5 transition-all disabled:opacity-50"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#38BDF8"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>
            </>
          )}

          <div className="pt-2 border-t border-sky-300/10 flex items-center justify-center gap-1.5 text-[11px] text-[#64748B]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Protected by Firebase Auth &amp; LUXEN Privacy Controls</span>
          </div>
        </div>
      </div>
    </div>
  );
};
