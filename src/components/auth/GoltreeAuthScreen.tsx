'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Globe, Mail, Moon, Radio, Smartphone, Sun } from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import { getAppUrls } from '@/lib/urls';
import { useTheme } from '@/context/ThemeContext';

export function GoltreeAuthScreen({ initialTab = 'signin' }: { initialTab?: 'signin' | 'signup' }) {
  const router = useRouter();
  const params = useSearchParams();
  const nextUrl = params.get('next') || '/pa/trading/accounts';
  const { resolvedTheme, toggleTheme } = useTheme();
  const [urls, setUrls] = useState(() => getAppUrls(''));

  useEffect(() => {
    setUrls(getAppUrls());
    // If already signed in via cross-subdomain .goltree.com session, never ask to login again
    let active = true;
    fetch('/api/auth/me', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.user) return;
        const safeNext =
          nextUrl.startsWith('https://tv.goltree.com') ||
          nextUrl.startsWith('https://dash.goltree.com') ||
          nextUrl.startsWith('https://goltree.com')
            ? nextUrl
            : nextUrl.startsWith('/') && !nextUrl.startsWith('/admin')
              ? nextUrl
              : '/pa/trading/accounts';
        if (safeNext.startsWith('http')) {
          window.location.replace(safeNext);
        } else {
          router.replace(safeNext);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [nextUrl, router]);

  const landingBase = urls.isMultiSubdomain ? 'https://goltree.com' : '';
  const downloadUrl = `${landingBase}/download`;
  const statusUrl = `${landingBase}/status`;

  const openAccessibilityPanel = () => {
    window.dispatchEvent(new CustomEvent('goltree:open-a11y'));
  };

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
        nextUrl.startsWith('https://dash.goltree.com') ||
        nextUrl.startsWith('https://goltree.com')
      ) {
        window.location.href = nextUrl;
      } else {
        const safePath =
          nextUrl.startsWith('/') && !nextUrl.startsWith('/admin')
            ? nextUrl
            : '/pa/trading/accounts';
        router.replace(safePath);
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
    <div className="min-h-screen flex flex-col justify-between bg-[#F2F1EE] dark:bg-[#0C0C0E] text-stone-900 dark:text-[#F2F1EE] relative px-4 py-8">
      {/* Top-Right Theme Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        className="fixed top-5 right-6 z-20 h-9 w-9 rounded-full bg-stone-200/75 dark:bg-[#141418] border border-stone-300/75 dark:border-white/[0.08] flex items-center justify-center text-stone-700 dark:text-[#D5D2CA] hover:border-[#C2A773]/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/60"
      >
        {resolvedTheme === 'dark' ? <Sun className="w-[17px] h-[17px]" /> : <Moon className="w-[17px] h-[17px]" />}
      </button>

      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-[440px] bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.075] rounded-2xl p-6 sm:p-8 shadow-xl shadow-black/15 dark:shadow-black/45">
          {/* Goltree Logo */}
          <div className="flex items-center justify-center gap-2.5 mb-7">
            <img src="/images/goltree-logo.png" alt="Goltree" className="h-9 w-9 object-contain" />
            <span className="text-[26px] font-bold tracking-tight leading-none">
              <span className="text-stone-900 dark:text-[#F2F1EE]">Gol</span>
              <span className="text-[#C2A773]">tree</span>
            </span>
          </div>

          {/* Sign in / Create an Account Tabs */}
          <div className="flex items-center gap-6 border-b border-stone-200 dark:border-white/[0.08] mb-6 text-sm">
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setError(null);
              }}
              className={`pb-2.5 font-medium transition-colors relative ${
                tab === 'signin'
                  ? 'text-[#9A8050] dark:text-[#C2A773]'
                  : 'text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F2F1EE]'
              }`}
            >
              Sign in
              {tab === 'signin' && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#9A8050] dark:bg-[#C2A773] rounded-full" />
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
                  ? 'text-[#9A8050] dark:text-[#C2A773]'
                  : 'text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F2F1EE]'
              }`}
            >
              Create an Account
              {tab === 'signup' && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#9A8050] dark:bg-[#C2A773] rounded-full" />
              )}
            </button>
          </div>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#F23645]/10 border border-[#F23645]/30 text-[#C82836] dark:text-[#F23645] text-xs font-medium">
              {error}
            </div>
          )}

          {tab === 'signin' ? (
            <form onSubmit={submitSignIn} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-[#ECEAE4] mb-1.5">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-[#0C0C0E] border border-stone-300/80 dark:border-white/[0.1] text-sm text-stone-900 dark:text-[#F2F1EE] placeholder:text-stone-400 dark:placeholder:text-[#7B7973] focus:outline-none focus:border-[#C2A773]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-stone-700 dark:text-[#ECEAE4]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="inline-flex items-center gap-1 text-xs text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F2F1EE]"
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
                  className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-[#0C0C0E] border border-stone-300/80 dark:border-white/[0.1] text-sm text-stone-900 dark:text-[#F2F1EE] placeholder:text-stone-400 dark:placeholder:text-[#7B7973] focus:outline-none focus:border-[#C2A773]"
                />
              </div>

              {needsTotp && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-[#ECEAE4] mb-1.5">
                    2FA Authenticator Code
                  </label>
                  <input
                    type="text"
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="6-digit code"
                    className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-[#0C0C0E] border border-[#C2A773]/60 text-sm text-stone-900 dark:text-[#F2F1EE] font-mono tracking-widest focus:outline-none focus:border-[#C2A773]"
                  />
                </div>
              )}

              <div className="flex justify-end">
                <Link
                  href="/forgot-password"
                  className="text-xs text-stone-500 dark:text-[#98968F] underline underline-offset-2 hover:text-stone-900 dark:hover:text-[#F2F1EE]"
                >
                  Forgot password?
                </Link>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl goltree-gold-btn text-xs font-bold tracking-wider uppercase transition-all active:scale-[0.99] disabled:opacity-50"
              >
                {loading ? 'SIGNING IN...' : 'SIGN IN'}
              </button>

              <div className="relative py-2 flex items-center justify-center">
                <div className="w-full border-t border-stone-200 dark:border-white/[0.08]" />
                <span className="px-3 text-[11px] uppercase tracking-wider text-stone-400 dark:text-[#7B7973] bg-[#FAF9F7] dark:bg-[#141418] absolute">
                  OR
                </span>
              </div>

              <p className="text-center text-xs text-stone-500 dark:text-[#98968F]">
                Don&apos;t have an account?
              </p>

              <button
                type="button"
                onClick={() => setTab('signup')}
                className="w-full h-11 rounded-xl bg-stone-100/80 dark:bg-[#1C1C22] border border-stone-300/80 dark:border-white/[0.09] hover:border-[#C2A773]/50 text-xs font-semibold text-stone-900 dark:text-[#F2F1EE] transition-colors"
              >
                Create an Account
              </button>
            </form>
          ) : registeredEmail ? (
            <div className="space-y-5 py-2 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-[#C2A773]/15 border border-[#C2A773]/40 flex items-center justify-center text-[#9A8050] dark:text-[#C2A773]">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-bold tracking-tight text-stone-900 dark:text-[#F2F1EE]">
                  Welcome to Goltree
                </h2>
                <p className="text-xs leading-relaxed text-stone-600 dark:text-[#C4C1B8]">
                  Your account and <span className="font-semibold text-[#9A8050] dark:text-[#C2A773]">$10,000 Demo</span> trading
                  profile are ready.
                </p>
              </div>
              <div className="rounded-xl bg-stone-100/80 dark:bg-[#0C0C0E] border border-stone-200 dark:border-[#C2A773]/30 p-3.5 text-left flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773] shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed text-stone-600 dark:text-[#C4C1B8]">
                  We sent an email verification link to{' '}
                  <span className="font-semibold text-stone-900 dark:text-[#F2F1EE] break-all">
                    {registeredEmail}
                  </span>
                  . Please check your inbox and verify your email to unlock full account verification.
                </div>
              </div>
              <button
                type="button"
                onClick={() => router.replace('/pa/trading/accounts')}
                className="w-full h-11 rounded-xl goltree-gold-btn text-xs font-bold tracking-wider uppercase transition-all active:scale-[0.99]"
              >
                Continue to Personal Area
              </button>
            </div>
          ) : (
            <form onSubmit={submitSignUp} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-[#ECEAE4] mb-1.5">
                    First name
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-[#0C0C0E] border border-stone-300/80 dark:border-white/[0.1] text-sm text-stone-900 dark:text-[#F2F1EE] placeholder:text-stone-400 dark:placeholder:text-[#7B7973] focus:outline-none focus:border-[#C2A773]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-[#ECEAE4] mb-1.5">
                    Last name
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last name"
                    className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-[#0C0C0E] border border-stone-300/80 dark:border-white/[0.1] text-sm text-stone-900 dark:text-[#F2F1EE] placeholder:text-stone-400 dark:placeholder:text-[#7B7973] focus:outline-none focus:border-[#C2A773]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-[#ECEAE4] mb-1.5">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-[#0C0C0E] border border-stone-300/80 dark:border-white/[0.1] text-sm text-stone-900 dark:text-[#F2F1EE] placeholder:text-stone-400 dark:placeholder:text-[#7B7973] focus:outline-none focus:border-[#C2A773]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-stone-700 dark:text-[#ECEAE4]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="inline-flex items-center gap-1 text-xs text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F2F1EE]"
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
                  className="w-full h-11 px-3.5 rounded-xl bg-stone-50 dark:bg-[#0C0C0E] border border-stone-300/80 dark:border-white/[0.1] text-sm text-stone-900 dark:text-[#F2F1EE] placeholder:text-stone-400 dark:placeholder:text-[#7B7973] focus:outline-none focus:border-[#C2A773]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl goltree-gold-btn text-xs font-bold tracking-wider uppercase transition-all disabled:opacity-50"
              >
                {loading ? 'CREATING ACCOUNT...' : 'CREATE AN ACCOUNT'}
              </button>

              <p className="text-center text-xs text-stone-500 dark:text-[#98968F] pt-1">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => setTab('signin')}
                  className="text-[#9A8050] dark:text-[#C2A773] font-semibold hover:underline"
                >
                  Sign in
                </button>
              </p>
            </form>
          )}
        </div>
      </div>

      {/* Goltree Ecosystem & Legal Footer */}
      <footer className="mt-8 text-center text-[11px] text-stone-500 dark:text-[#98968F] space-y-3 max-w-xl mx-auto">
        <nav
          aria-label="Goltree quick links"
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11.5px] font-medium"
        >
          {/^https?:\/\//i.test(urls.landing) ? (
            <a
              href={urls.landing}
              className="inline-flex items-center gap-1 hover:text-stone-900 dark:hover:text-[#F2F1EE] transition-colors"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Back to Goltree</span>
            </a>
          ) : (
            <Link
              href={urls.landing}
              className="inline-flex items-center gap-1 hover:text-stone-900 dark:hover:text-[#F2F1EE] transition-colors"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Back to Goltree</span>
            </Link>
          )}
          <span className="text-stone-300 dark:text-white/15" aria-hidden="true">·</span>
          {/^https?:\/\//i.test(downloadUrl) ? (
            <a
              href={downloadUrl}
              className="inline-flex items-center gap-1 hover:text-[#9A8050] dark:hover:text-[#C2A773] transition-colors"
            >
              <Smartphone className="w-3 h-3" />
              <span>Download App</span>
            </a>
          ) : (
            <Link
              href={downloadUrl}
              className="inline-flex items-center gap-1 hover:text-[#9A8050] dark:hover:text-[#C2A773] transition-colors"
            >
              <Smartphone className="w-3 h-3" />
              <span>Download App</span>
            </Link>
          )}
          <span className="text-stone-300 dark:text-white/15" aria-hidden="true">·</span>
          {/^https?:\/\//i.test(statusUrl) ? (
            <a
              href={statusUrl}
              className="inline-flex items-center gap-1 hover:text-[#067663] dark:hover:text-[#089981] transition-colors"
            >
              <Radio className="w-3 h-3 text-[#067663] dark:text-[#089981]" />
              <span>System Status</span>
            </a>
          ) : (
            <Link
              href={statusUrl}
              className="inline-flex items-center gap-1 hover:text-[#067663] dark:hover:text-[#089981] transition-colors"
            >
              <Radio className="w-3 h-3 text-[#067663] dark:text-[#089981]" />
              <span>System Status</span>
            </Link>
          )}
          <span className="text-stone-300 dark:text-white/15" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={openAccessibilityPanel}
            className="inline-flex items-center gap-1 hover:text-stone-900 dark:hover:text-[#F2F1EE] transition-colors cursor-pointer"
          >
            <Globe className="w-3 h-3 text-[#9A8050] dark:text-[#C2A773]" />
            <span>Accessibility (Alt+A)</span>
          </button>
        </nav>

        <div className="space-y-1.5">
          <div>© 2026 Goltree</div>
          <p className="leading-relaxed">
            CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage.{' '}
            <Link href="/legal#risk" className="underline hover:text-stone-900 dark:hover:text-[#F2F1EE]">
              Terms &amp; Conditions
            </Link>
            ,{' '}
            <Link href="/legal#privacy" className="underline hover:text-stone-900 dark:hover:text-[#F2F1EE]">
              Privacy Policy
            </Link>
            ,{' '}
            <Link href="/legal#risk" className="underline hover:text-stone-900 dark:hover:text-[#F2F1EE]">
              Risk Disclosure
            </Link>{' '}
            and{' '}
            <Link href="/legal#security" className="underline hover:text-stone-900 dark:hover:text-[#F2F1EE]">
              AML Policy
            </Link>{' '}
            apply.
          </p>
        </div>
      </footer>
    </div>
  );
}
