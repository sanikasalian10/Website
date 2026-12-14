import React, { useState } from 'react';
import { Eye, EyeOff, ArrowRight, ShieldCheck, Layers, Clock, TrendingUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { BrandLogo } from '../BrandLogo';
import { ThemeSwitcher } from '../ThemeSwitcher';

export function AuthScreen() {
  const { signInWithGoogle, signInWithEmail, registerWithEmail } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [shopName, setShopName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      showToast('Signed in to FinSmart', 'Your workspace is ready.', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }
    if (mode === 'register' && (!displayName.trim() || !shopName.trim())) {
      setErrorMsg('Please provide your full name and shop or business name.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
        showToast('Welcome back', 'Signed in successfully.', 'success');
      } else {
        await registerWithEmail({ email, password, displayName, shopName });
        showToast('Account created', 'Check your email to verify your address.', 'success');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Use "Continue with Google" below for immediate access.',
        );
      } else {
        const message = err instanceof Error ? err.message : 'Authentication failed.';
        setErrorMsg(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--fs-bg-app)] text-[var(--fs-text-primary)] fs-transition">
      {/* Top auth bar */}
      <header className="flex items-center justify-between border-b border-[var(--fs-border)] bg-[var(--fs-bg-sidebar)] px-6 py-3.5">
        <BrandLogo />
        <ThemeSwitcher compact />
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        {/* Left editorial & metrics overview */}
        <section className="hidden lg:flex lg:col-span-6 flex-col justify-between border-r border-[var(--fs-border)] bg-[var(--fs-bg-sidebar)] p-12">
          <div className="max-w-lg">
            <p className="text-xs font-medium tracking-wide text-[var(--fs-accent)]">
              Smart Food Inventory &amp; Expiry Tracking System
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[var(--fs-text-primary)] leading-tight [text-wrap:balance]">
              Precision batch control and spoilage intelligence for modern food operations.
            </h1>
            <p className="mt-4 text-sm text-[var(--fs-text-secondary)] leading-relaxed">
              Track lot-level expiry dates, automate First-Expired-First-Out fulfillment, and monitor
              real-time stock valuation and wastage trends from a unified command ledger.
            </p>

            <div className="mt-10 grid grid-cols-1 gap-4">
              <div className="flex items-start gap-3.5 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--fs-accent-soft)] text-[var(--fs-accent)]">
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[var(--fs-text-primary)]">
                    Automated Expiry Horizon
                  </h2>
                  <p className="mt-1 text-xs text-[var(--fs-text-secondary)] leading-relaxed">
                    Surface near-expiry and expired batches before spoilage impacts food safety or
                    gross margin.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--fs-success-soft)] text-[var(--fs-success)]">
                  <Layers className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[var(--fs-text-primary)]">
                    FEFO Batch Deduction
                  </h2>
                  <p className="mt-1 text-xs text-[var(--fs-text-secondary)] leading-relaxed">
                    Every sale automatically draws from the earliest-expiring usable batch and writes
                    an immutable movement entry.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--fs-info-soft)] text-[var(--fs-info)]">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[var(--fs-text-primary)]">
                    Live Sales vs. Wastage Analytics
                  </h2>
                  <p className="mt-1 text-xs text-[var(--fs-text-secondary)] leading-relaxed">
                    Compare 7-day sales revenue against shrinkage costs and export operational CSV
                    reports anytime.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-[var(--fs-text-muted)]">
            <ShieldCheck className="h-4 w-4 text-[var(--fs-accent)]" />
            <span>Authenticated cloud workspace · Scoped per store account</span>
          </div>
        </section>

        {/* Right Login / Registration Form */}
        <section className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-6 sm:p-8 shadow-[var(--fs-shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-semibold text-[var(--fs-text-primary)]">
                  {mode === 'login' ? 'Sign in to FinSmart' : 'Register your store'}
                </h2>
                <p className="mt-1 text-xs text-[var(--fs-text-secondary)]">
                  {mode === 'login'
                    ? 'Access your live food inventory and expiry ledger.'
                    : 'Create your FinSmart workspace to track batches and stock.'}
                </p>
              </div>
            </div>

            {/* Mode Switcher */}
            <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                }}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-[var(--fs-bg-card)] text-[var(--fs-text-primary)] border border-[var(--fs-border)]'
                    : 'text-[var(--fs-text-secondary)] hover:text-[var(--fs-text-primary)]'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg(null);
                }}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-[var(--fs-bg-card)] text-[var(--fs-text-primary)] border border-[var(--fs-border)]'
                    : 'text-[var(--fs-text-secondary)] hover:text-[var(--fs-text-primary)]'
                }`}
              >
                Registration
              </button>
            </div>

            {/* Google Sign-In CTA */}
            <button
              type="button"
              onClick={handleGoogleAuth}
              disabled={submitting}
              className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-lg bg-[var(--fs-accent)] px-4 py-2.5 text-sm font-medium text-[var(--fs-accent-text)] hover:bg-[var(--fs-accent-hover)] transition-colors disabled:opacity-60"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>{submitting ? 'Connecting...' : 'Continue with Google'}</span>
            </button>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-[var(--fs-border)]" />
              <span className="text-xs text-[var(--fs-text-muted)]">or with email</span>
              <div className="h-px flex-1 bg-[var(--fs-border)]" />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-[var(--fs-danger)]/30 bg-[var(--fs-danger-soft)] px-3.5 py-2.5 text-xs text-[var(--fs-danger)] leading-relaxed"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleEmailSubmit} className="space-y-3.5" noValidate>
              {mode === 'register' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-display-name"
                      className="block text-xs font-medium text-[var(--fs-text-secondary)]"
                    >
                      Manager Name
                    </label>
                    <input
                      id="auth-display-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Alex Mercer"
                      required
                      className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-shop-name"
                      className="block text-xs font-medium text-[var(--fs-text-secondary)]"
                    >
                      Shop / Facility Name
                    </label>
                    <input
                      id="auth-shop-name"
                      type="text"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="Harvest Fresh Market"
                      required
                      className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-[var(--fs-text-secondary)]"
                >
                  Work Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="manager@freshmarket.com"
                  required
                  className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-[var(--fs-text-secondary)]"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    required
                    className="w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] py-2 pl-3 pr-10 text-sm text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--fs-text-muted)] hover:text-[var(--fs-text-primary)]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-accent)] hover:text-[var(--fs-accent)] transition-colors disabled:opacity-60"
              >
                <span>{mode === 'login' ? 'Sign In with Email' : 'Create Account'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
