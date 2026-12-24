'use client';

import React from 'react';
import { useTheme } from '@/context/ThemeContext';

/**
 * Theme-adaptive showcase image for the Goltree Web Terminal.
 * Automatically swaps between crisp Dark Matte Obsidian and Warm Cashmere Light captures
 * when the user switches site theme (zero flash using CSS dark/light display toggle too).
 */
export function TerminalPreviewImage({
  className = 'w-full h-auto block object-cover',
  alt = 'Goltree Web Trading Terminal with TradingView Advanced Charts v34.0.0 and live tick-by-tick execution',
}: {
  className?: string;
  alt?: string;
}) {
  const { resolvedTheme } = useTheme();
  return (
    <div className="relative w-full overflow-hidden bg-[#FCFBFA] dark:bg-[#0A0A0C]">
      <img
        src="/images/terminal-preview-dark.png"
        alt={alt}
        className={`${className} hidden dark:block`}
        loading="lazy"
        data-theme-variant={resolvedTheme === 'dark' ? 'active' : 'inactive'}
      />
      <img
        src="/images/terminal-preview-light.png"
        alt={alt}
        className={`${className} block dark:hidden`}
        loading="lazy"
        data-theme-variant={resolvedTheme === 'light' ? 'active' : 'inactive'}
      />
    </div>
  );
}
