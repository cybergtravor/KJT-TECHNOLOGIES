/**
 * =====================================================================
 * ADMIN LOGIN - KJT TECHNOLOGIES CMS
 * =====================================================================
 *
 * SECURITY CONTROLS:
 * - Rate limiting: Max 5 failed attempts per session with 60s cooldown
 * - Session expiry tracking (4 hours maximum session lifetime)
 * - Real Supabase error messages surfaced for easier diagnosing
 * - Fallback demo mode when Supabase is not configured
 * - Password reset: the emailed link returns here with a recovery session,
 *   and the page asks for a new password before anything else
 * - Strict noindex — never indexed by search engines
 * =====================================================================
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, Mail, AlertCircle, Eye, EyeOff, LogIn, Loader2, ArrowLeft, KeyRound, CheckCircle2, WifiOff, Settings } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { BrandLogo } from '../../components/common/BrandLogo';
import { SEOHead } from '../../components/common/SEOHead';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 60;
const SESSION_DURATION_HOURS = 4;

const RATE_LIMIT_KEY = 'kjt_login_fail_count';
const LOCKOUT_UNTIL_KEY = 'kjt_login_lockout_until';

/** Read persisted failed-attempt count from sessionStorage */
function getStoredFailCount(): number {
  const raw = sessionStorage.getItem(RATE_LIMIT_KEY);
  return raw ? parseInt(raw, 10) || 0 : 0;
}

/** Persist failed-attempt count to sessionStorage */
function setStoredFailCount(n: number): void {
  sessionStorage.setItem(RATE_LIMIT_KEY, String(n));
}

/** Read lockout-until timestamp (ms) from sessionStorage */
function getLockoutUntil(): number {
  const raw = sessionStorage.getItem(LOCKOUT_UNTIL_KEY);
  return raw ? parseInt(raw, 10) || 0 : 0;
}

/** Set lockout-until timestamp */
function setLockoutUntil(ts: number): void {
  sessionStorage.setItem(LOCKOUT_UNTIL_KEY, String(ts));
}

/** Clear rate limit state (after successful login or lockout expiry) */
function clearRateLimit(): void {
  sessionStorage.removeItem(RATE_LIMIT_KEY);
  sessionStorage.removeItem(LOCKOUT_UNTIL_KEY);
}

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Rate limiting — seeded from sessionStorage so page refresh doesn't reset it
  const [failedAttempts, setFailedAttempts] = useState(() => getStoredFailCount());
  const [lockoutRemaining, setLockoutRemaining] = useState(() => {
    const until = getLockoutUntil();
    if (!until) return 0;
    const remaining = Math.ceil((until - Date.now()) / 1000);
    return remaining > 0 ? remaining : 0;
  });

  // Password recovery
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState('');
  const [recoveryError, setRecoveryError] = useState('');

  // Set-new-password step (after following the emailed reset link)
  const [resetMode, setResetMode] = useState(
    () => typeof window !== 'undefined' && /type=recovery/.test(window.location.hash)
  );
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetSaving, setResetSaving] = useState(false);
  const [resetError, setResetError] = useState('');

  const supabaseReady = isSupabaseConfigured();

  // Supabase reads the recovery token from the URL and emits PASSWORD_RECOVERY.
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setResetMode(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');
    if (newPassword.length < 10) {
      setResetError('Use at least 10 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError('The two passwords do not match.');
      return;
    }
    if (!supabase) return;
    setResetSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setResetError(
        /session|expired|missing/i.test(error.message)
          ? 'This reset link has expired or was already used. Request a new one from the sign-in page.'
          : error.message
      );
      setResetSaving(false);
      return;
    }
    // Make the user sign in with the new password (also clears the recovery session).
    await supabase.auth.signOut();
    localStorage.removeItem('kjt_admin_authenticated');
    localStorage.removeItem('kjt_admin_session_expiry');
    window.history.replaceState(null, '', window.location.pathname);
    setNewPassword('');
    setConfirmPassword('');
    setResetSaving(false);
    setResetMode(false);
    setSuccessMsg('Your password has been changed. Sign in with your new password.');
  };

  // Redirect if already logged in
  useEffect(() => {
    if (resetMode) return;
    const isAuth = localStorage.getItem('kjt_admin_authenticated');
    const expiryStr = localStorage.getItem('kjt_admin_session_expiry');
    if (isAuth === 'true') {
      if (expiryStr) {
        const expiry = parseInt(expiryStr, 10);
        if (!isNaN(expiry) && Date.now() < expiry) {
          navigate('/admin/dashboard', { replace: true });
          return;
        }
      } else {
        navigate('/admin/dashboard', { replace: true });
      }
    }
  }, [navigate, resetMode]);

  // Lockout countdown — also updates sessionStorage
  useEffect(() => {
    if (lockoutRemaining <= 0) return;
    const interval = setInterval(() => {
      setLockoutRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setFailedAttempts(0);
          clearRateLimit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutRemaining]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutRemaining > 0) return;

    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);

    const emailTrimmed = email.trim().toLowerCase();
    const passwordTrimmed = password.trim();

    if (emailTrimmed.length > 150 || passwordTrimmed.length > 100) {
      setErrorMsg('Invalid credentials length.');
      setLoading(false);
      return;
    }

    // ── Supabase Auth ────────────────────────────────────────────────
    if (supabaseReady && supabase) {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: emailTrimmed,
          password: passwordTrimmed,
        });

        if (error) {
          const newFail = failedAttempts + 1;
          setFailedAttempts(newFail);
          setStoredFailCount(newFail);
          if (newFail >= MAX_FAILED_ATTEMPTS) {
            const lockUntil = Date.now() + LOCKOUT_SECONDS * 1000;
            setLockoutUntil(lockUntil);
            setLockoutRemaining(LOCKOUT_SECONDS);
            setErrorMsg(`Too many failed attempts. Try again in ${LOCKOUT_SECONDS} seconds.`);
          } else {
            setErrorMsg(
              error.message === 'Invalid login credentials'
                ? 'Incorrect email or password. Make sure you have created an account in your Supabase dashboard under Authentication → Users.'
                : error.message
            );
          }
          setLoading(false);
          return;
        }

        if (data.session) {
          const expiryTime = Date.now() + SESSION_DURATION_HOURS * 60 * 60 * 1000;
          localStorage.setItem('kjt_admin_authenticated', 'true');
          localStorage.setItem('kjt_admin_user_email', emailTrimmed);
          localStorage.setItem('kjt_admin_session_expiry', String(expiryTime));
          clearRateLimit();
          navigate('/admin/dashboard', { replace: true });
          return;
        }
      } catch (err: any) {
        // Network-level failure — Supabase unreachable
        setErrorMsg(
          'Cannot reach authentication server. Check that your Supabase URL and anon key are set in your Vercel environment variables.'
        );
        setLoading(false);
        return;
      }
    }

    if (!supabaseReady) {
      // Demo login is a local-development convenience only. A production
      // build without Supabase credentials must never grant admin access.
      if ((import.meta as any).env?.DEV !== true) {
        setErrorMsg('Administrator sign-in is unavailable: the authentication service is not configured for this deployment.');
        setLoading(false);
        return;
      }
      if (emailTrimmed && passwordTrimmed.length >= 8) {
        const expiryTime = Date.now() + SESSION_DURATION_HOURS * 60 * 60 * 1000;
        localStorage.setItem('kjt_admin_authenticated', 'true');
        localStorage.setItem('kjt_admin_user_email', emailTrimmed);
        localStorage.setItem('kjt_admin_session_expiry', String(expiryTime));
        clearRateLimit();
        navigate('/admin/dashboard', { replace: true });
      } else {
        const newFail = failedAttempts + 1;
        setFailedAttempts(newFail);
        setStoredFailCount(newFail);
        if (newFail >= MAX_FAILED_ATTEMPTS) {
          const lockUntil = Date.now() + LOCKOUT_SECONDS * 1000;
          setLockoutUntil(lockUntil);
          setLockoutRemaining(LOCKOUT_SECONDS);
          setErrorMsg(`Too many failed attempts. Try again in ${LOCKOUT_SECONDS} seconds.`);
        } else {
          setErrorMsg('In demo mode (Supabase not configured), password must be at least 8 characters.');
        }
      }
    }

    setLoading(false);
  };

  const handlePasswordRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError('');
    setRecoveryMessage('');
    setRecoveryLoading(true);

    const emailToReset = recoveryEmail.trim().toLowerCase();
    if (!emailToReset || !emailToReset.includes('@')) {
      setRecoveryError('Please enter a valid administrator email address.');
      setRecoveryLoading(false);
      return;
    }

    if (supabaseReady && supabase) {
      try {
        const productionUrl =
          (import.meta as any).env?.VITE_SITE_URL ||
          window.location.origin;
        await supabase.auth.resetPasswordForEmail(emailToReset, {
          redirectTo: `${productionUrl}/admin/login`,
        });
        setRecoveryMessage(
          'If an account exists for this email, a reset link has been sent. Check your inbox (and spam folder).'
        );
      } catch {
        setRecoveryMessage(
          'Password reset request processed. If this email is registered, instructions have been sent.'
        );
      }
    } else {
      setRecoveryMessage(
        'Supabase Auth is not configured. Once your environment variables are set on Vercel, password resets will work automatically.'
      );
    }

    setRecoveryLoading(false);
  };

  const fieldCls =
    'w-full rounded-md border border-slate-300 bg-white py-2.5 text-[0.9375rem] text-navy-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:bg-slate-50 disabled:opacity-70';

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 lg:flex-row">
      <SEOHead title="Website Administration | KJT TECHNOLOGIES" description="Authorised content management sign-in for KJT TECHNOLOGIES." noIndex={true} />

      {/* Brand panel */}
      <aside className="hidden flex-col justify-between bg-navy-900 p-10 text-white lg:flex lg:w-[42%] xl:p-14">
        <BrandLogo size="lg" variant="dark" />
        <div className="max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-300">Content management</p>
          <h2 className="mt-3 text-3xl font-semibold leading-tight">Manage the KJT TECHNOLOGIES website</h2>
          <p className="mt-4 text-[0.9375rem] leading-relaxed text-slate-300">
            Publish projects and articles, manage images, reply to enquiries and keep in touch with newsletter subscribers.
          </p>
        </div>
        <p className="text-xs text-slate-400">Authorised staff only. Sign-in attempts are rate-limited.</p>
      </aside>

      {/* Sign-in */}
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          <div className="mb-8 flex justify-center lg:hidden">
            <BrandLogo size="lg" />
          </div>
          {resetMode ? (
          <div className="rounded-lg border border-line bg-white p-6 shadow-sm sm:p-8">
            <h1 className="text-2xl font-semibold text-navy-900">Set a new password</h1>
            <p className="mt-1 text-sm text-ink-muted">Choose a new password for your administrator account.</p>
            <form onSubmit={handleSetNewPassword} className="mt-6 space-y-4" noValidate>
              {resetError && (
                <div role="alert" className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3.5 text-[13px] text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" /> <span>{resetError}</span>
                </div>
              )}
              <div>
                <label htmlFor="new-password" className="mb-1.5 block text-sm font-medium text-navy-900">New password</label>
                <input id="new-password" type="password" autoComplete="new-password" required minLength={10}
                  value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={`${fieldCls} px-3`} />
              </div>
              <div>
                <label htmlFor="confirm-password" className="mb-1.5 block text-sm font-medium text-navy-900">Confirm new password</label>
                <input id="confirm-password" type="password" autoComplete="new-password" required minLength={10}
                  value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={`${fieldCls} px-3`} />
              </div>
              <button type="submit" disabled={resetSaving}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
                {resetSaving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <KeyRound className="h-4 w-4" aria-hidden="true" />}
                Save new password
              </button>
            </form>
          </div>
          ) : (
          <div className="rounded-lg border border-line bg-white p-6 shadow-sm sm:p-8">
            <h1 className="text-2xl font-semibold text-navy-900">Sign in</h1>
            <p className="mt-1 text-sm text-ink-muted">Use your administrator email and password.</p>

            <div className="mt-6 space-y-4">
              {!supabaseReady && (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3.5 text-[13px] text-amber-900">
                  <p className="flex items-center gap-2 font-semibold">
                    <WifiOff className="h-4 w-4 flex-shrink-0" aria-hidden="true" /> Authentication is not configured
                  </p>
                  <p className="mt-1 leading-relaxed">
                    <code className="rounded bg-amber-100 px-1">VITE_SUPABASE_URL</code> and <code className="rounded bg-amber-100 px-1">VITE_SUPABASE_ANON_KEY</code> are not set
                    for this deployment. Production sign-in is disabled until they are.
                  </p>
                  <Link to="/admin/setup" className="mt-2 inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline">
                    <Settings className="h-3.5 w-3.5" aria-hidden="true" /> Open setup and diagnostics
                  </Link>
                </div>
              )}

              {lockoutRemaining > 0 && (
                <div role="alert" className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 p-3.5 text-[13px] text-red-800">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
                  <span>
                    Sign-in is locked for <strong>{lockoutRemaining}s</strong> after too many failed attempts.
                  </span>
                </div>
              )}

              {errorMsg && lockoutRemaining === 0 && (
                <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3.5 text-[13px] text-red-800">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
                    <span className="leading-relaxed">{errorMsg}</span>
                  </div>
                  {(errorMsg.includes('environment') || errorMsg.includes('Supabase') || errorMsg.includes('server')) && (
                    <Link to="/admin/setup" className="mt-2 inline-flex items-center gap-1 pl-6 font-semibold text-brand-700 hover:underline">
                      <Settings className="h-3.5 w-3.5" aria-hidden="true" /> Run diagnostics
                    </Link>
                  )}
                </div>
              )}

              {successMsg && (
                <div role="status" className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-[13px] text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
                  <span>{successMsg}</span>
                </div>
              )}
            </div>

            <form onSubmit={handleLogin} className="mt-6 space-y-5" noValidate={false}>
              <div>
                <label htmlFor="admin-email" className="mb-1.5 block text-sm font-medium text-navy-900">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    maxLength={150}
                    required
                    disabled={lockoutRemaining > 0}
                    className={`${fieldCls} pl-10 pr-3`}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="admin-password" className="block text-sm font-medium text-navy-900">
                    Password
                  </label>
                  <button type="button" onClick={() => setShowRecoveryModal(true)} className="text-[13px] font-medium text-brand-700 hover:underline">
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    maxLength={100}
                    required
                    disabled={lockoutRemaining > 0}
                    className={`${fieldCls} pl-10 pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-slate-500 hover:text-navy-900"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || lockoutRemaining > 0}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LogIn className="h-4 w-4" aria-hidden="true" />}
                {loading ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </div>
          )}

          <div className="mt-5 flex items-center justify-between text-[13px]">
            <Link to="/" className="inline-flex items-center gap-1.5 text-ink-muted hover:text-navy-900">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to website
            </Link>
            <Link to="/admin/setup" className="inline-flex items-center gap-1 text-ink-subtle hover:text-navy-900">
              <Settings className="h-3.5 w-3.5" aria-hidden="true" /> Diagnostics
            </Link>
          </div>
        </div>
      </main>

      {showRecoveryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="recovery-title">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <div className="flex items-center gap-2.5">
              <KeyRound className="h-5 w-5 text-brand-600" aria-hidden="true" />
              <h2 id="recovery-title" className="text-lg font-semibold text-navy-900">Reset your password</h2>
            </div>
            <p className="mt-2 text-sm text-ink-muted">Enter your administrator email. If an account exists, a time-limited reset link will be sent.</p>

            {recoveryMessage && (
              <div role="status" className="mt-4 flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-[13px] text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
                <span>{recoveryMessage}</span>
              </div>
            )}
            {recoveryError && (
              <div role="alert" className="mt-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-[13px] text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
                <span>{recoveryError}</span>
              </div>
            )}

            <form onSubmit={handlePasswordRecovery} className="mt-4 space-y-4">
              <div>
                <label htmlFor="recovery-email" className="mb-1.5 block text-sm font-medium text-navy-900">
                  Email address
                </label>
                <input id="recovery-email" type="email" autoComplete="email" value={recoveryEmail} onChange={(e) => setRecoveryEmail(e.target.value)} required className={`${fieldCls} px-3`} />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowRecoveryModal(false);
                    setRecoveryMessage('');
                    setRecoveryError('');
                  }}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-navy-900 hover:bg-slate-50"
                >
                  Close
                </button>
                <button type="submit" disabled={recoveryLoading} className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
                  {recoveryLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Send reset link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
