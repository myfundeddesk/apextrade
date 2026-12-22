import React from 'react';
import { GoltreeLoader } from '@/components/ui/GoltreeLoader';

export default function GlobalLoading() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#F3F1EC] dark:bg-[#0A0A0C]">
      <GoltreeLoader size="lg" showCrest label="Loading Goltree…" />
    </div>
  );
}
