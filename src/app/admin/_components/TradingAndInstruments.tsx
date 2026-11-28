'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  Clock,
  Search,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import type { AdminInstrument, AdminPendingOrder, AdminPosition } from './types';

/* ============================================================================
 * LIVE TRADING MONITOR (Open Positions + Pending Limit/Stop Orders)
 * ============================================================================ */
export function LiveTradingWorkspace({
  positions,
  pendingOrders,
  compact,
  onRefresh,
  onFlash,
  onOpenForceClose,
}: {
  positions: AdminPosition[];
  pendingOrders: AdminPendingOrder[];
  compact: boolean;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
  onOpenForceClose: (pos: AdminPosition) => void;
}) {
  const [query, setQuery] = useState('');
  const [sideFilter, setSideFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [modeFilter, setModeFilter] = useState<'ALL' | 'REAL' | 'DEMO'>('ALL');
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const cellPy = compact ? 'py-2' : 'py-3';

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

  const totalPnl = filteredPositions.reduce((s, p) => s + p.profitCents, 0);
  const totalMargin = filteredPositions.reduce((s, p) => s + p.marginCents, 0);

  const cancelOrder = async (o: AdminPendingOrder) => {
    const reason = window.prompt(`Cancel pending order #${o.ticket} (${o.symbol})? Optional reason:`);
    if (reason === null) return;
    setCancellingId(o.id);
    try {
      await apiFetch('/api/admin/controls', {
        method: 'POST',
        body: JSON.stringify({
          action: 'CANCEL_PENDING_ORDER',
          orderId: o.id,
          reason: reason.trim() || undefined,
        }),
      });
      onFlash(`Order #${o.ticket} cancelled.`, 'ok');
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to cancel order.', 'err');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Live Trading Monitor</h1>
          <p className="text-xs text-slate-500 dark:text-[#8795A3] mt-1">
            Real-time open exposure, floating PnL, pending limit/stop orders, and instant risk intervention.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl px-3.5 py-2 bg-white dark:bg-[#11161C] border border-[#E6EBEF] dark:border-[#1F2730]">
            <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-[#8795A3]">
              Net Floating PnL
            </div>
            <div
              className={`text-sm font-mono font-bold ${
                totalPnl >= 0 ? 'text-[#0c9a63] dark:text-[#2bd391]' : 'text-[#F43F5E]'
              }`}
            >
              {totalPnl >= 0 ? '+' : ''}
              {formatUsdCents(totalPnl)}
            </div>
          </div>
          <div className="rounded-xl px-3.5 py-2 bg-white dark:bg-[#11161C] border border-[#E6EBEF] dark:border-[#1F2730]">
            <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-[#8795A3]">
              Locked Margin
            </div>
            <div className="text-sm font-mono font-bold">{formatUsdCents(totalMargin)}</div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter symbol, ticket, trader, account…"
            className="w-full h-9 pl-9 pr-3 rounded-xl bg-white dark:bg-[#11161C] border border-[#E6EBEF] dark:border-[#1F2730] text-xs outline-none focus:border-[#2bd391]"
          />
        </div>
        <div className="inline-flex rounded-xl p-1 bg-white dark:bg-[#11161C] border border-[#E6EBEF] dark:border-[#1F2730]">
          {(['ALL', 'BUY', 'SELL'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSideFilter(s)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                sideFilter === s
                  ? 'bg-[#2bd391] text-[#03140C]'
                  : 'text-slate-500 dark:text-[#8795A3] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-xl p-1 bg-white dark:bg-[#11161C] border border-[#E6EBEF] dark:border-[#1F2730]">
          {(['ALL', 'REAL', 'DEMO'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeFilter(m)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                modeFilter === m
                  ? 'bg-[#3B82F6] text-white'
                  : 'text-slate-500 dark:text-[#8795A3] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Open Positions Table */}
      <div className="rounded-2xl bg-white dark:bg-[#11161C] border border-[#E6EBEF] dark:border-[#1F2730] overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-[#E6EBEF] dark:border-[#1F2730] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#2bd391]" />
            <h2 className="text-sm font-bold">Open Positions ({filteredPositions.length})</h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0c9a63] dark:text-[#2bd391]">
            <span className="h-2 w-2 rounded-full bg-[#2bd391] animate-pulse" /> Live Mark-to-Market
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F5F7FA] dark:bg-[#161C23] text-slate-500 dark:text-[#8795A3] border-b border-[#E6EBEF] dark:border-[#1F2730]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Symbol / Ticket</th>
                <th className="text-left px-4 py-2.5 font-semibold">Side</th>
                <th className="text-right px-4 py-2.5 font-semibold">Volume</th>
                <th className="text-right px-4 py-2.5 font-semibold">Entry → Mark</th>
                <th className="text-right px-4 py-2.5 font-semibold">SL / TP</th>
                <th className="text-right px-4 py-2.5 font-semibold">Floating PnL</th>
                <th className="text-left px-4 py-2.5 font-semibold">Account / Trader</th>
                <th className="text-right px-4 py-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6EBEF] dark:divide-[#1F2730]">
              {filteredPositions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500 dark:text-[#8795A3]">
                    No open positions match your filters.
                  </td>
                </tr>
              ) : (
                filteredPositions.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-[#F5F7FA] dark:hover:bg-[#1A2129] transition-colors"
                  >
                    <td className={`px-4 ${cellPy}`}>
                      <div className="font-bold">{p.symbol}</div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-[#8795A3]">
                        #{p.ticket}
                      </div>
                    </td>
                    <td className={`px-4 ${cellPy}`}>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold text-[11px] ${
                          p.side === 'BUY'
                            ? 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]'
                            : 'bg-[#F43F5E]/15 text-[#F43F5E]'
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
                      <div className="text-[11px] text-slate-500 dark:text-[#8795A3]">
                        {p.currentPrice !== null ? p.currentPrice.toFixed(p.digits) : '—'}
                      </div>
                    </td>
                    <td className={`px-4 ${cellPy} text-right font-mono text-[11px]`}>
                      <div className="text-[#F43F5E]">
                        {p.stopLoss ? p.stopLoss.toFixed(p.digits) : '—'}
                      </div>
                      <div className="text-[#0c9a63] dark:text-[#2bd391]">
                        {p.takeProfit ? p.takeProfit.toFixed(p.digits) : '—'}
                      </div>
                    </td>
                    <td
                      className={`px-4 ${cellPy} text-right font-mono font-bold ${
                        p.profitCents >= 0
                          ? 'text-[#0c9a63] dark:text-[#2bd391]'
                          : 'text-[#F43F5E]'
                      }`}
                    >
                      {p.profitCents >= 0 ? '+' : ''}
                      {formatUsdCents(p.profitCents)}
                    </td>
                    <td className={`px-4 ${cellPy}`}>
                      <div className="font-semibold flex items-center gap-1.5">
                        <span className="font-mono">#{p.accountNumber}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            p.accountMode === 'REAL'
                              ? 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]'
                              : 'bg-[#3B82F6]/15 text-[#3B82F6]'
                          }`}
                        >
                          {p.accountMode}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-[#8795A3] truncate max-w-[180px]">
                        {p.userName} ({p.userEmail})
                      </div>
                    </td>
                    <td className={`px-4 ${cellPy} text-right`}>
                      <button
                        type="button"
                        onClick={() => onOpenForceClose(p)}
                        className="px-3 py-1.5 rounded-lg bg-[#F43F5E]/15 text-[#F43F5E] hover:bg-[#F43F5E] hover:text-white text-[11px] font-bold transition-colors"
                      >
                        Force Close
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pending Limit / Stop Orders */}
      <div className="rounded-2xl bg-white dark:bg-[#11161C] border border-[#E6EBEF] dark:border-[#1F2730] overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-[#E6EBEF] dark:border-[#1F2730] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#F59E0B]" />
            <h2 className="text-sm font-bold">Pending Limit & Stop Orders ({pendingOrders.length})</h2>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F5F7FA] dark:bg-[#161C23] text-slate-500 dark:text-[#8795A3] border-b border-[#E6EBEF] dark:border-[#1F2730]">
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
            <tbody className="divide-y divide-[#E6EBEF] dark:divide-[#1F2730]">
              {pendingOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-[#8795A3]">
                    No pending limit or stop orders on the book.
                  </td>
                </tr>
              ) : (
                pendingOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-[#F5F7FA] dark:hover:bg-[#1A2129]">
                    <td className={`px-4 ${cellPy}`}>
                      <div className="font-bold">{o.symbol}</div>
                      <div className="text-[11px] font-mono text-slate-500">#{o.ticket}</div>
                    </td>
                    <td className={`px-4 ${cellPy}`}>
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                          o.side === 'BUY'
                            ? 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]'
                            : 'bg-[#F43F5E]/15 text-[#F43F5E]'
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
                      <div className="font-mono font-semibold">#{o.accountNumber}</div>
                      <div className="text-[11px] text-slate-500 dark:text-[#8795A3]">
                        {o.userEmail}
                      </div>
                    </td>
                    <td className={`px-4 ${cellPy} text-slate-500 dark:text-[#8795A3]`}>
                      {formatDateTime(o.createdAt)}
                    </td>
                    <td className={`px-4 ${cellPy} text-right`}>
                      <button
                        type="button"
                        disabled={cancellingId === o.id}
                        onClick={() => void cancelOrder(o)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F59E0B]/15 text-[#F59E0B] hover:bg-[#F59E0B] hover:text-black text-[11px] font-bold transition-colors disabled:opacity-50"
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
    </div>
  );
}

/* ============================================================================
 * INSTRUMENTS & SPREADS WORKSPACE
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
          <h1 className="text-2xl font-bold tracking-tight">Instruments & Spreads</h1>
          <p className="text-xs text-slate-500 dark:text-[#8795A3] mt-1">
            Control all {instruments.length} tradable instruments, live feed status, spread markup, and lot limits — synced instantly to WebTrading & Markets.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-xl bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391] font-bold">
            {instruments.filter((i) => i.enabled).length} / {instruments.length} Enabled
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search symbol or name…"
            className="w-full h-9 pl-9 pr-3 rounded-xl bg-white dark:bg-[#11161C] border border-[#E6EBEF] dark:border-[#1F2730] text-xs outline-none focus:border-[#8B5CF6]"
          />
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl p-1 bg-white dark:bg-[#11161C] border border-[#E6EBEF] dark:border-[#1F2730]">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                category === cat
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-slate-500 dark:text-[#8795A3] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#11161C] border border-[#E6EBEF] dark:border-[#1F2730] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F5F7FA] dark:bg-[#161C23] text-slate-500 dark:text-[#8795A3] border-b border-[#E6EBEF] dark:border-[#1F2730]">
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
            <tbody className="divide-y divide-[#E6EBEF] dark:divide-[#1F2730]">
              {filtered.map((inst) => {
                const draft = edits[inst.symbol];
                const baseSpreadVal = draft?.baseSpread ?? String(inst.baseSpread);
                const minLotVal = draft?.minLot ?? String(inst.minLot);
                const maxLotVal = draft?.maxLot ?? String(inst.maxLot);
                const dirty = Boolean(draft);

                const patchDraft = (patch: Partial<{ baseSpread: string; minLot: string; maxLot: string }>) =>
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
                    className="hover:bg-[#F5F7FA] dark:hover:bg-[#1A2129] transition-colors"
                  >
                    <td className={`px-4 ${cellPy}`}>
                      <div className="font-bold flex items-center gap-1.5">
                        {inst.symbol}
                        {inst.marketOpen ? (
                          <span className="h-2 w-2 rounded-full bg-[#2bd391]" title="Market Open" />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-slate-400" title="Market Closed" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-[#8795A3] truncate max-w-[160px]">
                        {inst.name}
                      </div>
                    </td>
                    <td className={`px-4 ${cellPy}`}>
                      <span className="px-2 py-0.5 rounded-md bg-[#8B5CF6]/12 text-[#8B5CF6] font-bold text-[10px]">
                        {inst.category}
                      </span>
                      <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                        {inst.source}
                      </div>
                    </td>
                    <td className={`px-4 ${cellPy} text-right font-mono`}>
                      {inst.bid !== null && inst.ask !== null ? (
                        <div>
                          <span className="text-[#F43F5E]">{inst.bid.toFixed(inst.digits)}</span>
                          <span className="text-slate-400 mx-1">/</span>
                          <span className="text-[#0c9a63] dark:text-[#2bd391]">
                            {inst.ask.toFixed(inst.digits)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">Offline</span>
                      )}
                    </td>
                    <td className={`px-4 ${cellPy} text-right`}>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={baseSpreadVal}
                        onChange={(e) => patchDraft({ baseSpread: e.target.value })}
                        className="w-24 h-7 px-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0D1116] border border-[#E6EBEF] dark:border-[#2B3540] text-right font-mono text-xs outline-none focus:border-[#8B5CF6]"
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
                          className="w-16 h-7 px-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0D1116] border border-[#E6EBEF] dark:border-[#2B3540] text-right font-mono text-xs"
                        />
                        <span className="text-slate-400">/</span>
                        <input
                          type="number"
                          step="1"
                          min="1"
                          value={maxLotVal}
                          onChange={(e) => patchDraft({ maxLot: e.target.value })}
                          className="w-16 h-7 px-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0D1116] border border-[#E6EBEF] dark:border-[#2B3540] text-right font-mono text-xs"
                        />
                      </div>
                    </td>
                    <td className={`px-4 ${cellPy} text-center`}>
                      <button
                        type="button"
                        disabled={savingSym === inst.symbol}
                        onClick={() => void toggleEnabled(inst)}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                          inst.enabled ? 'bg-[#2bd391]' : 'bg-slate-300 dark:bg-[#2B3540]'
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
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                          dirty
                            ? 'bg-[#2bd391] text-[#03140C] hover:bg-[#22bd81]'
                            : 'bg-slate-100 dark:bg-[#161C23] text-slate-400 cursor-not-allowed'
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
 * FORCE CLOSE CONFIRMATION MODAL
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
      <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={submit}
        className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-[#11161C] border border-[#E6EBEF] dark:border-[#2B3540] p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center gap-2.5 text-[#F43F5E]">
          <AlertTriangle className="w-5 h-5" />
          <h3 className="text-base font-bold">Force Close Position #{position.ticket}</h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-[#8795A3] leading-relaxed">
          Closing <b className="text-slate-900 dark:text-white">{position.side} {position.volume} {position.symbol}</b> on account{' '}
          <span className="font-mono">#{position.accountNumber}</span> ({position.userEmail}) at live market price. Current PnL:{' '}
          <b className={position.profitCents >= 0 ? 'text-[#2bd391]' : 'text-[#F43F5E]'}>
            {formatUsdCents(position.profitCents)}
          </b>.
        </p>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#8795A3] mb-1">
            Reason (logged in Audit Log & sent to trader)
          </label>
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full h-9 px-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0D1116] border border-[#E6EBEF] dark:border-[#2B3540] text-xs outline-none focus:border-[#F43F5E]"
          />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl text-xs font-semibold border border-[#E6EBEF] dark:border-[#2B3540]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="h-9 px-4 rounded-xl bg-[#F43F5E] text-white text-xs font-bold hover:bg-[#e11d48] disabled:opacity-50"
          >
            {busy ? 'Closing…' : 'Confirm Force Close'}
          </button>
        </div>
      </form>
    </div>
  );
}
