'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarDays,
  CandlestickChart,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  History,
  RotateCcw,
  Server,
  Shield,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatDateTime, formatPrice } from '@/lib/money';
import { LEVERAGE_OPTIONS } from '@/lib/types';
import { InstrumentIcon } from '@/components/InstrumentIcon';
import { Button, Drawer } from '@/components/ui/AppleUI';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/60';

export interface AccountDailyResultItem {
  date: string;
  pnlCents: number;
  trades: number;
  wins: number;
  volume: number;
}

export interface AccountTimelineItem {
  id: string;
  kind: string;
  title: string;
  subtitle: string;
  amountCents: number;
  at: string;
}

export interface LiveOpenPositionItem {
  id: string;
  ticket: number;
  accountId: string;
  accountNumber: number;
  accountMode: string;
  symbol: string;
  category: string;
  digits: number;
  side: 'BUY' | 'SELL';
  volume: number;
  openPrice: number;
  currentPrice: number;
  stopLoss: number | null;
  takeProfit: number | null;
  profitCents: number;
  marginCents: number;
  openedAt: string;
}

export interface AccountDrawerItem {
  id: string;
  number: number;
  nickname?: string | null;
  mode: 'REAL' | 'DEMO';
  type: string;
  currency?: string;
  leverage: number;
  status: string;
}

function ModalShell({
  open,
  onClose,
  title,
  subtitle,
  icon,
  maxWidth = 'max-w-2xl',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div onClick={onClose} className="fixed inset-0 bg-black/70 backdrop-blur-[3px]" />
      <div
        className={`relative z-10 w-full ${maxWidth} bg-[#FAF9F7] dark:bg-[#141418] rounded-2xl border border-stone-300/80 dark:border-white/[0.09] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.65)] flex flex-col max-h-[88dvh] overflow-hidden`}
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-stone-200/85 dark:border-white/[0.07]">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon && (
              <span className="h-8 w-8 rounded-xl bg-[#9E8453]/15 border border-[#9E8453]/25 text-[#9A8050] dark:text-[#C2A773] inline-flex items-center justify-center shrink-0">
                {icon}
              </span>
            )}
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold tracking-tight text-stone-900 dark:text-[#F1F0EC] truncate">
                {title}
              </h3>
              {subtitle && (
                <p className="text-[11px] text-stone-500 dark:text-[#98968F] truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className={`h-8 w-8 shrink-0 rounded-full bg-stone-200/75 dark:bg-white/[0.07] border border-stone-300/60 dark:border-white/[0.08] flex items-center justify-center text-stone-600 dark:text-[#B5B2AA] hover:text-stone-900 dark:hover:text-[#F1F0EC] cursor-pointer ${FOCUS_RING}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}

/* ============================================================================
   1. Daily Results Modal
   ============================================================================ */
export function DailyResultsModal({
  open,
  onClose,
  accountNumber,
  accountMode,
  accountType,
  dailyResults,
  hideBalance,
}: {
  open: boolean;
  onClose: () => void;
  accountNumber: number;
  accountMode: string;
  accountType: string;
  dailyResults: AccountDailyResultItem[];
  hideBalance: boolean;
}) {
  const summary = useMemo(() => {
    let totalPnl = 0;
    let totalTrades = 0;
    let totalWins = 0;
    let totalVol = 0;
    let maxAbs = 0;
    let greenDays = 0;
    for (const r of dailyResults) {
      totalPnl += r.pnlCents;
      totalTrades += r.trades;
      totalWins += r.wins;
      totalVol += r.volume;
      maxAbs = Math.max(maxAbs, Math.abs(r.pnlCents));
      if (r.pnlCents > 0) greenDays += 1;
    }
    return {
      totalPnl,
      totalTrades,
      totalWins,
      totalVol,
      maxAbs,
      greenDays,
      winRate: totalTrades > 0 ? (totalWins / totalTrades) * 100 : 0,
    };
  }, [dailyResults]);

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={`Daily Results · #${accountNumber}`}
      subtitle={`${accountMode} · ${accountType.replace(/_/g, ' ')} · Last ${dailyResults.length} active days`}
      icon={<CalendarDays className="w-4 h-4" />}
    >
      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
        <div className="rounded-xl bg-stone-100/80 dark:bg-[#191920] border border-stone-200/85 dark:border-white/[0.06] p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
            Net Realized
          </div>
          <div
            className={`text-sm font-extrabold tabular-nums mt-0.5 ${
              summary.totalPnl >= 0
                ? 'text-[#347D5F] dark:text-[#6AB896]'
                : 'text-[#A1454D] dark:text-[#D98289]'
            }`}
          >
            {formatUsdCents(summary.totalPnl, { hide: hideBalance, sign: true })}
          </div>
        </div>
        <div className="rounded-xl bg-stone-100/80 dark:bg-[#191920] border border-stone-200/85 dark:border-white/[0.06] p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
            Win Rate
          </div>
          <div className="text-sm font-extrabold tabular-nums text-stone-900 dark:text-[#F1F0EC] mt-0.5">
            {summary.winRate.toFixed(1)}%
          </div>
        </div>
        <div className="rounded-xl bg-stone-100/80 dark:bg-[#191920] border border-stone-200/85 dark:border-white/[0.06] p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
            Green Days
          </div>
          <div className="text-sm font-extrabold tabular-nums text-stone-900 dark:text-[#F1F0EC] mt-0.5">
            {summary.greenDays} / {dailyResults.length}
          </div>
        </div>
        <div className="rounded-xl bg-stone-100/80 dark:bg-[#191920] border border-stone-200/85 dark:border-white/[0.06] p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
            Volume
          </div>
          <div className="text-sm font-extrabold tabular-nums text-stone-900 dark:text-[#F1F0EC] mt-0.5">
            {summary.totalVol.toFixed(2)} lots
          </div>
        </div>
      </div>

      {dailyResults.length === 0 ? (
        <div className="py-12 text-center rounded-xl border border-dashed border-stone-300 dark:border-white/[0.08]">
          <CalendarDays className="w-7 h-7 text-stone-400 dark:text-[#6E6C66] mx-auto mb-2" />
          <p className="text-xs font-medium text-stone-500 dark:text-[#98968F]">
            No closed trading sessions recorded on this account yet.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {dailyResults.map((row) => {
            const winPct = row.trades > 0 ? Math.round((row.wins / row.trades) * 100) : 0;
            const barWidth =
              summary.maxAbs > 0
                ? Math.max(6, Math.round((Math.abs(row.pnlCents) / summary.maxAbs) * 100))
                : 0;
            const positive = row.pnlCents >= 0;
            return (
              <div
                key={row.date}
                className="rounded-xl bg-stone-100/65 dark:bg-[#18181F] border border-stone-200/80 dark:border-white/[0.055] px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="flex items-center justify-between sm:justify-start gap-3 min-w-0">
                  <span className="font-mono text-xs font-bold text-stone-900 dark:text-[#F1F0EC] tabular-nums shrink-0">
                    {row.date}
                  </span>
                  <div className="flex items-center gap-2 text-[11px] text-stone-500 dark:text-[#98968F] tabular-nums">
                    <span>
                      {row.trades} {row.trades === 1 ? 'trade' : 'trades'}
                    </span>
                    <span>·</span>
                    <span className="text-[#347D5F] dark:text-[#6AB896] font-semibold">
                      {row.wins}W ({winPct}%)
                    </span>
                    <span>·</span>
                    <span>{row.volume.toFixed(2)} lots</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 sm:min-w-[180px] justify-end">
                  <div className="flex-1 sm:w-20 h-1.5 rounded-full bg-stone-300/65 dark:bg-white/[0.07] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${positive ? 'bg-[#4DA37E]' : 'bg-[#C9626A]'}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                  <span
                    className={`text-xs font-extrabold tabular-nums min-w-[78px] text-right ${
                      positive
                        ? 'text-[#347D5F] dark:text-[#6AB896]'
                        : 'text-[#A1454D] dark:text-[#D98289]'
                    }`}
                  >
                    {formatUsdCents(row.pnlCents, { hide: hideBalance, sign: true })}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ModalShell>
  );
}

/* ============================================================================
   2. Account Activity Timeline Modal
   ============================================================================ */
export function AccountTimelineModal({
  open,
  onClose,
  accountNumber,
  accountMode,
  timeline,
  hideBalance,
}: {
  open: boolean;
  onClose: () => void;
  accountNumber: number;
  accountMode: string;
  timeline: AccountTimelineItem[];
  hideBalance: boolean;
}) {
  const [filter, setFilter] = useState<'ALL' | 'TRADES' | 'FUNDING'>('ALL');

  const items = useMemo(() => {
    if (filter === 'ALL') return timeline;
    if (filter === 'TRADES') {
      return timeline.filter((t) => t.kind === 'TRADE_OPEN' || t.kind === 'TRADE_CLOSE');
    }
    return timeline.filter((t) => t.kind !== 'TRADE_OPEN' && t.kind !== 'TRADE_CLOSE');
  }, [timeline, filter]);

  const badgeForKind = (kind: string, amountCents: number) => {
    switch (kind) {
      case 'DEPOSIT':
        return {
          icon: <ArrowDownLeft className="w-3.5 h-3.5" />,
          cls: 'bg-[#4DA37E]/15 text-[#347D5F] dark:text-[#6AB896] border-[#4DA37E]/30',
        };
      case 'WITHDRAWAL':
        return {
          icon: <ArrowUpRight className="w-3.5 h-3.5" />,
          cls: 'bg-[#C9626A]/15 text-[#A1454D] dark:text-[#D98289] border-[#C9626A]/30',
        };
      case 'TRANSFER':
        return {
          icon: <ArrowLeftRight className="w-3.5 h-3.5" />,
          cls: 'bg-[#9E8453]/16 text-[#856D41] dark:text-[#C2A773] border-[#9E8453]/30',
        };
      case 'TRADE_OPEN':
        return {
          icon: <CandlestickChart className="w-3.5 h-3.5" />,
          cls: 'bg-[#6A8AB8]/15 text-[#425E85] dark:text-[#8AA6CF] border-[#6A8AB8]/30',
        };
      case 'TRADE_CLOSE':
        return {
          icon: <CheckCircle2 className="w-3.5 h-3.5" />,
          cls:
            amountCents >= 0
              ? 'bg-[#4DA37E]/15 text-[#347D5F] dark:text-[#6AB896] border-[#4DA37E]/30'
              : 'bg-[#C9626A]/15 text-[#A1454D] dark:text-[#D98289] border-[#C9626A]/30',
        };
      default:
        return {
          icon: <Clock className="w-3.5 h-3.5" />,
          cls: 'bg-stone-200 dark:bg-white/[0.08] text-stone-600 dark:text-[#98968F] border-stone-300 dark:border-white/[0.1]',
        };
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={`Activity Timeline · #${accountNumber}`}
      subtitle={`${accountMode} · Chronological audit of ledger & execution events`}
      icon={<History className="w-4 h-4" />}
    >
      {/* Filter Pills */}
      <div className="flex items-center gap-1.5 mb-4">
        {(['ALL', 'TRADES', 'FUNDING'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${FOCUS_RING} ${
              filter === f
                ? 'bg-[#9A8050] text-[#FAF9F6] border-[#9A8050]'
                : 'bg-stone-200/70 dark:bg-[#191920] text-stone-600 dark:text-[#98968F] border-stone-300/75 dark:border-white/[0.08] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
            }`}
          >
            {f === 'ALL' ? 'All Activity' : f === 'TRADES' ? 'Executions' : 'Funding'}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="py-12 text-center rounded-xl border border-dashed border-stone-300 dark:border-white/[0.08]">
          <History className="w-7 h-7 text-stone-400 dark:text-[#6E6C66] mx-auto mb-2" />
          <p className="text-xs font-medium text-stone-500 dark:text-[#98968F]">
            No activity items match this filter yet.
          </p>
        </div>
      ) : (
        <div className="relative pl-4 sm:pl-5 space-y-2.5 before:absolute before:left-[15px] sm:before:left-[19px] before:top-2 before:bottom-2 before:w-px before:bg-stone-300/80 dark:before:bg-white/[0.08]">
          {items.map((item) => {
            const badge = badgeForKind(item.kind, item.amountCents);
            const showAmount = item.kind !== 'TRADE_OPEN';
            return (
              <div
                key={item.id}
                className="relative flex items-start justify-between gap-3 rounded-xl bg-stone-100/70 dark:bg-[#18181F] border border-stone-200/80 dark:border-white/[0.055] p-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className={`h-7 w-7 rounded-lg border inline-flex items-center justify-center shrink-0 mt-0.5 ${badge.cls}`}
                  >
                    {badge.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-stone-900 dark:text-[#F1F0EC] break-words">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-[#98968F] mt-0.5 break-words">
                      {item.subtitle}
                    </div>
                    <div className="text-[10px] text-stone-400 dark:text-[#787670] mt-1 tabular-nums">
                      {formatDateTime(item.at)}
                    </div>
                  </div>
                </div>
                {showAmount && (
                  <div
                    className={`text-xs font-extrabold tabular-nums shrink-0 ${
                      item.amountCents > 0
                        ? 'text-[#347D5F] dark:text-[#6AB896]'
                        : item.amountCents < 0
                        ? 'text-[#A1454D] dark:text-[#D98289]'
                        : 'text-stone-500 dark:text-[#98968F]'
                    }`}
                  >
                    {formatUsdCents(item.amountCents, { hide: hideBalance, sign: true })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </ModalShell>
  );
}

/* ============================================================================
   3. Inline Modify SL / TP Modal
   ============================================================================ */
export function ModifySlTpModal({
  open,
  onClose,
  position,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  position: LiveOpenPositionItem | null;
  onSaved: () => Promise<void> | void;
}) {
  const [slInput, setSlInput] = useState('');
  const [tpInput, setTpInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (position && open) {
      setSlInput(position.stopLoss !== null ? String(position.stopLoss) : '');
      setTpInput(position.takeProfit !== null ? String(position.takeProfit) : '');
      setError(null);
    }
  }, [position, open]);

  if (!position) return null;

  const step = Math.pow(10, -(position.digits || 5));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const slVal = slInput.trim() === '' ? null : Number(slInput.trim());
    const tpVal = tpInput.trim() === '' ? null : Number(tpInput.trim());

    if (slVal !== null && (!Number.isFinite(slVal) || slVal <= 0)) {
      setError('Stop Loss must be a valid positive price or left blank.');
      return;
    }
    if (tpVal !== null && (!Number.isFinite(tpVal) || tpVal <= 0)) {
      setError('Take Profit must be a valid positive price or left blank.');
      return;
    }

    setSaving(true);
    try {
      await apiFetch(`/api/trading/positions/${position.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          stopLoss: slVal,
          takeProfit: tpVal,
        }),
      });
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to modify protection levels.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={`Modify Protection · ${position.symbol}`}
      subtitle={`Ticket #${position.ticket} · Account #${position.accountNumber}`}
      icon={<Sliders className="w-4 h-4" />}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Position Snapshot */}
        <div className="rounded-xl bg-stone-100/85 dark:bg-[#191920] border border-stone-200/85 dark:border-white/[0.07] p-3.5">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <InstrumentIcon symbol={position.symbol} category={position.category} size="md" />
              <div>
                <div className="text-xs font-bold text-stone-900 dark:text-[#F1F0EC]">
                  {position.symbol}
                </div>
                <div className="text-[10.5px] text-stone-500 dark:text-[#98968F] tabular-nums">
                  {position.volume.toFixed(2)} lots
                </div>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                position.side === 'BUY'
                  ? 'bg-[#4DA37E]/15 text-[#347D5F] dark:text-[#6AB896]'
                  : 'bg-[#C9626A]/15 text-[#A1454D] dark:text-[#D98289]'
              }`}
            >
              {position.side}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px] pt-2 border-t border-stone-200/80 dark:border-white/[0.06]">
            <div>
              <div className="text-stone-500 dark:text-[#98968F]">Entry</div>
              <div className="font-bold tabular-nums text-stone-900 dark:text-[#F1F0EC]">
                {formatPrice(position.openPrice, position.digits)}
              </div>
            </div>
            <div>
              <div className="text-stone-500 dark:text-[#98968F]">Live Mark</div>
              <div className="font-bold tabular-nums text-[#9A8050] dark:text-[#C2A773]">
                {formatPrice(position.currentPrice, position.digits)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-stone-500 dark:text-[#98968F]">Floating P&amp;L</div>
              <div
                className={`font-bold tabular-nums ${
                  position.profitCents >= 0
                    ? 'text-[#347D5F] dark:text-[#6AB896]'
                    : 'text-[#A1454D] dark:text-[#D98289]'
                }`}
              >
                {formatUsdCents(position.profitCents, { sign: true })}
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-[#C9626A]/35 bg-[#C9626A]/10 px-3.5 py-2.5 text-xs font-medium text-[#A1454D] dark:text-[#D98289]">
            {error}
          </div>
        )}

        {/* Stop Loss Input */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-stone-700 dark:text-[#D5D2CA]">
              Stop Loss (SL)
            </label>
            {slInput !== '' && (
              <button
                type="button"
                onClick={() => setSlInput('')}
                className="text-[11px] font-semibold text-[#A1454D] dark:text-[#D98289] hover:underline cursor-pointer"
              >
                Clear SL
              </button>
            )}
          </div>
          <input
            type="number"
            step={step}
            min="0"
            value={slInput}
            onChange={(e) => setSlInput(e.target.value)}
            placeholder="Not set (leave blank)"
            className={`w-full h-11 px-3.5 rounded-xl bg-stone-100 dark:bg-[#1A1A22] border border-stone-300/80 dark:border-white/[0.1] text-sm font-mono tabular-nums text-stone-900 dark:text-[#F1F0EC] placeholder:text-stone-400 dark:placeholder:text-[#6E6C66] ${FOCUS_RING}`}
          />
          <p className="text-[10.5px] text-stone-500 dark:text-[#98968F] mt-1">
            {position.side === 'BUY'
              ? `For BUY positions, set SL below current mark (${formatPrice(position.currentPrice, position.digits)}).`
              : `For SELL positions, set SL above current mark (${formatPrice(position.currentPrice, position.digits)}).`}
          </p>
        </div>

        {/* Take Profit Input */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-stone-700 dark:text-[#D5D2CA]">
              Take Profit (TP)
            </label>
            {tpInput !== '' && (
              <button
                type="button"
                onClick={() => setTpInput('')}
                className="text-[11px] font-semibold text-[#347D5F] dark:text-[#6AB896] hover:underline cursor-pointer"
              >
                Clear TP
              </button>
            )}
          </div>
          <input
            type="number"
            step={step}
            min="0"
            value={tpInput}
            onChange={(e) => setTpInput(e.target.value)}
            placeholder="Not set (leave blank)"
            className={`w-full h-11 px-3.5 rounded-xl bg-stone-100 dark:bg-[#1A1A22] border border-stone-300/80 dark:border-white/[0.1] text-sm font-mono tabular-nums text-stone-900 dark:text-[#F1F0EC] placeholder:text-stone-400 dark:placeholder:text-[#6E6C66] ${FOCUS_RING}`}
          />
          <p className="text-[10.5px] text-stone-500 dark:text-[#98968F] mt-1">
            {position.side === 'BUY'
              ? `For BUY positions, set TP above current mark (${formatPrice(position.currentPrice, position.digits)}).`
              : `For SELL positions, set TP below current mark (${formatPrice(position.currentPrice, position.digits)}).`}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Updating…' : 'Save SL / TP'}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ============================================================================
   4. Account Settings & Specs Drawer
   ============================================================================ */
export function AccountSettingsDrawer({
  open,
  onClose,
  account,
  terminalHref,
  onUpdated,
  onNotice,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  account: AccountDrawerItem | null;
  terminalHref: string;
  onUpdated: () => Promise<void> | void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [nickname, setNickname] = useState('');
  const [leverage, setLeverage] = useState(100);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [savingNick, setSavingNick] = useState(false);
  const [savingLev, setSavingLev] = useState(false);
  const [topUpBusy, setTopUpBusy] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (account && open) {
      setNickname(account.nickname || '');
      setLeverage(account.leverage || 100);
      setConfirmArchive(false);
      setLocalError(null);
    }
  }, [account, open]);

  if (!account) return null;

  const serverName = account.mode === 'REAL' ? 'Goltree-Real1' : 'Goltree-Demo1';
  const tierLabel = account.type.replace(/_/g, ' ');
  const isArchived = account.status === 'ARCHIVED';
  const isExternalTerminal = /^https?:\/\//i.test(terminalHref);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  const handleSaveNickname = async () => {
    setSavingNick(true);
    setLocalError(null);
    try {
      await apiFetch(`/api/accounts/${account.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ nickname: nickname.trim() || null }),
      });
      await onUpdated();
      onNotice(`Account #${account.number} nickname updated.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update nickname.';
      setLocalError(msg);
      onError(msg);
    } finally {
      setSavingNick(false);
    }
  };

  const handleSaveLeverage = async () => {
    setSavingLev(true);
    setLocalError(null);
    try {
      await apiFetch(`/api/accounts/${account.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ leverage }),
      });
      await onUpdated();
      onNotice(`Account #${account.number} leverage updated to 1:${leverage}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update leverage.';
      setLocalError(msg);
      onError(msg);
    } finally {
      setSavingLev(false);
    }
  };

  const handleTopUpDemo = async () => {
    setTopUpBusy(true);
    setLocalError(null);
    try {
      await apiFetch(`/api/accounts/${account.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ topUpDemoUsd: 10000 }),
      });
      await onUpdated();
      onNotice(`Added $10,000 virtual funds to Demo #${account.number}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to top up demo account.';
      setLocalError(msg);
      onError(msg);
    } finally {
      setTopUpBusy(false);
    }
  };

  const handleToggleArchive = async () => {
    setArchiveBusy(true);
    setLocalError(null);
    const nextStatus = isArchived ? 'ACTIVE' : 'ARCHIVED';
    try {
      await apiFetch(`/api/accounts/${account.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await onUpdated();
      onNotice(
        nextStatus === 'ARCHIVED'
          ? `Account #${account.number} moved to archive.`
          : `Account #${account.number} restored to active.`
      );
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update account status.';
      setLocalError(msg);
      onError(msg);
    } finally {
      setArchiveBusy(false);
      setConfirmArchive(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`Account #${account.number}`}
      subtitle={`${account.mode} · ${tierLabel} · ${serverName}`}
    >
      <div className="space-y-5 text-sm">
        {localError && (
          <div className="rounded-xl border border-[#C9626A]/35 bg-[#C9626A]/10 px-3.5 py-2.5 text-xs font-medium text-[#A1454D] dark:text-[#D98289]">
            {localError}
          </div>
        )}

        {/* Institutional Specs Sheet */}
        <div className="rounded-2xl bg-stone-100/80 dark:bg-[#191920] border border-stone-200/85 dark:border-white/[0.07] p-4 space-y-2.5 text-xs">
          <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#9A8050] dark:text-[#C2A773] mb-1">
            <Server className="w-3.5 h-3.5" />
            <span>Account Credentials &amp; Specs</span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-500 dark:text-[#98968F]">Login ID</span>
            <button
              type="button"
              onClick={() => void handleCopy('login', String(account.number))}
              className={`inline-flex items-center gap-1.5 font-mono font-bold text-stone-900 dark:text-[#F1F0EC] hover:text-[#9A8050] dark:hover:text-[#C2A773] transition-colors cursor-pointer ${FOCUS_RING} rounded px-1`}
            >
              <span>#{account.number}</span>
              {copiedField === 'login' ? (
                <Check className="w-3.5 h-3.5 text-[#4DA37E]" />
              ) : (
                <Copy className="w-3.5 h-3.5 opacity-70" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-500 dark:text-[#98968F]">Trade Server</span>
            <button
              type="button"
              onClick={() => void handleCopy('server', serverName)}
              className={`inline-flex items-center gap-1.5 font-mono font-semibold text-stone-900 dark:text-[#F1F0EC] hover:text-[#9A8050] dark:hover:text-[#C2A773] transition-colors cursor-pointer ${FOCUS_RING} rounded px-1`}
            >
              <span>{serverName}</span>
              {copiedField === 'server' ? (
                <Check className="w-3.5 h-3.5 text-[#4DA37E]" />
              ) : (
                <Copy className="w-3.5 h-3.5 opacity-70" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-500 dark:text-[#98968F]">Account Tier</span>
            <span className="font-bold text-stone-900 dark:text-[#F1F0EC]">{tierLabel}</span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-500 dark:text-[#98968F]">Execution Mode</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                account.mode === 'REAL'
                  ? 'bg-[#9E8453]/16 text-[#856D41] dark:text-[#C2A773]'
                  : 'bg-[#6A8AB8]/16 text-[#425E85] dark:text-[#8AA6CF]'
              }`}
            >
              {account.mode}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-500 dark:text-[#98968F]">Base Currency</span>
            <span className="font-bold text-stone-900 dark:text-[#F1F0EC]">
              {account.currency || 'USD'}
            </span>
          </div>
        </div>

        {/* Nickname Editor */}
        <div>
          <label className="block text-xs font-semibold text-stone-600 dark:text-[#98968F] mb-1.5">
            Account Nickname
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={40}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="e.g. Gold Scalping, Swing Desk"
              className={`flex-1 min-w-0 h-10 px-3 rounded-xl bg-stone-100 dark:bg-[#1A1A22] border border-stone-300/80 dark:border-white/[0.1] text-xs font-medium text-stone-900 dark:text-[#F1F0EC] placeholder:text-stone-400 dark:placeholder:text-[#6E6C66] ${FOCUS_RING}`}
            />
            <Button size="sm" variant="secondary" disabled={savingNick} onClick={handleSaveNickname}>
              {savingNick ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </div>

        {/* Leverage Selector */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-600 dark:text-[#98968F] mb-1.5">
            <Shield className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
            <span>Maximum Leverage</span>
          </label>
          <div className="flex items-center gap-2">
            <select
              value={leverage}
              onChange={(e) => setLeverage(Number(e.target.value))}
              className={`flex-1 min-w-0 h-10 px-3 rounded-xl bg-stone-100 dark:bg-[#1A1A22] border border-stone-300/80 dark:border-white/[0.1] text-xs font-semibold tabular-nums text-stone-900 dark:text-[#F1F0EC] ${FOCUS_RING}`}
            >
              {LEVERAGE_OPTIONS.map((lev) => (
                <option key={lev} value={lev}>
                  1:{lev}
                </option>
              ))}
            </select>
            <Button size="sm" variant="primary" disabled={savingLev} onClick={handleSaveLeverage}>
              {savingLev ? 'Saving…' : 'Apply'}
            </Button>
          </div>
        </div>

        {/* Demo Top Up */}
        {account.mode === 'DEMO' && !isArchived && (
          <div className="pt-4 border-t border-stone-200/85 dark:border-white/[0.07]">
            <div className="text-xs text-stone-500 dark:text-[#98968F] mb-2">
              Instant virtual liquidity refill for strategy testing.
            </div>
            <Button
              variant="secondary"
              disabled={topUpBusy}
              onClick={handleTopUpDemo}
              className="w-full"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C2A773]" />
              <span>{topUpBusy ? 'Topping up…' : 'Top Up Demo (+$10,000)'}</span>
            </Button>
          </div>
        )}

        {/* Open in Web Terminal CTA */}
        <div className="pt-4 border-t border-stone-200/85 dark:border-white/[0.07]">
          {isExternalTerminal ? (
            <a
              href={terminalHref}
              className={`w-full min-h-[44px] py-2.5 px-4 rounded-xl goltree-gold-btn flex items-center justify-center gap-2 text-xs font-semibold transition-all active:scale-[0.985] ${FOCUS_RING}`}
            >
              <CandlestickChart className="w-4 h-4" />
              <span>Open in Web Terminal</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <Link
              href={terminalHref}
              className={`w-full min-h-[44px] py-2.5 px-4 rounded-xl goltree-gold-btn flex items-center justify-center gap-2 text-xs font-semibold transition-all active:scale-[0.985] ${FOCUS_RING}`}
            >
              <CandlestickChart className="w-4 h-4" />
              <span>Open in Web Terminal</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {/* Archive / Restore */}
        <div className="pt-4 border-t border-stone-200/85 dark:border-white/[0.07]">
          {!confirmArchive ? (
            <Button
              variant={isArchived ? 'outline' : 'danger'}
              size="sm"
              className="w-full"
              onClick={() => setConfirmArchive(true)}
            >
              {isArchived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
              <span>{isArchived ? 'Restore Account to Active' : 'Archive Account'}</span>
            </Button>
          ) : (
            <div className="rounded-xl border border-[#C9626A]/35 bg-[#C9626A]/10 p-3 space-y-2.5">
              <p className="text-[11px] font-medium text-[#A1454D] dark:text-[#D98289]">
                {isArchived
                  ? `Restore account #${account.number} back to active trading?`
                  : `Archive account #${account.number}? All open positions must be closed first.`}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  className="flex-1"
                  disabled={archiveBusy}
                  onClick={() => setConfirmArchive(false)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant={isArchived ? 'primary' : 'danger'}
                  className="flex-1"
                  disabled={archiveBusy}
                  onClick={handleToggleArchive}
                >
                  {archiveBusy ? 'Processing…' : isArchived ? 'Confirm Restore' : 'Confirm Archive'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
}
