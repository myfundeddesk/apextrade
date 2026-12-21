'use client';

import React from 'react';
import { X } from 'lucide-react';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#947840]/45 dark:focus-visible:ring-[#C8AC70]/50 focus-visible:ring-offset-1 focus-visible:ring-offset-[#FCFBFA] dark:focus-visible:ring-offset-[#131317]';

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
      className={`bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] rounded-2xl shadow-[0_1px_2px_rgba(23,22,20,0.05)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.45)] ${
        onClick
          ? `cursor-pointer hover:border-[#947840]/45 dark:hover:border-[#C8AC70]/35 hover:shadow-[0_10px_28px_-14px_rgba(200,172,112,0.18)] transition-all duration-150 ${FOCUS_RING}`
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
    blue: 'bg-[#947840]/10 text-[#745B2B] dark:bg-[#C8AC70]/12 dark:text-[#D8BE86] border border-[#947840]/28 dark:border-[#C8AC70]/30',
    indigo: 'bg-[#EFECE4] text-[#5F5B52] dark:bg-[#1A1A20] dark:text-[#C8AC70] border border-[#E2DDD2] dark:border-white/[0.09]',
    emerald: 'bg-[#089981]/10 text-[#067663] dark:bg-[#10B981]/14 dark:text-[#34D399] border border-[#089981]/20 dark:border-[#10B981]/25',
    amber: 'bg-[#947840]/10 text-[#745B2B] dark:bg-[#C8AC70]/12 dark:text-[#D8BE86] border border-[#947840]/28 dark:border-[#C8AC70]/30',
    violet: 'bg-[#947840]/10 text-[#745B2B] dark:bg-[#C8AC70]/10 dark:text-[#C8AC70] border border-[#947840]/24 dark:border-[#C8AC70]/25',
    rose: 'bg-[#E11D48]/10 text-[#BE123C] dark:bg-[#F43F5E]/14 dark:text-[#FB7185] border border-[#E11D48]/20 dark:border-[#F43F5E]/25',
    cyan: 'bg-teal-500/10 text-teal-700 dark:bg-teal-500/14 dark:text-teal-300 border border-teal-500/20 dark:border-teal-500/25',
    orange: 'bg-[#B08342]/10 text-[#855E27] dark:bg-[#D4A663]/14 dark:text-[#E2BD84] border border-[#B08342]/24 dark:border-[#D4A663]/28',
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
    primary: 'goltree-gold-btn font-semibold',
    gold: 'goltree-gold-btn font-semibold',
    blue:
      'bg-[#171614] hover:bg-[#2A2824] dark:bg-[#F4F2EC] dark:hover:bg-white text-[#FCFBFA] dark:text-[#0B0B0E] border border-[#171614] dark:border-[#F4F2EC] shadow-[0_1px_2px_rgba(0,0,0,0.18)] font-semibold',
    secondary:
      'bg-[#EFECE4] hover:bg-[#E6E1D5] dark:bg-[#1A1A20] dark:hover:bg-[#23232B] text-[#171614] dark:text-[#F4F2EC] border border-[#E2DDD2] dark:border-white/[0.085] shadow-[0_1px_2px_rgba(23,22,20,0.04)]',
    outline:
      'bg-[#FCFBFA] dark:bg-transparent border border-[#E2DDD2] dark:border-white/[0.12] text-[#171614] dark:text-[#F4F2EC] hover:border-[#947840]/55 dark:hover:border-[#C8AC70]/50 hover:bg-[#947840]/[0.05] dark:hover:bg-[#C8AC70]/[0.08] hover:text-[#745B2B] dark:hover:text-[#D8BE86]',
    danger:
      'bg-[#E11D48]/10 text-[#BE123C] dark:bg-[#F43F5E]/12 dark:text-[#FB7185] hover:bg-[#E11D48]/16 border border-[#E11D48]/25 shadow-[0_1px_2px_rgba(23,22,20,0.04)]',
    ghost:
      'bg-transparent border border-transparent text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#171614] dark:hover:text-[#F4F2EC]',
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
      className={`inline-flex items-center p-1 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] ${className}`}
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
                ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] shadow-[0_1px_3px_rgba(200,172,112,0.28)]'
                : 'text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
            }`}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 leading-none rounded-full ${
                  active
                    ? 'bg-white/20 dark:bg-black/15 text-[#FCFBFA] dark:text-[#0B0B0E]'
                    : 'bg-[#FCFBFA] dark:bg-[#131317] text-[#5F5B52] dark:text-[#9E9A90] border border-[#E2DDD2] dark:border-white/[0.075]'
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
      {label && <span className="text-sm text-[#5F5B52] dark:text-[#C8C3B7]">{label}</span>}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors duration-200 cursor-pointer border border-black/5 dark:border-white/10 ${FOCUS_RING} ${
          checked ? 'bg-[#947840] dark:bg-[#C8AC70]' : 'bg-[#D6D0C4] dark:bg-[#2E2E38]'
        }`}
      >
        <span
          className={`inline-block h-[18px] w-[18px] rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.3)] transition-transform duration-200 ${
            checked ? 'translate-x-5 bg-[#FCFBFA] dark:bg-[#0B0B0E]' : 'translate-x-0 bg-[#FCFBFA]'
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
    neutral: 'bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#9E9A90] border border-[#E2DDD2] dark:border-white/[0.08]',
    blue: 'bg-[#947840]/10 dark:bg-[#C8AC70]/12 text-[#745B2B] dark:text-[#D8BE86] border border-[#947840]/28 dark:border-[#C8AC70]/30',
    green: 'bg-[#089981]/10 dark:bg-[#10B981]/14 text-[#067663] dark:text-[#34D399] border border-[#089981]/20 dark:border-[#10B981]/25',
    amber: 'bg-[#947840]/10 dark:bg-[#C8AC70]/12 text-[#745B2B] dark:text-[#D8BE86] border border-[#947840]/28 dark:border-[#C8AC70]/30',
    red: 'bg-[#E11D48]/10 dark:bg-[#F43F5E]/14 text-[#BE123C] dark:text-[#FB7185] border border-[#E11D48]/20 dark:border-[#F43F5E]/25',
    violet: 'bg-[#947840]/10 dark:bg-[#C8AC70]/10 text-[#745B2B] dark:text-[#D8BE86] border border-[#947840]/24 dark:border-[#C8AC70]/25',
    cyan: 'bg-teal-500/10 dark:bg-teal-500/14 text-teal-700 dark:text-teal-300 border border-teal-500/20 dark:border-teal-500/25',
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
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-[#5F5B52] dark:text-[#9E9A90] mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  badge,
  valueClassName = '',
  className = '',
}: {
  label: string;
  value: React.ReactNode;
  subtext?: React.ReactNode;
  badge?: React.ReactNode;
  valueClassName?: string;
  className?: string;
}) {
  return (
    <Card className={`p-4 sm:p-5 flex flex-col justify-between min-w-0 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#5F5B52] dark:text-[#9E9A90]">
          {label}
        </span>
        {badge}
      </div>
      <div
        className={`mt-2.5 text-2xl sm:text-[26px] font-display font-bold tracking-tight font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC] truncate ${valueClassName}`}
      >
        {value}
      </div>
      {subtext && (
        <div className="mt-3 pt-2.5 border-t border-[#E2DDD2] dark:border-white/[0.075] text-[11px] text-[#5F5B52] dark:text-[#9E9A90]">
          {subtext}
        </div>
      )}
    </Card>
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
      <div onClick={onClose} className="fixed inset-0 bg-[#0A0A0C]/65 backdrop-blur-[3px]" />
      <div className="relative z-10 w-full max-w-md bg-[#FCFBFA] dark:bg-[#131317] h-full border-l border-[#E2DDD2] dark:border-white/[0.08] shadow-[0_24px_60px_-12px_rgba(23,22,20,0.3)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.75)] flex flex-col">
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#E2DDD2] dark:border-white/[0.075]">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#5F5B52] dark:text-[#9E9A90] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className={`h-9 w-9 shrink-0 rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.08] flex items-center justify-center text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC] hover:border-[#947840]/45 dark:hover:border-[#C8AC70]/40 transition-colors cursor-pointer ${FOCUS_RING}`}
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
      <div onClick={onClose} className="fixed inset-0 bg-[#0A0A0C]/70 backdrop-blur-[3px]" />
      <div className="relative z-10 w-full max-w-lg bg-[#FCFBFA] dark:bg-[#131317] rounded-2xl border border-[#E2DDD2] dark:border-white/[0.08] shadow-[0_24px_60px_-12px_rgba(23,22,20,0.34)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.8)] p-5 sm:p-6 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="font-display text-base font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC] truncate">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className={`h-9 w-9 shrink-0 rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.08] flex items-center justify-center text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC] hover:border-[#947840]/45 dark:hover:border-[#C8AC70]/40 transition-colors cursor-pointer ${FOCUS_RING}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
