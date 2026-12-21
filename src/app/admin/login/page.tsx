'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Shield, Lock, AlertCircle, HelpCircle, ArrowLeft, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

export default function AdminLoginPage() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [requiresTotp, setRequiresTotp] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: email.trim(),
          password,
          ...(requiresTotp && totpCode.trim() ? { totpCode: totpCode.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Invalid staff credentials.');
        setLoading(false);
        return;
      }
      if (data.requiresTotp) {
        setRequiresTotp(true);
        setLoading(false);
        return;
      }

      const host = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
      const target = host === 'admin.goltree.com' ? '/' : '/admin';
      window.location.assign(target);
    } catch {
      setError('Unable to reach the admin authentication server.');
      setLoading(false);
    }
  };

  const websiteHref =
    typeof window !== 'undefined' && window.location.hostname.toLowerCase() === 'admin.goltree.com'
      ? 'https://goltree.com'
      : '/';

  return (
    <div className="min-h-screen w-full bg-[#F4F7FC] dark:bg-[#080D18] hero-mesh text-[#0B1528] dark:text-[#F1F5F9] flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Top-Right Theme Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        className="fixed top-5 right-6 z-20 h-9 w-9 rounded-full bg-white dark:bg-[#0F172A] border border-[#DDE5F2] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(11,21,40,0.05)] flex items-center justify-center text-[#475569] dark:text-[#94A3B8] hover:text-[#2563EB] dark:hover:text-[#60A5FA] hover:border-[#2563EB]/50 transition-colors cursor-pointer"
      >
        {resolvedTheme === 'dark' ? <Sun className="w-[17px] h-[17px]" /> : <Moon className="w-[17px] h-[17px]" />}
      </button>

      <div className="relative z-10 w-full max-w-[420px]">
        {/* Brand header with Admin badge */}
        <div className="flex items-center justify-center gap-2.5 mb-8">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#4F46E5] flex items-center justify-center text-white font-display font-extrabold text-[18px] tracking-tight shadow-[0_4px_12px_-3px_rgba(37,99,235,0.45)]">
              G
            </span>
            <span className="font-display text-[21px] font-bold tracking-tight text-[#0B1528] dark:text-[#F1F5F9]">
              Gol<span className="text-[#2563EB] dark:text-[#60A5FA]">tree</span>
            </span>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-[#2563EB]/10 dark:bg-[#3B82F6]/15 text-[#1E40AF] dark:text-[#60A5FA] border border-[#2563EB]/20 dark:border-[#3B82F6]/25">
            <Shield className="w-3 h-3" />
            Admin
          </span>
        </div>

        {/* Auth card */}
        <div className="rounded-2xl bg-white dark:bg-[#0F172A] border border-[#DDE5F2] dark:border-[#1E293B] p-7 sm:p-8 shadow-[0_8px_30px_-12px_rgba(11,21,40,0.09)] dark:shadow-[0_20px_50px_-16px_rgba(0,0,0,0.65)]">
          <h1 className="font-display text-[22px] font-bold tracking-tight text-[#0B1528] dark:text-[#F1F5F9]">
            Admin sign in
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#475569] dark:text-[#94A3B8]">
            For Goltree staff. Every sign-in is recorded in the audit log and uses an isolated staff session.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl bg-[#E11D48]/10 border border-[#E11D48]/25 px-3.5 py-3 text-[13px] text-[#BE123C] dark:text-[#FB7185]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#E11D48] dark:text-[#FB7185]" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-[12px] font-semibold text-[#0B1528] dark:text-[#CBD5E1] mb-1.5"
              >
                Staff Email
              </label>
              <input
                id="admin-email"
                name="email"
                type="email"
                required
                autoFocus
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="admin@goltree.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#F8FAFD] dark:bg-[#080D18] border border-[#DDE5F2] dark:border-[#1E293B] px-3.5 text-[14px] text-[#0B1528] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-[12px] font-semibold text-[#0B1528] dark:text-[#CBD5E1] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  name="password"
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter staff password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-[#F8FAFD] dark:bg-[#080D18] border border-[#DDE5F2] dark:border-[#1E293B] pl-3.5 pr-11 text-[14px] text-[#0B1528] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#0B1528] dark:hover:text-[#F1F5F9] hover:bg-[#EEF3FA] dark:hover:bg-[#162033] transition-colors cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {requiresTotp && (
              <div>
                <label
                  htmlFor="admin-totp"
                  className="block text-[12px] font-semibold text-[#1E40AF] dark:text-[#60A5FA] mb-1.5"
                >
                  2FA Authenticator Code
                </label>
                <input
                  id="admin-totp"
                  name="totpCode"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  placeholder="6-digit code"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-[#F8FAFD] dark:bg-[#080D18] border border-[#2563EB]/50 px-3.5 text-[15px] tracking-[0.25em] font-mono tabular-nums text-[#0B1528] dark:text-[#F1F5F9] placeholder:tracking-normal placeholder:font-sans placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-[14px] flex items-center justify-center gap-2 shadow-[0_1px_2px_rgba(37,99,235,0.25)] transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {loading ? 'Signing in…' : requiresTotp ? 'Verify & Sign in' : 'Sign in'}
            </button>

            <div className="pt-1 flex flex-col items-center">
              <button
                type="button"
                onClick={() => setShowHelp((v) => !v)}
                aria-expanded={showHelp}
                className="inline-flex items-center gap-1.5 text-[12px] text-[#64748B] dark:text-[#94A3B8] hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Forgot the password?
              </button>

              {showHelp && (
                <div
                  role="note"
                  className="mt-3 w-full rounded-xl bg-[#F4F7FC] dark:bg-[#162033] border border-[#DDE5F2] dark:border-[#1E293B] px-3.5 py-3 text-[12px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]"
                >
                  Staff administrator access is managed exclusively by the Goltree super administrator via the{' '}
                  <code className="px-1.5 py-0.5 rounded bg-white dark:bg-[#080D18] border border-[#DDE5F2] dark:border-[#1E293B] text-[#1E40AF] dark:text-[#60A5FA] font-mono text-[11px]">
                    Staff &amp; Roles
                  </code>{' '}
                  workspace or server credentials. Regular client trader accounts cannot sign in here.
                </div>
              )}
            </div>
          </form>
        </div>

        {/* Footer link back to website */}
        <p className="mt-6 text-center text-[13px] text-[#64748B] dark:text-[#94A3B8]">
          <a
            href={websiteHref}
            className="inline-flex items-center gap-1.5 text-[#1E40AF] dark:text-[#60A5FA] font-medium hover:underline transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to the website
          </a>
        </p>
      </div>
    </div>
  );
}
