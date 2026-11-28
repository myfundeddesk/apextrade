'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  CandlestickChart,
  Eye,
  EyeOff,
  Layers,
  ListFilter,
  Minus,
  Moon,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { Badge, Button, Modal, SegmentedControl, Switch } from '@/components/ui/AppleUI';
import { TradingViewChart } from '@/components/TradingViewChart';
import { ACCOUNT_TYPES, type AccountMode, type AccountType, type Side } from '@/lib/types';

interface QuoteItem {
  symbol: string;
  name: string;
  category: string;
  digits: number;
  contractSize?: number;
  bid: number;
  ask: number;
  mid: number;
  spread: number;
  changePct: number;
  high: number | null;
  low: number | null;
  marketOpen: boolean;
  updatedAt: number;
}

interface AccountItem {
  id: string;
  number: number;
  type: AccountType;
  mode: AccountMode;
  leverage: number;
  balanceCents: number;
  nickname: string | null;
  metrics?: {
    equityCents: number;
    usedMarginCents: number;
    freeMarginCents: number;
    floatingCents: number;
    marginLevel: number | null;
  };
}

interface OpenPositionItem {
  id: string;
  ticket: number;
  accountId: string;
  accountNumber: number;
  symbol: string;
  side: Side;
  volume: number;
  openPrice: number;
  currentPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  profitCents: number;
  commissionCents: number;
  marginCents: number;
  digits: number;
  openedAt: string;
}

interface PendingOrderItem {
  id: string;
  ticket: number;
  accountId: string;
  symbol: string;
  side: Side;
  orderType: 'LIMIT' | 'STOP';
  price: number;
  volume: number;
  stopLoss: number | null;
  takeProfit: number | null;
  createdAt: string;
}

interface ClosedPositionItem {
  id: string;
  ticket: number;
  accountId: string;
  symbol: string;
  side: Side;
  volume: number;
  openPrice: number;
  closePrice: number | null;
  profitCents: number;
  closeReason: string | null;
  closedAt: string | null;
}

const WATCHLIST_CATS = ['ALL', 'FOREX', 'CRYPTO', 'METALS', 'INDICES', 'STOCKS'] as const;
type MobileTab = 'chart' | 'markets' | 'trade' | 'positions';
type BlotterTab = 'OPEN' | 'PENDING' | 'HISTORY';

function WebTradingInner() {
  const searchParams = useSearchParams();
  const initialSymbol = searchParams.get('symbol') || 'BTCUSD';
  const initialAccountId = searchParams.get('accountId');
  const { resolvedTheme, toggleTheme } = useTheme();

  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [authRequired, setAuthRequired] = useState(false);

  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [activeSymbol, setActiveSymbol] = useState<string>(initialSymbol);
  const [category, setCategory] = useState<(typeof WATCHLIST_CATS)[number]>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [openPositions, setOpenPositions] = useState<OpenPositionItem[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PendingOrderItem[]>([]);
  const [closedPositions, setClosedPositions] = useState<ClosedPositionItem[]>([]);
  const [blotterTab, setBlotterTab] = useState<BlotterTab>('OPEN');
  const [mobileTab, setMobileTab] = useState<MobileTab>('chart');

  // Terminal preferences & ticket
  const [oneClick, setOneClick] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);
  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT' | 'STOP'>('MARKET');
  const [side, setSide] = useState<Side>('BUY');
  const [volume, setVolume] = useState('0.10');
  const [triggerPrice, setTriggerPrice] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderFeedback, setOrderFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Modify SL/TP Modal
  const [editingPos, setEditingPos] = useState<OpenPositionItem | null>(null);
  const [editSl, setEditSl] = useState('');
  const [editTp, setEditTp] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) || null,
    [accounts, selectedAccountId]
  );

  const accountType: AccountType = selectedAccount?.type || 'STANDARD';

  const activeQuote = useMemo(
    () => quotes.find((q) => q.symbol === activeSymbol) || quotes[0] || null,
    [quotes, activeSymbol]
  );

  const filteredQuotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quotes.filter((item) => {
      const catOk = category === 'ALL' || item.category === category;
      const qOk = !q || item.symbol.toLowerCase().includes(q) || item.name.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [quotes, category, searchQuery]);

  // Pre-trade margin & cost estimation
  const parsedVol = Math.max(0.01, Number(volume) || 0.01);
  const estContractSize = useMemo(() => {
    if (!activeQuote) return 100000;
    if (activeQuote.symbol === 'XAUUSD') return 100;
    if (activeQuote.category === 'CRYPTO') return 1;
    if (activeQuote.category === 'STOCKS' || activeQuote.category === 'INDICES') return 1;
    return 100000;
  }, [activeQuote]);

  const estPrice = useMemo(() => {
    if (!activeQuote) return 0;
    if (orderType !== 'MARKET' && Number(triggerPrice) > 0) return Number(triggerPrice);
    return side === 'BUY' ? activeQuote.ask : activeQuote.bid;
  }, [activeQuote, orderType, triggerPrice, side]);

  const estMarginCents = useMemo(() => {
    if (!selectedAccount || !estPrice) return 0;
    const lev = selectedAccount.leverage || 500;
    return Math.ceil(((parsedVol * estContractSize * estPrice) / lev) * 100);
  }, [selectedAccount, estPrice, parsedVol, estContractSize]);

  const estCommissionCents = useMemo(() => {
    const spec = ACCOUNT_TYPES[accountType] || ACCOUNT_TYPES.STANDARD;
    return Math.round(spec.commissionPerLotCents * parsedVol);
  }, [accountType, parsedVol]);

  // Simulated Order Book Depth Ladder around live Bid / Ask
  const depthLevels = useMemo(() => {
    if (!activeQuote) return { asks: [], bids: [] };
    const tick = Math.max(activeQuote.spread * 0.6, Math.pow(10, -activeQuote.digits) * 2);
    const asks = [3, 2, 1].map((lvl) => ({
      price: (activeQuote.ask + tick * lvl).toFixed(activeQuote.digits),
      size: (0.45 * lvl + ((activeQuote.ask * 10) % 1.2)).toFixed(2),
      pct: Math.min(100, 28 * lvl),
    }));
    const bids = [1, 2, 3].map((lvl) => ({
      price: (activeQuote.bid - tick * lvl).toFixed(activeQuote.digits),
      size: (0.52 * lvl + ((activeQuote.bid * 10) % 1.1)).toFixed(2),
      pct: Math.min(100, 28 * lvl),
    }));
    return { asks, bids };
  }, [activeQuote]);

  const loadAccountAndOrders = useCallback(async (accId?: string) => {
    try {
      const accRes = await apiFetch<{ accounts: AccountItem[] }>('/api/accounts');
      const activeAccs = accRes.accounts || [];
      setAccounts(activeAccs);
      setAuthRequired(false);

      const targetId =
        accId ||
        (initialAccountId && activeAccs.some((a) => a.id === initialAccountId)
          ? initialAccountId
          : activeAccs[0]?.id || '');

      if (targetId) {
        setSelectedAccountId((prev) => prev || targetId);
        const ordRes = await apiFetch<{
          openPositions: OpenPositionItem[];
          closedPositions: ClosedPositionItem[];
          pendingOrders: PendingOrderItem[];
        }>(`/api/trading/orders?accountId=${encodeURIComponent(targetId)}`);
        setOpenPositions(ordRes.openPositions || []);
        setClosedPositions(ordRes.closedPositions || []);
        setPendingOrders(ordRes.pendingOrders || []);
      }
    } catch {
      setAuthRequired(true);
    }
  }, [initialAccountId]);

  useEffect(() => {
    void loadAccountAndOrders();
  }, [loadAccountAndOrders]);

  useEffect(() => {
    if (!selectedAccountId) return;
    const t = setInterval(() => {
      void loadAccountAndOrders(selectedAccountId);
    }, 2500);
    return () => clearInterval(t);
  }, [selectedAccountId, loadAccountAndOrders]);

  // Live SSE quotes stream
  useEffect(() => {
    const es = new EventSource(`/api/market/stream?accountType=${encodeURIComponent(accountType)}`);
    es.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data) as { quotes?: QuoteItem[] };
        if (data.quotes) setQuotes(data.quotes);
      } catch {
        /* ignore malformed tick */
      }
    };
    return () => es.close();
  }, [accountType]);

  const executeOrder = async (execSide: Side, execType: 'MARKET' | 'LIMIT' | 'STOP' = orderType) => {
    if (!selectedAccount) {
      setOrderFeedback({ kind: 'err', text: 'Sign in to place live or demo orders.' });
      return;
    }
    setSubmitting(true);
    setOrderFeedback(null);
    try {
      const vol = Number(volume);
      if (!Number.isFinite(vol) || vol <= 0) throw new Error('Enter a valid lot volume.');
      await apiFetch('/api/trading/orders', {
        method: 'POST',
        body: JSON.stringify({
          accountId: selectedAccount.id,
          symbol: activeSymbol,
          side: execSide,
          volume: vol,
          orderType: execType,
          price: execType !== 'MARKET' ? Number(triggerPrice) : undefined,
          stopLoss: stopLoss ? Number(stopLoss) : null,
          takeProfit: takeProfit ? Number(takeProfit) : null,
        }),
      });
      setOrderFeedback({
        kind: 'ok',
        text: `${execSide} ${vol} ${activeSymbol} (${execType}) executed.`,
      });
      await loadAccountAndOrders(selectedAccount.id);
    } catch (err) {
      setOrderFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Order rejected.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleClosePosition = async (id: string) => {
    try {
      await apiFetch(`/api/trading/positions/${id}`, { method: 'DELETE' });
      await loadAccountAndOrders(selectedAccountId);
    } catch (err) {
      setOrderFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not close position.',
      });
    }
  };

  const handleCancelPending = async (id: string) => {
    try {
      await apiFetch(`/api/trading/pending/${id}`, { method: 'DELETE' });
      await loadAccountAndOrders(selectedAccountId);
    } catch (err) {
      setOrderFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not cancel order.',
      });
    }
  };

  const handleSaveStops = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPos) return;
    setSavingEdit(true);
    try {
      await apiFetch(`/api/trading/positions/${editingPos.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          stopLoss: editSl ? Number(editSl) : null,
          takeProfit: editTp ? Number(editTp) : null,
        }),
      });
      setEditingPos(null);
      await loadAccountAndOrders(selectedAccountId);
    } catch (err) {
      setOrderFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to update SL/TP.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const stepVolume = (delta: number) => {
    const next = Math.max(0.01, Number(((Number(volume) || 0.01) + delta).toFixed(2)));
    setVolume(next.toFixed(2));
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F5F5F7] dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7] lg:overflow-hidden">
      {/* Floating Pill Terminal Header */}
      <div className="sticky top-2.5 z-40 px-2.5 sm:px-4 shrink-0">
        <header className="max-w-[1680px] mx-auto h-13 py-1.5 pill-header rounded-full px-3 sm:px-4 flex items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/pa/trading/accounts"
              className="h-8 w-8 shrink-0 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center hover:bg-black/[0.09] dark:hover:bg-white/[0.14]"
              title="Back to Personal Area"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-semibold tracking-tight">{activeSymbol}</span>
              {activeQuote && (
                <div className="hidden sm:flex items-center gap-2 text-xs tabular-nums">
                  <span className="font-mono text-zinc-500">
                    {activeQuote.bid.toFixed(activeQuote.digits)} / {activeQuote.ask.toFixed(activeQuote.digits)}
                  </span>
                  <Badge tone={activeQuote.changePct >= 0 ? 'green' : 'red'}>
                    {activeQuote.changePct >= 0 ? '+' : ''}
                    {activeQuote.changePct.toFixed(2)}%
                  </Badge>
                  <span className="hidden xl:inline text-[11px] text-zinc-500">
                    Spread {activeQuote.spread.toFixed(activeQuote.digits)}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-xs">
              <Zap className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
              <span className="text-zinc-600 dark:text-zinc-300 font-medium">1-Click</span>
              <Switch checked={oneClick} onChange={setOneClick} />
            </div>

            {authRequired ? (
              <Link href="/login?next=/webtrading">
                <Button size="sm">Sign in to trade</Button>
              </Link>
            ) : (
              <>
                <select
                  value={selectedAccountId}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="h-8 px-3 rounded-full bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.1] text-xs font-medium outline-none max-w-[165px] sm:max-w-[260px] tabular-nums"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id} className="bg-white dark:bg-[#1C1C1E]">
                      #{acc.number} · {ACCOUNT_TYPES[acc.type].name} ({acc.mode}) ·{' '}
                      {formatUsdCents(acc.metrics?.equityCents ?? acc.balanceCents, { hide: hideBalance })}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setHideBalance((h) => !h)}
                  className="hidden sm:flex h-8 w-8 rounded-full bg-black/[0.05] dark:bg-white/[0.08] items-center justify-center"
                  aria-label="Toggle balance visibility"
                >
                  {hideBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>

                <Link href="/pa/payments/deposit" className="hidden sm:block">
                  <Button size="sm" variant="secondary">
                    <Plus className="w-3.5 h-3.5" />
                    Deposit
                  </Button>
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="h-8 w-8 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>
      </div>

      {/* Main 3-Pane Responsive Trading Grid */}
      <div className="flex-1 min-h-0 max-w-[1680px] w-full mx-auto px-2.5 sm:px-4 pt-3 pb-20 lg:pb-3 grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left Watchlist */}
        <aside
          className={`${
            mobileTab === 'markets' ? 'flex' : 'hidden'
          } lg:flex lg:col-span-3 xl:col-span-2 flex-col ios-group overflow-hidden min-h-[420px] lg:min-h-0`}
        >
          <div className="p-3 border-b border-black/[0.06] dark:border-white/[0.08] space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search instruments..."
                className="w-full h-8 pl-8 pr-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-xs outline-none"
              />
            </div>
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {WATCHLIST_CATS.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider shrink-0 transition-colors ${
                    category === cat
                      ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {cat === 'ALL' ? 'All' : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-black/[0.05] dark:divide-white/[0.06]">
            {filteredQuotes.map((q) => {
              const selected = q.symbol === activeSymbol;
              return (
                <button
                  key={q.symbol}
                  type="button"
                  onClick={() => {
                    setActiveSymbol(q.symbol);
                    setMobileTab('chart');
                  }}
                  className={`w-full px-3 py-2.5 text-left flex items-center justify-between transition-colors ${
                    selected
                      ? 'bg-black/[0.05] dark:bg-white/[0.08]'
                      : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          q.marketOpen ? 'bg-[#34C759]' : 'bg-zinc-400'
                        }`}
                      />
                      <span className="text-xs font-semibold truncate">{q.symbol}</span>
                    </div>
                    <div className="text-[10px] text-zinc-500 truncate pl-3">{q.name}</div>
                  </div>
                  <div className="text-right tabular-nums shrink-0 ml-2">
                    <div className="text-xs font-mono font-medium">
                      {q.bid.toFixed(q.digits)}
                    </div>
                    <div
                      className={`text-[10px] font-mono ${
                        q.changePct >= 0
                          ? 'text-[#248A3D] dark:text-[#30D158]'
                          : 'text-[#D70015] dark:text-[#FF453A]'
                      }`}
                    >
                      {q.changePct >= 0 ? '+' : ''}
                      {q.changePct.toFixed(2)}%
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center: Quick-Trade Strip + TradingView Advanced Chart + Blotter */}
        <section
          className={`${
            mobileTab === 'chart' || mobileTab === 'positions' ? 'flex' : 'hidden'
          } lg:flex lg:col-span-6 xl:col-span-7 flex-col gap-3 min-h-0`}
        >
          {/* Chart Container */}
          <div
            className={`${
              mobileTab === 'chart' ? 'flex' : 'hidden'
            } lg:flex flex-col ios-group overflow-hidden flex-1 min-h-[420px]`}
          >
            {oneClick && activeQuote && (
              <div className="px-3 py-2 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 bg-black/[0.015] dark:bg-white/[0.02]">
                <div className="flex items-center gap-1.5 text-xs">
                  <Activity className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
                  <span className="font-semibold">Instant Execution</span>
                  <span className="text-zinc-500">· {volume} lots</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => executeOrder('SELL', 'MARKET')}
                    className="px-3.5 py-1 rounded-full bg-[#FF3B30] text-white text-xs font-semibold tabular-nums hover:opacity-90"
                  >
                    Sell {activeQuote.bid.toFixed(activeQuote.digits)}
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => executeOrder('BUY', 'MARKET')}
                    className="px-3.5 py-1 rounded-full bg-[#34C759] text-white text-xs font-semibold tabular-nums hover:opacity-90"
                  >
                    Buy {activeQuote.ask.toFixed(activeQuote.digits)}
                  </button>
                </div>
              </div>
            )}

            <div className="relative flex-1 min-h-[400px]">
              <TradingViewChart
                symbol={activeSymbol}
                interval="15"
                theme={resolvedTheme}
                accountType={accountType}
                onSymbolChange={setActiveSymbol}
              />
            </div>
          </div>

          {/* Bottom Blotter + Margin Health Bar */}
          <div
            className={`${
              mobileTab === 'positions' ? 'flex' : 'hidden'
            } lg:flex flex-col ios-group overflow-hidden h-[250px] shrink-0`}
          >
            <div className="px-3.5 py-2 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <SegmentedControl
                value={blotterTab}
                onChange={setBlotterTab}
                options={[
                  { label: 'Positions', value: 'OPEN', count: openPositions.length },
                  { label: 'Pending', value: 'PENDING', count: pendingOrders.length },
                  { label: 'History', value: 'HISTORY', count: closedPositions.length },
                ]}
              />

              {selectedAccount?.metrics && (
                <div className="hidden sm:flex items-center gap-4 text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                  <span>
                    Balance:{' '}
                    <strong className="text-zinc-900 dark:text-white">
                      {formatUsdCents(selectedAccount.balanceCents, { hide: hideBalance })}
                    </strong>
                  </span>
                  <span>
                    Equity:{' '}
                    <strong className="text-zinc-900 dark:text-white">
                      {formatUsdCents(selectedAccount.metrics.equityCents, { hide: hideBalance })}
                    </strong>
                  </span>
                  <span>
                    Free Margin:{' '}
                    <strong className="text-zinc-900 dark:text-white">
                      {formatUsdCents(selectedAccount.metrics.freeMarginCents, { hide: hideBalance })}
                    </strong>
                  </span>
                  {selectedAccount.metrics.marginLevel !== null && (
                    <span>
                      Margin Level:{' '}
                      <strong className="text-zinc-900 dark:text-white">
                        {selectedAccount.metrics.marginLevel.toFixed(0)}%
                      </strong>
                    </span>
                  )}
                  <span>
                    P/L:{' '}
                    <strong
                      className={
                        (selectedAccount.metrics.floatingCents ?? 0) >= 0
                          ? 'text-[#248A3D] dark:text-[#30D158]'
                          : 'text-[#D70015] dark:text-[#FF453A]'
                      }
                    >
                      {formatUsdCents(selectedAccount.metrics.floatingCents ?? 0, {
                        sign: true,
                        hide: hideBalance,
                      })}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-auto">
              {blotterTab === 'OPEN' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-black/[0.05] dark:border-white/[0.06] text-[10px] uppercase tracking-wider text-zinc-500">
                      <th className="py-2 px-3">Ticket</th>
                      <th className="py-2 px-2">Symbol</th>
                      <th className="py-2 px-2">Side</th>
                      <th className="py-2 px-2 text-right">Lots</th>
                      <th className="py-2 px-2 text-right">Open</th>
                      <th className="py-2 px-2 text-right">Market</th>
                      <th className="py-2 px-2 text-right">SL / TP</th>
                      <th className="py-2 px-2 text-right">P/L</th>
                      <th className="py-2 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                    {openPositions.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-zinc-500">
                          No open positions on this account.
                        </td>
                      </tr>
                    ) : (
                      openPositions.map((p) => (
                        <tr key={p.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
                          <td className="py-2 px-3 font-mono text-zinc-500">#{p.ticket}</td>
                          <td className="py-2 px-2 font-semibold">{p.symbol}</td>
                          <td className="py-2 px-2">
                            <Badge tone={p.side === 'BUY' ? 'green' : 'red'}>{p.side}</Badge>
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums">{p.volume.toFixed(2)}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">
                            {p.openPrice.toFixed(p.digits)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">
                            {p.currentPrice !== null ? p.currentPrice.toFixed(p.digits) : '—'}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-[11px] text-zinc-500">
                            {p.stopLoss ? p.stopLoss.toFixed(p.digits) : '—'} /{' '}
                            {p.takeProfit ? p.takeProfit.toFixed(p.digits) : '—'}
                          </td>
                          <td
                            className={`py-2 px-2 text-right font-semibold tabular-nums ${
                              p.profitCents >= 0
                                ? 'text-[#248A3D] dark:text-[#30D158]'
                                : 'text-[#D70015] dark:text-[#FF453A]'
                            }`}
                          >
                            {formatUsdCents(p.profitCents, { sign: true })}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPos(p);
                                  setEditSl(p.stopLoss ? String(p.stopLoss) : '');
                                  setEditTp(p.takeProfit ? String(p.takeProfit) : '');
                                }}
                                className="p-1 rounded-lg hover:bg-black/[0.06] dark:hover:bg-white/[0.1]"
                                title="Modify SL/TP"
                              >
                                <Pencil className="w-3.5 h-3.5 text-zinc-500" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleClosePosition(p.id)}
                                className="px-2.5 py-1 rounded-full bg-black/[0.06] dark:bg-white/[0.09] hover:bg-[#FF3B30] hover:text-white text-[11px] font-medium transition-colors"
                              >
                                Close
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {blotterTab === 'PENDING' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-black/[0.05] dark:border-white/[0.06] text-[10px] uppercase tracking-wider text-zinc-500">
                      <th className="py-2 px-3">Ticket</th>
                      <th className="py-2 px-2">Symbol</th>
                      <th className="py-2 px-2">Order</th>
                      <th className="py-2 px-2 text-right">Lots</th>
                      <th className="py-2 px-2 text-right">Trigger</th>
                      <th className="py-2 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                    {pendingOrders.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-zinc-500">
                          No pending orders.
                        </td>
                      </tr>
                    ) : (
                      pendingOrders.map((o) => (
                        <tr key={o.id}>
                          <td className="py-2 px-3 font-mono text-zinc-500">#{o.ticket}</td>
                          <td className="py-2 px-2 font-semibold">{o.symbol}</td>
                          <td className="py-2 px-2">
                            <Badge tone={o.side === 'BUY' ? 'green' : 'red'}>
                              {o.side} {o.orderType}
                            </Badge>
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums">{o.volume.toFixed(2)}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">{o.price}</td>
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleCancelPending(o.id)}
                              className="px-2.5 py-1 rounded-full bg-black/[0.06] dark:bg-white/[0.09] text-[11px] font-medium hover:bg-[#FF3B30] hover:text-white"
                            >
                              Cancel
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {blotterTab === 'HISTORY' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-black/[0.05] dark:border-white/[0.06] text-[10px] uppercase tracking-wider text-zinc-500">
                      <th className="py-2 px-3">Ticket</th>
                      <th className="py-2 px-2">Symbol</th>
                      <th className="py-2 px-2">Side</th>
                      <th className="py-2 px-2 text-right">Lots</th>
                      <th className="py-2 px-2 text-right">Open → Close</th>
                      <th className="py-2 px-3 text-right">Realized P/L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                    {closedPositions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-zinc-500">
                          No closed trades yet.
                        </td>
                      </tr>
                    ) : (
                      closedPositions.slice(0, 30).map((c) => (
                        <tr key={c.id}>
                          <td className="py-2 px-3 font-mono text-zinc-500">#{c.ticket}</td>
                          <td className="py-2 px-2 font-semibold">{c.symbol}</td>
                          <td className="py-2 px-2">
                            <Badge tone={c.side === 'BUY' ? 'green' : 'red'}>{c.side}</Badge>
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums">{c.volume.toFixed(2)}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-zinc-500">
                            {c.openPrice} → {c.closePrice ?? '—'}
                          </td>
                          <td
                            className={`py-2 px-3 text-right font-semibold tabular-nums ${
                              c.profitCents >= 0
                                ? 'text-[#248A3D] dark:text-[#30D158]'
                                : 'text-[#D70015] dark:text-[#FF453A]'
                            }`}
                          >
                            {formatUsdCents(c.profitCents, { sign: true })}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </section>

        {/* Right Order Ticket & Market Depth */}
        <aside
          className={`${
            mobileTab === 'trade' ? 'flex' : 'hidden'
          } lg:flex lg:col-span-3 flex-col ios-group p-4 gap-3.5 overflow-y-auto`}
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold">{activeSymbol}</div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {activeQuote?.name || 'Order Ticket'}
              </div>
            </div>
            <SegmentedControl
              value={orderType}
              onChange={setOrderType}
              options={[
                { label: 'Market', value: 'MARKET' },
                { label: 'Limit', value: 'LIMIT' },
                { label: 'Stop', value: 'STOP' },
              ]}
            />
          </div>

          {/* Dual Quote Execution Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSide('SELL')}
              className={`p-3 rounded-2xl border text-left transition-all ${
                side === 'SELL'
                  ? 'border-[#FF3B30] bg-[#FF3B30]/10'
                  : 'border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03]'
              }`}
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#D70015] dark:text-[#FF453A]">
                Sell
              </div>
              <div className="text-base font-mono font-semibold tabular-nums mt-0.5">
                {activeQuote ? activeQuote.bid.toFixed(activeQuote.digits) : '—'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSide('BUY')}
              className={`p-3 rounded-2xl border text-left transition-all ${
                side === 'BUY'
                  ? 'border-[#34C759] bg-[#34C759]/10'
                  : 'border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03]'
              }`}
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#248A3D] dark:text-[#30D158]">
                Buy
              </div>
              <div className="text-base font-mono font-semibold tabular-nums mt-0.5">
                {activeQuote ? activeQuote.ask.toFixed(activeQuote.digits) : '—'}
              </div>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void executeOrder(side, orderType);
            }}
            className="space-y-3"
          >
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-zinc-500">Volume (Lots)</label>
                <div className="flex items-center gap-1">
                  {['0.01', '0.10', '0.50', '1.00'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setVolume(preset)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                        volume === preset
                          ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                          : 'bg-black/[0.05] dark:bg-white/[0.08] text-zinc-500'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => stepVolume(-0.01)}
                  className="h-10 w-10 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={volume}
                  onChange={(e) => setVolume(e.target.value)}
                  className="flex-1 h-10 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-sm font-mono tabular-nums text-center outline-none"
                />
                <button
                  type="button"
                  onClick={() => stepVolume(0.01)}
                  className="h-10 w-10 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {orderType !== 'MARKET' && (
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {orderType === 'LIMIT' ? 'Limit Price' : 'Stop Price'}
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={triggerPrice}
                  onChange={(e) => setTriggerPrice(e.target.value)}
                  placeholder={activeQuote ? activeQuote.mid.toFixed(activeQuote.digits) : '0.00'}
                  className="w-full h-10 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-sm font-mono tabular-nums outline-none"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                  Stop Loss
                </label>
                <input
                  type="number"
                  step="any"
                  value={stopLoss}
                  onChange={(e) => setStopLoss(e.target.value)}
                  placeholder="Optional"
                  className="w-full h-9 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-xs font-mono tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                  Take Profit
                </label>
                <input
                  type="number"
                  step="any"
                  value={takeProfit}
                  onChange={(e) => setTakeProfit(e.target.value)}
                  placeholder="Optional"
                  className="w-full h-9 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-xs font-mono tabular-nums outline-none"
                />
              </div>
            </div>

            {/* Pre-Trade Margin & Cost Breakdown */}
            <div className="p-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] space-y-1.5 text-[11px] tabular-nums">
              <div className="flex justify-between">
                <span className="text-zinc-500">Est. Required Margin</span>
                <span className="font-semibold">{formatUsdCents(estMarginCents)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Commission (per side)</span>
                <span className="font-medium">{formatUsdCents(estCommissionCents)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Account Leverage</span>
                <span className="font-medium">1:{selectedAccount?.leverage ?? 500}</span>
              </div>
            </div>

            {orderFeedback && (
              <div
                className={`p-2.5 rounded-xl text-xs ${
                  orderFeedback.kind === 'ok'
                    ? 'bg-[#34C759]/12 text-[#248A3D] dark:text-[#30D158]'
                    : 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF453A]'
                }`}
              >
                {orderFeedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || authRequired}
              className={`w-full h-11 rounded-full text-sm font-semibold text-white transition-opacity disabled:opacity-40 ${
                side === 'BUY' ? 'bg-[#34C759]' : 'bg-[#FF3B30]'
              }`}
            >
              {submitting ? 'Executing…' : `${side} ${volume || '0'} ${activeSymbol}`}
            </button>
          </form>

          {/* Order Book / Market Depth Ladder */}
          {activeQuote && (
            <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                <span>Order Book Depth</span>
                <span className="font-mono">Spread {activeQuote.spread.toFixed(activeQuote.digits)}</span>
              </div>
              <div className="space-y-1 text-[11px] font-mono tabular-nums">
                {depthLevels.asks.map((lvl, i) => (
                  <div key={`a-${i}`} className="relative flex justify-between px-2 py-0.5 rounded overflow-hidden">
                    <div
                      className="absolute inset-y-0 right-0 bg-[#FF3B30]/10"
                      style={{ width: `${lvl.pct}%` }}
                    />
                    <span className="relative text-[#D70015] dark:text-[#FF453A]">{lvl.price}</span>
                    <span className="relative text-zinc-500">{lvl.size}</span>
                  </div>
                ))}
                <div className="my-1 border-t border-dashed border-black/[0.08] dark:border-white/[0.1]" />
                {depthLevels.bids.map((lvl, i) => (
                  <div key={`b-${i}`} className="relative flex justify-between px-2 py-0.5 rounded overflow-hidden">
                    <div
                      className="absolute inset-y-0 right-0 bg-[#34C759]/10"
                      style={{ width: `${lvl.pct}%` }}
                    />
                    <span className="relative text-[#248A3D] dark:text-[#30D158]">{lvl.price}</span>
                    <span className="relative text-zinc-500">{lvl.size}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 pill-header border-t border-black/[0.08] dark:border-white/[0.1] px-2 py-1.5 grid grid-cols-4">
        {[
          { id: 'chart' as const, label: 'Chart', icon: CandlestickChart },
          { id: 'markets' as const, label: 'Markets', icon: ListFilter },
          { id: 'trade' as const, label: 'Trade', icon: SlidersHorizontal },
          { id: 'positions' as const, label: 'Positions', icon: Layers },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = mobileTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileTab(tab.id)}
              className={`flex flex-col items-center py-1 text-[10px] font-medium ${
                active ? 'text-[#0071E3] dark:text-[#0A84FF]' : 'text-zinc-500'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modify SL/TP Modal */}
      <Modal
        open={!!editingPos}
        onClose={() => setEditingPos(null)}
        title={editingPos ? `Modify #${editingPos.ticket} (${editingPos.symbol})` : 'Modify Position'}
      >
        <form onSubmit={handleSaveStops} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1">Stop Loss</label>
            <input
              type="number"
              step="any"
              value={editSl}
              onChange={(e) => setEditSl(e.target.value)}
              placeholder="Leave blank to remove"
              className="w-full h-10 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-sm font-mono outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1">Take Profit</label>
            <input
              type="number"
              step="any"
              value={editTp}
              onChange={(e) => setEditTp(e.target.value)}
              placeholder="Leave blank to remove"
              className="w-full h-10 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-sm font-mono outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingPos(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingEdit}>
              {savingEdit ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function WebTradingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F5F7] dark:bg-black" />}>
      <WebTradingInner />
    </Suspense>
  );
}
