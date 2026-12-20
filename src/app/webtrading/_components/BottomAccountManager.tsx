'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Download,
  Maximize2,
  Minimize2,
  Pencil,
  Shield,
  Split,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { InstrumentIcon } from '@/components/InstrumentIcon';
import { formatUsdCents } from '@/lib/client-api';
import {
  getPipSize,
  type AccountItem,
  type ActivityLogItem,
  type ClosedPositionItem,
  type OpenPositionItem,
  type PendingOrderItem,
  type QuoteItem,
  type TerminalControls,
} from './ProToolsPanels';

export type AccountManagerTab = 'OPEN' | 'PENDING' | 'HISTORY' | 'SUMMARY' | 'LOG';

interface BottomAccountManagerProps {
  visibleOnMobile: boolean;
  open: boolean;
  onToggleOpen: () => void;
  activeTab: AccountManagerTab;
  onTabChange: (tab: AccountManagerTab) => void;
  selectedAccount: AccountItem | null;
  hideBalance: boolean;
  equityCents: number;
  floatingCents: number;
  usedMarginCents: number;
  freeMarginCents: number;
  marginLevel: number | null;
  openPositions: OpenPositionItem[];
  pendingOrders: PendingOrderItem[];
  closedPositions: ClosedPositionItem[];
  activityLog: ActivityLogItem[];
  quoteMap: Map<string, QuoteItem>;
  terminalControls: TerminalControls;
  closingBulk: 'ALL' | 'PROFIT' | 'LOSS' | 'BE' | null;
  onSelectSymbol: (sym: string) => void;
  onEditPosition: (pos: OpenPositionItem) => void;
  onEditPending: (ord: PendingOrderItem) => void;
  onBreakEvenPosition: (pos: OpenPositionItem) => Promise<void>;
  onPartialClosePosition: (pos: OpenPositionItem) => Promise<void>;
  onReversePosition: (pos: OpenPositionItem) => Promise<void>;
  onClosePosition: (id: string) => Promise<void>;
  onCancelPending: (id: string) => Promise<void>;
  onBulkClose: (mode: 'ALL' | 'PROFIT' | 'LOSS') => Promise<void>;
  onBulkBreakEven: () => Promise<void>;
  onClearLog: () => void;
}

function getMarginLevelTone(level: number | null | undefined): string {
  if (level === null || level === undefined) return 'text-[#10B981]';
  if (level >= 200) return 'text-[#10B981]';
  if (level >= 100) return 'text-[#C2A773]';
  return 'text-[#E11D48]';
}

export const BottomAccountManager = React.memo(function BottomAccountManager({
  visibleOnMobile,
  open,
  onToggleOpen,
  activeTab,
  onTabChange,
  selectedAccount,
  hideBalance,
  equityCents,
  floatingCents,
  usedMarginCents,
  freeMarginCents,
  marginLevel,
  openPositions,
  pendingOrders,
  closedPositions,
  activityLog,
  quoteMap,
  terminalControls,
  closingBulk,
  onSelectSymbol,
  onEditPosition,
  onEditPending,
  onBreakEvenPosition,
  onPartialClosePosition,
  onReversePosition,
  onClosePosition,
  onCancelPending,
  onBulkClose,
  onBulkBreakEven,
  onClearLog,
}: BottomAccountManagerProps) {
  const [panelHeight, setPanelHeight] = useState(248);
  const [maximized, setMaximized] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'WINNERS' | 'LOSERS'>('ALL');
  const [rowBusyId, setRowBusyId] = useState<string | null>(null);

  const dragStartRef = useRef<{ startY: number; startH: number }>({ startY: 0, startH: 248 });

  const profitablePositions = useMemo(
    () => openPositions.filter((p) => p.profitCents > 0),
    [openPositions]
  );
  const losingPositions = useMemo(
    () => openPositions.filter((p) => p.profitCents < 0),
    [openPositions]
  );

  // History filter + stats
  const filteredHistory = useMemo(() => {
    if (historyFilter === 'WINNERS') return closedPositions.filter((c) => c.profitCents > 0);
    if (historyFilter === 'LOSERS') return closedPositions.filter((c) => c.profitCents < 0);
    return closedPositions;
  }, [closedPositions, historyFilter]);

  const analytics = useMemo(() => {
    const totalClosed = closedPositions.length;
    let wins = 0;
    let losses = 0;
    let grossWinCents = 0;
    let grossLossCents = 0;
    let totalLots = 0;
    let netRealizedCents = 0;

    for (const c of closedPositions) {
      totalLots += c.volume;
      netRealizedCents += c.profitCents;
      if (c.profitCents > 0) {
        wins += 1;
        grossWinCents += c.profitCents;
      } else if (c.profitCents < 0) {
        losses += 1;
        grossLossCents += Math.abs(c.profitCents);
      }
    }

    const winRate = totalClosed > 0 ? (wins / totalClosed) * 100 : 0;
    const profitFactor =
      grossLossCents > 0
        ? grossWinCents / grossLossCents
        : grossWinCents > 0
          ? 9.99
          : 0;
    const avgWinCents = wins > 0 ? Math.round(grossWinCents / wins) : 0;
    const avgLossCents = losses > 0 ? Math.round(grossLossCents / losses) : 0;

    // Build cumulative equity curve points (oldest -> newest + live floating point)
    const chrono = [...closedPositions].reverse();
    const startBalanceCents = (selectedAccount?.balanceCents ?? 0) - netRealizedCents;
    const curvePoints: number[] = [startBalanceCents / 100];
    let running = startBalanceCents;
    for (const c of chrono.slice(-40)) {
      running += c.profitCents;
      curvePoints.push(running / 100);
    }
    if (selectedAccount) {
      curvePoints.push(equityCents / 100);
    }

    return {
      totalClosed,
      wins,
      losses,
      winRate,
      profitFactor,
      totalLots,
      netRealizedCents,
      avgWinCents,
      avgLossCents,
      curvePoints,
    };
  }, [closedPositions, selectedAccount, equityCents]);

  // Symbol Exposure breakdown
  const symbolExposure = useMemo(() => {
    const grouped = new Map<
      string,
      { symbol: string; buyLots: number; sellLots: number; pnlCents: number; marginCents: number }
    >();
    for (const p of openPositions) {
      const curr = grouped.get(p.symbol) || {
        symbol: p.symbol,
        buyLots: 0,
        sellLots: 0,
        pnlCents: 0,
        marginCents: 0,
      };
      if (p.side === 'BUY') curr.buyLots += p.volume;
      else curr.sellLots += p.volume;
      curr.pnlCents += p.profitCents;
      curr.marginCents += p.marginCents;
      grouped.set(p.symbol, curr);
    }
    return Array.from(grouped.values()).sort(
      (a, b) => Math.abs(b.marginCents) - Math.abs(a.marginCents)
    );
  }, [openPositions]);

  // Drag-resize handlers
  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!open || maximized) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { startY: e.clientY, startH: panelHeight };
    setResizing(true);
  };

  const handleResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizing) return;
    const delta = dragStartRef.current.startY - e.clientY;
    const nextH = Math.max(180, Math.min(520, dragStartRef.current.startH + delta));
    setPanelHeight(nextH);
  };

  const handleResizePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizing) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    setResizing(false);
  };

  const runRowAction = async (id: string, fn: () => Promise<void>) => {
    if (rowBusyId) return;
    setRowBusyId(id);
    try {
      await fn();
    } finally {
      setRowBusyId(null);
    }
  };

  const exportHistoryCsv = () => {
    const header = ['Ticket', 'Symbol', 'Side', 'Lots', 'OpenPrice', 'ClosePrice', 'Reason', 'ClosedAt', 'ProfitUSD'];
    const rows = filteredHistory.map((c) => [
      String(c.ticket),
      c.symbol,
      c.side,
      c.volume.toFixed(2),
      String(c.openPrice),
      c.closePrice !== null ? String(c.closePrice) : '',
      c.closeReason || 'MANUAL',
      c.closedAt || '',
      (c.profitCents / 100).toFixed(2),
    ]);
    const csv = [header, ...rows].map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `goltree-trade-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const desktopHeightVal = !open ? '40px' : maximized ? '64vh' : `${panelHeight}px`;

  // Helper to compute pips gained for a position
  const getPipsGained = (p: OpenPositionItem): number | null => {
    if (p.currentPrice === null) return null;
    const q = quoteMap.get(p.symbol);
    const pipSize = getPipSize(p.symbol, p.digits, q?.category);
    const diff = (p.currentPrice - p.openPrice) * (p.side === 'BUY' ? 1 : -1);
    return diff / pipSize;
  };

  const marginUtilPct = equityCents > 0 ? Math.min(100, (usedMarginCents / equityCents) * 100) : 0;

  return (
    <section
      style={{ '--gt-am-h': desktopHeightVal } as React.CSSProperties}
      className={`${
        visibleOnMobile ? 'flex flex-1 min-h-0' : 'hidden'
      } md:flex md:flex-none md:h-[var(--gt-am-h)] flex-col bg-[#FAF9F7] dark:bg-[#141418] border-t border-stone-300/70 dark:border-white/[0.065] overflow-hidden ${
        resizing ? '' : 'transition-[height] duration-150'
      }`}
      aria-label="Account Manager"
    >
      {/* Top Drag-Resize Handle (Desktop/Tablet when expanded) */}
      {open && !maximized && (
        <div
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizePointerUp}
          onPointerCancel={handleResizePointerUp}
          className={`hidden md:flex h-1.5 w-full cursor-ns-resize items-center justify-center group shrink-0 transition-colors ${
            resizing
              ? 'bg-[#9A8050]/45 dark:bg-[#C2A773]/50'
              : 'hover:bg-[#9A8050]/25 dark:hover:bg-[#C2A773]/25'
          }`}
          title="Drag vertically to resize Account Manager"
        >
          <span className="w-10 h-0.5 rounded-full bg-stone-300 dark:bg-white/[0.15] group-hover:bg-[#9A8050] dark:group-hover:bg-[#C2A773]" />
        </div>
      )}

      {/* Header Tab Bar + Inline Live Summary Metrics + Controls */}
      <div className="h-10 px-2.5 border-b border-stone-200/80 dark:border-white/[0.065] flex items-center justify-between gap-2 shrink-0 overflow-x-auto no-scrollbar">
        {/* 5 Full Tabs */}
        <div className="flex items-center gap-1 shrink-0">
          {(
            [
              { id: 'OPEN' as const, label: 'Positions', count: openPositions.length },
              { id: 'PENDING' as const, label: 'Pending', count: pendingOrders.length },
              { id: 'HISTORY' as const, label: 'History', count: closedPositions.length },
              { id: 'SUMMARY' as const, label: 'Summary', count: null },
              { id: 'LOG' as const, label: 'Log', count: activityLog.length },
            ] as const
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  onTabChange(t.id);
                  if (!open) onToggleOpen();
                }}
                className={`h-7 px-2 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#9A8050]/15 text-[#856D41] dark:bg-[#C2A773]/18 dark:text-[#C2A773]'
                    : 'text-stone-500 dark:text-[#98968F] hover:bg-stone-200/60 dark:hover:bg-white/[0.06] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
                }`}
              >
                <span>{t.label}</span>
                {t.count !== null && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold tabular-nums ${
                      active
                        ? 'bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                        : 'bg-stone-200 dark:bg-white/[0.1] text-stone-600 dark:text-[#D5D2CA]'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Inline Live Summary Metrics Strip (Desktop) */}
        <div className="hidden xl:flex items-center gap-3 text-[11px] font-mono tabular-nums ml-auto shrink-0">
          {selectedAccount && (
            <>
              <span className="text-stone-500 dark:text-[#8E8C85]">
                Bal:{' '}
                <strong className="text-stone-900 dark:text-[#F1F0EC]">
                  {formatUsdCents(selectedAccount.balanceCents, { hide: hideBalance })}
                </strong>
              </span>
              <span className="text-stone-500 dark:text-[#8E8C85]">
                Eq:{' '}
                <strong className="text-stone-900 dark:text-[#F1F0EC]">
                  {formatUsdCents(equityCents, { hide: hideBalance })}
                </strong>
              </span>
              <span className="text-stone-500 dark:text-[#8E8C85]">
                P/L:{' '}
                <strong
                  className={
                    floatingCents >= 0
                      ? 'text-[#059669] dark:text-[#2BD391]'
                      : 'text-[#E11D48]'
                  }
                >
                  {formatUsdCents(floatingCents, { sign: true, hide: hideBalance })}
                </strong>
              </span>
              <span className="text-stone-500 dark:text-[#8E8C85]">
                Mgn:{' '}
                <strong className="text-stone-900 dark:text-[#F1F0EC]">
                  {formatUsdCents(usedMarginCents, { hide: hideBalance })}
                </strong>
              </span>
              <span className="text-stone-500 dark:text-[#8E8C85]">
                Free:{' '}
                <strong className="text-stone-900 dark:text-[#F1F0EC]">
                  {formatUsdCents(freeMarginCents, { hide: hideBalance })}
                </strong>
              </span>
              <span className="text-stone-500 dark:text-[#8E8C85]">
                Lvl:{' '}
                <strong className={getMarginLevelTone(marginLevel)}>
                  {marginLevel !== null ? `${marginLevel.toFixed(0)}%` : '∞'}
                </strong>
              </span>
            </>
          )}
        </div>

        {/* Right Bulk Actions + Maximize / Collapse Controls */}
        <div className="flex items-center gap-1 shrink-0">
          {activeTab === 'OPEN' && profitablePositions.length > 0 && (
            <button
              type="button"
              disabled={closingBulk !== null}
              onClick={() => void onBulkBreakEven()}
              className="hidden sm:inline-flex h-7 px-2 rounded-md bg-[#9A8050]/15 dark:bg-[#C2A773]/18 text-[#856D41] dark:text-[#C2A773] hover:bg-[#9A8050] hover:text-white dark:hover:bg-[#C2A773] dark:hover:text-[#0C0C0E] text-[10px] font-bold items-center gap-1 transition-colors disabled:opacity-45 whitespace-nowrap"
              title="Move Stop Loss of all profitable positions to Break-Even"
            >
              <Shield className="w-3 h-3" />
              {closingBulk === 'BE' ? 'Moving…' : `All Winners BE (${profitablePositions.length})`}
            </button>
          )}
          {activeTab === 'OPEN' && openPositions.length > 1 && profitablePositions.length > 0 && (
            <button
              type="button"
              disabled={closingBulk !== null}
              onClick={() => void onBulkClose('PROFIT')}
              className="h-7 px-2 rounded-md bg-[#10B981]/15 text-[#059669] dark:text-[#2BD391] hover:bg-[#10B981] hover:text-white text-[10px] font-bold transition-colors disabled:opacity-45 whitespace-nowrap"
            >
              {closingBulk === 'PROFIT' ? 'Closing…' : `Close Prof (${profitablePositions.length})`}
            </button>
          )}
          {activeTab === 'OPEN' && openPositions.length > 1 && losingPositions.length > 0 && (
            <button
              type="button"
              disabled={closingBulk !== null}
              onClick={() => void onBulkClose('LOSS')}
              className="hidden sm:inline-flex h-7 px-2 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400 hover:bg-amber-500 hover:text-white text-[10px] font-bold items-center transition-colors disabled:opacity-45 whitespace-nowrap"
            >
              {closingBulk === 'LOSS' ? 'Closing…' : `Close Loss (${losingPositions.length})`}
            </button>
          )}
          {activeTab === 'OPEN' && openPositions.length > 0 && (
            <button
              type="button"
              disabled={closingBulk !== null}
              onClick={() => void onBulkClose('ALL')}
              className="h-7 px-2 rounded-md bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FB7185] hover:bg-[#E11D48] hover:text-white text-[10px] font-bold transition-colors disabled:opacity-45 whitespace-nowrap"
            >
              {closingBulk === 'ALL' ? 'Closing…' : 'Close All'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (!open) onToggleOpen();
              setMaximized((m) => !m);
            }}
            className="hidden md:flex w-7 h-7 rounded-md hover:bg-stone-200/70 dark:hover:bg-white/[0.08] items-center justify-center text-stone-500 dark:text-[#98968F]"
            title={maximized ? 'Restore height' : 'Maximize Account Manager'}
            aria-label={maximized ? 'Restore height' : 'Maximize Account Manager'}
          >
            {maximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setMaximized(false);
              onToggleOpen();
            }}
            className="hidden md:flex w-7 h-7 rounded-md hover:bg-stone-200/70 dark:hover:bg-white/[0.08] items-center justify-center text-stone-500 dark:text-[#98968F]"
            title={open ? 'Collapse Account Manager' : 'Expand Account Manager'}
            aria-label={open ? 'Collapse Account Manager' : 'Expand Account Manager'}
          >
            {open ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Compact Metrics Strip for < xl */}
      {selectedAccount && (open || visibleOnMobile) && (
        <div className="xl:hidden grid grid-cols-3 sm:grid-cols-6 gap-2 px-3 py-1.5 bg-[#ECEAE4]/70 dark:bg-[#0C0C0E] border-b border-stone-200 dark:border-white/[0.06] text-[10px] font-mono tabular-nums shrink-0">
          <div>
            <div className="text-[9px] font-sans text-stone-400">Balance</div>
            <div className="font-bold truncate">
              {formatUsdCents(selectedAccount.balanceCents, { hide: hideBalance })}
            </div>
          </div>
          <div>
            <div className="text-[9px] font-sans text-stone-400">Equity</div>
            <div className="font-bold truncate">
              {formatUsdCents(equityCents, { hide: hideBalance })}
            </div>
          </div>
          <div>
            <div className="text-[9px] font-sans text-stone-400">Floating P/L</div>
            <div
              className={`font-bold truncate ${
                floatingCents >= 0 ? 'text-[#059669] dark:text-[#2BD391]' : 'text-[#E11D48]'
              }`}
            >
              {formatUsdCents(floatingCents, { sign: true, hide: hideBalance })}
            </div>
          </div>
          <div className="hidden sm:block">
            <div className="text-[9px] font-sans text-stone-400">Used Mgn</div>
            <div className="font-bold truncate">
              {formatUsdCents(usedMarginCents, { hide: hideBalance })}
            </div>
          </div>
          <div className="hidden sm:block">
            <div className="text-[9px] font-sans text-stone-400">Free Mgn</div>
            <div className="font-bold truncate">
              {formatUsdCents(freeMarginCents, { hide: hideBalance })}
            </div>
          </div>
          <div className="hidden sm:block text-right">
            <div className="text-[9px] font-sans text-stone-400">Margin Lvl</div>
            <div className={`font-bold ${getMarginLevelTone(marginLevel)}`}>
              {marginLevel !== null ? `${marginLevel.toFixed(0)}%` : '∞'}
            </div>
          </div>
        </div>
      )}

      {/* Body Content */}
      {(open || visibleOnMobile) && (
        <div className="flex-1 min-h-0 overflow-auto bg-[#FAF9F7] dark:bg-[#141418]">
          {/* TAB 1: OPEN POSITIONS */}
          {activeTab === 'OPEN' && (
            <>
              {/* Mobile Cards (< sm) */}
              <div className="sm:hidden divide-y divide-stone-200/80 dark:divide-white/[0.06]">
                {openPositions.length === 0 ? (
                  <div className="py-10 text-center text-xs text-stone-500 dark:text-[#98968F]">
                    No open positions on this account.
                  </div>
                ) : (
                  openPositions.map((p) => {
                    const q = quoteMap.get(p.symbol);
                    const pips = getPipsGained(p);
                    const pnlPct =
                      p.marginCents > 0 ? (p.profitCents / p.marginCents) * 100 : 0;
                    const canBe =
                      p.profitCents > 0 &&
                      (p.stopLoss === null ||
                        (p.side === 'BUY' ? p.stopLoss < p.openPrice : p.stopLoss > p.openPrice));
                    return (
                      <div key={p.id} className="p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectSymbol(p.symbol)}
                            className="flex items-center gap-2 text-left min-w-0"
                          >
                            <InstrumentIcon symbol={p.symbol} category={q?.category} size="sm" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold">{p.symbol}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    p.side === 'BUY'
                                      ? 'bg-[#10B981]/15 text-[#059669] dark:text-[#2BD391]'
                                      : 'bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FB7185]'
                                  }`}
                                >
                                  {p.side === 'BUY' ? 'Buy' : 'Sell'} {p.volume.toFixed(2)}
                                </span>
                              </div>
                              <div className="text-[10px] font-mono tabular-nums text-stone-500">
                                {p.openPrice.toFixed(p.digits)} →{' '}
                                {p.currentPrice !== null ? p.currentPrice.toFixed(p.digits) : '—'}
                                {pips !== null && (
                                  <span
                                    className={`ml-1.5 font-bold ${
                                      pips >= 0 ? 'text-[#10B981]' : 'text-[#E11D48]'
                                    }`}
                                  >
                                    ({pips >= 0 ? '+' : ''}
                                    {pips.toFixed(1)}p)
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>

                          <div className="text-right font-mono tabular-nums shrink-0">
                            <div
                              className={`text-sm font-bold ${
                                p.profitCents >= 0
                                  ? 'text-[#059669] dark:text-[#2BD391]'
                                  : 'text-[#E11D48]'
                              }`}
                            >
                              {formatUsdCents(p.profitCents, { sign: true })}
                            </div>
                            <div className="text-[10px] text-stone-400">
                              {pnlPct >= 0 ? '+' : ''}
                              {pnlPct.toFixed(1)}% ROI
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center flex-wrap gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => onEditPosition(p)}
                            className="h-8 px-2.5 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] text-[10px] font-mono text-stone-600 dark:text-[#98968F] inline-flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3 text-[#9A8050] dark:text-[#C2A773]" />
                            SL/TP
                          </button>
                          {canBe && (
                            <button
                              type="button"
                              disabled={rowBusyId === p.id}
                              onClick={() => void runRowAction(p.id, () => onBreakEvenPosition(p))}
                              className="h-8 px-2.5 rounded-lg bg-[#9A8050]/15 dark:bg-[#C2A773]/18 text-[#856D41] dark:text-[#C2A773] text-[10px] font-bold"
                            >
                              BE
                            </button>
                          )}
                          {p.volume >= 0.02 && terminalControls.ordersEnabled && (
                            <button
                              type="button"
                              disabled={rowBusyId === p.id}
                              onClick={() =>
                                void runRowAction(p.id, () => onPartialClosePosition(p))
                              }
                              className="h-8 px-2.5 rounded-lg bg-stone-200/80 dark:bg-white/[0.08] text-stone-700 dark:text-[#D5D2CA] text-[10px] font-bold"
                            >
                              50%
                            </button>
                          )}
                          {terminalControls.ordersEnabled && (
                            <button
                              type="button"
                              disabled={rowBusyId === p.id}
                              onClick={() => void runRowAction(p.id, () => onReversePosition(p))}
                              className="h-8 px-2.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold"
                            >
                              Rev
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={rowBusyId === p.id}
                            onClick={() => void runRowAction(p.id, () => onClosePosition(p.id))}
                            className="ml-auto h-8 px-3.5 rounded-lg bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FB7185] hover:bg-[#E11D48] hover:text-white text-[11px] font-bold"
                          >
                            Close
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop & Tablet Table (>= sm) */}
              <table className="hidden sm:table w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-[#FAF9F7] dark:bg-[#141418]">
                  <tr className="border-b border-stone-200/80 dark:border-white/[0.07] text-[10px] uppercase tracking-wider text-stone-400 dark:text-[#7D7B74]">
                    <th className="py-2 px-3 font-semibold">Symbol</th>
                    <th className="py-2 px-2 font-semibold">Side</th>
                    <th className="py-2 px-2 font-semibold text-right">Lots</th>
                    <th className="py-2 px-2 font-semibold text-right">Entry → Live</th>
                    <th className="py-2 px-2 font-semibold text-right">Pips</th>
                    <th className="py-2 px-2 font-semibold text-right">TP / SL</th>
                    <th className="py-2 px-2 font-semibold text-right">P/L (ROI)</th>
                    <th className="py-2 px-3 font-semibold text-right">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200/60 dark:divide-white/[0.045]">
                  {openPositions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-stone-500 dark:text-[#98968F]"
                      >
                        No open positions on this account.
                      </td>
                    </tr>
                  ) : (
                    openPositions.map((p) => {
                      const q = quoteMap.get(p.symbol);
                      const pips = getPipsGained(p);
                      const pnlPct =
                        p.marginCents > 0 ? (p.profitCents / p.marginCents) * 100 : 0;
                      const canBe =
                        p.profitCents > 0 &&
                        (p.stopLoss === null ||
                          (p.side === 'BUY' ? p.stopLoss < p.openPrice : p.stopLoss > p.openPrice));
                      const busy = rowBusyId === p.id;
                      return (
                        <tr
                          key={p.id}
                          className="hover:bg-stone-200/40 dark:hover:bg-white/[0.03] transition-colors"
                        >
                          <td className="py-1.5 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onSelectSymbol(p.symbol)}
                              className="inline-flex items-center gap-2 font-bold hover:text-[#9A8050] dark:hover:text-[#C2A773] transition-colors"
                            >
                              <InstrumentIcon symbol={p.symbol} category={q?.category} size="xs" />
                              <span>{p.symbol}</span>
                              <span className="text-[10px] font-mono text-stone-400">
                                #{p.ticket}
                              </span>
                            </button>
                          </td>
                          <td className="py-1.5 px-2 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                                p.side === 'BUY'
                                  ? 'bg-[#10B981]/15 text-[#059669] dark:text-[#2BD391]'
                                  : 'bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FB7185]'
                              }`}
                            >
                              {p.side === 'BUY' ? 'Buy' : 'Sell'}
                            </span>
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                            {p.volume.toFixed(2)}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                            <span className="text-stone-500">{p.openPrice.toFixed(p.digits)}</span>
                            <span className="mx-1 text-stone-400">→</span>
                            <span className="font-semibold">
                              {p.currentPrice !== null ? p.currentPrice.toFixed(p.digits) : '—'}
                            </span>
                          </td>
                          <td
                            className={`py-1.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                              pips !== null && pips >= 0
                                ? 'text-[#059669] dark:text-[#2BD391]'
                                : 'text-[#E11D48]'
                            }`}
                          >
                            {pips !== null ? `${pips >= 0 ? '+' : ''}${pips.toFixed(1)}p` : '—'}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono tabular-nums text-[11px] whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onEditPosition(p)}
                              className="inline-flex items-center gap-1 text-stone-500 dark:text-[#98968F] hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                              title="Modify TP / SL"
                            >
                              <span>
                                {p.takeProfit ? p.takeProfit.toFixed(p.digits) : '—'} /{' '}
                                {p.stopLoss ? p.stopLoss.toFixed(p.digits) : '—'}
                              </span>
                              <Pencil className="w-3 h-3" />
                            </button>
                          </td>
                          <td
                            className={`py-1.5 px-2 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                              p.profitCents >= 0
                                ? 'text-[#059669] dark:text-[#2BD391]'
                                : 'text-[#E11D48]'
                            }`}
                          >
                            <span>{formatUsdCents(p.profitCents, { sign: true })}</span>
                            <span className="ml-1 text-[10px] font-medium opacity-75">
                              ({pnlPct >= 0 ? '+' : ''}
                              {pnlPct.toFixed(1)}%)
                            </span>
                          </td>
                          <td className="py-1.5 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {canBe && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runRowAction(p.id, () => onBreakEvenPosition(p))
                                  }
                                  className="px-1.5 py-1 rounded bg-[#9A8050]/15 dark:bg-[#C2A773]/18 text-[#856D41] dark:text-[#C2A773] hover:bg-[#9A8050] hover:text-white dark:hover:bg-[#C2A773] dark:hover:text-[#0C0C0E] text-[10px] font-bold transition-colors disabled:opacity-45"
                                  title="Move Stop Loss to Break-Even"
                                >
                                  BE
                                </button>
                              )}
                              {p.volume >= 0.02 && terminalControls.ordersEnabled && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runRowAction(p.id, () => onPartialClosePosition(p))
                                  }
                                  className="px-1.5 py-1 rounded bg-stone-200/80 dark:bg-white/[0.08] text-stone-700 dark:text-[#D5D2CA] hover:bg-stone-300 dark:hover:bg-white/[0.15] text-[10px] font-bold inline-flex items-center gap-0.5 transition-colors disabled:opacity-45"
                                  title="Close 50% of position volume"
                                >
                                  <Split className="w-2.5 h-2.5" />
                                  50%
                                </button>
                              )}
                              {terminalControls.ordersEnabled && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runRowAction(p.id, () => onReversePosition(p))
                                  }
                                  className="px-1.5 py-1 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white text-[10px] font-bold inline-flex items-center transition-colors disabled:opacity-45"
                                  title="Reverse position"
                                >
                                  <ArrowLeftRight className="w-3 h-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runRowAction(p.id, () => onClosePosition(p.id))
                                }
                                className="px-2 py-1 rounded bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FB7185] hover:bg-[#E11D48] hover:text-white text-[10px] font-bold transition-colors disabled:opacity-45"
                              >
                                {busy ? '…' : 'Close'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </>
          )}

          {/* TAB 2: PENDING ORDERS */}
          {activeTab === 'PENDING' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[#FAF9F7] dark:bg-[#141418]">
                <tr className="border-b border-stone-200/80 dark:border-white/[0.07] text-[10px] uppercase tracking-wider text-stone-400 dark:text-[#7D7B74]">
                  <th className="py-2 px-3 font-semibold">Symbol</th>
                  <th className="py-2 px-2 font-semibold">Type</th>
                  <th className="py-2 px-2 font-semibold text-right">Lots</th>
                  <th className="py-2 px-2 font-semibold text-right">Trigger</th>
                  <th className="py-2 px-2 font-semibold text-right">Live</th>
                  <th className="py-2 px-2 font-semibold text-right hidden sm:table-cell">
                    TP / SL
                  </th>
                  <th className="py-2 px-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/60 dark:divide-white/[0.045]">
                {pendingOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-8 text-center text-stone-500 dark:text-[#98968F]"
                    >
                      No pending limit or stop orders.
                    </td>
                  </tr>
                ) : (
                  pendingOrders.map((o) => {
                    const liveQ = quoteMap.get(o.symbol);
                    const currentP = liveQ ? (o.side === 'BUY' ? liveQ.ask : liveQ.bid) : null;
                    return (
                      <tr
                        key={o.id}
                        className="hover:bg-stone-200/40 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-2 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectSymbol(o.symbol)}
                            className="inline-flex items-center gap-2 font-bold hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                          >
                            <InstrumentIcon symbol={o.symbol} category={liveQ?.category} size="xs" />
                            <span>{o.symbol}</span>
                          </button>
                        </td>
                        <td className="py-2 px-2 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                              o.side === 'BUY'
                                ? 'bg-[#10B981]/15 text-[#059669] dark:text-[#2BD391]'
                                : 'bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FB7185]'
                            }`}
                          >
                            {o.side === 'BUY' ? 'Buy' : 'Sell'}{' '}
                            {o.orderType === 'LIMIT' ? 'Limit' : 'Stop'}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums">
                          {o.volume.toFixed(2)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-semibold tabular-nums">
                          {o.price}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-stone-500">
                          {currentP !== null && liveQ ? currentP.toFixed(liveQ.digits) : '—'}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[11px] text-stone-500 hidden sm:table-cell">
                          {o.takeProfit ?? '—'} / {o.stopLoss ?? '—'}
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {terminalControls.pendingOrdersEnabled && (
                              <button
                                type="button"
                                onClick={() => onEditPending(o)}
                                className="px-2 py-1 rounded bg-[#ECEAE4] dark:bg-white/[0.08] text-stone-700 dark:text-[#D5D2CA] hover:text-[#9A8050] dark:hover:text-[#C2A773] text-[10px] font-bold inline-flex items-center gap-1"
                              >
                                <Pencil className="w-2.5 h-2.5" />
                                Modify
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void onCancelPending(o.id)}
                              className="px-2 py-1 rounded bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FB7185] hover:bg-[#E11D48] hover:text-white text-[10px] font-bold transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {/* TAB 3: TRADE HISTORY + FILTER + EXPORT CSV */}
          {activeTab === 'HISTORY' && (
            <div className="flex flex-col h-full">
              <div className="px-3 py-1.5 border-b border-stone-200/70 dark:border-white/[0.06] flex items-center justify-between gap-2 flex-wrap bg-[#ECEAE4]/40 dark:bg-[#0C0C0E]/50">
                <div className="flex items-center gap-1">
                  {(['ALL', 'WINNERS', 'LOSERS'] as const).map((flt) => (
                    <button
                      key={flt}
                      type="button"
                      onClick={() => setHistoryFilter(flt)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                        historyFilter === flt
                          ? 'bg-[#9A8050] text-white dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                          : 'bg-[#ECEAE4] dark:bg-[#141418] text-stone-500'
                      }`}
                    >
                      {flt === 'ALL' ? 'All' : flt === 'WINNERS' ? 'Winners' : 'Losers'}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 text-[10px] font-mono tabular-nums">
                  <span className="px-2 py-0.5 rounded bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/60 dark:border-white/[0.07]">
                    Net:{' '}
                    <strong
                      className={
                        analytics.netRealizedCents >= 0
                          ? 'text-[#059669] dark:text-[#2BD391]'
                          : 'text-[#E11D48]'
                      }
                    >
                      {formatUsdCents(analytics.netRealizedCents, { sign: true })}
                    </strong>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/60 dark:border-white/[0.07]">
                    Win Rate: <strong>{analytics.winRate.toFixed(1)}%</strong>
                  </span>
                  <button
                    type="button"
                    disabled={filteredHistory.length === 0}
                    onClick={exportHistoryCsv}
                    className="h-6 px-2 rounded bg-[#9A8050]/15 dark:bg-[#C2A773]/18 text-[#856D41] dark:text-[#C2A773] hover:bg-[#9A8050] hover:text-white dark:hover:bg-[#C2A773] dark:hover:text-[#0C0C0E] font-sans font-bold inline-flex items-center gap-1 disabled:opacity-40 transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    CSV
                  </button>
                </div>
              </div>

              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-[#FAF9F7] dark:bg-[#141418]">
                  <tr className="border-b border-stone-200/80 dark:border-white/[0.07] text-[10px] uppercase tracking-wider text-stone-400 dark:text-[#7D7B74]">
                    <th className="py-2 px-3 font-semibold">Symbol</th>
                    <th className="py-2 px-2 font-semibold">Side</th>
                    <th className="py-2 px-2 font-semibold text-right">Lots</th>
                    <th className="py-2 px-2 font-semibold text-right">Open → Close</th>
                    <th className="py-2 px-2 font-semibold text-right hidden sm:table-cell">
                      Reason
                    </th>
                    <th className="py-2 px-3 font-semibold text-right">Realized P/L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200/60 dark:divide-white/[0.045]">
                  {filteredHistory.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-stone-500 dark:text-[#98968F]"
                      >
                        No closed trades match this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredHistory.slice(0, 60).map((c) => {
                      const q = quoteMap.get(c.symbol);
                      return (
                        <tr
                          key={c.id}
                          className="hover:bg-stone-200/40 dark:hover:bg-white/[0.03]"
                        >
                          <td className="py-1.5 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onSelectSymbol(c.symbol)}
                              className="inline-flex items-center gap-2 font-bold hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                            >
                              <InstrumentIcon symbol={c.symbol} category={q?.category} size="xs" />
                              <span>{c.symbol}</span>
                            </button>
                          </td>
                          <td className="py-1.5 px-2 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                                c.side === 'BUY'
                                  ? 'bg-[#10B981]/15 text-[#059669] dark:text-[#2BD391]'
                                  : 'bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FB7185]'
                              }`}
                            >
                              {c.side === 'BUY' ? 'Buy' : 'Sell'}
                            </span>
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono tabular-nums">
                            {c.volume.toFixed(2)}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono tabular-nums text-stone-500 whitespace-nowrap">
                            {c.openPrice} → {c.closePrice ?? '—'}
                          </td>
                          <td className="py-1.5 px-2 text-right text-[10px] font-semibold uppercase text-stone-400 hidden sm:table-cell">
                            {c.closeReason || 'MANUAL'}
                          </td>
                          <td
                            className={`py-1.5 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                              c.profitCents >= 0
                                ? 'text-[#059669] dark:text-[#2BD391]'
                                : 'text-[#E11D48]'
                            }`}
                          >
                            {formatUsdCents(c.profitCents, { sign: true })}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 4: ACCOUNT SUMMARY & SESSION ANALYTICS */}
          {activeTab === 'SUMMARY' && (
            <div className="p-3 grid grid-cols-1 lg:grid-cols-3 gap-3">
              {/* Live Inline SVG Equity Curve */}
              <div className="p-3 rounded-xl bg-[#ECEAE4]/60 dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.06] flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-stone-900 dark:text-[#F1F0EC]">
                    Session Equity Curve
                  </span>
                  <span
                    className={`text-[11px] font-mono font-bold ${
                      analytics.netRealizedCents + floatingCents >= 0
                        ? 'text-[#059669] dark:text-[#2BD391]'
                        : 'text-[#E11D48]'
                    }`}
                  >
                    {formatUsdCents(analytics.netRealizedCents + floatingCents, {
                      sign: true,
                      hide: hideBalance,
                    })}
                  </span>
                </div>
                {(() => {
                  const pts = analytics.curvePoints;
                  const minV = Math.min(...pts);
                  const maxV = Math.max(...pts);
                  const span = Math.max(maxV - minV, 1);
                  const coords = pts.map((v, idx) => {
                    const x = pts.length > 1 ? (idx / (pts.length - 1)) * 280 : 140;
                    const y = 76 - ((v - minV) / span) * 62;
                    return { x, y };
                  });
                  const lineD = coords
                    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
                    .join(' ');
                  const areaD = `${lineD} L 280 86 L 0 86 Z`;
                  const positive = pts[pts.length - 1] >= pts[0];
                  const strokeCol = positive ? '#10B981' : '#E11D48';

                  return (
                    <svg viewBox="0 0 280 88" className="w-full h-24 overflow-visible">
                      <defs>
                        <linearGradient id="gtEqGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={strokeCol} stopOpacity="0.28" />
                          <stop offset="100%" stopColor={strokeCol} stopOpacity="0.01" />
                        </linearGradient>
                      </defs>
                      <line
                        x1="0"
                        y1="44"
                        x2="280"
                        y2="44"
                        stroke="currentColor"
                        strokeDasharray="3 3"
                        className="text-stone-300 dark:text-white/[0.08]"
                      />
                      <path d={areaD} fill="url(#gtEqGrad)" />
                      <path
                        d={lineD}
                        fill="none"
                        stroke={strokeCol}
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {coords.length > 0 && (
                        <circle
                          cx={coords[coords.length - 1].x}
                          cy={coords[coords.length - 1].y}
                          r="3.5"
                          fill={strokeCol}
                        />
                      )}
                    </svg>
                  );
                })()}
              </div>

              {/* KPIs + Margin Health Gauge */}
              <div className="p-3 rounded-xl bg-[#ECEAE4]/60 dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.06] space-y-2.5">
                <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div>
                    <div className="text-[10px] font-sans text-stone-500">Win Rate</div>
                    <div className="text-sm font-extrabold text-stone-900 dark:text-[#F1F0EC]">
                      {analytics.winRate.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-stone-500">Profit Factor</div>
                    <div className="text-sm font-extrabold text-[#9A8050] dark:text-[#C2A773]">
                      {analytics.profitFactor.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-stone-500">Volume Traded</div>
                    <div className="font-bold text-stone-900 dark:text-[#F1F0EC]">
                      {analytics.totalLots.toFixed(2)} lots
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-stone-500">Avg W / Avg L</div>
                    <div className="font-bold">
                      <span className="text-[#059669] dark:text-[#2BD391]">
                        {formatUsdCents(analytics.avgWinCents)}
                      </span>{' '}
                      /{' '}
                      <span className="text-[#E11D48]">
                        {formatUsdCents(analytics.avgLossCents)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Margin Health Bar */}
                <div className="pt-2 border-t border-stone-300/60 dark:border-white/[0.07] space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="font-sans font-semibold text-stone-500">Margin Health</span>
                    <span className={`font-bold ${getMarginLevelTone(marginLevel)}`}>
                      {marginLevel !== null ? `${marginLevel.toFixed(0)}%` : 'Optimal (∞)'}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full overflow-hidden bg-stone-300/60 dark:bg-white/[0.08]">
                    <div
                      className={`h-full transition-all duration-500 ${
                        marginLevel === null || marginLevel >= 200
                          ? 'bg-[#10B981]'
                          : marginLevel >= 100
                            ? 'bg-[#C2A773]'
                            : 'bg-[#E11D48]'
                      }`}
                      style={{
                        width: `${
                          marginLevel === null
                            ? 100
                            : Math.min(100, Math.max(5, Math.round((marginLevel / 300) * 100)))
                        }%`,
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[9px] font-mono text-stone-400">
                    <span>Used {marginUtilPct.toFixed(1)}%</span>
                    <span>MC 60% · SO 20%</span>
                  </div>
                </div>
              </div>

              {/* Symbol Exposure Breakdown Bars */}
              <div className="p-3 rounded-xl bg-[#ECEAE4]/60 dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span>Symbol Exposure</span>
                  <span className="text-[10px] font-mono text-stone-400">
                    {openPositions.length} Open
                  </span>
                </div>
                {symbolExposure.length === 0 ? (
                  <div className="py-6 text-center text-xs text-stone-500">
                    No active symbol exposure.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                    {symbolExposure.map((item) => {
                      const sharePct =
                        usedMarginCents > 0
                          ? Math.min(100, Math.round((item.marginCents / usedMarginCents) * 100))
                          : 0;
                      return (
                        <button
                          key={item.symbol}
                          type="button"
                          onClick={() => onSelectSymbol(item.symbol)}
                          className="w-full text-left space-y-0.5 hover:opacity-90"
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono">
                            <span className="font-sans font-bold text-stone-900 dark:text-[#F1F0EC]">
                              {item.symbol}{' '}
                              <span className="font-mono font-normal text-stone-400">
                                ({item.buyLots > 0 ? `B ${item.buyLots.toFixed(2)}` : ''}
                                {item.buyLots > 0 && item.sellLots > 0 ? ' · ' : ''}
                                {item.sellLots > 0 ? `S ${item.sellLots.toFixed(2)}` : ''})
                              </span>
                            </span>
                            <span
                              className={`font-bold ${
                                item.pnlCents >= 0
                                  ? 'text-[#059669] dark:text-[#2BD391]'
                                  : 'text-[#E11D48]'
                              }`}
                            >
                              {formatUsdCents(item.pnlCents, { sign: true })}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full overflow-hidden bg-stone-300/60 dark:bg-white/[0.08]">
                            <div
                              className={`h-full ${
                                item.pnlCents >= 0 ? 'bg-[#10B981]' : 'bg-[#E11D48]'
                              }`}
                              style={{ width: `${Math.max(6, sharePct)}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: LIVE ACTIVITY LOG */}
          {activeTab === 'LOG' && (
            <div className="flex flex-col h-full">
              <div className="px-3 py-1.5 border-b border-stone-200/70 dark:border-white/[0.06] flex items-center justify-between bg-[#ECEAE4]/40 dark:bg-[#0C0C0E]/50">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                  <Activity className="w-3 h-3 text-[#9A8050] dark:text-[#C2A773]" />
                  Live Execution &amp; Alert Journal
                </span>
                {activityLog.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearLog}
                    className="text-[10px] font-semibold text-stone-400 hover:text-[#E11D48] inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    Clear
                  </button>
                )}
              </div>

              <div className="divide-y divide-stone-200/60 dark:divide-white/[0.045] font-mono text-[11px]">
                {activityLog.length === 0 ? (
                  <div className="py-8 text-center font-sans text-xs text-stone-500">
                    Terminal ready. Orders, modifications, alerts, and workspace events will appear here.
                  </div>
                ) : (
                  activityLog.map((entry) => {
                    const badgeClass =
                      entry.kind === 'ALERT'
                        ? 'bg-[#9A8050]/18 text-[#856D41] dark:bg-[#C2A773]/20 dark:text-[#C2A773]'
                        : entry.level === 'err'
                          ? 'bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FB7185]'
                          : entry.level === 'ok'
                            ? 'bg-[#10B981]/15 text-[#059669] dark:text-[#2BD391]'
                            : 'bg-stone-200 dark:bg-white/[0.08] text-stone-600 dark:text-[#98968F]';
                    return (
                      <div
                        key={entry.id}
                        className="px-3 py-1.5 flex items-center gap-2.5 hover:bg-stone-200/35 dark:hover:bg-white/[0.025]"
                      >
                        <span className="text-[10px] text-stone-400 shrink-0 tabular-nums">
                          {new Date(entry.time).toTimeString().slice(0, 8)}
                        </span>
                        <span
                          className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase shrink-0 ${badgeClass}`}
                        >
                          {entry.kind}
                        </span>
                        <span className="font-sans text-xs text-stone-800 dark:text-[#F1F0EC] truncate flex-1">
                          {entry.message}
                        </span>
                        {entry.level === 'ok' && (
                          <TrendingUp className="w-3 h-3 text-[#10B981] shrink-0" />
                        )}
                        {entry.level === 'err' && (
                          <TrendingDown className="w-3 h-3 text-[#E11D48] shrink-0" />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
});
