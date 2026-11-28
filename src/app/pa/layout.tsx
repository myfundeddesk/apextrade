import React from 'react';
import { PAShell } from '@/components/layout/PAShell';

export default function PersonalAreaLayout({ children }: { children: React.ReactNode }) {
  return <PAShell>{children}</PAShell>;
}
