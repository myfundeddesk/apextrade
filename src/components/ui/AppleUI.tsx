'use client';

import React from 'react';
import { X } from 'lucide-react';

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
      className={`bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-white/[0.08] rounded-2xl ${
        onClick
          ? 'cursor-pointer hover:border-[#C9972C]/45 transition-all'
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
    emerald: 'bg-emerald-500/14 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 ring-1 ring-emerald-500/20',
    blue: 'bg-blue-500/14 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400 ring-1 ring-blue-500/20',
    amber: 'bg-[#C9972C]/15 text-[#B5872A] dark:bg-[#C9972C]/18 dark:text-[#E2B95B] ring-1 ring-[#C9972C]/30',
    violet: 'bg-violet-500/14 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400 ring-1 ring-violet-500/20',
    rose: 'bg-rose-500/14 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400 ring-1 ring-rose-500/20',
    cyan: 'bg-cyan-500/14 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400 ring-1 ring-cyan-500/20',
    indigo: 'bg-indigo-500/14 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400 ring-1 ring-indigo-500/20',
    orange: 'bg-orange-500/14 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400 ring-1 ring-orange-500/20',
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
    blue: 'bg-white text-zinc-950 hover:bg-zinc-100 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 font-semibold',
    secondary:
      'bg-zinc-100 dark:bg-[#18181D] text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-[#22222A] border border-zinc-200 dark:border-white/[0.1]',
    outline:
      'bg-transparent border border-zinc-300 dark:border-white/[0.14] text-zinc-900 dark:text-zinc-100 hover:border-[#C9972C]/60 hover:bg-[#C9972C]/10',
    danger:
      'bg-rose-500/12 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 border border-rose-500/20',
    ghost:
      'bg-transparent text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] hover:text-zinc-900 dark:hover:text-white',
  };
  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs font-semibold rounded-xl',
    md: 'px-4 py-2 text-sm font-semibold rounded-xl',
    lg: 'px-6 py-2.5 text-sm font-semibold rounded-xl',
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 transition-all duration-150 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none ${variants[variant]} ${sizes[size]} ${className}`}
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
      className={`inline-flex items-center p-1 rounded-xl bg-zinc-200/75 dark:bg-[#16161B] border border-zinc-200 dark:border-white/[0.08] ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
              active
                ? 'goltree-gold-btn text-white shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={`text-[11px] tabular-nums px-1.5 py-0.2 rounded-full ${
                  active ? 'bg-black/20 text-white' : 'bg-zinc-300/60 dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-300'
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
      {label && <span className="text-sm text-zinc-700 dark:text-zinc-300">{label}</span>}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors duration-200 ${
          checked ? 'bg-[#B5872A]' : 'bg-zinc-300 dark:bg-zinc-700'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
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
    neutral: 'bg-zinc-100 dark:bg-white/[0.07] text-zinc-700 dark:text-zinc-300 border border-zinc-200/80 dark:border-white/[0.08]',
    blue: 'bg-blue-500/12 text-blue-600 dark:text-blue-400 border border-blue-500/20',
    green: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20',
    amber: 'bg-[#C9972C]/15 text-[#B5872A] dark:text-[#E2B95B] border border-[#C9972C]/30',
    red: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/20',
    violet: 'bg-violet-500/12 text-violet-600 dark:text-violet-400 border border-violet-500/20',
    cyan: 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-400 border border-cyan-500/20',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${tones[tone]}`}>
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
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">{subtitle}</p>}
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
      <div onClick={onClose} className="fixed inset-0 bg-black/65 backdrop-blur-sm" />
      <div className="relative z-10 w-full max-w-md bg-white dark:bg-[#111114] h-full border-l border-zinc-200 dark:border-white/[0.08] shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200/80 dark:border-white/[0.08]">
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">{title}</h2>
            {subtitle && <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-zinc-100 dark:bg-white/[0.07] flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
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
      <div onClick={onClose} className="fixed inset-0 bg-black/70 backdrop-blur-sm" />
      <div className="relative z-10 w-full max-w-lg bg-white dark:bg-[#111114] rounded-2xl border border-zinc-200 dark:border-white/[0.1] shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-zinc-900 dark:text-white">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-zinc-100 dark:bg-white/[0.07] flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
