'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, Eye, EyeOff, Mail, Moon, Sun } from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import { useTheme } from '@/context/ThemeContext';

export function GoltreeAuthScreen({ initialTab = 'signin' }: { initialTab?: 'signin' | 'signup' }) {
  const router = useRouter();
  const params = useSearchParams();
  const nextUrl = params.get('next') || '/pa/trading/accounts';
  const { resolvedTheme, toggleTheme } = useTheme();

  const [tab, setTab] = useState<'signin' | 'signup'>(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [needsTotp, setNeedsTotp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);

  const submitSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ requiresTotp?: boolean; user?: { role: string } }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, totpCode: needsTotp ? totpCode : undefined }),
      });
      if (res.requiresTotp) {
        setNeedsTotp(true);
        setLoading(false);
        return;
      }
      if (
        nextUrl.startsWith('https://tv.goltree.com') ||
        nextUrl.startsWith('https://admin.goltree.com') ||
        nextUrl.startsWith('https://dash.goltree.com') ||
        nextUrl.startsWith('https://goltree.com')
      ) {
        window.location.href = nextUrl;
      } else {
        router.replace(nextUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
      setLoading(false);
    }
  };

  const submitSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          firstName: firstName.trim() || 'Goltree',
          lastName: lastName.trim() || 'Trader',
          email,
          password,
        }),
      });
      setRegisteredEmail(email.trim().toLowerCase());
      setLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#F2F1EE] dark:bg-[#0C0C0E] text-stone-900 dark:text-[#F1F0EC] relative px-4 py-8">
      {/* Top-Right Theme Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle theme"
        className="fixed top-5 right-6 h-9 w-9 rounded-full flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-white/[0.08] transition-colors"
      >
        {resolvedTheme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
      </button>

      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-[440px] bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.07] rounded-xl p-6 sm:p-8 shadow-xl shadow-black/20">
          {/* Goltree Logo */}
          <div className="flex items-center justify-center gap-2.5 mb-7">
            <img src="/images/goltree-logo.png" alt="Goltree" className="h-9 w-9 object-contain" />
            <span className="text-[26px] font-bold tracking-tight leading-none">
              <span className="text-stone-900 dark:text-[#F1F0EC]">Gol</span>
              <span className="text-[#C2A773]">tree</span>
            </span>
          </div>

          {/* Sign in / Create an Account Tabs */}
          <div className="flex items-center gap-6 border-b border-zinc-200 dark:border-white/[0.08] mb-6 text-sm">
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setError(null);
              }}
              className={`pb-2.5 font-medium transition-colors relative ${
                tab === 'signin'
                  ? 'text-[#C9972C]'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Sign in
              {tab === 'signin' && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#C9972C] rounded-full" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                setError(null);
              }}
              className={`pb-2.5 font-medium transition-colors relative ${
                tab === 'signup'
                  ? 'text-[#C9972C]'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Create an Account
              {tab === 'signup' && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#C9972C] rounded-full" />
              )}
            </button>
          </div>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-medium">
              {error}
            </div>
          )}

          {tab === 'signin' ? (
            <form onSubmit={submitSignIn} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200 mb-1.5">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-lg bg-zinc-50 dark:bg-[#141418] border border-zinc-300 dark:border-white/[0.12] text-sm placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#C9972C]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="inline-flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showPassword ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full h-11 px-3.5 rounded-lg bg-zinc-50 dark:bg-[#141418] border border-zinc-300 dark:border-white/[0.12] text-sm placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#C9972C]"
                />
              </div>

              {needsTotp && (
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200 mb-1.5">
                    2FA Authenticator Code
                  </label>
                  <input
                    type="text"
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="6-digit code"
                    className="w-full h-11 px-3.5 rounded-lg bg-zinc-50 dark:bg-[#141418] border border-[#C9972C]/60 text-sm font-mono tracking-widest focus:outline-none focus:border-[#C9972C]"
                  />
                </div>
              )}

              <div className="flex justify-end">
                <Link
                  href="/forgot-password"
                  className="text-xs text-zinc-500 dark:text-zinc-400 underline underline-offset-2 hover:text-zinc-900 dark:hover:text-white"
                >
                  Forgot password?
                </Link>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-lg goltree-gold-btn text-xs font-bold tracking-wider uppercase transition-all active:scale-[0.99] disabled:opacity-50"
              >
                {loading ? 'SIGNING IN...' : 'SIGN IN'}
              </button>

              <div className="relative py-2 flex items-center justify-center">
                <div className="w-full border-t border-zinc-200 dark:border-white/[0.08]" />
                <span className="px-3 text-[11px] uppercase tracking-wider text-zinc-400 bg-[#FAF9F7] dark:bg-[#141418] absolute">
                  OR
                </span>
              </div>

              <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
                Don&apos;t have an account?
              </p>

              <button
                type="button"
                onClick={() => setTab('signup')}
                className="w-full h-11 rounded-lg bg-zinc-50 dark:bg-[#141418] border border-zinc-300 dark:border-white/[0.11] hover:border-zinc-400 dark:hover:border-white/25 text-xs font-semibold transition-colors"
              >
                Create an Account
              </button>
            </form>
          ) : registeredEmail ? (
            <div className="space-y-5 py-2 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-[#C2A773]/15 border border-[#C2A773]/40 flex items-center justify-center text-[#C2A773]">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-bold tracking-tight text-stone-900 dark:text-[#F1F0EC]">
                  Welcome to Goltree
                </h2>
                <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                  Your account and <span className="font-semibold text-[#C2A773]">$10,000 Demo</span> trading
                  profile are ready.
                </p>
              </div>
              <div className="rounded-lg bg-zinc-100/80 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-[#9A8050]/30 p-3.5 text-left flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#C2A773] shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                  We sent an email verification link to{' '}
                  <span className="font-semibold text-stone-900 dark:text-[#F1F0EC] break-all">
                    {registeredEmail}
                  </span>
                  . Please check your inbox and verify your email to unlock full account verification.
                </div>
              </div>
              <button
                type="button"
                onClick={() => router.replace('/pa/trading/accounts')}
                className="w-full h-11 rounded-lg goltree-gold-btn text-xs font-bold tracking-wider uppercase transition-all active:scale-[0.99]"
              >
                Continue to Personal Area
              </button>
            </div>
          ) : (
            <form onSubmit={submitSignUp} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200 mb-1.5">
                    First name
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    className="w-full h-11 px-3.5 rounded-lg bg-zinc-50 dark:bg-[#141418] border border-zinc-300 dark:border-white/[0.12] text-sm focus:outline-none focus:border-[#C9972C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200 mb-1.5">
                    Last name
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last name"
                    className="w-full h-11 px-3.5 rounded-lg bg-zinc-50 dark:bg-[#141418] border border-zinc-300 dark:border-white/[0.12] text-sm focus:outline-none focus:border-[#C9972C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200 mb-1.5">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-lg bg-zinc-50 dark:bg-[#141418] border border-zinc-300 dark:border-white/[0.12] text-sm focus:outline-none focus:border-[#C9972C]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="inline-flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showPassword ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 chars, upper, lower & digit"
                  className="w-full h-11 px-3.5 rounded-lg bg-zinc-50 dark:bg-[#141418] border border-zinc-300 dark:border-white/[0.12] text-sm focus:outline-none focus:border-[#C9972C]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-lg goltree-gold-btn text-xs font-bold tracking-wider uppercase transition-all disabled:opacity-50"
              >
                {loading ? 'CREATING ACCOUNT...' : 'CREATE AN ACCOUNT'}
              </button>

              <p className="text-center text-xs text-zinc-500 dark:text-zinc-400 pt-1">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => setTab('signin')}
                  className="text-[#C9972C] font-semibold hover:underline"
                >
                  Sign in
                </button>
              </p>
            </form>
          )}
        </div>
      </div>

      {/* Goltree Legal Footer */}
      <footer className="mt-8 text-center text-[11px] text-zinc-500 dark:text-zinc-500 space-y-1.5 max-w-xl mx-auto">
        <div>© 2026 Goltree</div>
        <p className="leading-relaxed">
          CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage.{' '}
          <Link href="/legal#risk" className="underline hover:text-zinc-300">
            Terms &amp; Conditions
          </Link>
          ,{' '}
          <Link href="/legal#privacy" className="underline hover:text-zinc-300">
            Privacy Policy
          </Link>
          ,{' '}
          <Link href="/legal#risk" className="underline hover:text-zinc-300">
            Risk Disclosure
          </Link>{' '}
          and{' '}
          <Link href="/legal#security" className="underline hover:text-zinc-300">
            AML Policy
          </Link>{' '}
          apply.
        </p>
      </footer>
    </div>
  );
}
