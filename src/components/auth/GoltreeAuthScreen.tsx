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
    <div className="min-h-screen flex flex-col justify-between bg-[#F4F7FC] dark:bg-[#080D18] hero-mesh text-[#0B1528] dark:text-[#F1F5F9] relative px-4 py-8">
      {/* Top-Right Theme Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        className="fixed top-5 right-6 z-20 h-9 w-9 rounded-full bg-white dark:bg-[#0F172A] border border-[#DDE5F2] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(11,21,40,0.05)] flex items-center justify-center text-[#475569] dark:text-[#94A3B8] hover:text-[#2563EB] dark:hover:text-[#60A5FA] hover:border-[#2563EB]/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/50 cursor-pointer"
      >
        {resolvedTheme === 'dark' ? <Sun className="w-[17px] h-[17px]" /> : <Moon className="w-[17px] h-[17px]" />}
      </button>

      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-[440px] bg-white dark:bg-[#0F172A] border border-[#DDE5F2] dark:border-[#1E293B] rounded-2xl p-6 sm:p-8 shadow-[0_12px_36px_-14px_rgba(11,21,40,0.1)] dark:shadow-[0_24px_56px_-18px_rgba(0,0,0,0.65)]">
          {/* Goltree Logo */}
          <div className="flex flex-col items-center text-center mb-6">
            <div className="flex items-center justify-center gap-2.5 mb-3">
              <span
                className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#4F46E5] text-white font-display font-extrabold text-[18px] inline-flex items-center justify-center shadow-[0_4px_12px_-3px_rgba(37,99,235,0.45)] select-none"
                aria-hidden="true"
              >
                G
              </span>
              <span className="font-display text-[24px] font-bold tracking-tight leading-none">
                <span className="text-[#0B1528] dark:text-[#F1F5F9]">Gol</span>
                <span className="text-[#2563EB] dark:text-[#60A5FA]">tree</span>
              </span>
            </div>
            <h1 className="font-display text-lg font-bold tracking-tight text-[#0B1528] dark:text-[#F1F5F9]">
              {tab === 'signin' ? 'Sign in to your client portal' : 'Open your trading account'}
            </h1>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
              {tab === 'signin'
                ? 'Access your live accounts, funding wallet, and TradingView terminal.'
                : 'Start with a free $10,000 practice demo or fund a live account from $10.'}
            </p>
          </div>

          {/* Sign in / Create an Account Tabs */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#EEF3FA] dark:bg-[#162033] border border-[#DDE5F2] dark:border-[#1E293B] mb-6 text-xs">
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setError(null);
              }}
              className={`h-9 rounded-lg font-semibold transition-all cursor-pointer ${
                tab === 'signin'
                  ? 'bg-white dark:bg-[#0F172A] text-[#0B1528] dark:text-[#F1F5F9] shadow-[0_1px_2px_rgba(11,21,40,0.08)]'
                  : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0B1528] dark:hover:text-[#F1F5F9]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                setError(null);
              }}
              className={`h-9 rounded-lg font-semibold transition-all cursor-pointer ${
                tab === 'signup'
                  ? 'bg-white dark:bg-[#0F172A] text-[#0B1528] dark:text-[#F1F5F9] shadow-[0_1px_2px_rgba(11,21,40,0.08)]'
                  : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0B1528] dark:hover:text-[#F1F5F9]'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#E11D48]/10 border border-[#E11D48]/25 text-[#BE123C] dark:text-[#FB7185] text-xs font-medium">
              {error}
            </div>
          )}

          {tab === 'signin' ? (
            <form onSubmit={submitSignIn} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0B1528] dark:text-[#CBD5E1] mb-1.5">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFD] dark:bg-[#080D18] border border-[#DDE5F2] dark:border-[#1E293B] text-sm text-[#0B1528] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 transition-colors"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#0B1528] dark:text-[#CBD5E1]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="inline-flex items-center gap-1 text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#0B1528] dark:hover:text-[#F1F5F9] cursor-pointer"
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
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFD] dark:bg-[#080D18] border border-[#DDE5F2] dark:border-[#1E293B] text-sm text-[#0B1528] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 transition-colors"
                />
              </div>

              {needsTotp && (
                <div>
                  <label className="block text-xs font-semibold text-[#1E40AF] dark:text-[#60A5FA] mb-1.5">
                    2FA Authenticator Code
                  </label>
                  <input
                    type="text"
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="6-digit code"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFD] dark:bg-[#080D18] border border-[#2563EB]/55 text-sm text-[#0B1528] dark:text-[#F1F5F9] font-mono tabular-nums tracking-widest focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
                  />
                </div>
              )}

              <div className="flex justify-end">
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#2563EB] dark:hover:text-[#60A5FA] underline underline-offset-2"
                >
                  Forgot password?
                </Link>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-sm font-semibold shadow-[0_1px_2px_rgba(37,99,235,0.25)] transition-all active:scale-[0.99] disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Signing in…' : 'Sign in'}
              </button>

              <div className="relative py-2 flex items-center justify-center">
                <div className="w-full border-t border-[#DDE5F2] dark:border-[#1E293B]" />
                <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] bg-white dark:bg-[#0F172A] absolute">
                  New to Goltree?
                </span>
              </div>

              <button
                type="button"
                onClick={() => setTab('signup')}
                className="w-full h-11 rounded-xl bg-[#EEF3FA] dark:bg-[#162033] border border-[#DDE5F2] dark:border-[#1E293B] hover:border-[#2563EB]/50 text-xs font-semibold text-[#0B1528] dark:text-[#F1F5F9] transition-colors cursor-pointer"
              >
                Create a free account
              </button>
            </form>
          ) : registeredEmail ? (
            <div className="space-y-5 py-2 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-[#2563EB]/10 border border-[#2563EB]/25 flex items-center justify-center text-[#2563EB] dark:text-[#60A5FA]">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-lg font-bold tracking-tight text-[#0B1528] dark:text-[#F1F5F9]">
                  Welcome to Goltree
                </h2>
                <p className="text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                  Your account and <span className="font-semibold text-[#1E40AF] dark:text-[#60A5FA]">$10,000 Demo</span> trading
                  profile are ready.
                </p>
              </div>
              <div className="rounded-xl bg-[#F4F7FC] dark:bg-[#162033] border border-[#DDE5F2] dark:border-[#1E293B] p-3.5 text-left flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                  We sent an email verification link to{' '}
                  <span className="font-semibold text-[#0B1528] dark:text-[#F1F5F9] break-all">
                    {registeredEmail}
                  </span>
                  . Please check your inbox and verify your email to unlock full account verification.
                </div>
              </div>
              <button
                type="button"
                onClick={() => router.replace('/pa/trading/accounts')}
                className="w-full h-11 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-sm font-semibold shadow-[0_1px_2px_rgba(37,99,235,0.25)] transition-all active:scale-[0.99] cursor-pointer"
              >
                Continue to Personal Area
              </button>
            </div>
          ) : (
            <form onSubmit={submitSignUp} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0B1528] dark:text-[#CBD5E1] mb-1.5">
                    First name
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFD] dark:bg-[#080D18] border border-[#DDE5F2] dark:border-[#1E293B] text-sm text-[#0B1528] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0B1528] dark:text-[#CBD5E1] mb-1.5">
                    Last name
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last name"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFD] dark:bg-[#080D18] border border-[#DDE5F2] dark:border-[#1E293B] text-sm text-[#0B1528] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1528] dark:text-[#CBD5E1] mb-1.5">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFD] dark:bg-[#080D18] border border-[#DDE5F2] dark:border-[#1E293B] text-sm text-[#0B1528] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 transition-colors"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#0B1528] dark:text-[#CBD5E1]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="inline-flex items-center gap-1 text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#0B1528] dark:hover:text-[#F1F5F9] cursor-pointer"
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
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFD] dark:bg-[#080D18] border border-[#DDE5F2] dark:border-[#1E293B] text-sm text-[#0B1528] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-sm font-semibold shadow-[0_1px_2px_rgba(37,99,235,0.25)] transition-all disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Creating account…' : 'Create Account'}
              </button>

              <p className="text-center text-xs text-[#64748B] dark:text-[#94A3B8] pt-1">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => setTab('signin')}
                  className="text-[#2563EB] dark:text-[#60A5FA] font-semibold hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </p>
            </form>
          )}
        </div>
      </div>

      {/* Goltree Ecosystem & Legal Footer */}
      <footer className="mt-8 text-center text-[11px] text-[#64748B] dark:text-[#94A3B8] space-y-3 max-w-xl mx-auto">
        <nav
          aria-label="Goltree quick links"
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11.5px] font-medium"
        >
          {/^https?:\/\//i.test(urls.landing) ? (
            <a
              href={urls.landing}
              className="inline-flex items-center gap-1 hover:text-[#0B1528] dark:hover:text-[#F1F5F9] transition-colors"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Back to Goltree</span>
            </a>
          ) : (
            <Link
              href={urls.landing}
              className="inline-flex items-center gap-1 hover:text-[#0B1528] dark:hover:text-[#F1F5F9] transition-colors"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Back to Goltree</span>
            </Link>
          )}
          <span className="text-[#CBD5E1] dark:text-[#334155]" aria-hidden="true">·</span>
          {/^https?:\/\//i.test(downloadUrl) ? (
            <a
              href={downloadUrl}
              className="inline-flex items-center gap-1 hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors"
            >
              <Smartphone className="w-3 h-3 text-[#2563EB] dark:text-[#60A5FA]" />
              <span>Download App</span>
            </a>
          ) : (
            <Link
              href={downloadUrl}
              className="inline-flex items-center gap-1 hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors"
            >
              <Smartphone className="w-3 h-3 text-[#2563EB] dark:text-[#60A5FA]" />
              <span>Download App</span>
            </Link>
          )}
          <span className="text-[#CBD5E1] dark:text-[#334155]" aria-hidden="true">·</span>
          {/^https?:\/\//i.test(statusUrl) ? (
            <a
              href={statusUrl}
              className="inline-flex items-center gap-1 hover:text-[#067663] dark:hover:text-[#10B981] transition-colors"
            >
              <Radio className="w-3 h-3 text-[#089981]" />
              <span>System Status</span>
            </a>
          ) : (
            <Link
              href={statusUrl}
              className="inline-flex items-center gap-1 hover:text-[#067663] dark:hover:text-[#10B981] transition-colors"
            >
              <Radio className="w-3 h-3 text-[#089981]" />
              <span>System Status</span>
            </Link>
          )}
          <span className="text-[#CBD5E1] dark:text-[#334155]" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={openAccessibilityPanel}
            className="inline-flex items-center gap-1 hover:text-[#0B1528] dark:hover:text-[#F1F5F9] transition-colors cursor-pointer"
          >
            <Globe className="w-3 h-3 text-[#2563EB] dark:text-[#60A5FA]" />
            <span>Accessibility (Alt+A)</span>
          </button>
        </nav>

        <div className="space-y-1.5">
          <div>© 2026 Goltree Markets Ltd</div>
          <p className="leading-relaxed">
            CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage.{' '}
            <Link href="/legal#risk" className="underline hover:text-[#0B1528] dark:hover:text-[#F1F5F9]">
              Terms &amp; Conditions
            </Link>
            ,{' '}
            <Link href="/legal#privacy" className="underline hover:text-[#0B1528] dark:hover:text-[#F1F5F9]">
              Privacy Policy
            </Link>
            ,{' '}
            <Link href="/legal#risk" className="underline hover:text-[#0B1528] dark:hover:text-[#F1F5F9]">
              Risk Disclosure
            </Link>{' '}
            and{' '}
            <Link href="/legal#security" className="underline hover:text-[#0B1528] dark:hover:text-[#F1F5F9]">
              AML Policy
            </Link>{' '}
            apply.
          </p>
        </div>
      </footer>
    </div>
  );
}
