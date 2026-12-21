'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Shield, Lock, AlertCircle, HelpCircle, ArrowLeft } from 'lucide-react';

export default function AdminLoginPage() {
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
    <div className="min-h-screen w-full bg-[#0C0C0E] text-[#F1F0EC] flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Subtle matte ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(640px 380px at 50% 0%, rgba(194,167,115,0.085), transparent 72%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[420px]">
        {/* Brand header with Admin badge (MFD parity) */}
        <div className="flex items-center justify-center gap-2.5 mb-8">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#C2A773] to-[#8B7449] flex items-center justify-center text-[#0C0C0E] font-bold text-[18px] tracking-tight shadow-inner">
              G
            </span>
            <span className="text-[20px] font-bold tracking-tight text-[#F1F0EC]">
              Goltree
            </span>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wider bg-[#C2A773]/15 text-[#C2A773] border border-[#C2A773]/30">
            <Shield className="w-3 h-3" />
            Admin
          </span>
        </div>

        {/* Auth card */}
        <div className="rounded-2xl bg-[#141418] border border-white/[0.08] p-7 sm:p-8 shadow-2xl shadow-black/50">
          <h1 className="text-[22px] font-semibold tracking-tight text-[#F1F0EC]">
            Admin sign in
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#98968F]">
            For Goltree staff. Every sign-in is recorded in the audit log and uses an isolated staff session.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl bg-[#F23645]/10 border border-[#F23645]/30 px-3.5 py-3 text-[13px] text-[#FF8C94]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#F23645]" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-[12px] font-medium text-[#C8C5BC] mb-1.5"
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
                className="w-full h-11 rounded-xl bg-[#0C0C0E] border border-white/[0.1] px-3.5 text-[14px] text-[#F1F0EC] placeholder:text-[#65635D] focus:outline-none focus:border-[#C2A773] focus:ring-2 focus:ring-[#C2A773]/20 transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-[12px] font-medium text-[#C8C5BC] mb-1.5"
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
                  className="w-full h-11 rounded-xl bg-[#0C0C0E] border border-white/[0.1] pl-3.5 pr-11 text-[14px] text-[#F1F0EC] placeholder:text-[#65635D] focus:outline-none focus:border-[#C2A773] focus:ring-2 focus:ring-[#C2A773]/20 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#98968F] hover:text-[#F1F0EC] hover:bg-white/[0.06] transition-colors"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {requiresTotp && (
              <div>
                <label
                  htmlFor="admin-totp"
                  className="block text-[12px] font-medium text-[#C2A773] mb-1.5"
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
                  className="w-full h-11 rounded-xl bg-[#0C0C0E] border border-[#C2A773]/40 px-3.5 text-[15px] tracking-[0.25em] font-mono text-[#F1F0EC] placeholder:tracking-normal placeholder:font-sans placeholder:text-[#65635D] focus:outline-none focus:border-[#C2A773] focus:ring-2 focus:ring-[#C2A773]/20"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl goltree-gold-btn font-semibold text-[14px] flex items-center justify-center gap-2 transition-opacity disabled:opacity-60 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {loading ? 'Signing in…' : requiresTotp ? 'Verify & Sign in' : 'Sign in'}
            </button>

            <div className="pt-1 flex flex-col items-center">
              <button
                type="button"
                onClick={() => setShowHelp((v) => !v)}
                aria-expanded={showHelp}
                className="inline-flex items-center gap-1.5 text-[12px] text-[#98968F] hover:text-[#C2A773] transition-colors cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Forgot the password?
              </button>

              {showHelp && (
                <div
                  role="note"
                  className="mt-3 w-full rounded-xl bg-[#1C1C22] border border-white/[0.08] px-3.5 py-3 text-[12px] leading-relaxed text-[#B5B2A9]"
                >
                  Staff administrator access is managed exclusively by the Goltree super administrator via the{' '}
                  <code className="px-1 py-0.5 rounded bg-black/40 text-[#C2A773] font-mono text-[11px]">
                    Staff &amp; Roles
                  </code>{' '}
                  workspace or server credentials. Regular client trader accounts cannot sign in here.
                </div>
              )}
            </div>
          </form>
        </div>

        {/* Footer link back to website */}
        <p className="mt-6 text-center text-[13px] text-[#98968F]">
          <a
            href={websiteHref}
            className="inline-flex items-center gap-1.5 text-[#C2A773] hover:text-[#D4BA87] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to the website
          </a>
        </p>
      </div>
    </div>
  );
}
