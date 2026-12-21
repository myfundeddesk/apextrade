'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { GoltreeAuthScreen } from '@/components/auth/GoltreeAuthScreen';
import { getAppUrls } from '@/lib/urls';

const ALLOWED_EXTERNAL_ORIGINS = [
  'https://goltree.com',
  'https://dash.goltree.com',
  'https://tv.goltree.com',
];

function isAdminTarget(raw: string): boolean {
  const lower = raw.trim().toLowerCase();
  if (!lower) return false;
  if (lower === '/admin' || lower.startsWith('/admin/') || lower.startsWith('/admin?')) {
    return true;
  }
  if (lower.startsWith('https://admin.goltree.com') || lower.startsWith('http://admin.goltree.com')) {
    return true;
  }
  return false;
}

function resolveSafeNextUrl(rawNext: string | null): string {
  const fallback = getAppUrls().dashboard;
  if (!rawNext) return fallback;
  const trimmed = rawNext.trim();
  if (!trimmed || isAdminTarget(trimmed)) return fallback;

  if (trimmed.startsWith('/')) {
    if (
      trimmed.startsWith('//') ||
      trimmed.startsWith('/login') ||
      trimmed.startsWith('/register')
    ) {
      return fallback;
    }
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (
      ALLOWED_EXTERNAL_ORIGINS.includes(parsed.origin.toLowerCase()) &&
      !isAdminTarget(parsed.pathname)
    ) {
      return parsed.toString();
    }
  } catch {
    /* ignore malformed next URL */
  }
  return fallback;
}

function LoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get('next');
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    if (rawNext && isAdminTarget(rawNext)) {
      router.replace('/login');
    }
  }, [rawNext, router]);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: { id?: string } | null } | null) => {
        if (!active) return;
        if (data?.user) {
          const target = resolveSafeNextUrl(rawNext);
          if (/^https?:\/\//i.test(target)) {
            window.location.replace(target);
          } else {
            router.replace(target);
          }
          return;
        }
        setCheckingSession(false);
      })
      .catch(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, [rawNext, router]);

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#F2F1EE] dark:bg-[#0C0C0E] flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-xs font-medium text-stone-500 dark:text-[#98968F]">
          <span className="w-5 h-5 rounded-full border-2 border-stone-300 dark:border-white/10 border-t-[#9A8050] dark:border-t-[#C2A773] animate-spin" />
          <span>Checking session…</span>
        </div>
      </div>
    );
  }

  return <GoltreeAuthScreen initialTab="signin" />;
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0C0C0E]" />}>
      <LoginPageInner />
    </Suspense>
  );
}
