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
  if (level === null || level === undefined) return 'text-[#089981]';
  if (level >= 200) return 'text-[#089981]';
  if (level >= 100) return 'text-[#9A8050] dark:text-[#C2A773]';
  return 'text-[#F23645]';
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
  const [panelHeight, setPanelHeight] = useState(240);
  const [maximized, setMaximized] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'WINNERS' | 'LOSERS'>('ALL');
  const [rowBusyId, setRowBusyId] = useState<string | null>(null);

  const dragStartRef = useRef<{ startY: number; startH: number }>({ startY: 0, startH: 240 });

  const profitablePositions = useMemo(
    () => openPositions.filter((p) => p.profitCents > 0),
    [openPositions]
  );
  const losingPositions = useMemo(
    () => openPositions.filter((p) => p.profitCents < 0),
    [openPositions]
  );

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
    setPanelHeight(Math.max(160, Math.min(520, dragStartRef.current.startH + delta)));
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
    const header = [
      'Ticket',
      'Symbol',
      'Side',
      'Lots',
      'OpenPrice',
      'ClosePrice',
      'Reason',
      'ClosedAt',
      'ProfitUSD',
    ];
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
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `goltree-trade-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const desktopHeightVal = !open ? '34px' : maximized ? '64vh' : `${panelHeight}px`;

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
      aria-label="Account manager"
      className={`${
        visibleOnMobile
          ? 'flex fixed left-0 right-0 top-[46px] bottom-[calc(56px+env(safe-area-inset-bottom,0px))] z-[710]'
          : 'hidden'
      } md:relative md:inset-auto md:z-auto md:flex md:flex-none md:h-[var(--gt-am-h)] flex-col min-h-0 bg-[#FAF9F7] dark:bg-[#0C0C0E] overflow-hidden ${
        resizing ? '' : 'transition-[height] duration-150'
      }`}
    >
      {/* Top Drag-Resize Strip (MFD .acct-resize) */}
      {open && !maximized && (
        <div
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizePointerUp}
          onPointerCancel={handleResizePointerUp}
          className={`hidden md:block absolute -top-[4px] left-0 right-0 h-[6px] cursor-ns-resize z-20 ${
            resizing ? 'bg-[#9A8050]/60 dark:bg-[#C2A773]/60' : 'hover:bg-[#9A8050]/35 dark:hover:bg-[#C2A773]/35'
          }`}
          title="Drag to resize Account Manager"
          aria-hidden="true"
        />
      )}

      {/* Slim 34px Tab & Live Metrics Bar (44px on phone) */}
      <div className="h-[44px] md:h-[34px] px-1.5 flex items-center gap-1 shrink-0 overflow-x-auto no-scrollbar border-b border-[#E5E3DC] dark:border-[#23232A]">
        <div className="flex items-center gap-0.5 shrink-0">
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
                className={`h-[30px] md:h-[26px] px-2.5 rounded-[4px] text-[12px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors shrink-0 ${
                  active
                    ? 'bg-[#ECEAE4] dark:bg-[#1C1C22] text-[#181715] dark:text-[#F1F0EC] font-semibold'
                    : 'text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4]/70 dark:hover:bg-[#1C1C22]/70 hover:text-[#181715] dark:hover:text-[#E5E3DC]'
                }`}
              >
                <span>{t.label}</span>
                {t.count !== null && (
                  <span
                    className={`text-[10px] font-mono tabular-nums ${
                      active
                        ? 'text-[#9A8050] dark:text-[#C2A773] font-bold'
                        : 'text-[#8C8A83]'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Inline Live Metrics Strip (MFD .acct-metrics) */}
        {selectedAccount && (
          <div className="hidden xl:flex items-center gap-3.5 ml-auto pl-3 text-[11.5px] font-mono tabular-nums whitespace-nowrap shrink-0">
            <span className="text-[#625F58] dark:text-[#8C8A83]">
              Balance{' '}
              <b className="text-[#181715] dark:text-[#E5E3DC] font-semibold">
                {formatUsdCents(selectedAccount.balanceCents, { hide: hideBalance })}
              </b>
            </span>
            <span className="text-[#625F58] dark:text-[#8C8A83]">
              Equity{' '}
              <b className="text-[#181715] dark:text-[#E5E3DC] font-semibold">
                {formatUsdCents(equityCents, { hide: hideBalance })}
              </b>
            </span>
            <span className="text-[#625F58] dark:text-[#8C8A83]">
              P&amp;L{' '}
              <b className={floatingCents >= 0 ? 'text-[#089981]' : 'text-[#F23645]'}>
                {formatUsdCents(floatingCents, { sign: true, hide: hideBalance })}
              </b>
            </span>
            <span className="text-[#625F58] dark:text-[#8C8A83]">
              Margin{' '}
              <b className="text-[#181715] dark:text-[#E5E3DC] font-semibold">
                {formatUsdCents(usedMarginCents, { hide: hideBalance })}
              </b>
            </span>
            <span className="text-[#625F58] dark:text-[#8C8A83]">
              Free{' '}
              <b className="text-[#181715] dark:text-[#E5E3DC] font-semibold">
                {formatUsdCents(freeMarginCents, { hide: hideBalance })}
              </b>
            </span>
            <span className="text-[#625F58] dark:text-[#8C8A83]">
              Level{' '}
              <b className={getMarginLevelTone(marginLevel)}>
                {marginLevel !== null ? `${marginLevel.toFixed(0)}%` : '∞'}
              </b>
            </span>
          </div>
        )}

        {/* Right Controls & Bulk Close */}
        <div className="flex items-center gap-1 ml-auto xl:ml-2 shrink-0">
          {activeTab === 'OPEN' && profitablePositions.length > 0 && (
            <button
              type="button"
              disabled={closingBulk !== null}
              onClick={() => void onBulkBreakEven()}
              className="hidden sm:inline-flex h-[24px] px-2 rounded-[4px] bg-[#9A8050]/14 dark:bg-[#C2A773]/16 text-[#856D41] dark:text-[#C2A773] hover:bg-[#9A8050] hover:text-white dark:hover:bg-[#C2A773] dark:hover:text-[#0C0C0E] text-[10px] font-bold items-center gap-1 transition-colors disabled:opacity-45 whitespace-nowrap"
              title="Move Stop Loss of winning trades to Break-Even"
            >
              <Shield className="w-3 h-3" />
              {closingBulk === 'BE' ? 'Moving…' : `BE (${profitablePositions.length})`}
            </button>
          )}
          {activeTab === 'OPEN' && openPositions.length > 1 && profitablePositions.length > 0 && (
            <button
              type="button"
              disabled={closingBulk !== null}
              onClick={() => void onBulkClose('PROFIT')}
              className="h-[24px] px-2 rounded-[4px] bg-[#089981]/14 text-[#089981] hover:bg-[#089981] hover:text-white text-[10px] font-bold transition-colors disabled:opacity-45 whitespace-nowrap"
            >
              {closingBulk === 'PROFIT' ? '…' : `Close + (${profitablePositions.length})`}
            </button>
          )}
          {activeTab === 'OPEN' && openPositions.length > 1 && losingPositions.length > 0 && (
            <button
              type="button"
              disabled={closingBulk !== null}
              onClick={() => void onBulkClose('LOSS')}
              className="hidden sm:inline-flex h-[24px] px-2 rounded-[4px] bg-amber-500/14 text-amber-700 dark:text-amber-400 hover:bg-amber-500 hover:text-white text-[10px] font-bold items-center transition-colors disabled:opacity-45 whitespace-nowrap"
            >
              {closingBulk === 'LOSS' ? '…' : `Close − (${losingPositions.length})`}
            </button>
          )}
          {activeTab === 'OPEN' && openPositions.length > 0 && (
            <button
              type="button"
              disabled={closingBulk !== null}
              onClick={() => void onBulkClose('ALL')}
              className="h-[24px] px-2 rounded-[4px] bg-[#F23645]/14 text-[#F23645] hover:bg-[#F23645] hover:text-white text-[10px] font-bold transition-colors disabled:opacity-45 whitespace-nowrap"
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
            className="hidden md:grid w-[26px] h-[26px] rounded-[4px] place-items-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] hover:text-[#181715] dark:hover:text-[#F1F0EC]"
            title={maximized ? 'Restore panel' : 'Maximize panel'}
            aria-label={maximized ? 'Restore panel' : 'Maximize panel'}
          >
            {maximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setMaximized(false);
              onToggleOpen();
            }}
            className="hidden md:grid w-[26px] h-[26px] rounded-[4px] place-items-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] hover:text-[#181715] dark:hover:text-[#F1F0EC]"
            title={open ? 'Collapse panel' : 'Expand panel'}
            aria-label={open ? 'Collapse panel' : 'Expand panel'}
          >
            {open ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile / Compact Metrics Grid (< xl when open or mobile sheet) — matches MFD .m-metrics */}
      {selectedAccount && (open || visibleOnMobile) && (
        <div className="xl:hidden grid grid-cols-3 sm:grid-cols-6 gap-[1px] bg-[#E5E3DC] dark:bg-[#23232A] border-b border-[#E5E3DC] dark:border-[#23232A] shrink-0">
          <div className="bg-[#FAF9F7] dark:bg-[#0C0C0E] px-2.5 py-1.5">
            <div className="text-[10px] text-[#625F58] dark:text-[#8C8A83]">Balance</div>
            <div className="text-[12px] font-mono font-semibold tabular-nums truncate">
              {formatUsdCents(selectedAccount.balanceCents, { hide: hideBalance })}
            </div>
          </div>
          <div className="bg-[#FAF9F7] dark:bg-[#0C0C0E] px-2.5 py-1.5">
            <div className="text-[10px] text-[#625F58] dark:text-[#8C8A83]">Equity</div>
            <div className="text-[12px] font-mono font-semibold tabular-nums truncate">
              {formatUsdCents(equityCents, { hide: hideBalance })}
            </div>
          </div>
          <div className="bg-[#FAF9F7] dark:bg-[#0C0C0E] px-2.5 py-1.5">
            <div className="text-[10px] text-[#625F58] dark:text-[#8C8A83]">P&amp;L</div>
            <div
              className={`text-[12px] font-mono font-semibold tabular-nums truncate ${
                floatingCents >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
              }`}
            >
              {formatUsdCents(floatingCents, { sign: true, hide: hideBalance })}
            </div>
          </div>
          <div className="hidden sm:block bg-[#FAF9F7] dark:bg-[#0C0C0E] px-2.5 py-1.5">
            <div className="text-[10px] text-[#625F58] dark:text-[#8C8A83]">Margin</div>
            <div className="text-[12px] font-mono font-semibold tabular-nums truncate">
              {formatUsdCents(usedMarginCents, { hide: hideBalance })}
            </div>
          </div>
          <div className="hidden sm:block bg-[#FAF9F7] dark:bg-[#0C0C0E] px-2.5 py-1.5">
            <div className="text-[10px] text-[#625F58] dark:text-[#8C8A83]">Free</div>
            <div className="text-[12px] font-mono font-semibold tabular-nums truncate">
              {formatUsdCents(freeMarginCents, { hide: hideBalance })}
            </div>
          </div>
          <div className="hidden sm:block bg-[#FAF9F7] dark:bg-[#0C0C0E] px-2.5 py-1.5 text-right">
            <div className="text-[10px] text-[#625F58] dark:text-[#8C8A83]">Level</div>
            <div
              className={`text-[12px] font-mono font-semibold tabular-nums ${getMarginLevelTone(
                marginLevel
              )}`}
            >
              {marginLevel !== null ? `${marginLevel.toFixed(0)}%` : '∞'}
            </div>
          </div>
        </div>
      )}

      {/* Body */}
      {(open || visibleOnMobile) && (
        <div className="flex-1 min-h-0 overflow-auto bg-[#FAF9F7] dark:bg-[#0C0C0E]">
          {/* TAB 1: POSITIONS */}
          {activeTab === 'OPEN' && (
            <>
              {/* Phone cards (< sm) */}
              <div className="sm:hidden divide-y divide-[#E5E3DC] dark:divide-[#23232A]">
                {openPositions.length === 0 ? (
                  <div className="py-10 px-4 text-center text-[13px] text-[#625F58] dark:text-[#8C8A83]">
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
                                <span className="text-[13px] font-semibold">{p.symbol}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded-[3px] text-[10px] font-bold ${
                                    p.side === 'BUY'
                                      ? 'bg-[#089981]/14 text-[#089981]'
                                      : 'bg-[#F23645]/14 text-[#F23645]'
                                  }`}
                                >
                                  {p.side === 'BUY' ? 'Buy' : 'Sell'} {p.volume.toFixed(2)}
                                </span>
                              </div>
                              <div className="text-[11px] font-mono tabular-nums text-[#625F58] dark:text-[#8C8A83]">
                                {p.openPrice.toFixed(p.digits)} →{' '}
                                {p.currentPrice !== null ? p.currentPrice.toFixed(p.digits) : '—'}
                                {pips !== null && (
                                  <span
                                    className={`ml-1.5 font-semibold ${
                                      pips >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                                    }`}
                                  >
                                    {pips >= 0 ? '+' : ''}
                                    {pips.toFixed(1)}p
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                          <div className="text-right font-mono tabular-nums shrink-0">
                            <div
                              className={`text-[14px] font-bold ${
                                p.profitCents >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                              }`}
                            >
                              {formatUsdCents(p.profitCents, { sign: true })}
                            </div>
                            <div className="text-[10px] text-[#8C8A83]">
                              {pnlPct >= 0 ? '+' : ''}
                              {pnlPct.toFixed(1)}%
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditPosition(p)}
                            className="h-[30px] px-2.5 rounded-[4px] border border-[#D4D1C9] dark:border-[#34343F] text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3 text-[#9A8050] dark:text-[#C2A773]" />
                            SL/TP
                          </button>
                          {canBe && (
                            <button
                              type="button"
                              disabled={rowBusyId === p.id}
                              onClick={() => void runRowAction(p.id, () => onBreakEvenPosition(p))}
                              className="h-[30px] px-2.5 rounded-[4px] bg-[#9A8050]/14 dark:bg-[#C2A773]/16 text-[#856D41] dark:text-[#C2A773] text-[11px] font-bold"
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
                              className="h-[30px] px-2.5 rounded-[4px] border border-[#D4D1C9] dark:border-[#34343F] text-[11px] font-bold"
                            >
                              50%
                            </button>
                          )}
                          {terminalControls.ordersEnabled && (
                            <button
                              type="button"
                              disabled={rowBusyId === p.id}
                              onClick={() => void runRowAction(p.id, () => onReversePosition(p))}
                              className="h-[30px] px-2.5 rounded-[4px] border border-[#D4D1C9] dark:border-[#34343F] text-[11px] font-bold"
                            >
                              Rev
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={rowBusyId === p.id}
                            onClick={() => void runRowAction(p.id, () => onClosePosition(p.id))}
                            className="ml-auto h-[30px] px-3 rounded-[4px] bg-[#F23645]/14 text-[#F23645] text-[11px] font-bold"
                          >
                            Close
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop / Tablet crisp hairline table (matches MFD .tbl) */}
              <table className="hidden sm:table w-full border-collapse text-[12px]">
                <thead className="sticky top-0 z-10 bg-[#FAF9F7] dark:bg-[#0C0C0E]">
                  <tr className="h-[28px] border-b border-[#E5E3DC] dark:border-[#23232A] text-[11px] font-medium text-[#625F58] dark:text-[#8C8A83]">
                    <th className="px-2.5 text-left font-medium">Symbol</th>
                    <th className="px-2.5 text-left font-medium">Side</th>
                    <th className="px-2.5 text-right font-medium">Lots</th>
                    <th className="px-2.5 text-right font-medium">Entry → Last</th>
                    <th className="px-2.5 text-right font-medium">Pips</th>
                    <th className="px-2.5 text-right font-medium">TP / SL</th>
                    <th className="px-2.5 text-right font-medium">P&amp;L</th>
                    <th className="px-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {openPositions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-[13px] text-[#625F58] dark:text-[#8C8A83]"
                      >
                        No open positions on this account.
                      </td>
                    </tr>
                  ) : (
                    openPositions.map((p) => {
                      const q = quoteMap.get(p.symbol);
                      const pips = getPipsGained(p);
                      const canBe =
                        p.profitCents > 0 &&
                        (p.stopLoss === null ||
                          (p.side === 'BUY' ? p.stopLoss < p.openPrice : p.stopLoss > p.openPrice));
                      const busy = rowBusyId === p.id;
                      return (
                        <tr
                          key={p.id}
                          className="h-[32px] border-b border-[#E5E3DC] dark:border-[#23232A] hover:bg-[#ECEAE4]/60 dark:hover:bg-[#16161B] transition-colors"
                        >
                          <td className="px-2.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onSelectSymbol(p.symbol)}
                              className="inline-flex items-center gap-2 font-semibold hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                            >
                              <InstrumentIcon symbol={p.symbol} category={q?.category} size="xs" />
                              <span>{p.symbol}</span>
                              <span className="text-[10px] font-mono text-[#8C8A83]">
                                #{p.ticket}
                              </span>
                            </button>
                          </td>
                          <td className="px-2.5 whitespace-nowrap">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded-[3px] text-[10.5px] font-bold ${
                                p.side === 'BUY'
                                  ? 'bg-[#089981]/14 text-[#089981]'
                                  : 'bg-[#F23645]/14 text-[#F23645]'
                              }`}
                            >
                              {p.side === 'BUY' ? 'Buy' : 'Sell'}
                            </span>
                          </td>
                          <td className="px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {p.volume.toFixed(2)}
                          </td>
                          <td className="px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            <span className="text-[#625F58] dark:text-[#8C8A83]">
                              {p.openPrice.toFixed(p.digits)}
                            </span>
                            <span className="mx-1 text-[#8C8A83]">→</span>
                            <span className="font-semibold">
                              {p.currentPrice !== null ? p.currentPrice.toFixed(p.digits) : '—'}
                            </span>
                          </td>
                          <td
                            className={`px-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                              pips !== null && pips >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                            }`}
                          >
                            {pips !== null ? `${pips >= 0 ? '+' : ''}${pips.toFixed(1)}` : '—'}
                          </td>
                          <td className="px-2.5 text-right font-mono tabular-nums text-[11px] whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onEditPosition(p)}
                              className="inline-flex items-center gap-1 text-[#625F58] dark:text-[#8C8A83] hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                              title="Edit TP / SL"
                            >
                              <span>
                                {p.takeProfit ? p.takeProfit.toFixed(p.digits) : '—'} /{' '}
                                {p.stopLoss ? p.stopLoss.toFixed(p.digits) : '—'}
                              </span>
                              <Pencil className="w-2.5 h-2.5" />
                            </button>
                          </td>
                          <td
                            className={`px-2.5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                              p.profitCents >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                            }`}
                          >
                            {formatUsdCents(p.profitCents, { sign: true })}
                          </td>
                          <td className="px-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {canBe && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runRowAction(p.id, () => onBreakEvenPosition(p))
                                  }
                                  className="h-[22px] px-1.5 rounded-[3px] border border-[#9A8050]/40 dark:border-[#C2A773]/40 text-[#856D41] dark:text-[#C2A773] hover:bg-[#9A8050] hover:text-white dark:hover:bg-[#C2A773] dark:hover:text-[#0C0C0E] text-[10.5px] font-bold disabled:opacity-45"
                                  title="Break-Even"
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
                                  className="h-[22px] px-1.5 rounded-[3px] border border-[#D4D1C9] dark:border-[#34343F] hover:bg-[#ECEAE4] dark:hover:bg-[#23232A] text-[10.5px] font-semibold inline-flex items-center gap-0.5 disabled:opacity-45"
                                  title="Close 50%"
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
                                  className="h-[22px] px-1.5 rounded-[3px] border border-[#D4D1C9] dark:border-[#34343F] hover:bg-[#ECEAE4] dark:hover:bg-[#23232A] inline-flex items-center disabled:opacity-45"
                                  title="Reverse"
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
                                className="h-[22px] px-2 rounded-[3px] border border-[#F23645]/35 text-[#F23645] hover:bg-[#F23645] hover:text-white text-[10.5px] font-bold transition-colors disabled:opacity-45"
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
            <table className="w-full border-collapse text-[12px]">
              <thead className="sticky top-0 z-10 bg-[#FAF9F7] dark:bg-[#0C0C0E]">
                <tr className="h-[28px] border-b border-[#E5E3DC] dark:border-[#23232A] text-[11px] font-medium text-[#625F58] dark:text-[#8C8A83]">
                  <th className="px-2.5 text-left font-medium">Symbol</th>
                  <th className="px-2.5 text-left font-medium">Type</th>
                  <th className="px-2.5 text-right font-medium">Lots</th>
                  <th className="px-2.5 text-right font-medium">Trigger</th>
                  <th className="px-2.5 text-right font-medium">Last</th>
                  <th className="px-2.5 text-right font-medium hidden sm:table-cell">TP / SL</th>
                  <th className="px-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {pendingOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-8 text-center text-[13px] text-[#625F58] dark:text-[#8C8A83]"
                    >
                      No working orders. Market orders fill immediately at the live bid/ask.
                    </td>
                  </tr>
                ) : (
                  pendingOrders.map((o) => {
                    const liveQ = quoteMap.get(o.symbol);
                    const currentP = liveQ ? (o.side === 'BUY' ? liveQ.ask : liveQ.bid) : null;
                    return (
                      <tr
                        key={o.id}
                        className="h-[32px] border-b border-[#E5E3DC] dark:border-[#23232A] hover:bg-[#ECEAE4]/60 dark:hover:bg-[#16161B]"
                      >
                        <td className="px-2.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectSymbol(o.symbol)}
                            className="inline-flex items-center gap-2 font-semibold hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                          >
                            <InstrumentIcon symbol={o.symbol} category={liveQ?.category} size="xs" />
                            <span>{o.symbol}</span>
                          </button>
                        </td>
                        <td className="px-2.5 whitespace-nowrap">
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded-[3px] text-[10.5px] font-bold ${
                              o.side === 'BUY'
                                ? 'bg-[#089981]/14 text-[#089981]'
                                : 'bg-[#F23645]/14 text-[#F23645]'
                            }`}
                          >
                            {o.side === 'BUY' ? 'Buy' : 'Sell'}{' '}
                            {o.orderType === 'LIMIT' ? 'Limit' : 'Stop'}
                          </span>
                        </td>
                        <td className="px-2.5 text-right font-mono tabular-nums">
                          {o.volume.toFixed(2)}
                        </td>
                        <td className="px-2.5 text-right font-mono font-semibold tabular-nums">
                          {o.price}
                        </td>
                        <td className="px-2.5 text-right font-mono tabular-nums text-[#625F58] dark:text-[#8C8A83]">
                          {currentP !== null && liveQ ? currentP.toFixed(liveQ.digits) : '—'}
                        </td>
                        <td className="px-2.5 text-right font-mono tabular-nums text-[11px] text-[#625F58] dark:text-[#8C8A83] hidden sm:table-cell">
                          {o.takeProfit ?? '—'} / {o.stopLoss ?? '—'}
                        </td>
                        <td className="px-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {terminalControls.pendingOrdersEnabled && (
                              <button
                                type="button"
                                onClick={() => onEditPending(o)}
                                className="h-[22px] px-2 rounded-[3px] border border-[#D4D1C9] dark:border-[#34343F] hover:bg-[#ECEAE4] dark:hover:bg-[#23232A] text-[10.5px] font-semibold inline-flex items-center gap-1"
                              >
                                <Pencil className="w-2.5 h-2.5" />
                                Edit
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void onCancelPending(o.id)}
                              className="h-[22px] px-2 rounded-[3px] border border-[#F23645]/35 text-[#F23645] hover:bg-[#F23645] hover:text-white text-[10.5px] font-bold"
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

          {/* TAB 3: HISTORY */}
          {activeTab === 'HISTORY' && (
            <div className="flex flex-col h-full">
              <div className="px-2.5 py-1.5 border-b border-[#E5E3DC] dark:border-[#23232A] flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1">
                  {(['ALL', 'WINNERS', 'LOSERS'] as const).map((flt) => (
                    <button
                      key={flt}
                      type="button"
                      onClick={() => setHistoryFilter(flt)}
                      className={`h-[22px] px-2 rounded-[3px] text-[10.5px] font-semibold transition-colors ${
                        historyFilter === flt
                          ? 'bg-[#9A8050] text-white dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                          : 'text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22]'
                      }`}
                    >
                      {flt === 'ALL' ? 'All' : flt === 'WINNERS' ? 'Winners' : 'Losers'}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums">
                  <span className="text-[#625F58] dark:text-[#8C8A83]">
                    Net{' '}
                    <b
                      className={
                        analytics.netRealizedCents >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                      }
                    >
                      {formatUsdCents(analytics.netRealizedCents, { sign: true })}
                    </b>
                  </span>
                  <span className="text-[#625F58] dark:text-[#8C8A83]">
                    Win <b className="text-[#181715] dark:text-[#E5E3DC]">{analytics.winRate.toFixed(1)}%</b>
                  </span>
                  <button
                    type="button"
                    disabled={filteredHistory.length === 0}
                    onClick={exportHistoryCsv}
                    className="h-[22px] px-2 rounded-[3px] border border-[#D4D1C9] dark:border-[#34343F] hover:border-[#9A8050] dark:hover:border-[#C2A773] text-[10.5px] font-sans font-semibold inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    <Download className="w-3 h-3" />
                    CSV
                  </button>
                </div>
              </div>

              <table className="w-full border-collapse text-[12px]">
                <thead className="sticky top-0 z-10 bg-[#FAF9F7] dark:bg-[#0C0C0E]">
                  <tr className="h-[28px] border-b border-[#E5E3DC] dark:border-[#23232A] text-[11px] font-medium text-[#625F58] dark:text-[#8C8A83]">
                    <th className="px-2.5 text-left font-medium">Symbol</th>
                    <th className="px-2.5 text-left font-medium">Side</th>
                    <th className="px-2.5 text-right font-medium">Lots</th>
                    <th className="px-2.5 text-right font-medium">Open → Close</th>
                    <th className="px-2.5 text-right font-medium hidden sm:table-cell">Reason</th>
                    <th className="px-2.5 text-right font-medium">Realized</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHistory.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-[13px] text-[#625F58] dark:text-[#8C8A83]"
                      >
                        No closed trades match this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredHistory.slice(0, 80).map((c) => {
                      const q = quoteMap.get(c.symbol);
                      return (
                        <tr
                          key={c.id}
                          className="h-[32px] border-b border-[#E5E3DC] dark:border-[#23232A] hover:bg-[#ECEAE4]/60 dark:hover:bg-[#16161B]"
                        >
                          <td className="px-2.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onSelectSymbol(c.symbol)}
                              className="inline-flex items-center gap-2 font-semibold hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                            >
                              <InstrumentIcon symbol={c.symbol} category={q?.category} size="xs" />
                              <span>{c.symbol}</span>
                            </button>
                          </td>
                          <td className="px-2.5 whitespace-nowrap">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded-[3px] text-[10.5px] font-bold ${
                                c.side === 'BUY'
                                  ? 'bg-[#089981]/14 text-[#089981]'
                                  : 'bg-[#F23645]/14 text-[#F23645]'
                              }`}
                            >
                              {c.side === 'BUY' ? 'Buy' : 'Sell'}
                            </span>
                          </td>
                          <td className="px-2.5 text-right font-mono tabular-nums">
                            {c.volume.toFixed(2)}
                          </td>
                          <td className="px-2.5 text-right font-mono tabular-nums text-[#625F58] dark:text-[#8C8A83] whitespace-nowrap">
                            {c.openPrice} → {c.closePrice ?? '—'}
                          </td>
                          <td className="px-2.5 text-right text-[10px] font-semibold uppercase text-[#8C8A83] hidden sm:table-cell">
                            {c.closeReason || 'MANUAL'}
                          </td>
                          <td
                            className={`px-2.5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                              c.profitCents >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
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

          {/* TAB 4: SUMMARY */}
          {activeTab === 'SUMMARY' && (
            <div className="p-3 grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="p-3 rounded-[6px] bg-[#ECEAE4]/60 dark:bg-[#141418] border border-[#E5E3DC] dark:border-[#23232A] flex flex-col justify-between">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-semibold text-[#625F58] dark:text-[#8C8A83] uppercase tracking-wider">
                    Equity Curve
                  </span>
                  <span
                    className={`text-[11px] font-mono font-bold ${
                      analytics.netRealizedCents + floatingCents >= 0
                        ? 'text-[#089981]'
                        : 'text-[#F23645]'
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
                  const coords = pts.map((v, idx) => ({
                    x: pts.length > 1 ? (idx / (pts.length - 1)) * 280 : 140,
                    y: 74 - ((v - minV) / span) * 60,
                  }));
                  const lineD = coords
                    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
                    .join(' ');
                  const areaD = `${lineD} L 280 84 L 0 84 Z`;
                  const strokeCol = pts[pts.length - 1] >= pts[0] ? '#089981' : '#F23645';
                  return (
                    <svg viewBox="0 0 280 86" className="w-full h-[88px] overflow-visible">
                      <defs>
                        <linearGradient id="gtEqGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={strokeCol} stopOpacity="0.25" />
                          <stop offset="100%" stopColor={strokeCol} stopOpacity="0.01" />
                        </linearGradient>
                      </defs>
                      <line
                        x1="0"
                        y1="43"
                        x2="280"
                        y2="43"
                        stroke="currentColor"
                        strokeDasharray="3 3"
                        className="text-[#D4D1C9] dark:text-[#2E2E38]"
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
                          r="3.2"
                          fill={strokeCol}
                        />
                      )}
                    </svg>
                  );
                })()}
              </div>

              <div className="p-3 rounded-[6px] bg-[#ECEAE4]/60 dark:bg-[#141418] border border-[#E5E3DC] dark:border-[#23232A] space-y-2.5">
                <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div>
                    <div className="text-[10px] font-sans text-[#625F58] dark:text-[#8C8A83]">
                      Win Rate
                    </div>
                    <div className="text-[14px] font-bold">{analytics.winRate.toFixed(1)}%</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-[#625F58] dark:text-[#8C8A83]">
                      Profit Factor
                    </div>
                    <div className="text-[14px] font-bold text-[#9A8050] dark:text-[#C2A773]">
                      {analytics.profitFactor.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-[#625F58] dark:text-[#8C8A83]">
                      Volume
                    </div>
                    <div className="font-semibold">{analytics.totalLots.toFixed(2)} lots</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-[#625F58] dark:text-[#8C8A83]">
                      Avg W / L
                    </div>
                    <div className="font-semibold">
                      <span className="text-[#089981]">{formatUsdCents(analytics.avgWinCents)}</span>
                      {' / '}
                      <span className="text-[#F23645]">{formatUsdCents(analytics.avgLossCents)}</span>
                    </div>
                  </div>
                </div>
                <div className="pt-2 border-t border-[#E5E3DC] dark:border-[#23232A] space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="font-sans text-[#625F58] dark:text-[#8C8A83]">Margin Health</span>
                    <span className={`font-bold ${getMarginLevelTone(marginLevel)}`}>
                      {marginLevel !== null ? `${marginLevel.toFixed(0)}%` : 'Optimal (∞)'}
                    </span>
                  </div>
                  <div className="h-[5px] w-full rounded-full overflow-hidden bg-[#D8D5CD] dark:bg-[#23232A]">
                    <div
                      className={`h-full transition-all duration-300 ${
                        marginLevel === null || marginLevel >= 200
                          ? 'bg-[#089981]'
                          : marginLevel >= 100
                            ? 'bg-[#C2A773]'
                            : 'bg-[#F23645]'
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
                  <div className="flex justify-between text-[9px] font-mono text-[#8C8A83]">
                    <span>Used {marginUtilPct.toFixed(1)}%</span>
                    <span>MC 60% · SO 20%</span>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-[6px] bg-[#ECEAE4]/60 dark:bg-[#141418] border border-[#E5E3DC] dark:border-[#23232A] space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold uppercase tracking-wider text-[#625F58] dark:text-[#8C8A83]">
                    Exposure
                  </span>
                  <span className="font-mono text-[10px] text-[#8C8A83]">
                    {openPositions.length} Open
                  </span>
                </div>
                {symbolExposure.length === 0 ? (
                  <div className="py-5 text-center text-[12px] text-[#625F58] dark:text-[#8C8A83]">
                    No active symbol exposure.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-[118px] overflow-y-auto pr-1">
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
                          className="w-full text-left space-y-0.5 hover:opacity-85"
                        >
                          <div className="flex items-center justify-between text-[10.5px] font-mono">
                            <span className="font-sans font-semibold">
                              {item.symbol}{' '}
                              <span className="font-mono text-[#8C8A83] font-normal">
                                {item.buyLots > 0 ? `B${item.buyLots.toFixed(2)}` : ''}
                                {item.buyLots > 0 && item.sellLots > 0 ? '·' : ''}
                                {item.sellLots > 0 ? `S${item.sellLots.toFixed(2)}` : ''}
                              </span>
                            </span>
                            <span
                              className={`font-bold ${
                                item.pnlCents >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                              }`}
                            >
                              {formatUsdCents(item.pnlCents, { sign: true })}
                            </span>
                          </div>
                          <div className="h-[4px] w-full rounded-full overflow-hidden bg-[#D8D5CD] dark:bg-[#23232A]">
                            <div
                              className={item.pnlCents >= 0 ? 'h-full bg-[#089981]' : 'h-full bg-[#F23645]'}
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

          {/* TAB 5: ACTIVITY LOG */}
          {activeTab === 'LOG' && (
            <div className="flex flex-col h-full">
              <div className="px-2.5 py-1.5 border-b border-[#E5E3DC] dark:border-[#23232A] flex items-center justify-between">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#625F58] dark:text-[#8C8A83] inline-flex items-center gap-1.5">
                  <Activity className="w-3 h-3 text-[#9A8050] dark:text-[#C2A773]" />
                  Activity Journal
                </span>
                {activityLog.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearLog}
                    className="text-[10.5px] font-semibold text-[#8C8A83] hover:text-[#F23645] inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    Clear
                  </button>
                )}
              </div>

              <div className="divide-y divide-[#E5E3DC] dark:divide-[#23232A] font-mono text-[11px]">
                {activityLog.length === 0 ? (
                  <div className="py-8 text-center font-sans text-[13px] text-[#625F58] dark:text-[#8C8A83]">
                    Terminal ready. Orders, modifications, alerts, and workspace events appear here.
                  </div>
                ) : (
                  activityLog.map((entry) => {
                    const badgeClass =
                      entry.kind === 'ALERT'
                        ? 'bg-[#9A8050]/16 text-[#856D41] dark:bg-[#C2A773]/18 dark:text-[#C2A773]'
                        : entry.level === 'err'
                          ? 'bg-[#F23645]/14 text-[#F23645]'
                          : entry.level === 'ok'
                            ? 'bg-[#089981]/14 text-[#089981]'
                            : 'bg-[#ECEAE4] dark:bg-[#1C1C22] text-[#625F58] dark:text-[#8C8A83]';
                    return (
                      <div
                        key={entry.id}
                        className="px-2.5 py-1.5 flex items-center gap-2 hover:bg-[#ECEAE4]/50 dark:hover:bg-[#16161B]"
                      >
                        <span className="text-[10px] text-[#8C8A83] shrink-0 tabular-nums">
                          {new Date(entry.time).toTimeString().slice(0, 8)}
                        </span>
                        <span
                          className={`px-1.5 py-0.2 rounded-[3px] text-[9px] font-bold uppercase shrink-0 ${badgeClass}`}
                        >
                          {entry.kind}
                        </span>
                        <span className="font-sans text-[12px] truncate flex-1">{entry.message}</span>
                        {entry.level === 'ok' && (
                          <TrendingUp className="w-3 h-3 text-[#089981] shrink-0" />
                        )}
                        {entry.level === 'err' && (
                          <TrendingDown className="w-3 h-3 text-[#F23645] shrink-0" />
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
