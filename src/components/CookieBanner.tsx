'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Cookie } from 'lucide-react';

const STORAGE_KEY = 'goltree_cookie_ok';

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) !== 'true') {
        setVisible(true);
      }
    } catch {
      /* ignore storage access errors */
    }
  }, []);

  if (!visible) return null;

  const accept = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, 'true');
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      id="cookie-consent-banner"
      role="region"
      aria-label="Cookie notice"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100vw-1.5rem)] max-w-xl"
    >
      <div className="rounded-2xl sm:rounded-full bg-[#FAF9F7]/95 dark:bg-[#141418]/95 backdrop-blur-md border border-stone-300/80 dark:border-white/[0.11] shadow-[0_18px_42px_-16px_rgba(0,0,0,0.45)] px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="hidden sm:inline-flex h-7 w-7 shrink-0 rounded-full bg-[#9E8453]/15 border border-[#9E8453]/25 items-center justify-center text-[#947A49] dark:text-[#C8AD79]">
            <Cookie className="w-3.5 h-3.5" />
          </span>
          <p className="text-[11.5px] sm:text-xs text-stone-700 dark:text-[#C4C1B8] leading-snug">
            We only use essential cookies to keep you signed in and sync your theme across Goltree.{' '}
            <Link
              href="/legal#privacy"
              className="font-semibold text-[#856D41] dark:text-[#D4BA87] underline underline-offset-2 hover:opacity-80 whitespace-nowrap"
            >
              Cookie policy
            </Link>
          </p>
        </div>
        <button
          type="button"
          onClick={accept}
          className="shrink-0 h-8 px-4 rounded-full bg-stone-200/90 dark:bg-[#1E1E26] border border-stone-300/90 dark:border-white/[0.1] text-xs font-semibold text-stone-900 dark:text-[#F1F0EC] hover:border-[#9E8453]/60 hover:bg-[#9E8453]/15 transition-colors"
        >
          OK
        </button>
      </div>
    </div>
  );
}
