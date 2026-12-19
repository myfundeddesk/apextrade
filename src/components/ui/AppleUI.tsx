'use client';

import React from 'react';
import { X } from 'lucide-react';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/60 focus-visible:ring-offset-1 focus-visible:ring-offset-[#FAF9F7] dark:focus-visible:ring-offset-[#141418]';

export function Card({
  children,
  className = '',
  onClick,
  id,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  id?: string;
}) {
  return (
    <div
      id={id}
      onClick={onClick}
      className={`bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/75 dark:border-white/[0.075] rounded-2xl shadow-[0_1px_2px_rgba(24,23,21,0.04),0_8px_24px_-18px_rgba(24,23,21,0.14)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.35),0_12px_28px_-18px_rgba(0,0,0,0.65)] ${
        onClick
          ? `cursor-pointer hover:border-[#C2A773]/55 hover:shadow-[0_6px_22px_-12px_rgba(154,128,80,0.28)] transition-all duration-150 ${FOCUS_RING}`
          : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

export type IconTone = 'emerald' | 'blue' | 'amber' | 'violet' | 'rose' | 'cyan' | 'indigo' | 'orange';

export function IconBadge({
  children,
  tone = 'amber',
  size = 'md',
  className = '',
}: {
  children: React.ReactNode;
  tone?: IconTone;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const tones: Record<IconTone, string> = {
    emerald: 'bg-[#3B8C6B]/14 text-[#347D5F] dark:bg-[#4DA37E]/14 dark:text-[#6AB896] border border-[#4DA37E]/24',
    blue: 'bg-[#4E6E9A]/14 text-[#425E85] dark:bg-[#6A8AB8]/14 dark:text-[#8AA6CF] border border-[#6A8AB8]/24',
    amber: 'bg-[#9E8453]/15 text-[#856D41] dark:bg-[#9E8453]/16 dark:text-[#C4A974] border border-[#9E8453]/28',
    violet: 'bg-[#6E5C94]/14 text-[#5D4C80] dark:bg-[#8B78B5]/14 dark:text-[#A898CC] border border-[#8B78B5]/24',
    rose: 'bg-[#B8545C]/14 text-[#A1454D] dark:bg-[#C9626A]/14 dark:text-[#D98289] border border-[#C9626A]/24',
    cyan: 'bg-[#4A7D8C]/14 text-[#3E6B78] dark:bg-[#6499A8]/14 dark:text-[#86B5C2] border border-[#6499A8]/24',
    indigo: 'bg-[#565E94]/14 text-[#484F80] dark:bg-[#737CB5]/14 dark:text-[#969ECE] border border-[#737CB5]/24',
    orange: 'bg-[#A66E46]/14 text-[#8F5D3A] dark:bg-[#C2865B]/14 dark:text-[#D4A07B] border border-[#C2865B]/24',
  };
  const sizes = {
    xs: 'h-6 w-6 rounded-lg',
    sm: 'h-8 w-8 rounded-xl',
    md: 'h-10 w-10 rounded-xl',
    lg: 'h-12 w-12 rounded-2xl',
  };
  return (
    <span className={`inline-flex items-center justify-center shrink-0 ${tones[tone]} ${sizes[size]} ${className}`}>
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  disabled = false,
  onClick,
}: {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost' | 'gold' | 'blue';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  onClick?: () => void;
}) {
  const variants = {
    primary:
      'goltree-gold-btn font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.16),inset_0_1px_0_rgba(255,255,255,0.16)] hover:shadow-[0_6px_16px_-6px_rgba(154,128,80,0.45)]',
    gold:
      'goltree-gold-btn font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.16),inset_0_1px_0_rgba(255,255,255,0.16)] hover:shadow-[0_6px_16px_-6px_rgba(154,128,80,0.45)]',
    blue:
      'bg-[#EAE7E0] text-[#181715] hover:bg-[#DFDBD2] dark:bg-[#EAE7E0] dark:text-[#141418] dark:hover:bg-[#DDD8CE] border border-stone-300/80 dark:border-white/15 shadow-[0_1px_2px_rgba(0,0,0,0.08)] font-semibold',
    secondary:
      'bg-stone-200/80 dark:bg-[#1B1B22] text-stone-900 dark:text-[#ECEAE4] hover:bg-stone-300/75 dark:hover:bg-[#23232C] border border-stone-300/80 dark:border-white/[0.09] shadow-[0_1px_2px_rgba(0,0,0,0.05)]',
    outline:
      'bg-transparent border border-stone-300/90 dark:border-white/[0.13] text-stone-800 dark:text-[#ECEAE4] hover:border-[#C2A773]/65 hover:bg-[#9A8050]/[0.08] hover:text-stone-950 dark:hover:text-white',
    danger:
      'bg-[#C9626A]/12 text-[#A84850] dark:text-[#DF8990] hover:bg-[#C9626A]/20 border border-[#C9626A]/28 shadow-[0_1px_2px_rgba(0,0,0,0.04)]',
    ghost:
      'bg-transparent border border-transparent text-stone-600 dark:text-[#98968F] hover:bg-stone-200/65 dark:hover:bg-white/[0.06] hover:text-stone-900 dark:hover:text-[#F1F0EC]',
  };
  const sizes = {
    sm: 'min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-xl',
    md: 'min-h-[42px] px-4 py-2 text-sm font-semibold rounded-xl',
    lg: 'min-h-[46px] px-6 py-2.5 text-sm font-semibold rounded-xl',
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 select-none cursor-pointer transition-all duration-150 active:scale-[0.985] disabled:opacity-40 disabled:pointer-events-none ${FOCUS_RING} ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className = '',
}: {
  options: { label: string; value: T; count?: number }[];
  value: T;
  onChange: (val: T) => void;
  className?: string;
}) {
  return (
    <div
      className={`inline-flex items-center p-1 rounded-xl bg-stone-200/80 dark:bg-[#19191F] border border-stone-300/75 dark:border-white/[0.08] shadow-inner ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`min-h-[34px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${FOCUS_RING} ${
              active
                ? 'goltree-gold-btn shadow-[0_1px_3px_rgba(0,0,0,0.16)]'
                : 'text-stone-600 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
            }`}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={`text-[11px] tabular-nums px-1.5 py-0.5 leading-none rounded-full ${
                  active ? 'bg-black/20 text-[#FAF9F6]' : 'bg-stone-300/75 dark:bg-white/[0.08] text-stone-600 dark:text-[#B5B2AA]'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}) {
  return (
    <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
      {label && <span className="text-sm text-stone-700 dark:text-[#D5D2CA]">{label}</span>}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors duration-200 cursor-pointer border border-black/10 dark:border-white/[0.08] ${FOCUS_RING} ${
          checked ? 'bg-[#9A8050]' : 'bg-stone-300 dark:bg-[#2A2A32]'
        }`}
      >
        <span
          className={`inline-block h-[18px] w-[18px] rounded-full bg-[#FAF9F7] shadow-[0_1px_3px_rgba(0,0,0,0.28)] transition-transform duration-200 ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'blue' | 'green' | 'amber' | 'red' | 'violet' | 'cyan';
}) {
  const tones = {
    neutral: 'bg-stone-200/75 dark:bg-white/[0.065] text-stone-700 dark:text-[#C4C1B8] border border-stone-300/75 dark:border-white/[0.08]',
    blue: 'bg-[#6A8AB8]/14 text-[#425E85] dark:text-[#8AA6CF] border border-[#6A8AB8]/25',
    green: 'bg-[#4DA37E]/14 text-[#347D5F] dark:text-[#6AB896] border border-[#4DA37E]/25',
    amber: 'bg-[#9E8453]/16 text-[#856D41] dark:text-[#C4A974] border border-[#9E8453]/30',
    red: 'bg-[#C9626A]/14 text-[#A1454D] dark:text-[#D98289] border border-[#C9626A]/25',
    violet: 'bg-[#8B78B5]/14 text-[#5D4C80] dark:text-[#A898CC] border border-[#8B78B5]/25',
    cyan: 'bg-[#6499A8]/14 text-[#3E6B78] dark:text-[#86B5C2] border border-[#6499A8]/25',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-[0.01em] ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900 dark:text-[#F1F0EC]">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-stone-500 dark:text-[#98968F] mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div onClick={onClose} className="fixed inset-0 bg-black/60 backdrop-blur-[3px]" />
      <div className="relative z-10 w-full max-w-md bg-[#FAF9F7] dark:bg-[#141418] h-full border-l border-stone-300/80 dark:border-white/[0.08] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.55)] flex flex-col">
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-stone-200/90 dark:border-white/[0.07]">
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-tight text-stone-900 dark:text-[#F1F0EC] truncate">{title}</h2>
            {subtitle && <p className="text-xs text-stone-500 dark:text-[#98968F] mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className={`h-9 w-9 shrink-0 rounded-full bg-stone-200/75 dark:bg-white/[0.07] border border-stone-300/60 dark:border-white/[0.08] flex items-center justify-center text-stone-600 dark:text-[#B5B2AA] hover:text-stone-900 dark:hover:text-[#F1F0EC] hover:bg-stone-300/70 dark:hover:bg-white/[0.12] transition-colors cursor-pointer ${FOCUS_RING}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div onClick={onClose} className="fixed inset-0 bg-black/65 backdrop-blur-[3px]" />
      <div className="relative z-10 w-full max-w-lg bg-[#FAF9F7] dark:bg-[#141418] rounded-2xl border border-stone-300/80 dark:border-white/[0.09] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.6)] p-5 sm:p-6 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="text-base font-bold tracking-tight text-stone-900 dark:text-[#F1F0EC] truncate">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className={`h-9 w-9 shrink-0 rounded-full bg-stone-200/75 dark:bg-white/[0.07] border border-stone-300/60 dark:border-white/[0.08] flex items-center justify-center text-stone-600 dark:text-[#B5B2AA] hover:text-stone-900 dark:hover:text-[#F1F0EC] hover:bg-stone-300/70 dark:hover:bg-white/[0.12] transition-colors cursor-pointer ${FOCUS_RING}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
