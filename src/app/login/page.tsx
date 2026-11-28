'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { apiFetch } from '@/lib/client-api';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Button, Card } from '@/components/ui/AppleUI';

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
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7] flex flex-col">
      <PublicHeader />

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Access your ApexTrade Personal Area and Web Terminal.
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-[#FF3B30]/30 bg-[#FF3B30]/10 px-3.5 py-2.5 text-xs text-[#D70015] dark:text-[#FF453A]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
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
                className="w-full h-10 px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-sm outline-none focus:border-zinc-900 dark:focus:border-white disabled:opacity-60"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Password</label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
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
                className="w-full h-10 px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-sm outline-none focus:border-zinc-900 dark:focus:border-white disabled:opacity-60"
              />
            </div>

            {requiresTotp && (
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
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
                  className="w-full h-10 px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-sm tracking-[0.25em] tabular-nums outline-none focus:border-zinc-900 dark:focus:border-white"
                />
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? 'Signing in…' : requiresTotp ? 'Verify & Sign in' : 'Sign in'}
            </Button>
          </form>

          <div className="mt-4 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3">
            <Button
              type="button"
              variant="secondary"
              size="md"
              className="w-full"
              disabled={loading}
              onClick={handleDemoLogin}
            >
              Sign in as Demo Trader (1-Click)
            </Button>

            <Button
              type="button"
              variant="outline"
              size="md"
              className="w-full"
              disabled={loading}
              onClick={handleAdminLogin}
            >
              Sign in as Admin Console (1-Click)
            </Button>

            <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
              New to ApexTrade?{' '}
              <Link href="/register" className="font-medium text-zinc-900 dark:text-white hover:underline">
                Create an account
              </Link>
            </p>
          </div>
        </Card>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F5F7] dark:bg-black" />}>
      <LoginForm />
    </Suspense>
  );
}
