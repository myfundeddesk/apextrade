import React from 'react';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { PAShell } from '@/components/layout/PAShell';

export const dynamic = 'force-dynamic';

export default async function PersonalAreaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Server-side DB session validation: if a cookie is revoked, stale, or expired after
  // redeploy/logout, clear it cleanly via session-reset and redirect to login immediately —
  // so NO /pa/* page can EVER show "You need to sign in." or "$0.00" deadlock!
  const user = await getCurrentUser();
  if (!user) {
    redirect('/api/auth/session-reset');
  }
  return <PAShell>{children}</PAShell>;
}
