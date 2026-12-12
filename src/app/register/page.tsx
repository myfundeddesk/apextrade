'use client';

import React, { Suspense } from 'react';
import { GoltreeAuthScreen } from '@/components/auth/GoltreeAuthScreen';

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#09090B]" />}>
      <GoltreeAuthScreen initialTab="signup" />
    </Suspense>
  );
}
