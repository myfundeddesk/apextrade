'use client';

import React from 'react';

interface GoltreeLoaderProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  showCrest?: boolean;
  className?: string;
}

/**
 * Signature Goltree animated candlestick + golden pulse loader.
 * Replaces generic spinner circles across web pages, terminal, login, and admin.
 */
export function GoltreeLoader({
  size = 'md',
  label,
  showCrest = false,
  className = '',
}: GoltreeLoaderProps) {
  const barConfig =
    size === 'sm'
      ? { wrap: 'h-5 gap-1', bar: 'w-[3px] rounded-full', h: ['h-3', 'h-5', 'h-3.5', 'h-4'] }
      : size === 'lg'
        ? { wrap: 'h-10 gap-2', bar: 'w-[5px] rounded-full', h: ['h-6', 'h-10', 'h-7', 'h-9'] }
        : { wrap: 'h-7 gap-1.5', bar: 'w-[4px] rounded-full', h: ['h-4', 'h-7', 'h-5', 'h-6'] };

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex flex-col items-center justify-center gap-2.5 select-none ${className}`}
    >
      <div className="relative flex items-center justify-center">
        {showCrest && (
          <div className="relative mr-3 flex items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-[#C8AC70]/25 animate-ping" />
            <img
              src="/images/goltree-logo.png"
              alt=""
              aria-hidden="true"
              className={`relative rounded-full object-contain ${
                size === 'lg' ? 'w-10 h-10' : size === 'sm' ? 'w-6 h-6' : 'w-8 h-8'
              }`}
            />
          </div>
        )}
        <div className={`flex items-end ${barConfig.wrap}`} aria-hidden="true">
          <span
            className={`${barConfig.bar} ${barConfig.h[0]} bg-gradient-to-t from-[#947840] via-[#C8AC70] to-[#E6D09E] gt-candle-bar gt-candle-1`}
          />
          <span
            className={`${barConfig.bar} ${barConfig.h[1]} bg-gradient-to-t from-[#089981] to-[#34D399] gt-candle-bar gt-candle-2`}
          />
          <span
            className={`${barConfig.bar} ${barConfig.h[2]} bg-gradient-to-t from-[#947840] via-[#C8AC70] to-[#E6D09E] gt-candle-bar gt-candle-3`}
          />
          <span
            className={`${barConfig.bar} ${barConfig.h[3]} bg-gradient-to-t from-[#089981] to-[#34D399] gt-candle-bar gt-candle-4`}
          />
        </div>
      </div>
      {label && (
        <span className="text-[11px] font-medium tracking-[0.04em] text-[#5F5B52] dark:text-[#9E9A90]">
          {label}
        </span>
      )}
    </div>
  );
}
