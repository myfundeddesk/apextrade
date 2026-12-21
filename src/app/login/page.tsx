'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { GoltreeAuthScreen } from '@/components/auth/GoltreeAuthScreen';
import { getAppUrls } from '@/lib/urls';

function sanitizeNextTarget(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('https://tv.goltree.com') || trimmed.startsWith('https://dash.goltree.com')) {
    return trimmed;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.startsWith('/admin')) {
    return trimmed;
  }
  return null;
}

function LoginPageContent() {
  const router = useRouter();
  const params = useSearchParams();
  const nextRaw = params.get('next');
  const expired = params.get('expired') === '1' || params.get('reauth') === '1';
  const [checked, setChecked] = useState(expired);

  useEffect(() => {
    if (expired) {
      setChecked(true);
      return;
    }
    let active = true;
    fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.user?.id) {
          const safeNext = sanitizeNextTarget(nextRaw);
          if (safeNext) {
            if (safeNext.startsWith('https://')) {
              window.location.replace(safeNext);
            } else {
              router.replace(safeNext);
            }
            return;
          }
          const urls = getAppUrls();
          const dashTarget = urls.isMultiSubdomain ? urls.dashboard : '/pa/trading/accounts';
          if (dashTarget.startsWith('https://')) {
            window.location.replace(dashTarget);
          } else {
            router.replace(dashTarget);
          }
          return;
        }
        setChecked(true);
      })
      .catch(() => {
        if (active) setChecked(true);
      });
    return () => {
      active = false;
    };
  }, [expired, nextRaw, router]);

  if (!checked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#F3F1EC] dark:bg-[#0A0A0C]">
        <span className="w-6 h-6 rounded-full border-2 border-[#E2DDD2] dark:border-[#24242C] border-t-[#947840] dark:border-t-[#C8AC70] animate-spin" />
        <span className="text-xs font-medium text-[#5F5B52] dark:text-[#9E9A90]">
          Checking session…
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F3F1EC] dark:bg-[#0A0A0C]">
      {expired && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#131317] border border-[#C8AC70]/35 text-[#F4F2EC] text-xs font-medium shadow-xl">
          Your session expired — please sign in again to continue.
        </div>
      )}
      <GoltreeAuthScreen initialTab="signin" />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F3F1EC] dark:bg-[#0A0A0C]">
          <span className="w-6 h-6 rounded-full border-2 border-[#E2DDD2] dark:border-[#24242C] border-t-[#947840] dark:border-t-[#C8AC70] animate-spin" />
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
