'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { apiFetch } from '@/lib/client-api';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { Button, Card } from '@/components/ui/AppleUI';

function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [resetDone, setResetDone] = useState(false);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ message?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setMessage(res.message || 'If an account exists for this email, a reset link has been sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process request.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Password must be at least 8 characters and include uppercase, lowercase, and a number.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
      setPassword('');
      setConfirmPassword('');
      setResetDone(true);
      setMessage('Your password has been updated. You can now sign in.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F1EE] dark:bg-[#0C0C0E] text-[#181715] dark:text-[#F1F0EC] flex flex-col overflow-x-hidden">
      <PublicHeader />

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight">
              {token ? 'Set new password' : 'Reset password'}
            </h1>
            <p className="text-sm text-stone-500 dark:text-[#98968F] mt-1">
              {token
                ? 'Choose a new password for your Goltree account.'
                : 'Enter your email and we will send a password reset link.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-[#C9626A]/35 bg-[#C9626A]/10 px-3.5 py-2.5 text-xs font-medium text-[#A1454D] dark:text-[#D98289]">
              {error}
            </div>
          )}

          {message && (
            <div className="mb-4 rounded-xl border border-[#4DA37E]/35 bg-[#4DA37E]/10 px-3.5 py-2.5 text-xs font-medium text-[#347D5F] dark:text-[#6AB896]">
              {message}
            </div>
          )}

          {token ? (
            resetDone ? (
              <Link href="/login" className="block">
                <Button size="lg" className="w-full min-h-[44px]">
                  Continue to sign in
                </Button>
              </Link>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-[#98968F] mb-1.5">
                    New password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 chars, upper, lower, number"
                    className="w-full h-11 px-3.5 rounded-xl bg-stone-200/50 dark:bg-[#1A1A20] border border-stone-300/70 dark:border-white/[0.08] text-base sm:text-sm outline-none focus:border-[#9E8453] dark:focus:border-[#C2A773]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-[#98968F] mb-1.5">
                    Confirm new password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full h-11 px-3.5 rounded-xl bg-stone-200/50 dark:bg-[#1A1A20] border border-stone-300/70 dark:border-white/[0.08] text-base sm:text-sm outline-none focus:border-[#9E8453] dark:focus:border-[#C2A773]"
                  />
                </div>
                <Button type="submit" size="lg" className="w-full min-h-[44px]" disabled={loading}>
                  {loading ? 'Updating…' : 'Update password'}
                </Button>
              </form>
            )
          ) : (
            <form onSubmit={handleRequestReset} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-[#98968F] mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@goltree.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-stone-200/50 dark:bg-[#1A1A20] border border-stone-300/70 dark:border-white/[0.08] text-base sm:text-sm outline-none focus:border-[#9E8453] dark:focus:border-[#C2A773]"
                />
              </div>
              <Button type="submit" size="lg" className="w-full min-h-[44px]" disabled={loading}>
                {loading ? 'Sending…' : 'Send reset link'}
              </Button>
            </form>
          )}

          <p className="mt-5 pt-4 border-t border-stone-300/60 dark:border-white/[0.065] text-center text-xs text-stone-500 dark:text-[#98968F]">
            <Link href="/login" className="font-medium text-[#947A49] dark:text-[#C2A773] hover:underline">
              Back to sign in
            </Link>
          </p>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F2F1EE] dark:bg-[#0C0C0E]" />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
