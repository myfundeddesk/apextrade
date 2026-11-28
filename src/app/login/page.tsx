'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { KeyRound, Lock, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Badge, Button, Card, IconBadge } from '@/components/ui/AppleUI';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get('next') || '/pa/trading/accounts';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [requiresTotp, setRequiresTotp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ requiresTotp?: boolean; user?: unknown }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
          ...(requiresTotp && totpCode.trim() ? { totpCode: totpCode.trim() } : {}),
        }),
      });
      if (res.requiresTotp) {
        setRequiresTotp(true);
        setLoading(false);
        return;
      }
      router.push(nextUrl);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setEmail('trader@apextrade.local');
    setPassword('Trader@1234');
    setError(null);
    setLoading(true);
    try {
      await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'trader@apextrade.local',
          password: 'Trader@1234',
        }),
      });
      router.push(nextUrl);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign in failed.');
      setLoading(false);
    }
  };

  const handleAdminLogin = async () => {
    setEmail('admin@apextrade.local');
    setPassword('Admin@1234');
    setError(null);
    setLoading(true);
    try {
      await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'admin@apextrade.local',
          password: 'Admin@1234',
        }),
      });
      router.push('/admin');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin sign in failed.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6FB] dark:bg-[#090D16] text-slate-900 dark:text-slate-50 flex flex-col hero-mesh">
      <PublicHeader />

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md overflow-hidden">
          <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-cyan-500 to-blue-600" />
          <div className="p-6 sm:p-8">
            <div className="flex items-start justify-between gap-3 mb-6">
              <div className="flex items-center gap-3">
                <IconBadge tone="emerald" size="lg">
                  <Lock className="w-5 h-5" />
                </IconBadge>
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    Sign in
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    Personal Area &amp; Web Terminal
                  </p>
                </div>
              </div>
              <Badge tone="green">2FA Ready</Badge>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={requiresTotp}
                  placeholder="name@example.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-60 transition-all"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Password</label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={requiresTotp}
                  placeholder="Enter your password"
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-60 transition-all"
                />
              </div>

              {requiresTotp && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    2FA Authenticator Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    autoFocus
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-digit code"
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-emerald-500/40 text-sm tracking-[0.25em] tabular-nums text-slate-900 dark:text-white outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              )}

              <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
                <KeyRound className="w-4 h-4" />
                {loading ? 'Signing in…' : requiresTotp ? 'Verify & Sign in' : 'Sign in'}
              </Button>
            </form>

            <div className="mt-5 pt-5 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 text-center mb-1">
                Instant 1-Click Access
              </div>

              <Button
                type="button"
                variant="gold"
                size="md"
                className="w-full"
                disabled={loading}
                onClick={handleDemoLogin}
              >
                <Sparkles className="w-4 h-4" />
                Sign in as Demo Trader (1-Click)
              </Button>

              <Button
                type="button"
                variant="blue"
                size="md"
                className="w-full"
                disabled={loading}
                onClick={handleAdminLogin}
              >
                <UserCheck className="w-4 h-4" />
                Sign in as Admin Console (1-Click)
              </Button>

              <div className="pt-2 flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>Protected by HttpOnly JWT &amp; TOTP 2FA</span>
              </div>

              <p className="pt-1 text-center text-xs text-slate-500 dark:text-slate-400">
                New to ApexTrade?{' '}
                <Link href="/register" className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline">
                  Create an account
                </Link>
              </p>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F3F6FB] dark:bg-[#090D16]" />}>
      <LoginForm />
    </Suspense>
  );
}
