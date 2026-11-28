'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Activity,
  BarChart3,
  BookOpen,
  Briefcase,
  CandlestickChart,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  LayoutDashboard,
  List,
  Maximize2,
  Menu,
  Minimize2,
  Minus,
  Moon,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  TrendingDown,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { Button, Modal } from '@/components/ui/AppleUI';
import { TradingViewChart } from '@/components/TradingViewChart';
import {
  ACCOUNT_TYPES,
  type AccountMode,
  type AccountType,
  type PublicUser,
  type Side,
} from '@/lib/types';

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

const WATCHLIST_CATS = ['ALL', 'FOREX', 'CRYPTO', 'METALS', 'INDICES', 'STOCKS', 'ENERGIES'] as const;
const LOT_PRESETS = ['0.01', '0.05', '0.10', '0.50', '1.00'] as const;

type SideTab = 'watchlist' | 'order' | 'depth' | 'rules';
type MobileTab = 'chart' | 'watchlist' | 'order' | 'positions';
type BlotterTab = 'OPEN' | 'PENDING' | 'HISTORY' | 'SUMMARY';

function getCategoryStyle(category: string): {
  bg: string;
  dot: string;
  text: string;
  short: string;
} {
  switch (category.toUpperCase()) {
    case 'CRYPTO':
      return { bg: 'bg-[#8B5CF6]', dot: 'bg-[#8B5CF6]', text: 'text-[#8B5CF6]', short: 'CR' };
    case 'FOREX':
      return { bg: 'bg-[#3B82F6]', dot: 'bg-[#3B82F6]', text: 'text-[#3B82F6]', short: 'FX' };
    case 'METALS':
      return { bg: 'bg-[#F59E0B]', dot: 'bg-[#F59E0B]', text: 'text-[#F59E0B]', short: 'AU' };
    case 'INDICES':
      return { bg: 'bg-[#06B6D4]', dot: 'bg-[#06B6D4]', text: 'text-[#06B6D4]', short: 'IX' };
    case 'STOCKS':
      return { bg: 'bg-[#10B981]', dot: 'bg-[#10B981]', text: 'text-[#10B981]', short: 'EQ' };
    case 'ENERGIES':
      return { bg: 'bg-[#F43F5E]', dot: 'bg-[#F43F5E]', text: 'text-[#F43F5E]', short: 'EN' };
    default:
      return { bg: 'bg-[#3B82F6]', dot: 'bg-[#3B82F6]', text: 'text-[#3B82F6]', short: 'MK' };
  }
}

function getSymbolBadgeLetters(symbol: string): string {
  return symbol.replace(/[^A-Z0-9]/gi, '').slice(0, 2).toUpperCase() || 'AT';
}

function getMarginLevelTone(level: number | null | undefined): string {
  if (level === null || level === undefined) return 'text-[#10B981]';
  if (level >= 200) return 'text-[#10B981]';
  if (level >= 100) return 'text-[#F59E0B]';
  return 'text-[#F43F5E]';
}

function getMarginBarColor(level: number | null | undefined): string {
  if (level === null || level === undefined) return 'bg-[#10B981]';
  if (level >= 200) return 'bg-[#10B981]';
  if (level >= 100) return 'bg-[#F59E0B]';
  return 'bg-[#F43F5E]';
}

function WebTradingInner() {
  const searchParams = useSearchParams();
  const initialSymbol = searchParams.get('symbol') || 'BTCUSD';
  const initialAccountId = searchParams.get('accountId');
  const { resolvedTheme, toggleTheme } = useTheme();

  // User & Account state
  const [user, setUser] = useState<PublicUser | null>(null);
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [authRequired, setAuthRequired] = useState(false);

  // Market data state
  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [activeSymbol, setActiveSymbol] = useState<string>(initialSymbol);
  const [category, setCategory] = useState<(typeof WATCHLIST_CATS)[number]>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Orders & Positions state
  const [openPositions, setOpenPositions] = useState<OpenPositionItem[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PendingOrderItem[]>([]);
  const [closedPositions, setClosedPositions] = useState<ClosedPositionItem[]>([]);

  // Workspace layout state
  const [sideTab, setSideTab] = useState<SideTab | null>('order');
  const [blotterOpen, setBlotterOpen] = useState(true);
  const [blotterTab, setBlotterTab] = useState<BlotterTab>('OPEN');
  const [mobileTab, setMobileTab] = useState<MobileTab>('chart');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Popovers & Modals
  const [symbolSearchOpen, setSymbolSearchOpen] = useState(false);
  const [modalSearchQuery, setModalSearchQuery] = useState('');
  const [modalSearchCat, setModalSearchCat] = useState<(typeof WATCHLIST_CATS)[number]>('ALL');
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Trading ticket state
  const [oneClick, setOneClick] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);
  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT' | 'STOP'>('MARKET');
  const [side, setSide] = useState<Side>('BUY');
  const [volume, setVolume] = useState('0.10');
  const [triggerPrice, setTriggerPrice] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [closingAll, setClosingAll] = useState(false);
  const [orderFeedback, setOrderFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Modify SL/TP Modal
  const [editingPos, setEditingPos] = useState<OpenPositionItem | null>(null);
  const [editSl, setEditSl] = useState('');
  const [editTp, setEditTp] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const accountDropdownRef = useRef<HTMLDivElement | null>(null);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);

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
      const qOk =
        !q ||
        item.symbol.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [quotes, category, searchQuery]);

  const modalFilteredQuotes = useMemo(() => {
    const q = modalSearchQuery.trim().toLowerCase();
    return quotes.filter((item) => {
      const catOk = modalSearchCat === 'ALL' || item.category === modalSearchCat;
      const qOk =
        !q ||
        item.symbol.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [quotes, modalSearchCat, modalSearchQuery]);

  // Pre-trade margin, cost, and Risk/Reward estimation
  const parsedVol = Math.max(0.01, Number(volume) || 0.01);
  const estContractSize = useMemo(() => {
    if (!activeQuote) return 100000;
    if (activeQuote.contractSize) return activeQuote.contractSize;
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

  const riskReward = useMemo(() => {
    const sl = Number(stopLoss);
    const tp = Number(takeProfit);
    if (!estPrice || !sl || !tp || sl <= 0 || tp <= 0) return null;
    const riskDist = side === 'BUY' ? estPrice - sl : sl - estPrice;
    const rewardDist = side === 'BUY' ? tp - estPrice : estPrice - tp;
    if (riskDist <= 0 || rewardDist <= 0) return null;
    const ratio = rewardDist / riskDist;
    const riskUsd = riskDist * parsedVol * estContractSize;
    const rewardUsd = rewardDist * parsedVol * estContractSize;
    return {
      ratio: ratio.toFixed(2),
      riskCents: Math.round(riskUsd * 100),
      rewardCents: Math.round(rewardUsd * 100),
    };
  }, [estPrice, stopLoss, takeProfit, side, parsedVol, estContractSize]);

  // Synthetic L2 Order Book Depth Ladder around live Bid / Ask
  const depthLevels = useMemo(() => {
    if (!activeQuote) return { asks: [], bids: [], bidShare: 50 };
    const tick = Math.max(activeQuote.spread * 0.55, Math.pow(10, -activeQuote.digits) * 2);
    const seed = Math.abs(Math.sin(activeQuote.bid * 13.7));
    const asks = [7, 6, 5, 4, 3, 2, 1].map((lvl) => {
      const sz = Number((0.35 * lvl + ((activeQuote.ask * (lvl + 3)) % 1.45) + seed * 0.4).toFixed(2));
      return {
        price: (activeQuote.ask + tick * lvl).toFixed(activeQuote.digits),
        size: sz.toFixed(2),
        rawSize: sz,
      };
    });
    const bids = [1, 2, 3, 4, 5, 6, 7].map((lvl) => {
      const sz = Number((0.4 * lvl + ((activeQuote.bid * (lvl + 5)) % 1.35) + (1 - seed) * 0.4).toFixed(2));
      return {
        price: (activeQuote.bid - tick * lvl).toFixed(activeQuote.digits),
        size: sz.toFixed(2),
        rawSize: sz,
      };
    });
    const maxSz = Math.max(...asks.map((a) => a.rawSize), ...bids.map((b) => b.rawSize), 1);
    const totalBid = bids.reduce((acc, b) => acc + b.rawSize, 0);
    const totalAsk = asks.reduce((acc, a) => acc + a.rawSize, 0);
    return {
      asks: asks.map((a) => ({ ...a, pct: Math.min(100, Math.round((a.rawSize / maxSz) * 100)) })),
      bids: bids.map((b) => ({ ...b, pct: Math.min(100, Math.round((b.rawSize / maxSz) * 100)) })),
      bidShare: Math.round((totalBid / Math.max(totalBid + totalAsk, 0.01)) * 100),
    };
  }, [activeQuote]);

  // Open exposure breakdown for Account Rules tab
  const exposureBySymbol = useMemo(() => {
    const map = new Map<string, { symbol: string; buyLots: number; sellLots: number; marginCents: number; pnlCents: number }>();
    for (const p of openPositions) {
      const entry = map.get(p.symbol) || {
        symbol: p.symbol,
        buyLots: 0,
        sellLots: 0,
        marginCents: 0,
        pnlCents: 0,
      };
      if (p.side === 'BUY') entry.buyLots += p.volume;
      else entry.sellLots += p.volume;
      entry.marginCents += p.marginCents;
      entry.pnlCents += p.profitCents;
      map.set(p.symbol, entry);
    }
    return Array.from(map.values());
  }, [openPositions]);

  // Load current user (/api/auth/me)
  useEffect(() => {
    let active = true;
    apiFetch<{ user: PublicUser | null }>('/api/auth/me')
      .then((res) => {
        if (active) setUser(res.user);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load accounts and orders
  const loadAccountAndOrders = useCallback(
    async (accId?: string) => {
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
    },
    [initialAccountId]
  );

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

  // Initial quotes snapshot + Live SSE quotes stream
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/market/quotes?accountType=${encodeURIComponent(accountType)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { quotes?: QuoteItem[] } | null) => {
        if (!cancelled && data?.quotes?.length) {
          setQuotes(data.quotes);
        }
      })
      .catch(() => {
        /* ignore snapshot error, SSE will populate */
      });

    const es = new EventSource(`/api/market/stream?accountType=${encodeURIComponent(accountType)}`);
    es.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data) as { quotes?: QuoteItem[] };
        if (data.quotes) setQuotes(data.quotes);
      } catch {
        /* ignore malformed tick */
      }
    };
    return () => {
      cancelled = true;
      es.close();
    };
  }, [accountType]);

  // Auto-dismiss order feedback toast after 4s
  useEffect(() => {
    if (!orderFeedback) return;
    const t = setTimeout(() => setOrderFeedback(null), 4000);
    return () => clearTimeout(t);
  }, [orderFeedback]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (accountDropdownRef.current && !accountDropdownRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      /* ignore fullscreen rejection */
    }
  };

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
        text: `${execSide} ${vol.toFixed(2)} ${activeSymbol} (${execType}) executed.`,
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

  const handleQuickTradeClick = (execSide: Side) => {
    setSide(execSide);
    if (oneClick) {
      void executeOrder(execSide, 'MARKET');
    } else {
      setOrderType('MARKET');
      setSideTab('order');
      setMobileTab('order');
    }
  };

  const handleClosePosition = async (id: string) => {
    try {
      await apiFetch(`/api/trading/positions/${id}`, { method: 'DELETE' });
      setOrderFeedback({ kind: 'ok', text: 'Position closed.' });
      await loadAccountAndOrders(selectedAccountId);
    } catch (err) {
      setOrderFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not close position.',
      });
    }
  };

  const handleCloseAllPositions = async () => {
    if (!openPositions.length || closingAll) return;
    setClosingAll(true);
    try {
      await Promise.allSettled(
        openPositions.map((p) => apiFetch(`/api/trading/positions/${p.id}`, { method: 'DELETE' }))
      );
      setOrderFeedback({ kind: 'ok', text: `Closed ${openPositions.length} position(s).` });
      await loadAccountAndOrders(selectedAccountId);
    } catch {
      setOrderFeedback({ kind: 'err', text: 'Some positions could not be closed.' });
    } finally {
      setClosingAll(false);
    }
  };

  const handleCancelPending = async (id: string) => {
    try {
      await apiFetch(`/api/trading/pending/${id}`, { method: 'DELETE' });
      setOrderFeedback({ kind: 'ok', text: 'Pending order cancelled.' });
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
      setOrderFeedback({ kind: 'ok', text: 'SL/TP updated.' });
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

  const selectSymbol = (sym: string) => {
    setActiveSymbol(sym);
    setSymbolSearchOpen(false);
    setMobileTab('chart');
  };

  const toggleSideTab = (tab: SideTab) => {
    setSideTab((prev) => (prev === tab ? null : tab));
  };

  const activeCatStyle = getCategoryStyle(activeQuote?.category || 'CRYPTO');
  const metrics = selectedAccount?.metrics;
  const floatingCents = metrics?.floatingCents ?? 0;
  const marginLevel = metrics?.marginLevel ?? null;
  const wonTrades = closedPositions.filter((c) => c.profitCents > 0).length;
  const winRate = closedPositions.length
    ? Math.round((wonTrades / closedPositions.length) * 100)
    : 0;

  // 24h range position for watchlist detail footer
  const rangePct = useMemo(() => {
    if (!activeQuote || activeQuote.high === null || activeQuote.low === null) return 50;
    const span = activeQuote.high - activeQuote.low;
    if (span <= 0) return 50;
    return Math.max(0, Math.min(100, ((activeQuote.bid - activeQuote.low) / span) * 100));
  }, [activeQuote]);

  // Shared Order Ticket JSX (rendered inside desktop right panel & mobile 'order' view)
  const renderOrderTicket = () => (
    <div className="p-3 space-y-3">
      {/* Symbol header + Order Type segmented control */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-7 h-7 rounded-full ${activeCatStyle.bg} text-white text-[10px] font-bold flex items-center justify-center shrink-0`}
          >
            {getSymbolBadgeLetters(activeSymbol)}
          </span>
          <div className="min-w-0">
            <div className="text-sm font-bold leading-tight truncate">{activeSymbol}</div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {activeQuote?.name || 'Market Instrument'}
            </div>
          </div>
        </div>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-[#1A1F2E] text-zinc-500 dark:text-zinc-400 shrink-0">
          Spr {activeQuote ? activeQuote.spread.toFixed(activeQuote.digits) : '—'}
        </span>
      </div>

      {/* Order Type tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-[#151924] border border-zinc-200/80 dark:border-white/[0.06]">
        {(['MARKET', 'LIMIT', 'STOP'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setOrderType(t)}
            className={`h-7 rounded-md text-xs font-semibold transition-all ${
              orderType === t
                ? 'bg-[#3B82F6] text-white shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            {t === 'MARKET' ? 'Market' : t === 'LIMIT' ? 'Limit' : 'Stop'}
          </button>
        ))}
      </div>

      {/* Buy Emerald / Sell Rose Split Toggle */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSide('SELL')}
          className={`h-14 px-3 rounded-lg border text-left transition-all flex flex-col justify-center ${
            side === 'SELL'
              ? 'bg-[#F43F5E] border-[#F43F5E] text-white shadow-md shadow-[#F43F5E]/25'
              : 'bg-zinc-50 dark:bg-[#151924] border-zinc-200 dark:border-white/[0.08] hover:border-[#F43F5E]/60'
          }`}
        >
          <span
            className={`text-[10px] font-bold uppercase tracking-wider ${
              side === 'SELL' ? 'text-white/90' : 'text-[#F43F5E]'
            }`}
          >
            Sell
          </span>
          <span className="text-base font-mono font-bold tabular-nums leading-tight mt-0.5">
            {activeQuote ? activeQuote.bid.toFixed(activeQuote.digits) : '—'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSide('BUY')}
          className={`h-14 px-3 rounded-lg border text-left transition-all flex flex-col justify-center ${
            side === 'BUY'
              ? 'bg-[#10B981] border-[#10B981] text-white shadow-md shadow-[#10B981]/25'
              : 'bg-zinc-50 dark:bg-[#151924] border-zinc-200 dark:border-white/[0.08] hover:border-[#10B981]/60'
          }`}
        >
          <span
            className={`text-[10px] font-bold uppercase tracking-wider ${
              side === 'BUY' ? 'text-white/90' : 'text-[#10B981]'
            }`}
          >
            Buy
          </span>
          <span className="text-base font-mono font-bold tabular-nums leading-tight mt-0.5">
            {activeQuote ? activeQuote.ask.toFixed(activeQuote.digits) : '—'}
          </span>
        </button>
      </div>

      {/* Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void executeOrder(side, orderType);
        }}
        className="space-y-3"
      >
        {/* Volume + Presets */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-zinc-500 dark:text-zinc-400">Volume (Lots)</span>
            <span className="font-mono text-zinc-500 dark:text-zinc-400">
              {(parsedVol * estContractSize).toLocaleString()} units
            </span>
          </div>
          <div className="flex items-center h-9 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-[#151924] overflow-hidden focus-within:border-[#3B82F6]">
            <button
              type="button"
              onClick={() => stepVolume(-0.01)}
              className="w-9 h-full flex items-center justify-center text-zinc-500 hover:bg-zinc-200/70 dark:hover:bg-white/[0.08] hover:text-zinc-900 dark:hover:text-white"
              aria-label="Decrease volume"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={volume}
              onChange={(e) => setVolume(e.target.value)}
              className="flex-1 min-w-0 h-full bg-transparent text-center font-mono text-sm font-bold tabular-nums outline-none"
            />
            <button
              type="button"
              onClick={() => stepVolume(0.01)}
              className="w-9 h-full flex items-center justify-center text-zinc-500 hover:bg-zinc-200/70 dark:hover:bg-white/[0.08] hover:text-zinc-900 dark:hover:text-white"
              aria-label="Increase volume"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {LOT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setVolume(preset)}
                className={`h-6 rounded text-[11px] font-mono font-semibold transition-colors ${
                  volume === preset
                    ? 'bg-[#3B82F6] text-white'
                    : 'bg-zinc-100 dark:bg-[#151924] text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-white/[0.1]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Trigger Price for Limit / Stop */}
        {orderType !== 'MARKET' && (
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {orderType === 'LIMIT' ? 'Limit Price' : 'Stop Trigger Price'}
            </label>
            <input
              type="number"
              step="any"
              required
              value={triggerPrice}
              onChange={(e) => setTriggerPrice(e.target.value)}
              placeholder={activeQuote ? activeQuote.mid.toFixed(activeQuote.digits) : '0.00'}
              className="w-full h-9 px-3 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-[#151924] text-sm font-mono tabular-nums outline-none focus:border-[#3B82F6]"
            />
          </div>
        )}

        {/* Stop Loss & Take Profit */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[#F43F5E]">Stop Loss</label>
            <input
              type="number"
              step="any"
              value={stopLoss}
              onChange={(e) => setStopLoss(e.target.value)}
              placeholder="Optional"
              className="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-[#151924] text-xs font-mono tabular-nums outline-none focus:border-[#F43F5E]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[#10B981]">Take Profit</label>
            <input
              type="number"
              step="any"
              value={takeProfit}
              onChange={(e) => setTakeProfit(e.target.value)}
              placeholder="Optional"
              className="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-[#151924] text-xs font-mono tabular-nums outline-none focus:border-[#10B981]"
            />
          </div>
        </div>

        {/* Live Pre-Trade Margin & Risk/Reward Summary */}
        <div className="p-2.5 rounded-lg bg-zinc-50 dark:bg-[#151924] border border-zinc-200/70 dark:border-white/[0.06] space-y-1.5 text-[11px] tabular-nums">
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">Est. Margin</span>
            <span className="font-mono font-semibold">{formatUsdCents(estMarginCents)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">Commission (per side)</span>
            <span className="font-mono font-medium">{formatUsdCents(estCommissionCents)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">Leverage</span>
            <span className="font-mono font-semibold text-[#3B82F6]">
              1:{selectedAccount?.leverage ?? 500}
            </span>
          </div>
          <div className="flex items-center justify-between pt-1 border-t border-zinc-200/70 dark:border-white/[0.06]">
            <span className="text-zinc-500 dark:text-zinc-400">Risk / Reward</span>
            {riskReward ? (
              <span className="font-mono font-semibold text-[#10B981]">
                1 : {riskReward.ratio}
              </span>
            ) : (
              <span className="text-zinc-400">Set SL &amp; TP</span>
            )}
          </div>
          {riskReward && (
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-[#F43F5E]">
                Risk -{formatUsdCents(riskReward.riskCents)}
              </span>
              <span className="text-[#10B981]">
                Reward +{formatUsdCents(riskReward.rewardCents)}
              </span>
            </div>
          )}
        </div>

        {/* Full-Width Execute Button */}
        <button
          type="submit"
          disabled={submitting || authRequired}
          className={`w-full h-11 rounded-lg text-sm font-bold text-white transition-all active:scale-[0.99] disabled:opacity-45 shadow-md ${
            side === 'BUY'
              ? 'bg-gradient-to-r from-[#10B981] to-[#2BD391] hover:brightness-105 shadow-[#10B981]/25'
              : 'bg-gradient-to-r from-[#F43F5E] to-[#E11D48] hover:brightness-105 shadow-[#F43F5E]/25'
          }`}
        >
          {authRequired
            ? 'Sign in to trade'
            : submitting
            ? 'Executing…'
            : `${side} ${parsedVol.toFixed(2)} ${activeSymbol} @ ${
                estPrice && activeQuote ? estPrice.toFixed(activeQuote.digits) : 'MKT'
              }`}
        </button>
      </form>
    </div>
  );

  // Shared Watchlist JSX
  const renderWatchlist = () => (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-2.5 border-b border-zinc-200 dark:border-white/[0.07] space-y-2 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter symbols..."
            className="w-full h-8 pl-8 pr-3 rounded-md bg-zinc-100 dark:bg-[#151924] border border-transparent focus:border-[#3B82F6] text-xs outline-none"
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {WATCHLIST_CATS.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 transition-colors ${
                  active
                    ? 'bg-[#3B82F6] text-white'
                    : 'bg-zinc-100 dark:bg-[#151924] text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {cat === 'ALL' ? 'All' : cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Column Headers */}
      <div className="grid grid-cols-[minmax(0,1fr)_68px_68px_52px] gap-1 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 border-b border-zinc-200 dark:border-white/[0.07] shrink-0">
        <span>Symbol</span>
        <span className="text-right">Bid</span>
        <span className="text-right">Ask</span>
        <span className="text-right">Chg%</span>
      </div>

      {/* Rows */}
      <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-white/[0.04]">
        {filteredQuotes.map((q) => {
          const selected = q.symbol === activeSymbol;
          const catStyle = getCategoryStyle(q.category);
          const up = q.changePct >= 0;
          return (
            <button
              key={q.symbol}
              type="button"
              onClick={() => selectSymbol(q.symbol)}
              className={`w-full grid grid-cols-[minmax(0,1fr)_68px_68px_52px] gap-1 items-center px-2.5 py-2 text-left transition-colors ${
                selected
                  ? 'bg-[#3B82F6]/12 dark:bg-[#3B82F6]/20'
                  : 'hover:bg-zinc-100/80 dark:hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className={`w-2 h-2 rounded-full shrink-0 ${catStyle.dot}`} />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate leading-tight">{q.symbol}</div>
                  <div className="text-[10px] text-zinc-400 truncate leading-tight">
                    Spr {q.spread.toFixed(q.digits)}
                  </div>
                </div>
              </div>
              <span className="text-right font-mono text-[11px] font-semibold tabular-nums text-[#F43F5E]">
                {q.bid.toFixed(q.digits)}
              </span>
              <span className="text-right font-mono text-[11px] font-semibold tabular-nums text-[#10B981]">
                {q.ask.toFixed(q.digits)}
              </span>
              <span
                className={`text-right font-mono text-[10px] font-bold tabular-nums ${
                  up ? 'text-[#10B981]' : 'text-[#F43F5E]'
                }`}
              >
                {up ? '+' : ''}
                {q.changePct.toFixed(2)}%
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Instrument Detail Footer (MyFundedDesk .det style) */}
      {activeQuote && (
        <div className="p-3 border-t border-zinc-200 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-[#111520] shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-5 h-5 rounded-full ${activeCatStyle.bg} text-white text-[9px] font-bold flex items-center justify-center shrink-0`}
              >
                {getSymbolBadgeLetters(activeQuote.symbol)}
              </span>
              <span className="text-xs font-bold truncate">{activeQuote.name}</span>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-zinc-500">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  activeQuote.marketOpen ? 'bg-[#10B981]' : 'bg-zinc-400'
                }`}
              />
              {activeQuote.marketOpen ? 'Live' : 'Closed'}
            </span>
          </div>
          <div className="flex items-baseline justify-between mt-1.5">
            <span className="text-lg font-mono font-bold tabular-nums">
              {activeQuote.bid.toFixed(activeQuote.digits)}
            </span>
            <span
              className={`text-xs font-mono font-semibold tabular-nums ${
                activeQuote.changePct >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
              }`}
            >
              {activeQuote.changePct >= 0 ? '+' : ''}
              {activeQuote.changePct.toFixed(2)}%
            </span>
          </div>
          {activeQuote.high !== null && activeQuote.low !== null && (
            <div className="mt-2">
              <div className="flex justify-between text-[10px] font-mono text-zinc-500 tabular-nums">
                <span>L {activeQuote.low.toFixed(activeQuote.digits)}</span>
                <span>24h Range</span>
                <span>H {activeQuote.high.toFixed(activeQuote.digits)}</span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] mt-1 relative overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#F43F5E] via-[#F59E0B] to-[#10B981]"
                  style={{ width: `${rangePct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  // Depth / Order Book Panel JSX
  const renderDepthPanel = () => (
    <div className="p-3 space-y-3">
      {activeQuote ? (
        <>
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="p-2 rounded-lg bg-zinc-50 dark:bg-[#151924] border border-zinc-200/70 dark:border-white/[0.06]">
              <div className="text-[10px] text-zinc-500">Day High</div>
              <div className="text-xs font-mono font-bold text-[#10B981] tabular-nums mt-0.5">
                {activeQuote.high !== null ? activeQuote.high.toFixed(activeQuote.digits) : '—'}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-zinc-50 dark:bg-[#151924] border border-zinc-200/70 dark:border-white/[0.06]">
              <div className="text-[10px] text-zinc-500">Spread</div>
              <div className="text-xs font-mono font-bold text-[#F59E0B] tabular-nums mt-0.5">
                {activeQuote.spread.toFixed(activeQuote.digits)}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-zinc-50 dark:bg-[#151924] border border-zinc-200/70 dark:border-white/[0.06]">
              <div className="text-[10px] text-zinc-500">Day Low</div>
              <div className="text-xs font-mono font-bold text-[#F43F5E] tabular-nums mt-0.5">
                {activeQuote.low !== null ? activeQuote.low.toFixed(activeQuote.digits) : '—'}
              </div>
            </div>
          </div>

          {/* Bid/Ask Liquidity Imbalance Bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-[10px] font-semibold">
              <span className="text-[#10B981]">Bids {depthLevels.bidShare}%</span>
              <span className="text-[#F43F5E]">Asks {100 - depthLevels.bidShare}%</span>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden flex bg-[#F43F5E]/30">
              <div
                className="bg-[#10B981] transition-all duration-300"
                style={{ width: `${depthLevels.bidShare}%` }}
              />
              <div
                className="bg-[#F43F5E] transition-all duration-300"
                style={{ width: `${100 - depthLevels.bidShare}%` }}
              />
            </div>
          </div>

          {/* Ladder */}
          <div className="space-y-0.5 font-mono text-[11px] tabular-nums">
            <div className="flex justify-between text-[10px] text-zinc-400 uppercase pb-1">
              <span>Price ({activeSymbol})</span>
              <span>Size (Lots)</span>
            </div>
            {depthLevels.asks.map((lvl, idx) => (
              <div
                key={`ask-${idx}`}
                className="relative flex items-center justify-between px-2 py-1 rounded overflow-hidden"
              >
                <div
                  className="absolute inset-y-0 right-0 bg-[#F43F5E]/15 dark:bg-[#F43F5E]/20 transition-all duration-300"
                  style={{ width: `${lvl.pct}%` }}
                />
                <span className="relative font-semibold text-[#F43F5E]">{lvl.price}</span>
                <span className="relative text-zinc-600 dark:text-zinc-300">{lvl.size}</span>
              </div>
            ))}

            {/* Mid Spread Divider */}
            <div className="my-1.5 py-1.5 px-2 rounded-md bg-zinc-100 dark:bg-[#151924] flex items-center justify-between border border-zinc-200/80 dark:border-white/[0.06]">
              <span className="text-xs font-bold">
                {activeQuote.mid.toFixed(activeQuote.digits)}
              </span>
              <span className="text-[10px] text-zinc-500">
                Mid · {activeQuote.category}
              </span>
            </div>

            {depthLevels.bids.map((lvl, idx) => (
              <div
                key={`bid-${idx}`}
                className="relative flex items-center justify-between px-2 py-1 rounded overflow-hidden"
              >
                <div
                  className="absolute inset-y-0 right-0 bg-[#10B981]/15 dark:bg-[#10B981]/20 transition-all duration-300"
                  style={{ width: `${lvl.pct}%` }}
                />
                <span className="relative font-semibold text-[#10B981]">{lvl.price}</span>
                <span className="relative text-zinc-600 dark:text-zinc-300">{lvl.size}</span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="py-10 text-center text-xs text-zinc-500">Connecting to live quotes…</div>
      )}
    </div>
  );

  // Account Rules & Risk Panel JSX
  const renderAccountRules = () => {
    const spec = ACCOUNT_TYPES[accountType] || ACCOUNT_TYPES.STANDARD;
    const clampedMarginPct =
      marginLevel === null ? 100 : Math.max(4, Math.min(100, (marginLevel / 400) * 100));

    return (
      <div className="p-3 space-y-4">
        {selectedAccount ? (
          <>
            <div className="p-3 rounded-lg bg-zinc-50 dark:bg-[#151924] border border-zinc-200/70 dark:border-white/[0.06] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">#{selectedAccount.number}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    selectedAccount.mode === 'REAL'
                      ? 'bg-[#10B981]/15 text-[#10B981]'
                      : 'bg-[#F59E0B]/15 text-[#F59E0B]'
                  }`}
                >
                  {selectedAccount.mode} · {spec.name}
                </span>
              </div>
              <div className="text-lg font-mono font-bold tabular-nums">
                {formatUsdCents(metrics?.equityCents ?? selectedAccount.balanceCents, {
                  hide: hideBalance,
                })}
              </div>
              <div className="text-[11px] text-zinc-500">Live Account Equity</div>
            </div>

            {/* Margin Health Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Margin Level Health</span>
                <span className={`font-mono font-bold ${getMarginLevelTone(marginLevel)}`}>
                  {marginLevel !== null ? `${marginLevel.toFixed(0)}%` : '∞ Safe'}
                </span>
              </div>
              <div className="h-2 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${getMarginBarColor(
                    marginLevel
                  )}`}
                  style={{ width: `${clampedMarginPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-zinc-500">
                <span>Stop-Out: 0%</span>
                <span>Margin Call: 60%</span>
                <span>Healthy: 200%+</span>
              </div>
            </div>

            {/* Account Parameters */}
            <div className="space-y-1.5 text-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Trading Conditions
              </div>
              <div className="p-2.5 rounded-lg bg-zinc-50 dark:bg-[#151924] border border-zinc-200/70 dark:border-white/[0.06] space-y-1.5 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-zinc-500">Max Leverage</span>
                  <span className="font-mono font-semibold">1:{selectedAccount.leverage}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Stop-Out Level</span>
                  <span className="font-mono font-semibold text-[#F43F5E]">0%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Commission / Lot</span>
                  <span className="font-mono font-semibold">
                    {formatUsdCents(spec.commissionPerLotCents)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Used Margin</span>
                  <span className="font-mono font-semibold">
                    {formatUsdCents(metrics?.usedMarginCents ?? 0, { hide: hideBalance })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Free Margin</span>
                  <span className="font-mono font-semibold text-[#10B981]">
                    {formatUsdCents(metrics?.freeMarginCents ?? selectedAccount.balanceCents, {
                      hide: hideBalance,
                    })}
                  </span>
                </div>
              </div>
            </div>

            {/* Open Exposure Breakdown */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Open Exposure ({exposureBySymbol.length})
              </div>
              {exposureBySymbol.length === 0 ? (
                <div className="p-3 rounded-lg bg-zinc-50 dark:bg-[#151924] text-xs text-zinc-500 text-center">
                  No active market exposure.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {exposureBySymbol.map((ex) => (
                    <div
                      key={ex.symbol}
                      className="p-2 rounded-lg bg-zinc-50 dark:bg-[#151924] border border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold">{ex.symbol}</div>
                        <div className="text-[10px] font-mono text-zinc-500">
                          {ex.buyLots > 0 && (
                            <span className="text-[#10B981] mr-2">B {ex.buyLots.toFixed(2)}</span>
                          )}
                          {ex.sellLots > 0 && (
                            <span className="text-[#F43F5E]">S {ex.sellLots.toFixed(2)}</span>
                          )}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div
                          className={`font-semibold ${
                            ex.pnlCents >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
                          }`}
                        >
                          {formatUsdCents(ex.pnlCents, { sign: true })}
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          Mgn {formatUsdCents(ex.marginCents)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="py-8 text-center space-y-2">
            <p className="text-xs text-zinc-500">Sign in to view live margin rules and exposure.</p>
            <Link href="/login?next=/webtrading">
              <Button size="sm">Sign in</Button>
            </Link>
          </div>
        )}
      </div>
    );
  };

  // Shared Blotter Body (Desktop bottom panel + Mobile Positions tab)
  const renderBlotterContent = () => (
    <div className="flex-1 min-h-0 overflow-auto">
      {blotterTab === 'OPEN' && (
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-white dark:bg-[#0D1017]">
            <tr className="border-b border-zinc-200 dark:border-white/[0.07] text-[10px] uppercase tracking-wider text-zinc-400">
              <th className="py-2 px-3 font-semibold">Ticket</th>
              <th className="py-2 px-2 font-semibold">Symbol</th>
              <th className="py-2 px-2 font-semibold">Side</th>
              <th className="py-2 px-2 font-semibold text-right">Lots</th>
              <th className="py-2 px-2 font-semibold text-right">Entry</th>
              <th className="py-2 px-2 font-semibold text-right">Current</th>
              <th className="py-2 px-2 font-semibold text-right">SL / TP</th>
              <th className="py-2 px-2 font-semibold text-right">Floating P&amp;L</th>
              <th className="py-2 px-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.05]">
            {openPositions.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-zinc-500">
                  No open positions on this account.
                </td>
              </tr>
            ) : (
              openPositions.map((p) => (
                <tr
                  key={p.id}
                  className="hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <td className="py-2 px-3 font-mono text-zinc-500 whitespace-nowrap">
                    #{p.ticket}
                  </td>
                  <td className="py-2 px-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => selectSymbol(p.symbol)}
                      className="font-bold hover:text-[#3B82F6] transition-colors"
                    >
                      {p.symbol}
                    </button>
                  </td>
                  <td className="py-2 px-2 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                        p.side === 'BUY'
                          ? 'bg-[#10B981]/15 text-[#10B981]'
                          : 'bg-[#F43F5E]/15 text-[#F43F5E]'
                      }`}
                    >
                      {p.side}
                    </span>
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                    {p.volume.toFixed(2)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                    {p.openPrice.toFixed(p.digits)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                    {p.currentPrice !== null ? p.currentPrice.toFixed(p.digits) : '—'}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-[11px] text-zinc-500 whitespace-nowrap">
                    {p.stopLoss ? p.stopLoss.toFixed(p.digits) : '—'} /{' '}
                    {p.takeProfit ? p.takeProfit.toFixed(p.digits) : '—'}
                  </td>
                  <td
                    className={`py-2 px-2 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                      p.profitCents >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
                    }`}
                  >
                    {formatUsdCents(p.profitCents, { sign: true })}
                  </td>
                  <td className="py-2 px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPos(p);
                          setEditSl(p.stopLoss ? String(p.stopLoss) : '');
                          setEditTp(p.takeProfit ? String(p.takeProfit) : '');
                        }}
                        className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-white/[0.1] text-zinc-500"
                        title="Modify SL/TP"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleClosePosition(p.id)}
                        className="px-2.5 py-0.5 rounded bg-[#F43F5E]/12 text-[#F43F5E] hover:bg-[#F43F5E] hover:text-white text-[11px] font-bold transition-colors"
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
          <thead className="sticky top-0 z-10 bg-white dark:bg-[#0D1017]">
            <tr className="border-b border-zinc-200 dark:border-white/[0.07] text-[10px] uppercase tracking-wider text-zinc-400">
              <th className="py-2 px-3 font-semibold">Ticket</th>
              <th className="py-2 px-2 font-semibold">Symbol</th>
              <th className="py-2 px-2 font-semibold">Type</th>
              <th className="py-2 px-2 font-semibold text-right">Lots</th>
              <th className="py-2 px-2 font-semibold text-right">Trigger</th>
              <th className="py-2 px-2 font-semibold text-right">SL / TP</th>
              <th className="py-2 px-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.05]">
            {pendingOrders.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-zinc-500">
                  No pending limit or stop orders.
                </td>
              </tr>
            ) : (
              pendingOrders.map((o) => (
                <tr key={o.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                  <td className="py-2 px-3 font-mono text-zinc-500">#{o.ticket}</td>
                  <td className="py-2 px-2 font-bold">{o.symbol}</td>
                  <td className="py-2 px-2">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                        o.side === 'BUY'
                          ? 'bg-[#10B981]/15 text-[#10B981]'
                          : 'bg-[#F43F5E]/15 text-[#F43F5E]'
                      }`}
                    >
                      {o.side} {o.orderType}
                    </span>
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">
                    {o.volume.toFixed(2)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">{o.price}</td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-[11px] text-zinc-500">
                    {o.stopLoss ?? '—'} / {o.takeProfit ?? '—'}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleCancelPending(o.id)}
                      className="px-2.5 py-0.5 rounded bg-[#F43F5E]/12 text-[#F43F5E] hover:bg-[#F43F5E] hover:text-white text-[11px] font-bold transition-colors"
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
          <thead className="sticky top-0 z-10 bg-white dark:bg-[#0D1017]">
            <tr className="border-b border-zinc-200 dark:border-white/[0.07] text-[10px] uppercase tracking-wider text-zinc-400">
              <th className="py-2 px-3 font-semibold">Ticket</th>
              <th className="py-2 px-2 font-semibold">Symbol</th>
              <th className="py-2 px-2 font-semibold">Side</th>
              <th className="py-2 px-2 font-semibold text-right">Lots</th>
              <th className="py-2 px-2 font-semibold text-right">Open → Close</th>
              <th className="py-2 px-2 font-semibold text-right">Reason</th>
              <th className="py-2 px-3 font-semibold text-right">Realized P&amp;L</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.05]">
            {closedPositions.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-zinc-500">
                  No closed trades yet.
                </td>
              </tr>
            ) : (
              closedPositions.slice(0, 40).map((c) => (
                <tr key={c.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                  <td className="py-2 px-3 font-mono text-zinc-500">#{c.ticket}</td>
                  <td className="py-2 px-2 font-bold">{c.symbol}</td>
                  <td className="py-2 px-2">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                        c.side === 'BUY'
                          ? 'bg-[#10B981]/15 text-[#10B981]'
                          : 'bg-[#F43F5E]/15 text-[#F43F5E]'
                      }`}
                    >
                      {c.side}
                    </span>
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">
                    {c.volume.toFixed(2)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-zinc-500">
                    {c.openPrice} → {c.closePrice ?? '—'}
                  </td>
                  <td className="py-2 px-2 text-right text-[10px] font-semibold uppercase text-zinc-400">
                    {c.closeReason || 'MANUAL'}
                  </td>
                  <td
                    className={`py-2 px-3 text-right font-mono font-bold tabular-nums ${
                      c.profitCents >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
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

      {blotterTab === 'SUMMARY' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 divide-x divide-y divide-zinc-200 dark:divide-white/[0.06] border-b border-zinc-200 dark:border-white/[0.06]">
          {[
            {
              label: 'Balance',
              value: selectedAccount
                ? formatUsdCents(selectedAccount.balanceCents, { hide: hideBalance })
                : '—',
              cls: '',
            },
            {
              label: 'Equity',
              value: selectedAccount
                ? formatUsdCents(metrics?.equityCents ?? selectedAccount.balanceCents, {
                    hide: hideBalance,
                  })
                : '—',
              cls: '',
            },
            {
              label: 'Used Margin',
              value: formatUsdCents(metrics?.usedMarginCents ?? 0, { hide: hideBalance }),
              cls: '',
            },
            {
              label: 'Free Margin',
              value: selectedAccount
                ? formatUsdCents(metrics?.freeMarginCents ?? selectedAccount.balanceCents, {
                    hide: hideBalance,
                  })
                : '—',
              cls: 'text-[#10B981]',
            },
            {
              label: 'Margin Level',
              value: marginLevel !== null ? `${marginLevel.toFixed(1)}%` : '∞',
              cls: getMarginLevelTone(marginLevel),
            },
            {
              label: 'Floating P&L',
              value: formatUsdCents(floatingCents, { sign: true, hide: hideBalance }),
              cls: floatingCents >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]',
            },
            {
              label: 'Account Type',
              value: ACCOUNT_TYPES[accountType].name,
              cls: 'text-[#3B82F6]',
            },
            {
              label: 'Mode',
              value: selectedAccount?.mode || '—',
              cls: selectedAccount?.mode === 'REAL' ? 'text-[#10B981]' : 'text-[#F59E0B]',
            },
            {
              label: 'Leverage',
              value: `1:${selectedAccount?.leverage ?? 500}`,
              cls: '',
            },
            {
              label: 'Open Positions',
              value: String(openPositions.length),
              cls: '',
            },
            {
              label: 'Closed Trades',
              value: String(closedPositions.length),
              cls: '',
            },
            {
              label: 'Win Rate',
              value: `${winRate}%`,
              cls: winRate >= 50 ? 'text-[#10B981]' : 'text-[#F59E0B]',
            },
          ].map((item) => (
            <div key={item.label} className="p-3">
              <div className="text-[10px] uppercase tracking-wider text-zinc-400">{item.label}</div>
              <div className={`text-sm font-mono font-bold tabular-nums mt-1 ${item.cls}`}>
                {item.value}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 flex flex-col bg-zinc-200 dark:bg-[#1A1D24] text-zinc-900 dark:text-[#E6E8EE] gap-1 overflow-hidden select-none">
      {/* ===== Compact 44px Top Terminal Header ===== */}
      <header className="h-11 shrink-0 bg-white dark:bg-[#0D1017] px-2 flex items-center justify-between gap-1.5 border-b border-zinc-200/80 dark:border-white/[0.06] z-30 min-w-0">
        {/* Left: Brand + Admin + Active Symbol */}
        <div className="flex items-center gap-1.5 min-w-0">
          <Link
            href="/pa/trading/accounts"
            className="h-8 px-1.5 rounded-md hover:bg-zinc-100 dark:hover:bg-white/[0.07] flex items-center gap-2 shrink-0 transition-colors"
            title="Back to Personal Area"
          >
            <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#10B981] via-[#2BD391] to-[#06B6D4] text-[#041510] font-black text-xs flex items-center justify-center shadow-sm">
              AT
            </span>
            <span className="hidden xl:inline text-sm font-bold tracking-tight">
              Apex<span className="text-[#10B981]">Trade</span>
            </span>
          </Link>

          {user?.role === 'ADMIN' && (
            <Link
              href="/admin"
              className="hidden md:inline-flex items-center gap-1 h-7 px-2 rounded-md bg-[#8B5CF6]/15 text-[#8B5CF6] hover:bg-[#8B5CF6]/25 text-[11px] font-bold shrink-0 transition-colors"
              title="Admin Console"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Admin</span>
            </Link>
          )}

          <span className="hidden sm:block w-px h-5 bg-zinc-200 dark:bg-white/[0.1] shrink-0" />

          {/* Active Symbol Search Trigger */}
          <button
            type="button"
            onClick={() => {
              setModalSearchQuery('');
              setSymbolSearchOpen(true);
            }}
            className="h-8 px-2 rounded-md hover:bg-zinc-100 dark:hover:bg-white/[0.07] flex items-center gap-2 min-w-0 transition-colors"
            title="Search & switch symbol"
          >
            <span
              className={`w-6 h-6 rounded-full ${activeCatStyle.bg} text-white text-[10px] font-bold flex items-center justify-center shrink-0`}
            >
              {getSymbolBadgeLetters(activeSymbol)}
            </span>
            <span className="text-xs sm:text-sm font-bold tracking-tight truncate">
              {activeSymbol}
            </span>
            {activeQuote && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono tabular-nums">
                <span className="font-semibold">
                  {activeQuote.bid.toFixed(activeQuote.digits)}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    activeQuote.changePct >= 0
                      ? 'bg-[#10B981]/15 text-[#10B981]'
                      : 'bg-[#F43F5E]/15 text-[#F43F5E]'
                  }`}
                >
                  {activeQuote.changePct >= 0 ? '+' : ''}
                  {activeQuote.changePct.toFixed(2)}%
                </span>
              </span>
            )}
            <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          </button>
        </div>

        {/* Center: Scalper 1-Click Mode Toggle + Live Quick-Trade Pill */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
          {/* Scalper 1-Click Toggle Pill */}
          <button
            type="button"
            onClick={() => setOneClick((v) => !v)}
            className={`h-8 px-2.5 rounded-md flex items-center gap-2 text-xs font-semibold transition-colors ${
              oneClick
                ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                : 'hover:bg-zinc-100 dark:hover:bg-white/[0.07] text-zinc-600 dark:text-zinc-300'
            }`}
            title="1-Click Scalper Execution"
          >
            <Zap className={`w-3.5 h-3.5 ${oneClick ? 'text-[#F59E0B] fill-[#F59E0B]' : ''}`} />
            <span className="hidden xl:inline">1-Click</span>
            <span
              className={`w-7 h-4 rounded-full relative transition-colors ${
                oneClick ? 'bg-[#10B981]' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform ${
                  oneClick ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          {/* Live Quick-Trade Pill: [SELL bid] | spread | [BUY ask] */}
          {activeQuote && (
            <div className="inline-flex items-stretch h-8 rounded-md overflow-hidden shadow-sm border border-zinc-200/80 dark:border-white/[0.08]">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleQuickTradeClick('SELL')}
                className="px-2.5 bg-[#F43F5E] hover:bg-[#E11D48] text-white flex flex-col justify-center leading-none transition-colors disabled:opacity-50"
                title={oneClick ? `1-Click SELL ${volume} lots` : 'Open Sell Ticket'}
              >
                <span className="text-[9px] font-bold uppercase opacity-90">Sell</span>
                <span className="text-[11px] font-mono font-bold tabular-nums mt-0.5">
                  {activeQuote.bid.toFixed(activeQuote.digits)}
                </span>
              </button>
              <div className="px-1.5 bg-zinc-100 dark:bg-[#151924] text-zinc-500 dark:text-zinc-400 text-[10px] font-mono font-semibold flex items-center tabular-nums">
                {activeQuote.spread.toFixed(activeQuote.digits)}
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleQuickTradeClick('BUY')}
                className="px-2.5 bg-[#10B981] hover:bg-[#059669] text-white flex flex-col justify-center leading-none transition-colors disabled:opacity-50"
                title={oneClick ? `1-Click BUY ${volume} lots` : 'Open Buy Ticket'}
              >
                <span className="text-[9px] font-bold uppercase opacity-90">Buy</span>
                <span className="text-[11px] font-mono font-bold tabular-nums mt-0.5">
                  {activeQuote.ask.toFixed(activeQuote.digits)}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Right: Account Switcher + Theme + Fullscreen + PA / Mobile Menu */}
        <div className="flex items-center gap-1 shrink-0">
          {authRequired ? (
            <Link
              href="/login?next=/webtrading"
              className="h-8 px-3 rounded-md bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold inline-flex items-center"
            >
              Sign in
            </Link>
          ) : (
            <div className="relative" ref={accountDropdownRef}>
              <button
                type="button"
                onClick={() => setAccountMenuOpen((o) => !o)}
                className="h-8 px-2 rounded-md bg-zinc-100 dark:bg-[#151924] hover:bg-zinc-200/80 dark:hover:bg-white/[0.1] border border-zinc-200/80 dark:border-white/[0.08] flex items-center gap-1.5 text-xs transition-colors"
              >
                {selectedAccount && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                      selectedAccount.mode === 'REAL'
                        ? 'bg-[#10B981]/20 text-[#10B981]'
                        : 'bg-[#F59E0B]/20 text-[#F59E0B]'
                    }`}
                  >
                    {selectedAccount.mode}
                  </span>
                )}
                <span className="hidden sm:inline font-mono font-semibold text-zinc-500 dark:text-zinc-400">
                  #{selectedAccount?.number ?? '—'}
                </span>
                <span className="font-mono font-bold tabular-nums">
                  {selectedAccount
                    ? formatUsdCents(metrics?.equityCents ?? selectedAccount.balanceCents, {
                        hide: hideBalance,
                      })
                    : 'Loading…'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-72 rounded-xl bg-white dark:bg-[#131722] border border-zinc-200 dark:border-white/[0.1] shadow-xl p-1.5 z-50">
                  <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-zinc-100 dark:border-white/[0.06] mb-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Trading Accounts
                    </span>
                    <button
                      type="button"
                      onClick={() => setHideBalance((h) => !h)}
                      className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                    >
                      {hideBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {hideBalance ? 'Show' : 'Hide'}
                    </button>
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-0.5">
                    {accounts.map((acc) => {
                      const active = acc.id === selectedAccountId;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => {
                            setSelectedAccountId(acc.id);
                            setAccountMenuOpen(false);
                          }}
                          className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between transition-colors ${
                            active
                              ? 'bg-[#3B82F6]/15 text-[#3B82F6]'
                              : 'hover:bg-zinc-100 dark:hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                  acc.mode === 'REAL'
                                    ? 'bg-[#10B981]/20 text-[#10B981]'
                                    : 'bg-[#F59E0B]/20 text-[#F59E0B]'
                                }`}
                              >
                                {acc.mode}
                              </span>
                              <span className="text-xs font-mono font-bold">#{acc.number}</span>
                              <span className="text-[11px] text-zinc-500 truncate">
                                {ACCOUNT_TYPES[acc.type].name}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 ml-2">
                            <span className="text-xs font-mono font-bold tabular-nums text-zinc-900 dark:text-white">
                              {formatUsdCents(acc.metrics?.equityCents ?? acc.balanceCents, {
                                hide: hideBalance,
                              })}
                            </span>
                            {active && <Check className="w-3.5 h-3.5 text-[#3B82F6]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-1.5 mt-1 border-t border-zinc-100 dark:border-white/[0.06] flex gap-1.5">
                    <Link
                      href="/pa/payments/deposit"
                      className="flex-1 h-8 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Deposit
                    </Link>
                    <Link
                      href="/pa/trading/accounts"
                      className="flex-1 h-8 rounded-lg bg-zinc-100 dark:bg-white/[0.08] text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5" />
                      Personal Area
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="hidden sm:flex w-8 h-8 rounded-md hover:bg-zinc-100 dark:hover:bg-white/[0.07] items-center justify-center text-zinc-600 dark:text-zinc-300"
            title="Toggle Light / Dark Theme"
            aria-label="Toggle theme"
          >
            {resolvedTheme === 'dark' ? <Sun className="w-4 h-4 text-[#F59E0B]" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="hidden lg:flex w-8 h-8 rounded-md hover:bg-zinc-100 dark:hover:bg-white/[0.07] items-center justify-center text-zinc-600 dark:text-zinc-300"
            title="Toggle Fullscreen"
            aria-label="Toggle fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <Link
            href="/pa/trading/accounts"
            className="hidden lg:inline-flex items-center gap-1 h-8 px-2.5 rounded-md bg-zinc-100 dark:bg-[#151924] hover:bg-zinc-200 dark:hover:bg-white/[0.1] text-xs font-semibold"
          >
            <LayoutDashboard className="w-3.5 h-3.5 text-[#10B981]" />
            <span>PA</span>
          </Link>

          {/* Mobile Menu Trigger */}
          <div className="relative lg:hidden" ref={mobileMenuRef}>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="w-8 h-8 rounded-md hover:bg-zinc-100 dark:hover:bg-white/[0.07] flex items-center justify-center"
              aria-label="Menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            {mobileMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-56 rounded-xl bg-white dark:bg-[#131722] border border-zinc-200 dark:border-white/[0.1] shadow-xl p-1.5 z-50 space-y-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setOneClick((v) => !v);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/[0.06] flex items-center justify-between"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <Zap className="w-3.5 h-3.5 text-[#F59E0B]" />
                    1-Click Scalper
                  </span>
                  <span className={`font-bold ${oneClick ? 'text-[#10B981]' : 'text-zinc-400'}`}>
                    {oneClick ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleTheme();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/[0.06] flex items-center gap-2 font-medium"
                >
                  {resolvedTheme === 'dark' ? (
                    <Sun className="w-3.5 h-3.5 text-[#F59E0B]" />
                  ) : (
                    <Moon className="w-3.5 h-3.5" />
                  )}
                  {resolvedTheme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                </button>
                <Link
                  href="/pa/payments/deposit"
                  className="w-full px-2.5 py-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/[0.06] flex items-center gap-2 font-semibold text-[#10B981]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Deposit Funds
                </Link>
                <Link
                  href="/pa/trading/accounts"
                  className="w-full px-2.5 py-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/[0.06] flex items-center gap-2 font-medium"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 text-[#3B82F6]" />
                  Personal Area
                </Link>
                {user?.role === 'ADMIN' && (
                  <Link
                    href="/admin"
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/[0.06] flex items-center gap-2 font-semibold text-[#8B5CF6]"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Admin Console
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ===== Main Workspace Area (Chart + Collapsible Right Panel + 46px Right Icon Rail) ===== */}
      <div className="flex-1 min-h-0 flex gap-1 overflow-hidden">
        {/* Center Column: Chart + Bottom Account Manager (on desktop) */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-1 overflow-hidden">
          {/* Full-Bleed Chart Pane */}
          <main
            className={`${
              mobileTab === 'chart' ? 'flex' : 'hidden'
            } lg:flex flex-1 min-h-0 bg-white dark:bg-[#0D1017] relative overflow-hidden flex-col`}
          >
            <div className="relative flex-1 min-h-0 w-full">
              <TradingViewChart
                symbol={activeSymbol}
                interval="15"
                theme={resolvedTheme}
                accountType={accountType}
                onSymbolChange={setActiveSymbol}
              />
            </div>

            {/* Mobile Floating Quick-Trade Bar above Bottom Tabs */}
            {activeQuote && (
              <div className="lg:hidden absolute left-2 right-2 bottom-2 z-20 flex items-center gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickTradeClick('SELL')}
                  className="flex-1 h-11 rounded-lg bg-[#F43F5E] active:scale-[0.98] text-white shadow-lg shadow-[#F43F5E]/30 flex flex-col items-center justify-center leading-tight"
                >
                  <span className="text-[10px] font-bold uppercase opacity-90">
                    Sell {oneClick ? `(${volume})` : ''}
                  </span>
                  <span className="text-xs font-mono font-bold tabular-nums">
                    {activeQuote.bid.toFixed(activeQuote.digits)}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickTradeClick('BUY')}
                  className="flex-1 h-11 rounded-lg bg-[#10B981] active:scale-[0.98] text-white shadow-lg shadow-[#10B981]/30 flex flex-col items-center justify-center leading-tight"
                >
                  <span className="text-[10px] font-bold uppercase opacity-90">
                    Buy {oneClick ? `(${volume})` : ''}
                  </span>
                  <span className="text-xs font-mono font-bold tabular-nums">
                    {activeQuote.ask.toFixed(activeQuote.digits)}
                  </span>
                </button>
              </div>
            )}
          </main>

          {/* Mobile Full-Height Watchlist View */}
          <div
            className={`${
              mobileTab === 'watchlist' ? 'flex' : 'hidden'
            } lg:hidden flex-1 min-h-0 bg-white dark:bg-[#0D1017] flex-col overflow-hidden`}
          >
            {renderWatchlist()}
          </div>

          {/* Mobile Full-Height Order Ticket View */}
          <div
            className={`${
              mobileTab === 'order' ? 'flex' : 'hidden'
            } lg:hidden flex-1 min-h-0 bg-white dark:bg-[#0D1017] flex-col overflow-y-auto`}
          >
            {renderOrderTicket()}
          </div>

          {/* Bottom Account Manager Panel (Desktop collapsible + Mobile 'positions' full-height) */}
          <section
            className={`${
              mobileTab === 'positions' ? 'flex flex-1 min-h-0' : 'hidden'
            } lg:flex lg:flex-none flex-col bg-white dark:bg-[#0D1017] overflow-hidden transition-all ${
              blotterOpen ? 'lg:h-[235px]' : 'lg:h-9'
            }`}
            aria-label="Account manager"
          >
            {/* Blotter Header Bar */}
            <div className="h-9 px-2 border-b border-zinc-200 dark:border-white/[0.07] flex items-center justify-between gap-2 shrink-0 overflow-x-auto no-scrollbar">
              {/* Tabs */}
              <div className="flex items-center gap-1 shrink-0">
                {(
                  [
                    { id: 'OPEN', label: 'Positions', count: openPositions.length },
                    { id: 'PENDING', label: 'Pending Orders', count: pendingOrders.length },
                    { id: 'HISTORY', label: 'History', count: closedPositions.length },
                    { id: 'SUMMARY', label: 'Account Summary', count: null },
                  ] as const
                ).map((t) => {
                  const active = blotterTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setBlotterTab(t.id);
                        if (!blotterOpen) setBlotterOpen(true);
                      }}
                      className={`h-7 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[#3B82F6]/15 text-[#3B82F6]'
                          : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      <span>{t.label}</span>
                      {t.count !== null && (
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                            active
                              ? 'bg-[#3B82F6] text-white'
                              : 'bg-zinc-200 dark:bg-white/[0.1] text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          {t.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Live Horizontal Metrics Bar (Desktop) */}
              <div className="hidden xl:flex items-center gap-3.5 text-[11px] font-mono tabular-nums ml-auto shrink-0">
                {selectedAccount && (
                  <>
                    <span className="text-zinc-500">
                      Bal:{' '}
                      <strong className="text-zinc-900 dark:text-white">
                        {formatUsdCents(selectedAccount.balanceCents, { hide: hideBalance })}
                      </strong>
                    </span>
                    <span className="text-zinc-500">
                      Eq:{' '}
                      <strong className="text-zinc-900 dark:text-white">
                        {formatUsdCents(metrics?.equityCents ?? selectedAccount.balanceCents, {
                          hide: hideBalance,
                        })}
                      </strong>
                    </span>
                    <span className="text-zinc-500">
                      Mgn:{' '}
                      <strong className="text-zinc-900 dark:text-white">
                        {formatUsdCents(metrics?.usedMarginCents ?? 0, { hide: hideBalance })}
                      </strong>
                    </span>
                    <span className="text-zinc-500">
                      Free:{' '}
                      <strong className="text-zinc-900 dark:text-white">
                        {formatUsdCents(metrics?.freeMarginCents ?? selectedAccount.balanceCents, {
                          hide: hideBalance,
                        })}
                      </strong>
                    </span>
                    <span className="text-zinc-500">
                      ML:{' '}
                      <strong className={getMarginLevelTone(marginLevel)}>
                        {marginLevel !== null ? `${marginLevel.toFixed(0)}%` : '∞'}
                      </strong>
                    </span>
                    <span className="text-zinc-500">
                      P&amp;L:{' '}
                      <strong className={floatingCents >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'}>
                        {formatUsdCents(floatingCents, { sign: true, hide: hideBalance })}
                      </strong>
                    </span>
                  </>
                )}
              </div>

              {/* Close All + Collapse/Expand */}
              <div className="flex items-center gap-1.5 shrink-0">
                {openPositions.length > 0 && (
                  <button
                    type="button"
                    disabled={closingAll}
                    onClick={handleCloseAllPositions}
                    className="h-6 px-2 rounded bg-[#F43F5E]/15 text-[#F43F5E] hover:bg-[#F43F5E] hover:text-white text-[11px] font-bold transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    {closingAll ? 'Closing…' : 'Close All'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setBlotterOpen((o) => !o)}
                  className="hidden lg:flex w-7 h-7 rounded hover:bg-zinc-100 dark:hover:bg-white/[0.08] items-center justify-center text-zinc-500"
                  title={blotterOpen ? 'Minimize Account Panel' : 'Expand Account Panel'}
                >
                  {blotterOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Mobile Metrics Strip inside Positions View */}
            {selectedAccount && (
              <div className="lg:hidden grid grid-cols-3 gap-2 px-3 py-2 bg-zinc-50 dark:bg-[#111520] border-b border-zinc-200 dark:border-white/[0.06] text-[11px] font-mono tabular-nums shrink-0">
                <div>
                  <div className="text-[10px] text-zinc-400">Equity</div>
                  <div className="font-bold">
                    {formatUsdCents(metrics?.equityCents ?? selectedAccount.balanceCents, {
                      hide: hideBalance,
                    })}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400">Free Margin</div>
                  <div className="font-bold">
                    {formatUsdCents(metrics?.freeMarginCents ?? selectedAccount.balanceCents, {
                      hide: hideBalance,
                    })}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-zinc-400">Floating P&amp;L</div>
                  <div
                    className={`font-bold ${
                      floatingCents >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
                    }`}
                  >
                    {formatUsdCents(floatingCents, { sign: true, hide: hideBalance })}
                  </div>
                </div>
              </div>
            )}

            {/* Blotter Body */}
            {(blotterOpen || mobileTab === 'positions') && renderBlotterContent()}
          </section>
        </div>

        {/* ===== Desktop Collapsible Right Side Panel (320px - 360px) ===== */}
        {sideTab && (
          <aside className="hidden lg:flex w-[330px] xl:w-[356px] shrink-0 bg-white dark:bg-[#0D1017] flex-col min-h-0 overflow-hidden">
            {/* Panel Header */}
            <div className="h-10 px-3 border-b border-zinc-200 dark:border-white/[0.07] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                {sideTab === 'watchlist' && (
                  <>
                    <List className="w-4 h-4 text-[#3B82F6]" />
                    <span>Watchlist</span>
                  </>
                )}
                {sideTab === 'order' && (
                  <>
                    <SlidersHorizontal className="w-4 h-4 text-[#10B981]" />
                    <span>Order Ticket</span>
                  </>
                )}
                {sideTab === 'depth' && (
                  <>
                    <BookOpen className="w-4 h-4 text-[#F59E0B]" />
                    <span>Market Depth (L2)</span>
                  </>
                )}
                {sideTab === 'rules' && (
                  <>
                    <ShieldCheck className="w-4 h-4 text-[#8B5CF6]" />
                    <span>Account Rules</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSideTab(null)}
                className="w-7 h-7 rounded hover:bg-zinc-100 dark:hover:bg-white/[0.08] flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                title="Collapse side panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Panel Body */}
            <div className="flex-1 min-h-0 overflow-y-auto">
              {sideTab === 'watchlist' && renderWatchlist()}
              {sideTab === 'order' && renderOrderTicket()}
              {sideTab === 'depth' && renderDepthPanel()}
              {sideTab === 'rules' && renderAccountRules()}
            </div>
          </aside>
        )}

        {/* ===== Desktop 46px Right Icon Rail (.side-strip) ===== */}
        <nav
          className="hidden lg:flex w-[46px] shrink-0 bg-white dark:bg-[#0D1017] flex-col items-center py-2 gap-1.5"
          aria-label="Terminal side panels"
        >
          {(
            [
              {
                id: 'watchlist' as const,
                label: 'Watchlist',
                icon: List,
                activeCls: 'bg-[#3B82F6]/15 text-[#3B82F6]',
                barCls: 'bg-[#3B82F6]',
              },
              {
                id: 'order' as const,
                label: 'Order Ticket',
                icon: SlidersHorizontal,
                activeCls: 'bg-[#10B981]/15 text-[#10B981]',
                barCls: 'bg-[#10B981]',
              },
              {
                id: 'depth' as const,
                label: 'Depth / Order Book',
                icon: BarChart3,
                activeCls: 'bg-[#F59E0B]/15 text-[#F59E0B]',
                barCls: 'bg-[#F59E0B]',
              },
              {
                id: 'rules' as const,
                label: 'Account Rules',
                icon: ShieldCheck,
                activeCls: 'bg-[#8B5CF6]/15 text-[#8B5CF6]',
                barCls: 'bg-[#8B5CF6]',
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = sideTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleSideTab(item.id)}
                title={item.label}
                className={`relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                  active
                    ? item.activeCls
                    : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.07] hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {active && (
                  <span
                    className={`absolute -right-[5px] top-1.5 bottom-1.5 w-[3px] rounded-l ${item.barCls}`}
                  />
                )}
                <Icon className="w-[18px] h-[18px]" />
              </button>
            );
          })}

          <div className="flex-1" />

          {/* Bottom Rail Button: Toggle Bottom Account Manager with Open Positions Badge */}
          <button
            type="button"
            onClick={() => setBlotterOpen((o) => !o)}
            title="Toggle Account Manager"
            className={`relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
              blotterOpen
                ? 'bg-[#10B981]/15 text-[#10B981]'
                : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.07]'
            }`}
          >
            <Briefcase className="w-[18px] h-[18px]" />
            {openPositions.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#10B981] text-white text-[9px] font-bold flex items-center justify-center">
                {openPositions.length}
              </span>
            )}
          </button>
        </nav>
      </div>

      {/* ===== Native Mobile Fixed 4-Tab Bar (< lg) ===== */}
      <nav
        className="lg:hidden shrink-0 h-14 bg-white dark:bg-[#0D1017] border-t border-zinc-200 dark:border-white/[0.08] grid grid-cols-4 pb-[env(safe-area-inset-bottom,0px)] z-30"
        aria-label="Mobile terminal navigation"
      >
        {(
          [
            { id: 'chart' as const, label: 'Chart', icon: CandlestickChart, badge: 0 },
            { id: 'watchlist' as const, label: 'Watchlist', icon: List, badge: 0 },
            { id: 'order' as const, label: 'Order', icon: SlidersHorizontal, badge: 0 },
            { id: 'positions' as const, label: 'Positions', icon: Briefcase, badge: openPositions.length },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mobileTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileTab(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                active ? 'text-[#10B981]' : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <span className="relative">
                <Icon className="w-5 h-5" />
                {tab.badge > 0 && (
                  <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#10B981] text-white text-[9px] font-bold flex items-center justify-center">
                    {tab.badge}
                  </span>
                )}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ===== Toast Notification for Order Execution / Actions ===== */}
      {orderFeedback && (
        <div
          role="status"
          className={`fixed top-14 right-3 z-50 max-w-xs px-3.5 py-2.5 rounded-lg shadow-xl border text-xs font-semibold flex items-center gap-2 ${
            orderFeedback.kind === 'ok'
              ? 'bg-[#10B981] border-[#2BD391] text-white'
              : 'bg-[#F43F5E] border-[#FB7185] text-white'
          }`}
        >
          {orderFeedback.kind === 'ok' ? (
            <TrendingUp className="w-4 h-4 shrink-0" />
          ) : (
            <TrendingDown className="w-4 h-4 shrink-0" />
          )}
          <span className="leading-snug">{orderFeedback.text}</span>
          <button
            type="button"
            onClick={() => setOrderFeedback(null)}
            className="ml-1 opacity-80 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ===== Fast Symbol Search Modal ===== */}
      <Modal
        open={symbolSearchOpen}
        onClose={() => setSymbolSearchOpen(false)}
        title="Symbol Search"
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={modalSearchQuery}
              onChange={(e) => setModalSearchQuery(e.target.value)}
              placeholder="Search BTCUSD, EURUSD, XAUUSD, US500..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.1] text-sm outline-none focus:border-[#3B82F6]"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {WATCHLIST_CATS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setModalSearchCat(cat)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 transition-colors ${
                  modalSearchCat === cat
                    ? 'bg-[#3B82F6] text-white'
                    : 'bg-zinc-100 dark:bg-white/[0.06] text-zinc-500'
                }`}
              >
                {cat === 'ALL' ? 'All' : cat}
              </button>
            ))}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100 dark:divide-white/[0.06]">
            {modalFilteredQuotes.map((q) => {
              const catStyle = getCategoryStyle(q.category);
              const up = q.changePct >= 0;
              return (
                <button
                  key={q.symbol}
                  type="button"
                  onClick={() => selectSymbol(q.symbol)}
                  className={`w-full py-2.5 px-2 rounded-lg flex items-center justify-between text-left transition-colors ${
                    q.symbol === activeSymbol
                      ? 'bg-[#3B82F6]/12'
                      : 'hover:bg-zinc-100 dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-full ${catStyle.bg} text-white text-[10px] font-bold flex items-center justify-center shrink-0`}
                    >
                      {getSymbolBadgeLetters(q.symbol)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <span>{q.symbol}</span>
                        <span className="text-[10px] font-medium text-zinc-400">{q.category}</span>
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">{q.name}</div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0 ml-2">
                    <div className="text-xs font-bold">{q.bid.toFixed(q.digits)}</div>
                    <div className={`text-[10px] font-bold ${up ? 'text-[#10B981]' : 'text-[#F43F5E]'}`}>
                      {up ? '+' : ''}
                      {q.changePct.toFixed(2)}%
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* ===== Modify SL/TP Modal ===== */}
      <Modal
        open={!!editingPos}
        onClose={() => setEditingPos(null)}
        title={editingPos ? `Modify #${editingPos.ticket} (${editingPos.symbol})` : 'Modify Position'}
      >
        <form onSubmit={handleSaveStops} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#F43F5E] mb-1">Stop Loss</label>
            <input
              type="number"
              step="any"
              value={editSl}
              onChange={(e) => setEditSl(e.target.value)}
              placeholder="Leave blank to remove"
              className="w-full h-10 px-3 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.1] text-sm font-mono outline-none focus:border-[#F43F5E]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#10B981] mb-1">Take Profit</label>
            <input
              type="number"
              step="any"
              value={editTp}
              onChange={(e) => setEditTp(e.target.value)}
              placeholder="Leave blank to remove"
              className="w-full h-10 px-3 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.1] text-sm font-mono outline-none focus:border-[#10B981]"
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
    <Suspense
      fallback={
        <div className="fixed inset-0 bg-zinc-100 dark:bg-[#0D1017] flex items-center justify-center">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-500">
            <Activity className="w-4 h-4 text-[#10B981] animate-pulse" />
            Loading ApexTrade Terminal…
          </div>
        </div>
      }
    >
      <WebTradingInner />
    </Suspense>
  );
}
