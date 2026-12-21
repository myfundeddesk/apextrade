'use client';

import React from 'react';
import { X } from 'lucide-react';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/50 focus-visible:ring-offset-1 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#0F172A]';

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
      className={`bg-white dark:bg-[#0F172A] border border-[#DDE5F2] dark:border-[#1E293B] rounded-2xl shadow-[0_1px_2px_rgba(11,21,40,0.05)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.35)] ${
        onClick
          ? `cursor-pointer hover:border-[#2563EB]/45 dark:hover:border-[#3B82F6]/50 hover:shadow-[0_8px_24px_-12px_rgba(37,99,235,0.18)] transition-all duration-150 ${FOCUS_RING}`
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
  tone = 'blue',
  size = 'md',
  className = '',
}: {
  children: React.ReactNode;
  tone?: IconTone;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const tones: Record<IconTone, string> = {
    blue: 'bg-[#2563EB]/10 text-[#1E40AF] dark:bg-[#3B82F6]/15 dark:text-[#60A5FA] border border-[#2563EB]/20 dark:border-[#3B82F6]/25',
    indigo: 'bg-[#4F46E5]/10 text-[#3730A3] dark:bg-[#6366F1]/15 dark:text-[#818CF8] border border-[#4F46E5]/20 dark:border-[#6366F1]/25',
    emerald: 'bg-[#089981]/10 text-[#067663] dark:bg-[#10B981]/15 dark:text-[#34D399] border border-[#089981]/20 dark:border-[#10B981]/25',
    amber: 'bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 border border-amber-500/20 dark:border-amber-500/25',
    violet: 'bg-violet-500/10 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300 border border-violet-500/20 dark:border-violet-500/25',
    rose: 'bg-[#E11D48]/10 text-[#BE123C] dark:bg-[#F43F5E]/15 dark:text-[#FB7185] border border-[#E11D48]/20 dark:border-[#F43F5E]/25',
    cyan: 'bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 border border-sky-500/20 dark:border-sky-500/25',
    orange: 'bg-orange-500/10 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300 border border-orange-500/20 dark:border-orange-500/25',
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
      'bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white border border-[#2563EB] hover:border-[#1D4ED8] dark:border-[#3B82F6] font-semibold shadow-[0_1px_2px_rgba(37,99,235,0.22)]',
    gold:
      'bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white border border-[#2563EB] hover:border-[#1D4ED8] dark:border-[#3B82F6] font-semibold shadow-[0_1px_2px_rgba(37,99,235,0.22)]',
    blue:
      'bg-[#0B1528] hover:bg-[#162440] dark:bg-[#F1F5F9] dark:hover:bg-white text-white dark:text-[#0B1528] border border-[#0B1528] dark:border-[#F1F5F9] shadow-[0_1px_2px_rgba(11,21,40,0.12)] font-semibold',
    secondary:
      'bg-[#EEF3FA] hover:bg-[#E2EBF8] dark:bg-[#162033] dark:hover:bg-[#1E2B42] text-[#0B1528] dark:text-[#F1F5F9] border border-[#DDE5F2] dark:border-[#1E293B] shadow-[0_1px_2px_rgba(11,21,40,0.03)]',
    outline:
      'bg-white dark:bg-transparent border border-[#DDE5F2] dark:border-[#334155] text-[#0B1528] dark:text-[#F1F5F9] hover:border-[#2563EB]/60 dark:hover:border-[#3B82F6]/60 hover:bg-[#2563EB]/[0.04] dark:hover:bg-[#3B82F6]/[0.08] hover:text-[#1D4ED8] dark:hover:text-[#93C5FD]',
    danger:
      'bg-[#E11D48]/10 text-[#BE123C] dark:text-[#FB7185] hover:bg-[#E11D48]/16 border border-[#E11D48]/25 shadow-[0_1px_2px_rgba(11,21,40,0.03)]',
    ghost:
      'bg-transparent border border-transparent text-[#475569] dark:text-[#94A3B8] hover:bg-[#EEF3FA] dark:hover:bg-[#162033] hover:text-[#0B1528] dark:hover:text-[#F1F5F9]',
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
      className={`inline-flex items-center p-1 rounded-xl bg-[#EEF3FA] dark:bg-[#162033] border border-[#DDE5F2] dark:border-[#1E293B] ${className}`}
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
                ? 'bg-[#2563EB] dark:bg-[#3B82F6] text-white shadow-[0_1px_2px_rgba(37,99,235,0.28)]'
                : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0B1528] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 leading-none rounded-full ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-white dark:bg-[#0F172A] text-[#475569] dark:text-[#94A3B8] border border-[#DDE5F2] dark:border-[#1E293B]'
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
      {label && <span className="text-sm text-[#475569] dark:text-[#CBD5E1]">{label}</span>}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors duration-200 cursor-pointer border border-black/5 dark:border-white/10 ${FOCUS_RING} ${
          checked ? 'bg-[#2563EB] dark:bg-[#3B82F6]' : 'bg-[#CBD5E1] dark:bg-[#334155]'
        }`}
      >
        <span
          className={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow-[0_1px_3px_rgba(11,21,40,0.22)] transition-transform duration-200 ${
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
    neutral: 'bg-[#EEF3FA] dark:bg-[#162033] text-[#475569] dark:text-[#CBD5E1] border border-[#DDE5F2] dark:border-[#1E293B]',
    blue: 'bg-[#2563EB]/10 dark:bg-[#3B82F6]/15 text-[#1E40AF] dark:text-[#60A5FA] border border-[#2563EB]/20 dark:border-[#3B82F6]/25',
    green: 'bg-[#089981]/10 dark:bg-[#10B981]/15 text-[#067663] dark:text-[#34D399] border border-[#089981]/20 dark:border-[#10B981]/25',
    amber: 'bg-[#2563EB]/10 dark:bg-[#3B82F6]/15 text-[#1E40AF] dark:text-[#60A5FA] border border-[#2563EB]/20 dark:border-[#3B82F6]/25',
    red: 'bg-[#E11D48]/10 dark:bg-[#F43F5E]/15 text-[#BE123C] dark:text-[#FB7185] border border-[#E11D48]/20 dark:border-[#F43F5E]/25',
    violet: 'bg-[#4F46E5]/10 dark:bg-[#6366F1]/15 text-[#3730A3] dark:text-[#A5B4FC] border border-[#4F46E5]/20 dark:border-[#6366F1]/25',
    cyan: 'bg-sky-500/10 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/20 dark:border-sky-500/25',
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
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1528] dark:text-[#F1F5F9]">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">{subtitle}</p>}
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
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
          {label}
        </span>
        {badge}
      </div>
      <div
        className={`mt-2.5 text-2xl sm:text-[26px] font-display font-bold tracking-tight font-mono tabular-nums text-[#0B1528] dark:text-[#F1F5F9] truncate ${valueClassName}`}
      >
        {value}
      </div>
      {subtext && (
        <div className="mt-3 pt-2.5 border-t border-[#DDE5F2] dark:border-[#1E293B] text-[11px] text-[#64748B] dark:text-[#94A3B8]">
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
      <div onClick={onClose} className="fixed inset-0 bg-[#0B1528]/50 backdrop-blur-[3px]" />
      <div className="relative z-10 w-full max-w-md bg-white dark:bg-[#0F172A] h-full border-l border-[#DDE5F2] dark:border-[#1E293B] shadow-[0_24px_60px_-12px_rgba(11,21,40,0.3)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.65)] flex flex-col">
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#DDE5F2] dark:border-[#1E293B]">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold tracking-tight text-[#0B1528] dark:text-[#F1F5F9] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className={`h-9 w-9 shrink-0 rounded-full bg-[#EEF3FA] dark:bg-[#162033] border border-[#DDE5F2] dark:border-[#1E293B] flex items-center justify-center text-[#475569] dark:text-[#94A3B8] hover:text-[#0B1528] dark:hover:text-[#F1F5F9] hover:border-[#2563EB]/40 transition-colors cursor-pointer ${FOCUS_RING}`}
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
      <div onClick={onClose} className="fixed inset-0 bg-[#0B1528]/55 backdrop-blur-[3px]" />
      <div className="relative z-10 w-full max-w-lg bg-white dark:bg-[#0F172A] rounded-2xl border border-[#DDE5F2] dark:border-[#1E293B] shadow-[0_24px_60px_-12px_rgba(11,21,40,0.32)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.7)] p-5 sm:p-6 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="font-display text-base font-bold tracking-tight text-[#0B1528] dark:text-[#F1F5F9] truncate">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className={`h-9 w-9 shrink-0 rounded-full bg-[#EEF3FA] dark:bg-[#162033] border border-[#DDE5F2] dark:border-[#1E293B] flex items-center justify-center text-[#475569] dark:text-[#94A3B8] hover:text-[#0B1528] dark:hover:text-[#F1F5F9] hover:border-[#2563EB]/40 transition-colors cursor-pointer ${FOCUS_RING}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
