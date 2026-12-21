'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Check,
  Clock,
  Download,
  Edit3,
  History,
  Plus,
  Power,
  RotateCcw,
  Search,
  ShieldAlert,
  Sliders,
  SlidersHorizontal,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserCheck,
  XCircle,
  Zap,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import { InstrumentIcon } from '@/components/InstrumentIcon';
import type {
  AdminAccountRow,
  AdminClosedPosition,
  AdminInstrument,
  AdminPendingOrder,
  AdminPosition,
  AdminRiskAccount,
} from './types';
import {
  DangerReasonModal,
  exportCsv,
  saveAdminSettings,
  type DangerModalConfig,
  type EditableTrade,
} from './FullControlModals';

/* ============================================================================
 * 1. TRADING DESK & RISK MONITOR (4 Sub-Tabs)
 *    - Open Positions | Closed Trades | Pending Orders | Risk Monitor
 * ============================================================================ */
export function LiveTradingWorkspace({
  positions,
  closedPositions,
  pendingOrders,
  riskAccounts,
  accounts,
  settings,
  compact,
  onRefresh,
  onFlash,
  onOpenCloseCustom,
  onOpenEditTrade,
  onOpenAddTrade,
  onOpenUser360,
}: {
  positions: AdminPosition[];
  closedPositions: AdminClosedPosition[];
  pendingOrders: AdminPendingOrder[];
  riskAccounts: AdminRiskAccount[];
  accounts: AdminAccountRow[];
  settings: Record<string, unknown>;
  compact: boolean;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
  onOpenCloseCustom: (pos: AdminPosition) => void;
  onOpenEditTrade: (trade: EditableTrade) => void;
  onOpenAddTrade: (accountId?: string | null) => void;
  onOpenUser360: (userId: string) => void;
}) {
  const [subTab, setSubTab] = useState<'OPEN' | 'CLOSED' | 'PENDING' | 'RISK'>('OPEN');
  const [query, setQuery] = useState('');
  const [sideFilter, setSideFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [modeFilter, setModeFilter] = useState<'ALL' | 'REAL' | 'DEMO'>('ALL');
  const [dangerModal, setDangerModal] = useState<DangerModalConfig | null>(null);

  const cellPy = compact ? 'py-2' : 'py-3';
  const stopOutLevel = Number(settings['risk.stopOutLevel'] ?? 20);
  const marginCallLevel = Number(settings['risk.marginCallLevel'] ?? 60);

  const filteredPositions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return positions.filter((p) => {
      if (sideFilter !== 'ALL' && p.side !== sideFilter) return false;
      if (modeFilter !== 'ALL' && p.accountMode !== modeFilter) return false;
      if (!q) return true;
      return (
        p.symbol.toLowerCase().includes(q) ||
        p.userEmail.toLowerCase().includes(q) ||
        p.userName.toLowerCase().includes(q) ||
        String(p.accountNumber).includes(q) ||
        String(p.ticket).includes(q)
      );
    });
  }, [positions, query, sideFilter, modeFilter]);

  const filteredClosed = useMemo(() => {
    const q = query.trim().toLowerCase();
    return closedPositions.filter((p) => {
      if (sideFilter !== 'ALL' && p.side !== sideFilter) return false;
      if (modeFilter !== 'ALL' && p.accountMode !== modeFilter) return false;
      if (!q) return true;
      return (
        p.symbol.toLowerCase().includes(q) ||
        p.userEmail.toLowerCase().includes(q) ||
        p.userName.toLowerCase().includes(q) ||
        String(p.accountNumber).includes(q) ||
        String(p.ticket).includes(q)
      );
    });
  }, [closedPositions, query, sideFilter, modeFilter]);

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pendingOrders.filter((o) => {
      if (sideFilter !== 'ALL' && o.side !== sideFilter) return false;
      if (modeFilter !== 'ALL' && o.accountMode !== modeFilter) return false;
      if (!q) return true;
      return (
        o.symbol.toLowerCase().includes(q) ||
        o.userEmail.toLowerCase().includes(q) ||
        o.userName.toLowerCase().includes(q) ||
        String(o.accountNumber).includes(q) ||
        String(o.ticket).includes(q)
      );
    });
  }, [pendingOrders, query, sideFilter, modeFilter]);

  // Normalized Risk Monitor list (uses backend riskAccounts if available, otherwise computes live from accounts + openPositions)
  const normalizedRiskAccounts = useMemo(() => {
    type RiskRow = {
      accountId: string;
      accountNumber: number;
      mode: string;
      type: string;
      leverage: number;
      userId: string;
      userName: string;
      userEmail: string;
      balanceCents: number;
      floatingPnlCents: number;
      equityCents: number;
      usedMarginCents: number;
      marginLevel: number | null;
      openPositionsCount: number;
    };

    let list: RiskRow[];
    if (riskAccounts && riskAccounts.length > 0) {
      list = riskAccounts.map((r) => {
        const usedMargin = r.usedMarginCents ?? r.marginCents ?? 0;
        const floating =
          r.floatingCents ?? r.floatingPnlCents ?? r.profitCents ?? r.equityCents - r.balanceCents;
        const ml =
          r.marginLevel !== undefined
            ? r.marginLevel
            : usedMargin > 0
            ? (r.equityCents / usedMargin) * 100
            : null;
        return {
          accountId: r.accountId || r.id || String(r.accountNumber || r.number || ''),
          accountNumber: r.accountNumber ?? r.number ?? 0,
          mode: r.accountMode || r.mode || 'REAL',
          type: r.type || 'STANDARD',
          leverage: r.leverage ?? 500,
          userId: r.userId || r.user?.id || '',
          userName:
            r.userName ||
            (r.user ? `${r.user.firstName} ${r.user.lastName}` : 'Trader'),
          userEmail: r.userEmail || r.user?.email || '',
          balanceCents: r.balanceCents,
          floatingPnlCents: floating,
          equityCents: r.equityCents,
          usedMarginCents: usedMargin,
          marginLevel: ml,
          openPositionsCount: r.openPositionsCount ?? r.positionsCount ?? 0,
        };
      });
    } else {
      const posByAcc = new Map<string, AdminPosition[]>();
      for (const p of positions) {
        const arr = posByAcc.get(p.accountId) || [];
        arr.push(p);
        posByAcc.set(p.accountId, arr);
      }
      list = accounts.map((a) => {
        const accPos = posByAcc.get(a.id) || [];
        const floating = accPos.reduce((s, p) => s + p.profitCents, 0);
        const usedMargin = accPos.reduce((s, p) => s + p.marginCents, 0);
        const equity = a.balanceCents + floating;
        const ml = usedMargin > 0 ? (equity / usedMargin) * 100 : null;
        return {
          accountId: a.id,
          accountNumber: a.number,
          mode: a.mode,
          type: a.type,
          leverage: a.leverage,
          userId: a.user.id,
          userName: `${a.user.firstName} ${a.user.lastName}`,
          userEmail: a.user.email,
          balanceCents: a.balanceCents,
          floatingPnlCents: floating,
          equityCents: equity,
          usedMarginCents: usedMargin,
          marginLevel: ml,
          openPositionsCount: accPos.length,
        };
      });
    }

    const q = query.trim().toLowerCase();
    return list
      .filter((r) => {
        if (modeFilter !== 'ALL' && r.mode !== modeFilter) return false;
        if (!q) return true;
        return (
          String(r.accountNumber).includes(q) ||
          r.userEmail.toLowerCase().includes(q) ||
          r.userName.toLowerCase().includes(q) ||
          r.type.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // Accounts with active margin level come first, sorted by lowest marginLevel %
        if (a.marginLevel !== null && b.marginLevel !== null) {
          return a.marginLevel - b.marginLevel;
        }
        if (a.marginLevel !== null) return -1;
        if (b.marginLevel !== null) return 1;
        return b.openPositionsCount - a.openPositionsCount || b.balanceCents - a.balanceCents;
      });
  }, [riskAccounts, accounts, positions, query, modeFilter]);

  const totalPnl = filteredPositions.reduce((s, p) => s + p.profitCents, 0);
  const totalMargin = filteredPositions.reduce((s, p) => s + p.marginCents, 0);
  const totalRealizedPnl = filteredClosed.reduce((s, p) => s + p.profitCents, 0);

  const askGlobalCloseAll = () => {
    setDangerModal({
      title: `Emergency: Close ALL ${positions.length} Open Position(s)?`,
      description:
        'This will immediately liquidate EVERY open position across all accounts on the platform at current market prices and notify affected traders. Enter an audit reason to proceed.',
      confirmLabel: `Liquidate All (${positions.length})`,
      tone: 'danger',
      defaultReason: 'Emergency global risk close-all',
      onConfirm: async ({ reason }) => {
        try {
          const res = await apiFetch<{ closedCount?: number }>('/api/admin/full-control', {
            method: 'POST',
            body: JSON.stringify({ action: 'GLOBAL_CLOSE_ALL_POSITIONS', reason }),
          });
          onFlash(
            `Emergency close executed (${res.closedCount ?? positions.length} position(s) closed).`,
            'ok'
          );
          await onRefresh();
        } catch (err) {
          onFlash(err instanceof Error ? err.message : 'Global close failed.', 'err');
        }
      },
    });
  };

  const askDeleteTrade = (id: string, ticket: number, symbol: string, isClosed: boolean) => {
    setDangerModal({
      title: `Delete Trade #${ticket} (${symbol})?`,
      description: isClosed
        ? 'Permanently removes this closed trade record from history. By default, realized PnL is reversed from the account balance unless you check "Keep account balance unchanged".'
        : 'Permanently deletes this open position without recording a closed settlement.',
      confirmLabel: 'Delete Trade',
      tone: 'danger',
      defaultReason: 'Admin trade removal / correction',
      showKeepBalanceOption: isClosed,
      onConfirm: async ({ reason, keepBalance }) => {
        try {
          await apiFetch('/api/admin/full-control', {
            method: 'POST',
            body: JSON.stringify({
              action: 'DELETE_TRADE',
              positionId: id,
              keepBalance,
              reason,
            }),
          });
          onFlash(`Trade #${ticket} deleted.`, 'ok');
          await onRefresh();
        } catch (err) {
          onFlash(err instanceof Error ? err.message : 'Failed to delete trade.', 'err');
        }
      },
    });
  };

  const askReopenTrade = (pos: AdminClosedPosition) => {
    setDangerModal({
      title: `Reopen Closed Trade #${pos.ticket} (${pos.symbol})?`,
      description: `Restores ${pos.side} ${pos.volume.toFixed(2)} ${pos.symbol} back to OPEN status on account #${pos.accountNumber} and reverses realized PnL (${formatUsdCents(pos.profitCents, { sign: true })}).`,
      confirmLabel: 'Reopen Trade',
      tone: 'gold',
      defaultReason: 'Admin trade reopen / reversal',
      onConfirm: async ({ reason }) => {
        try {
          await apiFetch('/api/admin/full-control', {
            method: 'POST',
            body: JSON.stringify({ action: 'REOPEN_TRADE', positionId: pos.id, reason }),
          });
          onFlash(`Trade #${pos.ticket} reopened as a live position.`, 'ok');
          await onRefresh();
        } catch (err) {
          onFlash(err instanceof Error ? err.message : 'Failed to reopen trade.', 'err');
        }
      },
    });
  };

  const askCancelOrder = (o: AdminPendingOrder) => {
    setDangerModal({
      title: `Cancel Pending Order #${o.ticket}?`,
      description: `Cancels pending ${o.side} ${o.orderType} for ${o.volume.toFixed(2)} ${o.symbol} @ ${o.price} on account #${o.accountNumber}.`,
      confirmLabel: 'Cancel Order',
      tone: 'danger',
      defaultReason: 'Admin cancelled pending order',
      onConfirm: async ({ reason }) => {
        try {
          await apiFetch('/api/admin/controls', {
            method: 'POST',
            body: JSON.stringify({ action: 'CANCEL_PENDING_ORDER', orderId: o.id, reason }),
          });
          onFlash(`Order #${o.ticket} cancelled.`, 'ok');
          await onRefresh();
        } catch (err) {
          onFlash(err instanceof Error ? err.message : 'Failed to cancel order.', 'err');
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trading Desk &amp; Risk Monitor</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Full execution control across live positions, settled trade history, pending order books, and real-time margin utilization.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-xl px-3.5 py-2 bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08]">
            <div className="text-[10px] uppercase font-bold text-zinc-500">Net Floating PnL</div>
            <div
              className={`text-sm font-mono font-bold ${
                totalPnl >= 0 ? 'text-[#089981]' : 'text-[#E11D48]'
              }`}
            >
              {totalPnl >= 0 ? '+' : ''}
              {formatUsdCents(totalPnl)}
            </div>
          </div>
          <div className="rounded-xl px-3.5 py-2 bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08]">
            <div className="text-[10px] uppercase font-bold text-zinc-500">Locked Margin</div>
            <div className="text-sm font-mono font-bold">{formatUsdCents(totalMargin)}</div>
          </div>
          <button
            type="button"
            onClick={() => onOpenAddTrade(null)}
            className="goltree-gold-btn h-10 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#947840]/60 dark:focus-visible:ring-[#C8AC70]/60"
          >
            <Plus className="w-4 h-4" /> Add Trade
          </button>
          {positions.length > 0 && (
            <button
              type="button"
              onClick={askGlobalCloseAll}
              className="h-10 px-3.5 rounded-xl bg-[#E11D48]/15 border border-[#E11D48]/40 text-[#E11D48] hover:bg-[#E11D48] hover:text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <AlertOctagon className="w-4 h-4" /> Global Close All ({positions.length})
            </button>
          )}
        </div>
      </div>

      {/* 4 Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl p-1 bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] gap-1">
          {(
            [
              { id: 'OPEN', label: `Open Positions (${positions.length})`, icon: Activity },
              { id: 'CLOSED', label: `Closed Trades (${closedPositions.length})`, icon: History },
              { id: 'PENDING', label: `Pending Orders (${pendingOrders.length})`, icon: Clock },
              { id: 'RISK', label: `Risk Monitor (${normalizedRiskAccounts.length})`, icon: ShieldAlert },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  subTab === t.id
                    ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {subTab === 'CLOSED' && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold px-3 py-1.5 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08]">
              Realized:{' '}
              <span className={totalRealizedPnl >= 0 ? 'text-[#089981]' : 'text-[#E11D48]'}>
                {formatUsdCents(totalRealizedPnl, { sign: true })}
              </span>
            </span>
            <button
              type="button"
              onClick={() =>
                exportCsv(
                  `goltree-closed-trades-${new Date().toISOString().slice(0, 10)}.csv`,
                  [
                    'Ticket',
                    'Symbol',
                    'Side',
                    'Volume',
                    'Open Price',
                    'Close Price',
                    'PnL USD',
                    'Close Reason',
                    'Account',
                    'Mode',
                    'Trader',
                    'Closed At',
                  ],
                  filteredClosed.map((p) => [
                    p.ticket,
                    p.symbol,
                    p.side,
                    p.volume,
                    p.openPrice,
                    p.closePrice ?? '',
                    (p.profitCents / 100).toFixed(2),
                    p.closeReason ?? '',
                    p.accountNumber,
                    p.accountMode,
                    p.userEmail,
                    p.closedAt ?? '',
                  ])
                )
              }
              className="goltree-gold-btn h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#947840]/60 dark:focus-visible:ring-[#C8AC70]/60"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter symbol, ticket, trader, account #…"
            className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
          />
        </div>
        {subTab !== 'RISK' && (
          <div className="inline-flex rounded-xl p-1 bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08]">
            {(['ALL', 'BUY', 'SELL'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSideFilter(s)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  sideFilter === s
                    ? s === 'BUY'
                      ? 'bg-[#089981] text-white'
                      : s === 'SELL'
                      ? 'bg-[#E11D48] text-white'
                      : 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <div className="inline-flex rounded-xl p-1 bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08]">
          {(['ALL', 'REAL', 'DEMO'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeFilter(m)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                modeFilter === m
                  ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: OPEN POSITIONS */}
      {subTab === 'OPEN' && (
        <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#089981]" />
              <h2 className="text-sm font-bold">Open Positions ({filteredPositions.length})</h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#089981]">
              <span className="h-2 w-2 rounded-full bg-[#089981] animate-pulse" /> Live Mark-to-Market
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-zinc-50 dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-white/[0.08]">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">Symbol / Ticket</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Side</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Volume</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Entry → Mark</th>
                  <th className="text-right px-4 py-2.5 font-semibold">SL / TP</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Floating PnL</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Account / Trader</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                {filteredPositions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-zinc-500 dark:text-zinc-400">
                      No open positions match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredPositions.map((p) => (
                    <tr
                      key={p.id}
                      className="hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className={`px-4 ${cellPy}`}>
                        <div className="flex items-center gap-2.5">
                          <InstrumentIcon symbol={p.symbol} size="xs" />
                          <div>
                            <div className="font-bold">{p.symbol}</div>
                            <div className="text-[11px] font-mono text-zinc-500">#{p.ticket}</div>
                          </div>
                        </div>
                      </td>
                      <td className={`px-4 ${cellPy}`}>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold text-[11px] ${
                            p.side === 'BUY'
                              ? 'bg-[#089981]/15 text-[#089981]'
                              : 'bg-[#E11D48]/15 text-[#E11D48]'
                          }`}
                        >
                          {p.side === 'BUY' ? (
                            <TrendingUp className="w-3 h-3" />
                          ) : (
                            <TrendingDown className="w-3 h-3" />
                          )}
                          {p.side}
                        </span>
                      </td>
                      <td className={`px-4 ${cellPy} text-right font-mono font-semibold`}>
                        {p.volume.toFixed(2)}
                      </td>
                      <td className={`px-4 ${cellPy} text-right font-mono`}>
                        <div>{p.openPrice.toFixed(p.digits)}</div>
                        <div className="text-[11px] text-zinc-500">
                          {p.currentPrice !== null ? p.currentPrice.toFixed(p.digits) : '—'}
                        </div>
                      </td>
                      <td className={`px-4 ${cellPy} text-right font-mono text-[11px]`}>
                        <div className="text-[#E11D48]">
                          {p.stopLoss ? p.stopLoss.toFixed(p.digits) : '—'}
                        </div>
                        <div className="text-[#089981]">
                          {p.takeProfit ? p.takeProfit.toFixed(p.digits) : '—'}
                        </div>
                      </td>
                      <td
                        className={`px-4 ${cellPy} text-right font-mono font-bold ${
                          p.profitCents >= 0 ? 'text-[#089981]' : 'text-[#E11D48]'
                        }`}
                      >
                        {p.profitCents >= 0 ? '+' : ''}
                        {formatUsdCents(p.profitCents)}
                      </td>
                      <td className={`px-4 ${cellPy}`}>
                        <button
                          type="button"
                          onClick={() => p.userId && onOpenUser360(p.userId)}
                          className="text-left group"
                        >
                          <div className="font-semibold flex items-center gap-1.5">
                            <span className="font-mono group-hover:text-[#947840] dark:hover:text-[#D8BE86]">
                              #{p.accountNumber}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                p.accountMode === 'REAL'
                                  ? 'bg-[#089981]/15 text-[#089981]'
                                  : 'bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86]'
                              }`}
                            >
                              {p.accountMode}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-500 truncate max-w-[180px]">
                            {p.userName} ({p.userEmail})
                          </div>
                        </button>
                      </td>
                      <td className={`px-4 ${cellPy} text-right whitespace-nowrap`}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenEditTrade({ ...p, _kind: 'OPEN' })}
                            title="Edit trade"
                            className="px-2 py-1 rounded-lg bg-zinc-100 dark:bg-white/[0.06] hover:bg-[#947840]/20 dark:hover:bg-[#C8AC70]/20 hover:text-[#947840] dark:hover:text-[#D8BE86] text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenCloseCustom(p)}
                            className="px-2.5 py-1 rounded-lg bg-[#E11D48]/15 text-[#E11D48] hover:bg-[#E11D48] hover:text-white text-[11px] font-bold transition-colors"
                          >
                            Close
                          </button>
                          <button
                            type="button"
                            onClick={() => askDeleteTrade(p.id, p.ticket, p.symbol, false)}
                            title="Delete position"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-[#E11D48] hover:bg-[#E11D48]/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CLOSED TRADES */}
      {subTab === 'CLOSED' && (
        <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
              <h2 className="text-sm font-bold">Closed Trade History ({filteredClosed.length})</h2>
            </div>
            <span className="text-[11px] text-zinc-500">Edit, Reopen, or Delete any settled trade</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-zinc-50 dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-white/[0.08]">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">Symbol / Ticket</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Side</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Volume</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Open → Close</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Realized PnL</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Reason</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Account / Trader</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Closed At</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                {filteredClosed.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-zinc-500">
                      No closed trades found.
                    </td>
                  </tr>
                ) : (
                  filteredClosed.map((p) => {
                    const digits = p.digits ?? 5;
                    return (
                      <tr key={p.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                        <td className={`px-4 ${cellPy}`}>
                          <div className="flex items-center gap-2.5">
                            <InstrumentIcon symbol={p.symbol} size="xs" />
                            <div>
                              <div className="font-bold">{p.symbol}</div>
                              <div className="text-[11px] font-mono text-zinc-500">#{p.ticket}</div>
                            </div>
                          </div>
                        </td>
                        <td className={`px-4 ${cellPy}`}>
                          <span
                            className={`px-2 py-0.5 rounded-md font-bold text-[11px] ${
                              p.side === 'BUY'
                                ? 'bg-[#089981]/15 text-[#089981]'
                                : 'bg-[#E11D48]/15 text-[#E11D48]'
                            }`}
                          >
                            {p.side}
                          </span>
                        </td>
                        <td className={`px-4 ${cellPy} text-right font-mono`}>
                          {p.volume.toFixed(2)}
                        </td>
                        <td className={`px-4 ${cellPy} text-right font-mono`}>
                          <div>{p.openPrice.toFixed(digits)}</div>
                          <div className="text-[11px] text-zinc-500">
                            {p.closePrice !== null ? p.closePrice.toFixed(digits) : '—'}
                          </div>
                        </td>
                        <td
                          className={`px-4 ${cellPy} text-right font-mono font-bold ${
                            p.profitCents >= 0 ? 'text-[#089981]' : 'text-[#E11D48]'
                          }`}
                        >
                          {p.profitCents >= 0 ? '+' : ''}
                          {formatUsdCents(p.profitCents)}
                        </td>
                        <td className={`px-4 ${cellPy}`}>
                          <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.06] font-mono text-[10px] font-bold">
                            {p.closeReason || 'MANUAL'}
                          </span>
                        </td>
                        <td className={`px-4 ${cellPy}`}>
                          <button
                            type="button"
                            onClick={() => p.userId && onOpenUser360(p.userId)}
                            className="text-left group"
                          >
                            <div className="font-mono font-semibold group-hover:text-[#947840] dark:hover:text-[#D8BE86]">
                              #{p.accountNumber}{' '}
                              <span className="text-[10px] text-zinc-500">{p.accountMode}</span>
                            </div>
                            <div className="text-[11px] text-zinc-500 truncate max-w-[160px]">
                              {p.userEmail}
                            </div>
                          </button>
                        </td>
                        <td className={`px-4 ${cellPy} text-zinc-500 whitespace-nowrap`}>
                          {p.closedAt ? formatDateTime(p.closedAt) : '—'}
                        </td>
                        <td className={`px-4 ${cellPy} text-right whitespace-nowrap`}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenEditTrade({ ...p, _kind: 'CLOSED' })}
                              className="px-2 py-1 rounded-lg bg-zinc-100 dark:bg-white/[0.06] hover:bg-[#947840]/20 dark:hover:bg-[#C8AC70]/20 hover:text-[#947840] dark:hover:text-[#D8BE86] text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3 h-3" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => askReopenTrade(p)}
                              className="px-2 py-1 rounded-lg bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] hover:bg-[#947840] dark:hover:bg-[#C8AC70] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" /> Reopen
                            </button>
                            <button
                              type="button"
                              onClick={() => askDeleteTrade(p.id, p.ticket, p.symbol, true)}
                              title="Delete closed trade"
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-[#E11D48] hover:bg-[#E11D48]/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PENDING ORDERS */}
      {subTab === 'PENDING' && (
        <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
              <h2 className="text-sm font-bold">
                Pending Limit &amp; Stop Orders ({filteredOrders.length})
              </h2>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-zinc-50 dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-white/[0.08]">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">Symbol / Ticket</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Order Type</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Target Price</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Volume</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Account / Trader</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Created</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-zinc-500">
                      No pending limit or stop orders on the book.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                      <td className={`px-4 ${cellPy}`}>
                        <div className="flex items-center gap-2.5">
                          <InstrumentIcon symbol={o.symbol} size="xs" />
                          <div>
                            <div className="font-bold">{o.symbol}</div>
                            <div className="text-[11px] font-mono text-zinc-500">#{o.ticket}</div>
                          </div>
                        </div>
                      </td>
                      <td className={`px-4 ${cellPy}`}>
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                            o.side === 'BUY'
                              ? 'bg-[#089981]/15 text-[#089981]'
                              : 'bg-[#E11D48]/15 text-[#E11D48]'
                          }`}
                        >
                          {o.side} {o.orderType}
                        </span>
                      </td>
                      <td className={`px-4 ${cellPy} text-right font-mono font-semibold`}>
                        {o.price}
                      </td>
                      <td className={`px-4 ${cellPy} text-right font-mono`}>
                        {o.volume.toFixed(2)}
                      </td>
                      <td className={`px-4 ${cellPy}`}>
                        <button
                          type="button"
                          onClick={() => onOpenUser360(o.userId)}
                          className="text-left group"
                        >
                          <div className="font-mono font-semibold group-hover:text-[#947840] dark:hover:text-[#D8BE86]">
                            #{o.accountNumber}
                          </div>
                          <div className="text-[11px] text-zinc-500">{o.userEmail}</div>
                        </button>
                      </td>
                      <td className={`px-4 ${cellPy} text-zinc-500 whitespace-nowrap`}>
                        {formatDateTime(o.createdAt)}
                      </td>
                      <td className={`px-4 ${cellPy} text-right`}>
                        <button
                          type="button"
                          onClick={() => askCancelOrder(o)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E11D48]/15 text-[#E11D48] hover:bg-[#E11D48] hover:text-white text-[11px] font-bold transition-colors"
                        >
                          <XCircle className="w-3 h-3" /> Cancel
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: RISK MONITOR */}
      {subTab === 'RISK' && (
        <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#E11D48]" />
              <h2 className="text-sm font-bold">
                Live Account Risk Monitor (Sorted by Lowest Margin Level %)
              </h2>
            </div>
            <div className="text-[11px] text-zinc-500 font-mono">
              Margin Call: <b className="text-[#947840] dark:text-[#D8BE86]">{marginCallLevel}%</b> · Stop-Out:{' '}
              <b className="text-[#E11D48]">{stopOutLevel}%</b>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-zinc-50 dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-white/[0.08]">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">Account</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Trader</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Balance</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Floating PnL</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Equity</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Used Margin</th>
                  <th className="text-left px-4 py-2.5 font-semibold min-w-[160px]">
                    Margin Level / Health
                  </th>
                  <th className="text-right px-4 py-2.5 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                {normalizedRiskAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-zinc-500">
                      No trading accounts match filters.
                    </td>
                  </tr>
                ) : (
                  normalizedRiskAccounts.map((r) => {
                    const ml = r.marginLevel;
                    const isDanger = ml !== null && ml <= marginCallLevel;
                    const isCritical = ml !== null && ml <= stopOutLevel + 15;
                    const utilizationPct =
                      r.equityCents > 0 && r.usedMarginCents > 0
                        ? Math.min(100, Math.round((r.usedMarginCents / r.equityCents) * 100))
                        : r.usedMarginCents > 0
                        ? 100
                        : 0;
                    const barColor = isCritical
                      ? 'bg-[#E11D48]'
                      : isDanger
                      ? 'bg-[#D4A14E]'
                      : 'bg-[#089981]';

                    return (
                      <tr
                        key={r.accountId}
                        className={`transition-colors ${
                          isCritical
                            ? 'bg-[#E11D48]/[0.06] hover:bg-[#E11D48]/[0.1]'
                            : 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className={`px-4 ${cellPy}`}>
                          <div className="flex items-center gap-1.5 font-mono font-bold">
                            #{r.accountNumber}
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                r.mode === 'REAL'
                                  ? 'bg-[#089981]/15 text-[#089981]'
                                  : 'bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86]'
                              }`}
                            >
                              {r.mode}
                            </span>
                          </div>
                          <div className="text-[10px] text-zinc-500">
                            {r.type} · 1:{r.leverage} · {r.openPositionsCount} open
                          </div>
                        </td>
                        <td className={`px-4 ${cellPy}`}>
                          <div className="font-semibold">{r.userName}</div>
                          <div className="text-[11px] text-zinc-500 truncate max-w-[170px]">
                            {r.userEmail}
                          </div>
                        </td>
                        <td className={`px-4 ${cellPy} text-right font-mono`}>
                          {formatUsdCents(r.balanceCents)}
                        </td>
                        <td
                          className={`px-4 ${cellPy} text-right font-mono font-bold ${
                            r.floatingPnlCents >= 0 ? 'text-[#089981]' : 'text-[#E11D48]'
                          }`}
                        >
                          {r.floatingPnlCents >= 0 ? '+' : ''}
                          {formatUsdCents(r.floatingPnlCents)}
                        </td>
                        <td className={`px-4 ${cellPy} text-right font-mono font-bold`}>
                          {formatUsdCents(r.equityCents)}
                        </td>
                        <td className={`px-4 ${cellPy} text-right font-mono text-zinc-500`}>
                          {formatUsdCents(r.usedMarginCents)}
                        </td>
                        <td className={`px-4 ${cellPy}`}>
                          <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                            <span
                              className={`font-bold ${
                                isCritical
                                  ? 'text-[#E11D48]'
                                  : isDanger
                                  ? 'text-[#D4A14E]'
                                  : 'text-[#089981]'
                              }`}
                            >
                              {ml === null ? 'No Exposure' : `${ml.toFixed(1)}%`}
                            </span>
                            {ml !== null && (
                              <span className="text-[10px] text-zinc-500">
                                {utilizationPct}% util
                              </span>
                            )}
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${barColor}`}
                              style={{ width: `${ml === null ? 0 : Math.max(6, utilizationPct)}%` }}
                            />
                          </div>
                        </td>
                        <td className={`px-4 ${cellPy} text-right whitespace-nowrap`}>
                          <button
                            type="button"
                            disabled={!r.userId}
                            onClick={() => r.userId && onOpenUser360(r.userId)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] hover:bg-[#947840] dark:hover:bg-[#C8AC70] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] text-[11px] font-bold transition-colors disabled:opacity-40"
                          >
                            <UserCheck className="w-3.5 h-3.5" /> User 360
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <DangerReasonModal config={dangerModal} onClose={() => setDangerModal(null)} />
    </div>
  );
}

/* ============================================================================
 * 2. INSTITUTIONAL TERMINAL & PLATFORM CONTROLS WORKSPACE
 * ============================================================================ */
export function TerminalControlsWorkspace({
  settings,
  onRefresh,
  onFlash,
}: {
  settings: Record<string, unknown>;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [ordersEnabled, setOrdersEnabled] = useState(
    Boolean(settings['terminal.ordersEnabled'] ?? true)
  );
  const [ordersOffMessage, setOrdersOffMessage] = useState(
    String(settings['terminal.ordersOffMessage'] ?? '')
  );
  const [buyEnabled, setBuyEnabled] = useState(Boolean(settings['terminal.buyEnabled'] ?? true));
  const [sellEnabled, setSellEnabled] = useState(Boolean(settings['terminal.sellEnabled'] ?? true));
  const [pendingOrdersEnabled, setPendingOrdersEnabled] = useState(
    Boolean(settings['terminal.pendingOrdersEnabled'] ?? true)
  );
  const [oneClickEnabled, setOneClickEnabled] = useState(
    Boolean(settings['terminal.oneClickEnabled'] ?? true)
  );
  const [maxLotsPerOrder, setMaxLotsPerOrder] = useState(
    String(settings['terminal.maxLotsPerOrder'] ?? 0)
  );
  const [maxOpenPositions, setMaxOpenPositions] = useState(
    String(settings['terminal.maxOpenPositionsPerAccount'] ?? settings['terminal.maxOpenPositions'] ?? 0)
  );

  // Platform Gates
  const [depositsEnabled, setDepositsEnabled] = useState(
    Boolean(settings['platform.depositsEnabled'] ?? true)
  );
  const [withdrawalsEnabled, setWithdrawalsEnabled] = useState(
    Boolean(settings['platform.withdrawalsEnabled'] ?? true)
  );
  const [transfersEnabled, setTransfersEnabled] = useState(
    Boolean(settings['platform.transfersEnabled'] ?? true)
  );
  const [registrationsEnabled, setRegistrationsEnabled] = useState(
    Boolean(settings['platform.registrationsEnabled'] ?? true)
  );
  const [maintenanceMode, setMaintenanceMode] = useState(
    Boolean(settings['platform.maintenanceMode'] ?? false)
  );
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    String(settings['platform.maintenanceMessage'] ?? '')
  );

  const [saving, setSaving] = useState(false);

  const syncFromSettings = () => {
    setOrdersEnabled(Boolean(settings['terminal.ordersEnabled'] ?? true));
    setOrdersOffMessage(String(settings['terminal.ordersOffMessage'] ?? ''));
    setBuyEnabled(Boolean(settings['terminal.buyEnabled'] ?? true));
    setSellEnabled(Boolean(settings['terminal.sellEnabled'] ?? true));
    setPendingOrdersEnabled(Boolean(settings['terminal.pendingOrdersEnabled'] ?? true));
    setOneClickEnabled(Boolean(settings['terminal.oneClickEnabled'] ?? true));
    setMaxLotsPerOrder(String(settings['terminal.maxLotsPerOrder'] ?? 0));
    setMaxOpenPositions(
      String(settings['terminal.maxOpenPositionsPerAccount'] ?? settings['terminal.maxOpenPositions'] ?? 0)
    );
    setDepositsEnabled(Boolean(settings['platform.depositsEnabled'] ?? true));
    setWithdrawalsEnabled(Boolean(settings['platform.withdrawalsEnabled'] ?? true));
    setTransfersEnabled(Boolean(settings['platform.transfersEnabled'] ?? true));
    setRegistrationsEnabled(Boolean(settings['platform.registrationsEnabled'] ?? true));
    setMaintenanceMode(Boolean(settings['platform.maintenanceMode'] ?? false));
    setMaintenanceMessage(String(settings['platform.maintenanceMessage'] ?? ''));
  };

  useEffect(() => {
    syncFromSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveAdminSettings({
        'terminal.ordersEnabled': ordersEnabled,
        'terminal.ordersOffMessage': ordersOffMessage.trim(),
        'terminal.buyEnabled': buyEnabled,
        'terminal.sellEnabled': sellEnabled,
        'terminal.pendingOrdersEnabled': pendingOrdersEnabled,
        'terminal.oneClickEnabled': oneClickEnabled,
        'terminal.maxLotsPerOrder': Math.max(0, Number(maxLotsPerOrder || 0)),
        'terminal.maxOpenPositionsPerAccount': Math.max(0, Math.floor(Number(maxOpenPositions || 0))),
        'platform.depositsEnabled': depositsEnabled,
        'platform.withdrawalsEnabled': withdrawalsEnabled,
        'platform.transfersEnabled': transfersEnabled,
        'platform.registrationsEnabled': registrationsEnabled,
        'platform.maintenanceMode': maintenanceMode,
        'platform.maintenanceMessage': maintenanceMessage.trim(),
      });
      onFlash('Terminal & Platform controls saved — synced to /webtrading within 5 seconds.', 'ok');
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to save terminal controls.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const renderToggle = (
    label: string,
    desc: string,
    val: boolean,
    set: (v: boolean) => void,
    dangerWhenOn = false
  ) => (
    <div className="flex items-start justify-between gap-4 p-3.5 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08]">
      <div className="min-w-0">
        <div className="text-xs font-bold">{label}</div>
        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
          {desc}
        </div>
      </div>
      <button
        type="button"
        onClick={() => set(!val)}
        aria-pressed={val}
        className={`relative shrink-0 inline-flex h-6 w-11 items-center rounded-full transition-colors ${
          val
            ? dangerWhenOn
              ? 'bg-[#E11D48]'
              : 'bg-[#089981]'
            : 'bg-zinc-300 dark:bg-zinc-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm ${
            val ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Terminal &amp; Platform Controls</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Real-time brokerage kill-switches, order execution limits, and platform access gates. Changes propagate to <code className="font-mono text-[#947840] dark:text-[#D8BE86]">/webtrading</code> within 5 seconds.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
              ordersEnabled
                ? 'bg-[#089981]/15 border-[#089981]/30 text-[#089981]'
                : 'bg-[#E11D48]/15 border-[#E11D48]/40 text-[#E11D48]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            {ordersEnabled ? 'Trading Engine LIVE' : 'New Orders PAUSED'}
          </span>
        </div>
      </div>

      {/* Master Trading Kill-Switch Banner */}
      <div
        className={`rounded-2xl border p-5 transition-colors shadow-sm ${
          ordersEnabled
            ? 'bg-[#FCFBFA] dark:bg-[#131317] border-zinc-200 dark:border-[#C8AC70]/25'
            : 'bg-[#E11D48]/[0.07] dark:bg-[#E11D48]/[0.1] border-[#E11D48]/45'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                ordersEnabled
                  ? 'bg-[#089981]/15 text-[#089981]'
                  : 'bg-[#E11D48]/20 text-[#E11D48]'
              }`}
            >
              <Power className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2">
                Global Trading Kill-Switch (New Orders)
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    ordersEnabled
                      ? 'bg-[#089981]/15 text-[#089981]'
                      : 'bg-[#E11D48] text-white'
                  }`}
                >
                  {ordersEnabled ? 'ENABLED' : 'PAUSED'}
                </span>
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Turn off to instantly block all new market &amp; pending orders across every trading terminal. Exiting existing open positions always remains allowed.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOrdersEnabled((v) => !v)}
            className={`h-10 px-5 rounded-xl text-xs font-bold transition-colors ${
              ordersEnabled
                ? 'bg-[#E11D48]/15 text-[#E11D48] border border-[#E11D48]/35 hover:bg-[#E11D48] hover:text-white'
                : 'bg-[#089981] text-white hover:opacity-90'
            }`}
          >
            {ordersEnabled ? 'Pause All New Orders' : 'Resume Trading Live'}
          </button>
        </div>

        <div className="mt-4 pt-4 border-t border-zinc-200 dark:border-white/[0.08]">
          <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
            Custom Banner Message Shown While Orders Are Paused (<code className="font-mono">terminal.ordersOffMessage</code>)
          </label>
          <input
            type="text"
            value={ordersOffMessage}
            onChange={(e) => setOrdersOffMessage(e.target.value)}
            placeholder="e.g. Order entry temporarily paused for liquidity bridge maintenance — exits remain open."
            className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
          />
        </div>
      </div>

      {/* Granular Order Execution Controls + Guardrails */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
            <h2 className="text-sm font-bold">Order Execution Capabilities</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {renderToggle(
              'Buy Orders (Long)',
              'Allow traders to open new BUY market and pending orders.',
              buyEnabled,
              setBuyEnabled
            )}
            {renderToggle(
              'Sell Orders (Short)',
              'Allow traders to open new SELL market and pending orders.',
              sellEnabled,
              setSellEnabled
            )}
            {renderToggle(
              'Pending Limit / Stop Orders',
              'Allow placing Buy/Sell Limit & Stop entry orders.',
              pendingOrdersEnabled,
              setPendingOrdersEnabled
            )}
            {renderToggle(
              'One-Click Trading',
              'Enable instant chart & watchlist one-click order buttons in WebTrading.',
              oneClickEnabled,
              setOneClickEnabled
            )}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
            <h2 className="text-sm font-bold">Position &amp; Lot Guardrails</h2>
          </div>
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08]">
              <label className="block text-xs font-bold mb-0.5">Max Lots Per Order</label>
              <p className="text-[11px] text-zinc-500 mb-2">
                Global cap per order across all symbols. Set <code className="font-mono">0</code> to use each instrument&apos;s max lot limit.
              </p>
              <input
                type="number"
                step="0.01"
                min="0"
                value={maxLotsPerOrder}
                onChange={(e) => setMaxLotsPerOrder(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
              />
            </div>
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08]">
              <label className="block text-xs font-bold mb-0.5">
                Max Open Positions Per Account
              </label>
              <p className="text-[11px] text-zinc-500 mb-2">
                Maximum concurrent open positions per trading account. Set <code className="font-mono">0</code> for unlimited.
              </p>
              <input
                type="number"
                step="1"
                min="0"
                value={maxOpenPositions}
                onChange={(e) => setMaxOpenPositions(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Platform Gates & Maintenance */}
      <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
            <h2 className="text-sm font-bold">Platform Gates &amp; Maintenance Mode</h2>
          </div>
          {maintenanceMode && (
            <span className="px-2.5 py-1 rounded-full bg-[#E11D48]/15 text-[#E11D48] text-[11px] font-bold">
              MAINTENANCE MODE ACTIVE
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {renderToggle(
            'Deposits Enabled',
            'Allow traders to submit new deposit requests in Personal Area.',
            depositsEnabled,
            setDepositsEnabled
          )}
          {renderToggle(
            'Withdrawals Enabled',
            'Allow traders to request payouts from Funding Wallets.',
            withdrawalsEnabled,
            setWithdrawalsEnabled
          )}
          {renderToggle(
            'Internal & P2P Transfers',
            'Allow transfers between wallets, trading accounts, and users.',
            transfersEnabled,
            setTransfersEnabled
          )}
          {renderToggle(
            'New User Registrations',
            'Allow new clients to create accounts via /register.',
            registrationsEnabled,
            setRegistrationsEnabled
          )}
          {renderToggle(
            'Platform Maintenance Mode',
            'Display global maintenance notice & restrict client operations.',
            maintenanceMode,
            setMaintenanceMode,
            true
          )}
        </div>

        <div className="pt-2">
          <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
            Platform Maintenance / Gate Notice (<code className="font-mono">platform.maintenanceMessage</code>)
          </label>
          <input
            type="text"
            value={maintenanceMessage}
            onChange={(e) => setMaintenanceMessage(e.target.value)}
            placeholder="e.g. Scheduled system upgrade in progress. Deposits & withdrawals will resume at 04:00 UTC."
            className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
          />
        </div>
      </div>

      {/* Save Action Bar */}
      <div className="flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={syncFromSettings}
          className="h-10 px-4 rounded-xl border border-zinc-200 dark:border-white/[0.1] text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5"
        >
          Reset Unsaved Changes
        </button>
        <button
          type="submit"
          disabled={saving}
          className="goltree-gold-btn h-10 px-6 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#947840]/60 dark:focus-visible:ring-[#C8AC70]/60 disabled:opacity-50"
        >
          <Check className="w-4 h-4" />
          {saving ? 'Syncing Live…' : 'Save & Sync Controls Live'}
        </button>
      </div>
    </form>
  );
}

/* ============================================================================
 * 3. INSTRUMENTS & SPREADS WORKSPACE (32 Instruments)
 * ============================================================================ */
export function InstrumentsWorkspace({
  instruments,
  compact,
  onRefresh,
  onFlash,
}: {
  instruments: AdminInstrument[];
  compact: boolean;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');
  const [edits, setEdits] = useState<
    Record<string, { baseSpread: string; minLot: string; maxLot: string }>
  >({});
  const [savingSym, setSavingSym] = useState<string | null>(null);

  const cellPy = compact ? 'py-2' : 'py-3';

  const categories = useMemo(() => {
    const set = new Set(instruments.map((i) => i.category));
    return ['ALL', ...Array.from(set)];
  }, [instruments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return instruments.filter((i) => {
      if (category !== 'ALL' && i.category !== category) return false;
      if (!q) return true;
      return (
        i.symbol.toLowerCase().includes(q) ||
        i.name.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
      );
    });
  }, [instruments, query, category]);

  const toggleEnabled = async (inst: AdminInstrument) => {
    setSavingSym(inst.symbol);
    try {
      await apiFetch('/api/admin/controls', {
        method: 'POST',
        body: JSON.stringify({
          action: 'TOGGLE_INSTRUMENT',
          symbol: inst.symbol,
          enabled: !inst.enabled,
        }),
      });
      onFlash(`${inst.symbol} ${!inst.enabled ? 'enabled' : 'disabled'} live.`, 'ok');
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Update failed.', 'err');
    } finally {
      setSavingSym(null);
    }
  };

  const saveSpread = async (inst: AdminInstrument) => {
    const draft = edits[inst.symbol];
    if (!draft) return;
    setSavingSym(inst.symbol);
    try {
      await apiFetch('/api/admin/controls', {
        method: 'POST',
        body: JSON.stringify({
          action: 'TOGGLE_INSTRUMENT',
          symbol: inst.symbol,
          enabled: inst.enabled,
          baseSpread: Number(draft.baseSpread),
          minLot: Number(draft.minLot),
          maxLot: Number(draft.maxLot),
        }),
      });
      onFlash(`Saved spread & lot limits for ${inst.symbol}.`, 'ok');
      setEdits((prev) => {
        const next = { ...prev };
        delete next[inst.symbol];
        return next;
      });
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to update instrument.', 'err');
    } finally {
      setSavingSym(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Instruments &amp; Spreads</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Control all {instruments.length} tradable instruments, live feed status, spread markup, and lot limits — synced instantly to WebTrading &amp; Markets.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-xl bg-[#089981]/15 text-[#089981] font-bold">
            {instruments.filter((i) => i.enabled).length} / {instruments.length} Enabled
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search symbol or name…"
            className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
          />
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl p-1 bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08]">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                category === cat
                  ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
        <div className="px-5 py-3 border-b border-zinc-200 dark:border-white/[0.08] flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
          <span className="text-xs font-bold">Showing {filtered.length} instruments</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-zinc-50 dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-white/[0.08]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Instrument</th>
                <th className="text-left px-4 py-2.5 font-semibold">Category / Feed</th>
                <th className="text-right px-4 py-2.5 font-semibold">Live Bid / Ask</th>
                <th className="text-right px-4 py-2.5 font-semibold">Base Spread</th>
                <th className="text-right px-4 py-2.5 font-semibold">Min / Max Lot</th>
                <th className="text-center px-4 py-2.5 font-semibold">Trading</th>
                <th className="text-right px-4 py-2.5 font-semibold">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
              {filtered.map((inst) => {
                const draft = edits[inst.symbol];
                const baseSpreadVal = draft?.baseSpread ?? String(inst.baseSpread);
                const minLotVal = draft?.minLot ?? String(inst.minLot);
                const maxLotVal = draft?.maxLot ?? String(inst.maxLot);
                const dirty = Boolean(draft);

                const patchDraft = (
                  patch: Partial<{ baseSpread: string; minLot: string; maxLot: string }>
                ) =>
                  setEdits((prev) => ({
                    ...prev,
                    [inst.symbol]: {
                      baseSpread: prev[inst.symbol]?.baseSpread ?? String(inst.baseSpread),
                      minLot: prev[inst.symbol]?.minLot ?? String(inst.minLot),
                      maxLot: prev[inst.symbol]?.maxLot ?? String(inst.maxLot),
                      ...patch,
                    },
                  }));

                return (
                  <tr
                    key={inst.symbol}
                    className="hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className={`px-4 ${cellPy}`}>
                      <div className="flex items-center gap-2.5">
                        <InstrumentIcon symbol={inst.symbol} category={inst.category} size="xs" />
                        <div className="min-w-0">
                          <div className="font-bold flex items-center gap-1.5">
                            <span>{inst.symbol}</span>
                            {inst.marketOpen ? (
                              <span className="h-2 w-2 rounded-full bg-[#089981]" title="Market Open" />
                            ) : (
                              <span className="h-2 w-2 rounded-full bg-zinc-400" title="Market Closed" />
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-500 truncate max-w-[160px]">
                            {inst.name}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className={`px-4 ${cellPy}`}>
                      <span className="px-2 py-0.5 rounded-md bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] font-bold text-[10px]">
                        {inst.category}
                      </span>
                      <div className="text-[10px] text-zinc-500 mt-0.5 font-mono">
                        {inst.source}
                      </div>
                    </td>
                    <td className={`px-4 ${cellPy} text-right font-mono`}>
                      {inst.bid !== null && inst.ask !== null ? (
                        <div>
                          <span className="text-[#E11D48]">{inst.bid.toFixed(inst.digits)}</span>
                          <span className="text-zinc-500 mx-1">/</span>
                          <span className="text-[#089981]">{inst.ask.toFixed(inst.digits)}</span>
                        </div>
                      ) : (
                        <span className="text-zinc-400">Offline</span>
                      )}
                    </td>
                    <td className={`px-4 ${cellPy} text-right`}>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={baseSpreadVal}
                        onChange={(e) => patchDraft({ baseSpread: e.target.value })}
                        className="w-24 h-7 px-2 rounded-lg bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-right font-mono text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
                      />
                    </td>
                    <td className={`px-4 ${cellPy} text-right`}>
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={minLotVal}
                          onChange={(e) => patchDraft({ minLot: e.target.value })}
                          className="w-16 h-7 px-1.5 rounded-lg bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-right font-mono text-xs"
                        />
                        <span className="text-zinc-400">/</span>
                        <input
                          type="number"
                          step="1"
                          min="1"
                          value={maxLotVal}
                          onChange={(e) => patchDraft({ maxLot: e.target.value })}
                          className="w-16 h-7 px-1.5 rounded-lg bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-right font-mono text-xs"
                        />
                      </div>
                    </td>
                    <td className={`px-4 ${cellPy} text-center`}>
                      <button
                        type="button"
                        disabled={savingSym === inst.symbol}
                        onClick={() => void toggleEnabled(inst)}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                          inst.enabled ? 'bg-[#089981]' : 'bg-zinc-300 dark:bg-zinc-700'
                        }`}
                        aria-label={`Toggle ${inst.symbol}`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            inst.enabled ? 'translate-x-4.5' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </td>
                    <td className={`px-4 ${cellPy} text-right`}>
                      <button
                        type="button"
                        disabled={!dirty || savingSym === inst.symbol}
                        onClick={() => void saveSpread(inst)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all duration-150 ${
                          dirty
                            ? 'goltree-gold-btn active:scale-[0.98]'
                            : 'bg-zinc-100 dark:bg-white/[0.05] text-zinc-400 cursor-not-allowed'
                        }`}
                      >
                        <Check className="w-3 h-3" /> Save
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. FORCE CLOSE MODAL (legacy export preserved)
 * ============================================================================ */
export function ForceCloseModal({
  position,
  onClose,
  onConfirm,
}: {
  position: AdminPosition | null;
  onClose: () => void;
  onConfirm: (positionId: string, reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('Admin risk intervention');
  const [busy, setBusy] = useState(false);

  if (!position) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onConfirm(position.id, reason);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={submit}
        className="relative z-10 w-full max-w-md rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-[#E11D48]/40 p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center gap-2.5 text-[#E11D48]">
          <AlertTriangle className="w-5 h-5" />
          <h3 className="text-base font-bold">Force Close Position #{position.ticket}</h3>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
          Closing{' '}
          <b className="text-zinc-900 dark:text-white">
            {position.side} {position.volume} {position.symbol}
          </b>{' '}
          on account <span className="font-mono">#{position.accountNumber}</span> ({position.userEmail}) at live market price. Current PnL:{' '}
          <b className={position.profitCents >= 0 ? 'text-[#089981]' : 'text-[#E11D48]'}>
            {formatUsdCents(position.profitCents)}
          </b>
          .
        </p>
        <div>
          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
            Reason (logged in Audit Log &amp; sent to trader)
          </label>
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#E11D48]"
          />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-white/[0.1]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="h-9 px-4 rounded-xl bg-[#E11D48] text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Closing…' : 'Confirm Force Close'}
          </button>
        </div>
      </form>
    </div>
  );
}
