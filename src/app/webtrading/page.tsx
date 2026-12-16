'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Activity,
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
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Sun,
  TrendingDown,
  TrendingUp,
  Wallet,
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
  commissionCents?: number;
  closeReason: string | null;
  closedAt: string | null;
}

const DEFAULT_TABS = ['XAUUSD', 'BTCUSD', 'EURUSD'] as const;
const DEFAULT_FAVORITES = ['XAUUSD', 'BTCUSD', 'EURUSD', 'GBPUSD', 'ETHUSD', 'US500'] as const;
const POPULAR_SYMBOLS = new Set([
  'XAUUSD',
  'BTCUSD',
  'EURUSD',
  'GBPUSD',
  'USDJPY',
  'ETHUSD',
  'US500',
  'USTEC',
  'USOIL',
  'NVDA',
]);

const INSTRUMENT_CATEGORIES = [
  { id: 'FAVORITES', label: 'Favorites' },
  { id: 'POPULAR', label: 'Popular' },
  { id: 'FOREX', label: 'Forex' },
  { id: 'METALS', label: 'Metals' },
  { id: 'CRYPTO', label: 'Crypto' },
  { id: 'INDICES', label: 'Indices' },
  { id: 'STOCKS', label: 'Stocks' },
  { id: 'ENERGIES', label: 'Energies' },
] as const;

const MODAL_CATEGORIES = [
  { id: 'ALL', label: 'All' },
  { id: 'FAVORITES', label: 'Favorites' },
  { id: 'FOREX', label: 'Forex' },
  { id: 'METALS', label: 'Metals' },
  { id: 'CRYPTO', label: 'Crypto' },
  { id: 'INDICES', label: 'Indices' },
  { id: 'STOCKS', label: 'Stocks' },
  { id: 'ENERGIES', label: 'Energies' },
] as const;

const LOT_PRESETS = ['0.01', '0.05', '0.10', '0.50', '1.00'] as const;

const TABS_STORAGE_KEY = 'goltree-webtrading-tabs';
const FAVORITES_STORAGE_KEY = 'goltree-webtrading-favorites';

type InstrumentCatId = (typeof INSTRUMENT_CATEGORIES)[number]['id'];
type ModalCatId = (typeof MODAL_CATEGORIES)[number]['id'];
type PortfolioTab = 'OPEN' | 'PENDING' | 'CLOSED';
type MobileTab = 'instruments' | 'chart' | 'trade' | 'portfolio';

function getCategoryStyle(category: string): {
  bg: string;
  badgeBg: string;
  text: string;
  label: string;
} {
  switch (category.toUpperCase()) {
    case 'CRYPTO':
      return {
        bg: 'bg-[#8B78B5]',
        badgeBg: 'bg-[#8B78B5]/15 text-[#7B66A8] dark:text-[#B4A3DB]',
        text: 'text-[#8B78B5]',
        label: 'Crypto',
      };
    case 'FOREX':
      return {
        bg: 'bg-[#4E6E9A]',
        badgeBg: 'bg-[#4E6E9A]/15 text-[#425E85] dark:text-[#8AA6CF]',
        text: 'text-[#4E6E9A]',
        label: 'Forex',
      };
    case 'METALS':
      return {
        bg: 'bg-[#9A8050]',
        badgeBg: 'bg-[#9A8050]/18 text-[#856D41] dark:text-[#C2A773]',
        text: 'text-[#9A8050]',
        label: 'Metals',
      };
    case 'INDICES':
      return {
        bg: 'bg-[#4A7D8C]',
        badgeBg: 'bg-[#4A7D8C]/15 text-[#3E6B78] dark:text-[#86B5C2]',
        text: 'text-[#4A7D8C]',
        label: 'Indices',
      };
    case 'STOCKS':
      return {
        bg: 'bg-[#10B981]',
        badgeBg: 'bg-[#10B981]/15 text-[#059669] dark:text-[#2BD391]',
        text: 'text-[#10B981]',
        label: 'Stocks',
      };
    case 'ENERGIES':
      return {
        bg: 'bg-[#C9626A]',
        badgeBg: 'bg-[#C9626A]/15 text-[#B8545C] dark:text-[#DF828A]',
        text: 'text-[#C9626A]',
        label: 'Energies',
      };
    default:
      return {
        bg: 'bg-[#9A8050]',
        badgeBg: 'bg-[#9A8050]/15 text-[#9A8050] dark:text-[#C2A773]',
        text: 'text-[#9A8050]',
        label: 'Market',
      };
  }
}

function getSymbolBadgeLetters(symbol: string): string {
  return symbol.replace(/[^A-Z0-9]/gi, '').slice(0, 2).toUpperCase() || 'GT';
}

function getMarginLevelTone(level: number | null | undefined): string {
  if (level === null || level === undefined) return 'text-[#10B981]';
  if (level >= 200) return 'text-[#10B981]';
  if (level >= 100) return 'text-[#C2A773]';
  return 'text-[#C9626A]';
}

function getPriceStep(digits: number): number {
  if (digits >= 4) return 0.0001;
  if (digits === 3) return 0.001;
  if (digits === 2) return 0.1;
  return 1;
}

function formatSignedUsd(dollars: number): string {
  const abs = Math.abs(dollars).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${dollars >= 0 ? '+' : '-'}$${abs}`;
}

function WebTradingInner() {
  const searchParams = useSearchParams();
  const urlSymbol = searchParams.get('symbol')?.toUpperCase() || '';
  const initialAccountId = searchParams.get('accountId');
  const { resolvedTheme, toggleTheme } = useTheme();

  // Auth & Accounts
  const [user, setUser] = useState<PublicUser | null>(null);
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [accountsLoaded, setAccountsLoaded] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [authRequired, setAuthRequired] = useState(false);

  // Market Quotes & Multi-Symbol Tabs
  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [openTabs, setOpenTabs] = useState<string[]>([...DEFAULT_TABS]);
  const [activeSymbol, setActiveSymbol] = useState<string>(urlSymbol || DEFAULT_TABS[0]);
  const [favorites, setFavorites] = useState<string[]>([...DEFAULT_FAVORITES]);
  const [tabsHydrated, setTabsHydrated] = useState(false);

  // Instruments Panel Filters
  const [instrumentCat, setInstrumentCat] = useState<InstrumentCatId>('POPULAR');
  const [searchQuery, setSearchQuery] = useState('');

  // Orders & Positions
  const [openPositions, setOpenPositions] = useState<OpenPositionItem[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PendingOrderItem[]>([]);
  const [closedPositions, setClosedPositions] = useState<ClosedPositionItem[]>([]);

  // Workspace Layout
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [tabletDrawerOpen, setTabletDrawerOpen] = useState(false);
  const [portfolioOpen, setPortfolioOpen] = useState(true);
  const [portfolioTab, setPortfolioTab] = useState<PortfolioTab>('OPEN');
  const [mobileTab, setMobileTab] = useState<MobileTab>('chart');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Modals & Dropdowns
  const [symbolSearchOpen, setSymbolSearchOpen] = useState(false);
  const [modalSearchQuery, setModalSearchQuery] = useState('');
  const [modalSearchCat, setModalSearchCat] = useState<ModalCatId>('ALL');
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Trading Ticket State
  const [oneClick, setOneClick] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);
  const [orderMode, setOrderMode] = useState<'MARKET' | 'PENDING'>('MARKET');
  const [pendingKind, setPendingKind] = useState<'LIMIT' | 'STOP'>('LIMIT');
  const [side, setSide] = useState<Side>('BUY');
  const [volume, setVolume] = useState('0.10');
  const [triggerPrice, setTriggerPrice] = useState('');
  const [showTpSl, setShowTpSl] = useState(true);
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

  // Hydrate openTabs and favorites from localStorage
  useEffect(() => {
    try {
      const savedTabsRaw = localStorage.getItem(TABS_STORAGE_KEY);
      let nextTabs: string[] = [...DEFAULT_TABS];
      if (savedTabsRaw) {
        const parsed = JSON.parse(savedTabsRaw);
        if (Array.isArray(parsed)) {
          const cleaned = parsed
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().toUpperCase());
          if (cleaned.length > 0) nextTabs = Array.from(new Set(cleaned));
        }
      }
      if (urlSymbol && !nextTabs.includes(urlSymbol)) {
        nextTabs = [urlSymbol, ...nextTabs];
      }
      setOpenTabs(nextTabs);
      if (urlSymbol) {
        setActiveSymbol(urlSymbol);
      } else if (nextTabs[0]) {
        setActiveSymbol(nextTabs[0]);
      }

      const savedFavsRaw = localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (savedFavsRaw) {
        const parsedFavs = JSON.parse(savedFavsRaw);
        if (Array.isArray(parsedFavs)) {
          setFavorites(
            Array.from(
              new Set(
                parsedFavs
                  .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
                  .map((s) => s.trim().toUpperCase())
              )
            )
          );
        }
      }
    } catch {
      /* ignore corrupted localStorage */
    } finally {
      setTabsHydrated(true);
    }
  }, [urlSymbol]);

  useEffect(() => {
    if (!tabsHydrated) return;
    try {
      localStorage.setItem(TABS_STORAGE_KEY, JSON.stringify(openTabs));
    } catch {
      /* ignore storage quota errors */
    }
  }, [openTabs, tabsHydrated]);

  useEffect(() => {
    if (!tabsHydrated) return;
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      /* ignore storage quota errors */
    }
  }, [favorites, tabsHydrated]);

  const quoteMap = useMemo(() => {
    const map = new Map<string, QuoteItem>();
    for (const q of quotes) map.set(q.symbol, q);
    return map;
  }, [quotes]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) || null,
    [accounts, selectedAccountId]
  );

  const accountType: AccountType = selectedAccount?.type || 'STANDARD';

  const activeQuote = useMemo(
    () => quoteMap.get(activeSymbol) || quotes[0] || null,
    [quoteMap, activeSymbol, quotes]
  );

  const effectiveOrderType: 'MARKET' | 'LIMIT' | 'STOP' =
    orderMode === 'MARKET' ? 'MARKET' : pendingKind;

  const filteredInstruments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quotes.filter((item) => {
      if (q) {
        return (
          item.symbol.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      if (instrumentCat === 'FAVORITES') return favorites.includes(item.symbol);
      if (instrumentCat === 'POPULAR') return POPULAR_SYMBOLS.has(item.symbol);
      return item.category.toUpperCase() === instrumentCat;
    });
  }, [quotes, instrumentCat, searchQuery, favorites]);

  const modalFilteredQuotes = useMemo(() => {
    const q = modalSearchQuery.trim().toLowerCase();
    return quotes.filter((item) => {
      const catOk =
        modalSearchCat === 'ALL'
          ? true
          : modalSearchCat === 'FAVORITES'
            ? favorites.includes(item.symbol)
            : item.category.toUpperCase() === modalSearchCat;
      const qOk =
        !q ||
        item.symbol.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [quotes, modalSearchCat, modalSearchQuery, favorites]);

  // Pre-trade Calculations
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
    if (orderMode === 'PENDING' && Number(triggerPrice) > 0) return Number(triggerPrice);
    return side === 'BUY' ? activeQuote.ask : activeQuote.bid;
  }, [activeQuote, orderMode, triggerPrice, side]);

  const estNotionalUsd = useMemo(() => {
    if (!estPrice) return 0;
    return parsedVol * estContractSize * estPrice;
  }, [parsedVol, estContractSize, estPrice]);

  const estMarginCents = useMemo(() => {
    if (!selectedAccount || !estPrice) return 0;
    const lev = selectedAccount.leverage || 500;
    return Math.ceil(((parsedVol * estContractSize * estPrice) / lev) * 100);
  }, [selectedAccount, estPrice, parsedVol, estContractSize]);

  const estCommissionCents = useMemo(() => {
    const spec = ACCOUNT_TYPES[accountType] || ACCOUNT_TYPES.STANDARD;
    return Math.round(spec.commissionPerLotCents * parsedVol);
  }, [accountType, parsedVol]);

  // Projected TP / SL Dollar Readouts & Risk:Reward
  const tpSlProjections = useMemo(() => {
    if (!estPrice) {
      return { tpUsd: null as number | null, slUsd: null as number | null, rr: null as string | null };
    }
    const tpNum = Number(takeProfit);
    const slNum = Number(stopLoss);

    const tpUsd =
      takeProfit.trim() !== '' && Number.isFinite(tpNum) && tpNum > 0
        ? (side === 'BUY' ? tpNum - estPrice : estPrice - tpNum) * parsedVol * estContractSize
        : null;

    const slUsd =
      stopLoss.trim() !== '' && Number.isFinite(slNum) && slNum > 0
        ? (side === 'BUY' ? slNum - estPrice : estPrice - slNum) * parsedVol * estContractSize
        : null;

    let rr: string | null = null;
    if (tpUsd !== null && slUsd !== null && tpUsd > 0 && slUsd < 0) {
      rr = (tpUsd / Math.abs(slUsd)).toFixed(2);
    }

    return { tpUsd, slUsd, rr };
  }, [estPrice, takeProfit, stopLoss, side, parsedVol, estContractSize]);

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
        setAccountsLoaded(true);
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
        setAccountsLoaded(true);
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

  // Auto-dismiss feedback toast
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

  // Outside click handler for dropdowns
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

  const selectSymbol = useCallback((sym: string) => {
    const upper = sym.toUpperCase();
    setOpenTabs((prev) => (prev.includes(upper) ? prev : [...prev, upper]));
    setActiveSymbol(upper);
    setTriggerPrice('');
    setStopLoss('');
    setTakeProfit('');
    setSymbolSearchOpen(false);
    setTabletDrawerOpen(false);
    setMobileTab((prev) => (prev === 'instruments' ? 'chart' : prev));
  }, []);

  const closeTab = (sym: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenTabs((prev) => {
      if (prev.length <= 1) return prev;
      const idx = prev.indexOf(sym);
      const next = prev.filter((t) => t !== sym);
      if (activeSymbol === sym) {
        const fallback = next[Math.min(idx, next.length - 1)] || next[0];
        setActiveSymbol(fallback);
        setTriggerPrice('');
        setStopLoss('');
        setTakeProfit('');
      }
      return next;
    });
  };

  const toggleFavorite = (sym: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) =>
      prev.includes(sym) ? prev.filter((item) => item !== sym) : [...prev, sym]
    );
  };

  const executeOrder = async (execSide: Side, execType: 'MARKET' | 'LIMIT' | 'STOP' = effectiveOrderType) => {
    if (!selectedAccount) {
      setOrderFeedback({ kind: 'err', text: 'Sign in to place live or demo orders.' });
      return;
    }
    setSubmitting(true);
    setOrderFeedback(null);
    try {
      const vol = Number(volume);
      if (!Number.isFinite(vol) || vol <= 0) throw new Error('Enter a valid lot volume.');
      if (execType !== 'MARKET') {
        const p = Number(triggerPrice);
        if (!Number.isFinite(p) || p <= 0) throw new Error('Enter a valid pending open price.');
      }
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

  const handlePriceCardClick = (execSide: Side) => {
    setSide(execSide);
    if (oneClick) {
      void executeOrder(execSide, 'MARKET');
    }
  };

  const handleMobileFloatingTrade = (execSide: Side) => {
    setSide(execSide);
    if (oneClick) {
      void executeOrder(execSide, 'MARKET');
    } else {
      setOrderMode('MARKET');
      setMobileTab('trade');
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

  const stepPriceField = (
    current: string,
    setter: (val: string) => void,
    direction: 1 | -1,
    fallbackBase?: number
  ) => {
    const digits = activeQuote?.digits ?? 2;
    const step = getPriceStep(digits);
    const parsed = Number(current);
    const base =
      current.trim() !== '' && Number.isFinite(parsed) && parsed > 0
        ? parsed
        : fallbackBase || estPrice || 0;
    if (base <= 0) return;
    const next = Math.max(step, base + direction * step);
    setter(next.toFixed(digits));
  };

  const toggleInstrumentsSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1280) {
      setDesktopSidebarOpen((prev) => !prev);
    } else {
      setTabletDrawerOpen((prev) => !prev);
    }
  };

  const activeCatStyle = getCategoryStyle(activeQuote?.category || 'METALS');
  const metrics = selectedAccount?.metrics;
  const floatingCents = metrics?.floatingCents ?? 0;
  const marginLevel = metrics?.marginLevel ?? null;
  const freeMarginCents = metrics?.freeMarginCents ?? selectedAccount?.balanceCents ?? 0;
  const usedMarginCents = metrics?.usedMarginCents ?? 0;

  // ===== Left Instruments Panel Content (shared across Desktop sidebar, Tablet drawer & Mobile Instruments tab) =====
  const renderInstrumentsContent = (isDrawerOrMobile = false) => (
    <div className="flex flex-col h-full min-h-0 bg-[#FAF9F7] dark:bg-[#141418]">
      {/* Panel Header */}
      <div className="h-10 px-3 border-b border-stone-300/70 dark:border-white/[0.065] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <List className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773]" />
          <span className="text-xs font-bold uppercase tracking-wider text-stone-800 dark:text-[#F1F0EC]">
            Instruments
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-stone-200/80 dark:bg-white/[0.07] text-stone-500 dark:text-[#98968F]">
            {filteredInstruments.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            if (isDrawerOrMobile) {
              setTabletDrawerOpen(false);
              setMobileTab('chart');
            } else {
              setDesktopSidebarOpen(false);
            }
          }}
          className="w-7 h-7 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.07] flex items-center justify-center text-stone-500 dark:text-[#98968F]"
          title="Collapse instruments"
          aria-label="Collapse instruments"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Search + Category Pills */}
      <div className="p-2.5 border-b border-stone-300/70 dark:border-white/[0.065] space-y-2 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-stone-400 dark:text-[#98968F] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search symbol or name..."
            className="w-full h-9 pl-8 pr-8 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.07] focus:border-[#9A8050] dark:focus:border-[#C2A773] text-xs text-stone-900 dark:text-[#F1F0EC] placeholder:text-stone-400 dark:placeholder:text-[#706E68] outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-white"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
          {INSTRUMENT_CATEGORIES.map((cat) => {
            const active = instrumentCat === cat.id && !searchQuery.trim();
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setInstrumentCat(cat.id);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                    : 'bg-[#ECEAE4] dark:bg-[#0C0C0E] text-stone-600 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Column Headers */}
      <div className="grid grid-cols-[minmax(0,1fr)_64px_64px_24px] gap-1 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-[#7D7B74] border-b border-stone-200/80 dark:border-white/[0.06] shrink-0">
        <span>Instrument</span>
        <span className="text-right">Sell</span>
        <span className="text-right">Buy</span>
        <span />
      </div>

      {/* Rows */}
      <div className="flex-1 overflow-y-auto divide-y divide-stone-200/70 dark:divide-white/[0.04]">
        {filteredInstruments.length === 0 ? (
          <div className="py-10 px-4 text-center text-xs text-stone-500 dark:text-[#98968F]">
            {instrumentCat === 'FAVORITES'
              ? 'Star instruments to pin them to Favorites.'
              : 'No matching instruments found.'}
          </div>
        ) : (
          filteredInstruments.map((q) => {
            const selected = q.symbol === activeSymbol;
            const catStyle = getCategoryStyle(q.category);
            const up = q.changePct >= 0;
            const isFav = favorites.includes(q.symbol);
            return (
              <div
                key={q.symbol}
                role="button"
                tabIndex={0}
                onClick={() => selectSymbol(q.symbol)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectSymbol(q.symbol);
                  }
                }}
                className={`w-full grid grid-cols-[minmax(0,1fr)_64px_64px_24px] gap-1 items-center px-2.5 py-2.5 min-h-[46px] text-left cursor-pointer transition-colors ${
                  selected
                    ? 'bg-[#9A8050]/12 dark:bg-[#C2A773]/14 border-l-2 border-l-[#9A8050] dark:border-l-[#C2A773]'
                    : 'hover:bg-stone-200/50 dark:hover:bg-white/[0.035]'
                }`}
              >
                {/* Badge + Symbol + Description */}
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-full ${catStyle.bg} text-white text-[9px] font-bold flex items-center justify-center shrink-0`}
                  >
                    {getSymbolBadgeLetters(q.symbol)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-bold text-stone-900 dark:text-[#F1F0EC] truncate">
                        {q.symbol}
                      </span>
                      {up ? (
                        <TrendingUp className="w-3 h-3 text-[#10B981] shrink-0" />
                      ) : (
                        <TrendingDown className="w-3 h-3 text-[#C9626A] shrink-0" />
                      )}
                    </div>
                    <div className="text-[10px] text-stone-500 dark:text-[#8E8C85] truncate leading-tight">
                      {q.name}
                    </div>
                  </div>
                </div>

                {/* Sell Bid */}
                <span className="text-right font-mono text-[11px] font-semibold tabular-nums text-[#B8545C] dark:text-[#DF828A]">
                  {q.bid.toFixed(q.digits)}
                </span>

                {/* Buy Ask */}
                <span className="text-right font-mono text-[11px] font-semibold tabular-nums text-[#059669] dark:text-[#2BD391]">
                  {q.ask.toFixed(q.digits)}
                </span>

                {/* Favorite Star */}
                <button
                  type="button"
                  onClick={(e) => toggleFavorite(q.symbol, e)}
                  className="w-6 h-6 rounded flex items-center justify-center text-stone-400 hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                  title={isFav ? 'Remove from favorites' : 'Add to favorites'}
                  aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      isFav ? 'fill-[#9A8050] text-[#9A8050] dark:fill-[#C2A773] dark:text-[#C2A773]' : ''
                    }`}
                  />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  // ===== Right Exness Order Panel (shared between Desktop Right Pane & Mobile Trade Tab) =====
  const renderOrderPanel = () => (
    <div className="p-3 space-y-3 bg-[#FAF9F7] dark:bg-[#141418]">
      {/* Header: Active Symbol + Category Badge + Live Spread Pill */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-200/80 dark:border-white/[0.065]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-7 h-7 rounded-full ${activeCatStyle.bg} text-white text-[10px] font-bold flex items-center justify-center shrink-0`}
          >
            {getSymbolBadgeLetters(activeSymbol)}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-stone-900 dark:text-[#F1F0EC] truncate">
                {activeSymbol}
              </span>
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${activeCatStyle.badgeBg}`}>
                {activeCatStyle.label}
              </span>
            </div>
            <div className="text-[11px] text-stone-500 dark:text-[#8E8C85] truncate">
              {activeQuote?.name || 'Market Instrument'}
            </div>
          </div>
        </div>
        <span className="px-2 py-1 rounded-md bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.07] text-[10px] font-mono font-semibold text-stone-600 dark:text-[#C2A773] shrink-0 tabular-nums">
          Spr {activeQuote ? activeQuote.spread.toFixed(activeQuote.digits) : '—'}
        </span>
      </div>

      {/* Exness Split Sell / Buy Price Cards with Centered Spread Pill */}
      <div className="relative grid grid-cols-2 gap-1.5">
        {/* SELL Card */}
        <button
          type="button"
          disabled={submitting}
          onClick={() => handlePriceCardClick('SELL')}
          className={`min-h-[62px] px-3 py-2 rounded-xl border text-left transition-all flex flex-col justify-between active:scale-[0.99] disabled:opacity-50 ${
            side === 'SELL' || oneClick
              ? 'bg-[#C9626A] border-[#C9626A] text-white shadow-sm'
              : 'bg-[#ECEAE4] dark:bg-[#0C0C0E] border-stone-300/70 dark:border-white/[0.08] hover:border-[#C9626A]/70'
          }`}
          title={oneClick ? `1-Click Sell ${parsedVol.toFixed(2)} ${activeSymbol}` : 'Select Sell'}
        >
          <div className="flex items-center justify-between w-full">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                side === 'SELL' || oneClick ? 'text-white/90' : 'text-[#B8545C] dark:text-[#DF828A]'
              }`}
            >
              Sell
            </span>
            {oneClick && <Zap className="w-3 h-3 text-white/90 fill-white/80" />}
          </div>
          <span
            className={`text-base font-mono font-bold tabular-nums leading-tight ${
              side === 'SELL' || oneClick ? 'text-white' : 'text-stone-900 dark:text-[#F1F0EC]'
            }`}
          >
            {activeQuote ? activeQuote.bid.toFixed(activeQuote.digits) : '—'}
          </span>
        </button>

        {/* BUY Card */}
        <button
          type="button"
          disabled={submitting}
          onClick={() => handlePriceCardClick('BUY')}
          className={`min-h-[62px] px-3 py-2 rounded-xl border text-right transition-all flex flex-col justify-between items-end active:scale-[0.99] disabled:opacity-50 ${
            side === 'BUY' || oneClick
              ? 'bg-[#10B981] border-[#10B981] text-white shadow-sm'
              : 'bg-[#ECEAE4] dark:bg-[#0C0C0E] border-stone-300/70 dark:border-white/[0.08] hover:border-[#10B981]/70'
          }`}
          title={oneClick ? `1-Click Buy ${parsedVol.toFixed(2)} ${activeSymbol}` : 'Select Buy'}
        >
          <div className="flex items-center justify-between w-full">
            {oneClick ? <Zap className="w-3 h-3 text-white/90 fill-white/80" /> : <span />}
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                side === 'BUY' || oneClick ? 'text-white/90' : 'text-[#059669] dark:text-[#2BD391]'
              }`}
            >
              Buy
            </span>
          </div>
          <span
            className={`text-base font-mono font-bold tabular-nums leading-tight ${
              side === 'BUY' || oneClick ? 'text-white' : 'text-stone-900 dark:text-[#F1F0EC]'
            }`}
          >
            {activeQuote ? activeQuote.ask.toFixed(activeQuote.digits) : '—'}
          </span>
        </button>

        {/* Centered Spread Badge */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.12] text-[10px] font-mono font-bold text-stone-700 dark:text-[#C2A773] tabular-nums shadow-sm">
          {activeQuote ? activeQuote.spread.toFixed(activeQuote.digits) : '—'}
        </div>
      </div>

      {/* Order Mode Tabs: Market vs Pending */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.07]">
        {(['MARKET', 'PENDING'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setOrderMode(mode)}
            className={`h-8 rounded-md text-xs font-semibold transition-colors ${
              orderMode === mode
                ? 'bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                : 'text-stone-600 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
            }`}
          >
            {mode === 'MARKET' ? 'Market' : 'Pending'}
          </button>
        ))}
      </div>

      {/* Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void executeOrder(side, effectiveOrderType);
        }}
        className="space-y-3"
      >
        {/* Pending Limit / Stop Selector + Open Price Stepper */}
        {orderMode === 'PENDING' && (
          <div className="space-y-2 p-2.5 rounded-xl bg-[#ECEAE4]/70 dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.07]">
            <div className="grid grid-cols-2 gap-1">
              {(['LIMIT', 'STOP'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setPendingKind(kind)}
                  className={`h-7 rounded-md text-[11px] font-bold transition-colors ${
                    pendingKind === kind
                      ? 'bg-[#FAF9F7] dark:bg-[#1A1A20] text-stone-900 dark:text-[#C2A773] border border-stone-300/80 dark:border-white/[0.1]'
                      : 'text-stone-500 dark:text-[#8E8C85] hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {kind === 'LIMIT' ? 'Limit Order' : 'Stop Order'}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-stone-600 dark:text-[#98968F]">Open price</span>
                {activeQuote && (
                  <button
                    type="button"
                    onClick={() => setTriggerPrice(activeQuote.mid.toFixed(activeQuote.digits))}
                    className="text-[10px] font-semibold text-[#9A8050] dark:text-[#C2A773] hover:underline"
                  >
                    Use market
                  </button>
                )}
              </div>
              <div className="flex items-center h-9 rounded-lg border border-stone-300/80 dark:border-white/[0.1] bg-[#FAF9F7] dark:bg-[#141418] overflow-hidden focus-within:border-[#9A8050] dark:focus-within:border-[#C2A773]">
                <button
                  type="button"
                  onClick={() =>
                    stepPriceField(triggerPrice, setTriggerPrice, -1, activeQuote?.mid)
                  }
                  className="w-9 h-full flex items-center justify-center text-stone-500 hover:bg-stone-200/70 dark:hover:bg-white/[0.07]"
                  aria-label="Decrease open price"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  step="any"
                  required
                  value={triggerPrice}
                  onChange={(e) => setTriggerPrice(e.target.value)}
                  placeholder={activeQuote ? activeQuote.mid.toFixed(activeQuote.digits) : '0.00'}
                  className="flex-1 min-w-0 h-full bg-transparent text-center font-mono text-xs font-bold tabular-nums outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    stepPriceField(triggerPrice, setTriggerPrice, 1, activeQuote?.mid)
                  }
                  className="w-9 h-full flex items-center justify-center text-stone-500 hover:bg-stone-200/70 dark:hover:bg-white/[0.07]"
                  aria-label="Increase open price"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Volume (Lots) Control */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-stone-600 dark:text-[#98968F]">Volume (Lots)</span>
            <span className="font-mono text-stone-500 dark:text-[#8E8C85] tabular-nums">
              {(parsedVol * estContractSize).toLocaleString()} units
              {estNotionalUsd > 0 ? ` · $${Math.round(estNotionalUsd).toLocaleString()}` : ''}
            </span>
          </div>
          <div className="flex items-center h-10 rounded-lg border border-stone-300/80 dark:border-white/[0.1] bg-[#ECEAE4]/70 dark:bg-[#0C0C0E] overflow-hidden focus-within:border-[#9A8050] dark:focus-within:border-[#C2A773]">
            <button
              type="button"
              onClick={() => stepVolume(-0.01)}
              className="w-10 h-full flex items-center justify-center text-stone-600 dark:text-[#98968F] hover:bg-stone-300/60 dark:hover:bg-white/[0.07]"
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
              className="w-10 h-full flex items-center justify-center text-stone-600 dark:text-[#98968F] hover:bg-stone-300/60 dark:hover:bg-white/[0.07]"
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
                className={`h-7 rounded-md text-[11px] font-mono font-semibold transition-colors ${
                  volume === preset
                    ? 'bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                    : 'bg-[#ECEAE4] dark:bg-[#0C0C0E] text-stone-600 dark:text-[#98968F] hover:bg-stone-300/70 dark:hover:bg-white/[0.08]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Take Profit & Stop Loss Expandable Section */}
        <div className="rounded-xl border border-stone-300/70 dark:border-white/[0.07] bg-[#ECEAE4]/50 dark:bg-[#0C0C0E] overflow-hidden">
          <div className="px-2.5 py-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowTpSl((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-semibold text-stone-800 dark:text-[#F1F0EC]"
            >
              <span>Take Profit / Stop Loss</span>
              {showTpSl ? (
                <ChevronUp className="w-3.5 h-3.5 text-stone-400" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
              )}
            </button>
            {(stopLoss || takeProfit) && (
              <button
                type="button"
                onClick={() => {
                  setStopLoss('');
                  setTakeProfit('');
                }}
                className="text-[10px] font-semibold text-stone-500 hover:text-[#C9626A]"
              >
                Clear
              </button>
            )}
          </div>

          {showTpSl && (
            <div className="px-2.5 pb-2.5 pt-1 space-y-2.5 border-t border-stone-200/80 dark:border-white/[0.06]">
              {/* Take Profit */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label className="font-semibold text-[#059669] dark:text-[#2BD391]">
                    Take Profit
                  </label>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      tpSlProjections.tpUsd === null
                        ? 'text-stone-400'
                        : tpSlProjections.tpUsd >= 0
                          ? 'text-[#059669] dark:text-[#2BD391]'
                          : 'text-[#C9626A]'
                    }`}
                  >
                    {tpSlProjections.tpUsd !== null
                      ? formatSignedUsd(tpSlProjections.tpUsd)
                      : 'Optional'}
                  </span>
                </div>
                <div className="flex items-center h-9 rounded-lg border border-stone-300/80 dark:border-white/[0.09] bg-[#FAF9F7] dark:bg-[#141418] overflow-hidden focus-within:border-[#10B981]">
                  <button
                    type="button"
                    onClick={() =>
                      stepPriceField(
                        takeProfit,
                        setTakeProfit,
                        -1,
                        estPrice
                          ? estPrice + (side === 'BUY' ? 1 : -1) * getPriceStep(activeQuote?.digits ?? 2) * 10
                          : undefined
                      )
                    }
                    className="w-8 h-full flex items-center justify-center text-stone-500 hover:bg-stone-200/70 dark:hover:bg-white/[0.07]"
                    aria-label="Decrease take profit"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <input
                    type="number"
                    step="any"
                    value={takeProfit}
                    onChange={(e) => setTakeProfit(e.target.value)}
                    placeholder="Price"
                    className="flex-1 min-w-0 h-full bg-transparent text-center font-mono text-xs font-semibold tabular-nums outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      stepPriceField(
                        takeProfit,
                        setTakeProfit,
                        1,
                        estPrice
                          ? estPrice + (side === 'BUY' ? 1 : -1) * getPriceStep(activeQuote?.digits ?? 2) * 10
                          : undefined
                      )
                    }
                    className="w-8 h-full flex items-center justify-center text-stone-500 hover:bg-stone-200/70 dark:hover:bg-white/[0.07]"
                    aria-label="Increase take profit"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Stop Loss */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label className="font-semibold text-[#B8545C] dark:text-[#DF828A]">
                    Stop Loss
                  </label>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      tpSlProjections.slUsd === null
                        ? 'text-stone-400'
                        : tpSlProjections.slUsd >= 0
                          ? 'text-[#059669] dark:text-[#2BD391]'
                          : 'text-[#C9626A]'
                    }`}
                  >
                    {tpSlProjections.slUsd !== null
                      ? formatSignedUsd(tpSlProjections.slUsd)
                      : 'Optional'}
                  </span>
                </div>
                <div className="flex items-center h-9 rounded-lg border border-stone-300/80 dark:border-white/[0.09] bg-[#FAF9F7] dark:bg-[#141418] overflow-hidden focus-within:border-[#C9626A]">
                  <button
                    type="button"
                    onClick={() =>
                      stepPriceField(
                        stopLoss,
                        setStopLoss,
                        -1,
                        estPrice
                          ? estPrice + (side === 'BUY' ? -1 : 1) * getPriceStep(activeQuote?.digits ?? 2) * 10
                          : undefined
                      )
                    }
                    className="w-8 h-full flex items-center justify-center text-stone-500 hover:bg-stone-200/70 dark:hover:bg-white/[0.07]"
                    aria-label="Decrease stop loss"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <input
                    type="number"
                    step="any"
                    value={stopLoss}
                    onChange={(e) => setStopLoss(e.target.value)}
                    placeholder="Price"
                    className="flex-1 min-w-0 h-full bg-transparent text-center font-mono text-xs font-semibold tabular-nums outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      stepPriceField(
                        stopLoss,
                        setStopLoss,
                        1,
                        estPrice
                          ? estPrice + (side === 'BUY' ? -1 : 1) * getPriceStep(activeQuote?.digits ?? 2) * 10
                          : undefined
                      )
                    }
                    className="w-8 h-full flex items-center justify-center text-stone-500 hover:bg-stone-200/70 dark:hover:bg-white/[0.07]"
                    aria-label="Increase stop loss"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Risk:Reward Readout */}
              <div className="flex items-center justify-between pt-1 border-t border-stone-200/80 dark:border-white/[0.06] text-[11px]">
                <span className="text-stone-500 dark:text-[#98968F]">Risk : Reward</span>
                {tpSlProjections.rr ? (
                  <span className="font-mono font-bold text-[#9A8050] dark:text-[#C2A773]">
                    1 : {tpSlProjections.rr}
                  </span>
                ) : (
                  <span className="text-stone-400 dark:text-[#706E68]">Set valid SL &amp; TP</span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Order Summary */}
        <div className="p-2.5 rounded-xl bg-[#ECEAE4]/70 dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.06] space-y-1.5 text-[11px] tabular-nums">
          <div className="flex items-center justify-between">
            <span className="text-stone-500 dark:text-[#98968F]">Required Margin</span>
            <span className="font-mono font-semibold text-stone-900 dark:text-[#F1F0EC]">
              {formatUsdCents(estMarginCents)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-stone-500 dark:text-[#98968F]">Free Margin</span>
            <span className="font-mono font-semibold text-stone-900 dark:text-[#F1F0EC]">
              {selectedAccount ? formatUsdCents(freeMarginCents, { hide: hideBalance }) : '—'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-stone-500 dark:text-[#98968F]">Leverage</span>
            <span className="font-mono font-semibold text-[#9A8050] dark:text-[#C2A773]">
              1:{selectedAccount?.leverage ?? 500}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-stone-500 dark:text-[#98968F]">Commission</span>
            <span className="font-mono font-medium text-stone-700 dark:text-[#D5D2CA]">
              {formatUsdCents(estCommissionCents)}
            </span>
          </div>
        </div>

        {/* Full-Width Submit CTA */}
        <button
          type="submit"
          disabled={submitting || authRequired}
          className={`w-full min-h-[44px] h-11 px-3 rounded-xl text-xs sm:text-sm font-bold text-white transition-all active:scale-[0.99] disabled:opacity-45 shadow-md ${
            side === 'BUY'
              ? 'bg-gradient-to-r from-[#10B981] to-[#2BD391] hover:brightness-105 shadow-[#10B981]/20'
              : 'bg-gradient-to-r from-[#C9626A] to-[#B8545C] hover:brightness-105 shadow-[#C9626A]/20'
          }`}
        >
          {authRequired
            ? 'Sign in to trade'
            : submitting
              ? 'Executing…'
              : `${side === 'BUY' ? 'Buy' : 'Sell'} ${parsedVol.toFixed(2)} ${activeSymbol} @ ${
                  estPrice && activeQuote ? estPrice.toFixed(activeQuote.digits) : 'MKT'
                }`}
        </button>
      </form>
    </div>
  );

  // ===== Bottom Portfolio Panel Body =====
  const renderPortfolioContent = () => (
    <div className="flex-1 min-h-0 overflow-auto bg-[#FAF9F7] dark:bg-[#141418]">
      {portfolioTab === 'OPEN' && (
        <>
          {/* Mobile Cards (< sm) */}
          <div className="sm:hidden divide-y divide-stone-200/80 dark:divide-white/[0.06]">
            {openPositions.length === 0 ? (
              <div className="py-10 text-center text-xs text-stone-500 dark:text-[#98968F]">
                No open positions on this account.
              </div>
            ) : (
              openPositions.map((p) => {
                const cat = getCategoryStyle(quoteMap.get(p.symbol)?.category || 'METALS');
                return (
                  <div key={p.id} className="p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => selectSymbol(p.symbol)}
                        className="flex items-center gap-2 text-left"
                      >
                        <span
                          className={`w-6 h-6 rounded-full ${cat.bg} text-white text-[9px] font-bold flex items-center justify-center shrink-0`}
                        >
                          {getSymbolBadgeLetters(p.symbol)}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold">{p.symbol}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                p.side === 'BUY'
                                  ? 'bg-[#10B981]/15 text-[#059669] dark:text-[#2BD391]'
                                  : 'bg-[#C9626A]/15 text-[#B8545C] dark:text-[#DF828A]'
                              }`}
                            >
                              {p.side === 'BUY' ? 'Buy' : 'Sell'} {p.volume.toFixed(2)}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-stone-500 dark:text-[#8E8C85]">
                            {p.openPrice.toFixed(p.digits)} →{' '}
                            {p.currentPrice !== null ? p.currentPrice.toFixed(p.digits) : '—'}
                          </div>
                        </div>
                      </button>

                      <div className="text-right font-mono tabular-nums">
                        <div
                          className={`text-sm font-bold ${
                            p.profitCents >= 0
                              ? 'text-[#059669] dark:text-[#2BD391]'
                              : 'text-[#C9626A]'
                          }`}
                        >
                          {formatUsdCents(p.profitCents, { sign: true })}
                        </div>
                        <div className="text-[10px] text-stone-400">
                          Fee {formatUsdCents(p.commissionCents)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPos(p);
                          setEditSl(p.stopLoss ? String(p.stopLoss) : '');
                          setEditTp(p.takeProfit ? String(p.takeProfit) : '');
                        }}
                        className="h-9 px-2.5 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] text-[11px] font-mono text-stone-600 dark:text-[#98968F] inline-flex items-center gap-1.5"
                      >
                        <Pencil className="w-3 h-3 text-[#9A8050] dark:text-[#C2A773]" />
                        <span>
                          TP {p.takeProfit ? p.takeProfit.toFixed(p.digits) : '—'} · SL{' '}
                          {p.stopLoss ? p.stopLoss.toFixed(p.digits) : '—'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleClosePosition(p.id)}
                        className="h-9 px-4 rounded-lg bg-[#C9626A]/15 text-[#B8545C] dark:text-[#DF828A] hover:bg-[#C9626A] hover:text-white text-xs font-bold transition-colors"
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
                <th className="py-2 px-2 font-semibold">Type</th>
                <th className="py-2 px-2 font-semibold text-right">Volume</th>
                <th className="py-2 px-2 font-semibold text-right">Open price</th>
                <th className="py-2 px-2 font-semibold text-right">Current price</th>
                <th className="py-2 px-2 font-semibold text-right">TP / SL</th>
                <th className="py-2 px-2 font-semibold text-right">Commission</th>
                <th className="py-2 px-2 font-semibold text-right">P/L</th>
                <th className="py-2 px-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200/60 dark:divide-white/[0.045]">
              {openPositions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-stone-500 dark:text-[#98968F]">
                    No open positions on this account.
                  </td>
                </tr>
              ) : (
                openPositions.map((p) => {
                  const cat = getCategoryStyle(quoteMap.get(p.symbol)?.category || 'METALS');
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-stone-200/40 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-2 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => selectSymbol(p.symbol)}
                          className="inline-flex items-center gap-2 font-bold hover:text-[#9A8050] dark:hover:text-[#C2A773] transition-colors"
                        >
                          <span
                            className={`w-5 h-5 rounded-full ${cat.bg} text-white text-[8px] font-bold flex items-center justify-center shrink-0`}
                          >
                            {getSymbolBadgeLetters(p.symbol)}
                          </span>
                          <span>{p.symbol}</span>
                        </button>
                      </td>
                      <td className="py-2 px-2 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                            p.side === 'BUY'
                              ? 'bg-[#10B981]/15 text-[#059669] dark:text-[#2BD391]'
                              : 'bg-[#C9626A]/15 text-[#B8545C] dark:text-[#DF828A]'
                          }`}
                        >
                          {p.side === 'BUY' ? 'Buy' : 'Sell'}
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
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-[11px] whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPos(p);
                            setEditSl(p.stopLoss ? String(p.stopLoss) : '');
                            setEditTp(p.takeProfit ? String(p.takeProfit) : '');
                          }}
                          className="inline-flex items-center gap-1.5 text-stone-500 dark:text-[#98968F] hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                          title="Edit TP / SL"
                        >
                          <span>
                            {p.takeProfit ? p.takeProfit.toFixed(p.digits) : '—'} /{' '}
                            {p.stopLoss ? p.stopLoss.toFixed(p.digits) : '—'}
                          </span>
                          <Pencil className="w-3 h-3" />
                        </button>
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-stone-500 dark:text-[#98968F] whitespace-nowrap">
                        {formatUsdCents(p.commissionCents)}
                      </td>
                      <td
                        className={`py-2 px-2 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          p.profitCents >= 0
                            ? 'text-[#059669] dark:text-[#2BD391]'
                            : 'text-[#C9626A]'
                        }`}
                      >
                        {formatUsdCents(p.profitCents, { sign: true })}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleClosePosition(p.id)}
                          className="px-2.5 py-1 rounded-md bg-[#C9626A]/15 text-[#B8545C] dark:text-[#DF828A] hover:bg-[#C9626A] hover:text-white text-[11px] font-bold transition-colors"
                        >
                          Close
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </>
      )}

      {portfolioTab === 'PENDING' && (
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-[#FAF9F7] dark:bg-[#141418]">
            <tr className="border-b border-stone-200/80 dark:border-white/[0.07] text-[10px] uppercase tracking-wider text-stone-400 dark:text-[#7D7B74]">
              <th className="py-2 px-3 font-semibold">Symbol</th>
              <th className="py-2 px-2 font-semibold">Type</th>
              <th className="py-2 px-2 font-semibold text-right">Volume</th>
              <th className="py-2 px-2 font-semibold text-right">Open price</th>
              <th className="py-2 px-2 font-semibold text-right">Current price</th>
              <th className="py-2 px-2 font-semibold text-right">TP / SL</th>
              <th className="py-2 px-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200/60 dark:divide-white/[0.045]">
            {pendingOrders.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-stone-500 dark:text-[#98968F]">
                  No pending limit or stop orders.
                </td>
              </tr>
            ) : (
              pendingOrders.map((o) => {
                const liveQ = quoteMap.get(o.symbol);
                const cat = getCategoryStyle(liveQ?.category || 'METALS');
                const currentP = liveQ ? (o.side === 'BUY' ? liveQ.ask : liveQ.bid) : null;
                return (
                  <tr
                    key={o.id}
                    className="hover:bg-stone-200/40 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-2 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => selectSymbol(o.symbol)}
                        className="inline-flex items-center gap-2 font-bold hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                      >
                        <span
                          className={`w-5 h-5 rounded-full ${cat.bg} text-white text-[8px] font-bold flex items-center justify-center shrink-0`}
                        >
                          {getSymbolBadgeLetters(o.symbol)}
                        </span>
                        <span>{o.symbol}</span>
                      </button>
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                          o.side === 'BUY'
                            ? 'bg-[#10B981]/15 text-[#059669] dark:text-[#2BD391]'
                            : 'bg-[#C9626A]/15 text-[#B8545C] dark:text-[#DF828A]'
                        }`}
                      >
                        {o.side === 'BUY' ? 'Buy' : 'Sell'} {o.orderType === 'LIMIT' ? 'Limit' : 'Stop'}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{o.volume.toFixed(2)}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{o.price}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      {currentP !== null && liveQ ? currentP.toFixed(liveQ.digits) : '—'}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-[11px] text-stone-500">
                      {o.takeProfit ?? '—'} / {o.stopLoss ?? '—'}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleCancelPending(o.id)}
                        className="px-2.5 py-1 rounded-md bg-[#C9626A]/15 text-[#B8545C] dark:text-[#DF828A] hover:bg-[#C9626A] hover:text-white text-[11px] font-bold transition-colors"
                      >
                        Cancel
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      )}

      {portfolioTab === 'CLOSED' && (
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-[#FAF9F7] dark:bg-[#141418]">
            <tr className="border-b border-stone-200/80 dark:border-white/[0.07] text-[10px] uppercase tracking-wider text-stone-400 dark:text-[#7D7B74]">
              <th className="py-2 px-3 font-semibold">Symbol</th>
              <th className="py-2 px-2 font-semibold">Type</th>
              <th className="py-2 px-2 font-semibold text-right">Volume</th>
              <th className="py-2 px-2 font-semibold text-right">Open → Close</th>
              <th className="py-2 px-2 font-semibold text-right">Reason</th>
              <th className="py-2 px-3 font-semibold text-right">P/L</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200/60 dark:divide-white/[0.045]">
            {closedPositions.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-stone-500 dark:text-[#98968F]">
                  No closed positions yet.
                </td>
              </tr>
            ) : (
              closedPositions.slice(0, 50).map((c) => {
                const cat = getCategoryStyle(quoteMap.get(c.symbol)?.category || 'METALS');
                return (
                  <tr key={c.id} className="hover:bg-stone-200/40 dark:hover:bg-white/[0.03]">
                    <td className="py-2 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => selectSymbol(c.symbol)}
                        className="inline-flex items-center gap-2 font-bold hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                      >
                        <span
                          className={`w-5 h-5 rounded-full ${cat.bg} text-white text-[8px] font-bold flex items-center justify-center shrink-0`}
                        >
                          {getSymbolBadgeLetters(c.symbol)}
                        </span>
                        <span>{c.symbol}</span>
                      </button>
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                          c.side === 'BUY'
                            ? 'bg-[#10B981]/15 text-[#059669] dark:text-[#2BD391]'
                            : 'bg-[#C9626A]/15 text-[#B8545C] dark:text-[#DF828A]'
                        }`}
                      >
                        {c.side === 'BUY' ? 'Buy' : 'Sell'}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{c.volume.toFixed(2)}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-stone-500 dark:text-[#98968F] whitespace-nowrap">
                      {c.openPrice} → {c.closePrice ?? '—'}
                    </td>
                    <td className="py-2 px-2 text-right text-[10px] font-semibold uppercase text-stone-400">
                      {c.closeReason || 'MANUAL'}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        c.profitCents >= 0 ? 'text-[#059669] dark:text-[#2BD391]' : 'text-[#C9626A]'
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
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 flex flex-col bg-[#F2F1EE] dark:bg-[#0C0C0E] text-[#181715] dark:text-[#F1F0EC] overflow-hidden select-none">
      {/* ===== 1. EXNESS TOP BAR (48px Desktop / Compact Mobile) ===== */}
      <header className="h-12 shrink-0 bg-[#FAF9F7] dark:bg-[#141418] border-b border-stone-300/70 dark:border-white/[0.065] px-2 lg:px-3 flex items-center justify-between gap-2 z-30 min-w-0">
        {/* Left: Goltree Brand + Instruments Sidebar Toggle + Multi-Symbol Open Tabs Strip */}
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <Link
            href="/pa/trading/accounts"
            className="h-9 px-1.5 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.06] flex items-center gap-2 shrink-0 transition-colors"
            title="Goltree Personal Area"
          >
            <img src="/images/goltree-logo.png" alt="Goltree" className="h-6 w-6 object-contain" />
            <span className="text-sm font-bold tracking-tight">
              <span className="text-[#181715] dark:text-[#F1F0EC]">Gol</span>
              <span className="text-[#9A8050] dark:text-[#C2A773]">tree</span>
            </span>
          </Link>

          {/* Instruments Sidebar Toggle (Tablet/Desktop) */}
          <button
            type="button"
            onClick={toggleInstrumentsSidebar}
            className={`hidden md:flex w-8 h-8 rounded-lg items-center justify-center shrink-0 transition-colors ${
              desktopSidebarOpen || tabletDrawerOpen
                ? 'bg-[#9A8050]/15 text-[#9A8050] dark:bg-[#C2A773]/18 dark:text-[#C2A773]'
                : 'text-stone-500 dark:text-[#98968F] hover:bg-stone-200/70 dark:hover:bg-white/[0.06]'
            }`}
            title="Toggle Instruments Sidebar"
            aria-label="Toggle Instruments Sidebar"
          >
            {desktopSidebarOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </button>

          <span className="hidden lg:block w-px h-5 bg-stone-300/80 dark:bg-white/[0.08] shrink-0" />

          {/* Desktop / Tablet Multi-Symbol Open Tabs Strip */}
          <div className="hidden lg:flex items-center gap-1 min-w-0 flex-1 overflow-x-auto no-scrollbar">
            {openTabs.map((sym) => {
              const q = quoteMap.get(sym);
              const cat = getCategoryStyle(q?.category || 'METALS');
              const isActive = sym === activeSymbol;
              const up = (q?.changePct ?? 0) >= 0;
              return (
                <div
                  key={sym}
                  role="button"
                  tabIndex={0}
                  onClick={() => selectSymbol(sym)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectSymbol(sym);
                    }
                  }}
                  className={`group relative h-9 px-2.5 rounded-lg flex items-center gap-2 shrink-0 cursor-pointer transition-colors border ${
                    isActive
                      ? 'bg-[#ECEAE4] dark:bg-[#1A1A20] border-[#9A8050]/50 dark:border-[#C2A773]/45 text-stone-900 dark:text-[#F1F0EC]'
                      : 'bg-transparent border-transparent hover:bg-stone-200/60 dark:hover:bg-white/[0.05] text-stone-600 dark:text-[#98968F]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full ${cat.bg} text-white text-[8px] font-bold flex items-center justify-center shrink-0`}
                  >
                    {getSymbolBadgeLetters(sym)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold tracking-tight">{sym}</span>
                    {q && (
                      <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-mono tabular-nums opacity-85">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            up ? 'bg-[#10B981]' : 'bg-[#C9626A]'
                          }`}
                        />
                        {q.bid.toFixed(q.digits)}
                      </span>
                    )}
                  </div>
                  {openTabs.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => closeTab(sym, e)}
                      className="w-4 h-4 rounded-full flex items-center justify-center text-stone-400 hover:bg-stone-300/80 dark:hover:bg-white/[0.12] hover:text-stone-900 dark:hover:text-white opacity-75 group-hover:opacity-100"
                      title={`Close ${sym} tab`}
                      aria-label={`Close ${sym} tab`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setModalSearchQuery('');
                setSymbolSearchOpen(true);
              }}
              className="w-8 h-8 rounded-lg border border-dashed border-stone-300 dark:border-white/[0.14] hover:border-[#9A8050] dark:hover:border-[#C2A773] text-stone-500 dark:text-[#98968F] hover:text-[#9A8050] dark:hover:text-[#C2A773] flex items-center justify-center shrink-0 transition-colors"
              title="Open new symbol tab"
              aria-label="Add symbol tab"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile Active Symbol Picker (< lg) */}
          <button
            type="button"
            onClick={() => {
              setModalSearchQuery('');
              setSymbolSearchOpen(true);
            }}
            className="lg:hidden h-9 px-2 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.08] flex items-center gap-1.5 min-w-0"
          >
            <span
              className={`w-5 h-5 rounded-full ${activeCatStyle.bg} text-white text-[8px] font-bold flex items-center justify-center shrink-0`}
            >
              {getSymbolBadgeLetters(activeSymbol)}
            </span>
            <span className="text-xs font-bold truncate">{activeSymbol}</span>
            <ChevronDown className="w-3.5 h-3.5 text-stone-400 shrink-0" />
          </button>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* One-Click Trading Switch (Desktop/Tablet) */}
          <button
            type="button"
            role="switch"
            aria-checked={oneClick}
            onClick={() => setOneClick((v) => !v)}
            className={`hidden md:flex h-8 px-2.5 rounded-lg items-center gap-2 text-xs font-semibold border transition-colors ${
              oneClick
                ? 'bg-[#9A8050]/15 border-[#9A8050]/40 text-[#856D41] dark:bg-[#C2A773]/15 dark:border-[#C2A773]/40 dark:text-[#C2A773]'
                : 'bg-[#ECEAE4]/70 dark:bg-[#0C0C0E] border-stone-300/60 dark:border-white/[0.07] text-stone-600 dark:text-[#98968F]'
            }`}
            title="One-Click Trading"
          >
            <Zap className={`w-3.5 h-3.5 ${oneClick ? 'fill-current' : ''}`} />
            <span className="hidden xl:inline">One-Click</span>
            <span
              className={`w-7 h-4 rounded-full relative transition-colors ${
                oneClick ? 'bg-[#10B981]' : 'bg-stone-300 dark:bg-white/[0.15]'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform ${
                  oneClick ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          {/* Account Switcher Pill */}
          {authRequired ? (
            <Link
              href="/login?next=/webtrading"
              className="h-9 px-3 rounded-lg bg-[#9A8050] hover:bg-[#A88D5B] text-[#FAF9F6] text-xs font-bold inline-flex items-center"
            >
              Sign in
            </Link>
          ) : (
            <div className="relative" ref={accountDropdownRef}>
              <div className="h-9 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.08] flex items-center overflow-hidden">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((o) => !o)}
                  className="h-full px-2 sm:px-2.5 flex items-center gap-1.5 text-xs hover:bg-stone-300/40 dark:hover:bg-white/[0.05] transition-colors"
                >
                  {selectedAccount && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                        selectedAccount.mode === 'REAL'
                          ? 'bg-[#10B981]/18 text-[#059669] dark:text-[#2BD391]'
                          : 'bg-[#9A8050]/20 text-[#856D41] dark:text-[#C2A773]'
                      }`}
                    >
                      {selectedAccount.mode}
                    </span>
                  )}
                  <span className="hidden sm:inline font-mono text-[11px] font-semibold text-stone-500 dark:text-[#98968F]">
                    #{selectedAccount?.number ?? '—'}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-stone-900 dark:text-[#F1F0EC]">
                    {selectedAccount
                      ? formatUsdCents(metrics?.equityCents ?? selectedAccount.balanceCents, {
                          hide: hideBalance,
                        })
                      : accountsLoaded
                      ? 'No account'
                      : 'Loading…'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
                </button>
                <button
                  type="button"
                  onClick={() => setHideBalance((h) => !h)}
                  className="h-full px-2 border-l border-stone-300/70 dark:border-white/[0.08] text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-white flex items-center justify-center"
                  title={hideBalance ? 'Show balance' : 'Hide balance'}
                  aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
                >
                  {hideBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-80 max-w-[calc(100vw-16px)] rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.1] shadow-2xl p-2 z-50">
                  <div className="px-2 py-1.5 flex items-center justify-between border-b border-stone-200 dark:border-white/[0.06] mb-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                      Trading Accounts
                    </span>
                    <button
                      type="button"
                      onClick={() => setHideBalance((h) => !h)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 hover:text-stone-900 dark:hover:text-white"
                    >
                      {hideBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {hideBalance ? 'Show' : 'Hide'}
                    </button>
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-1">
                    {accountsLoaded && accounts.length === 0 ? (
                      <Link
                        href="/pa/new-account"
                        className="block w-full px-3 py-2.5 rounded-lg text-center text-xs font-semibold bg-[#9A8050] text-[#FAF9F6] hover:bg-[#A88D5B]"
                      >
                        + Open Demo or Real Account
                      </Link>
                    ) : null}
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
                              ? 'bg-[#9A8050]/15 dark:bg-[#C2A773]/16'
                              : 'hover:bg-stone-200/60 dark:hover:bg-white/[0.05]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                  acc.mode === 'REAL'
                                    ? 'bg-[#10B981]/18 text-[#059669] dark:text-[#2BD391]'
                                    : 'bg-[#9A8050]/20 text-[#856D41] dark:text-[#C2A773]'
                                }`}
                              >
                                {acc.mode}
                              </span>
                              <span className="text-xs font-mono font-bold">#{acc.number}</span>
                              <span className="text-[11px] text-stone-500 dark:text-[#98968F] truncate">
                                {ACCOUNT_TYPES[acc.type].name}
                              </span>
                            </div>
                            <div className="text-[10px] font-mono text-stone-400 mt-0.5">
                              Bal: {formatUsdCents(acc.balanceCents, { hide: hideBalance })} · 1:{acc.leverage}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 ml-2">
                            <span className="text-xs font-mono font-bold tabular-nums">
                              {formatUsdCents(acc.metrics?.equityCents ?? acc.balanceCents, {
                                hide: hideBalance,
                              })}
                            </span>
                            {active && <Check className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-2 mt-1.5 border-t border-stone-200 dark:border-white/[0.06] flex gap-1.5">
                    <Link
                      href="/pa/payments/deposit"
                      className="flex-1 h-9 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      Deposit
                    </Link>
                    <Link
                      href="/pa/trading/accounts"
                      className="flex-1 h-9 rounded-lg bg-[#ECEAE4] dark:bg-white/[0.08] text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
                      Personal Area
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Vivid Deposit CTA */}
          <Link
            href="/pa/payments/deposit"
            className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-gradient-to-r from-[#10B981] to-[#2BD391] hover:brightness-105 text-white text-xs font-bold shadow-sm shrink-0 transition-all"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Deposit</span>
          </Link>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="w-8 h-8 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.07] flex items-center justify-center text-stone-600 dark:text-[#D5D2CA]"
            title="Toggle Light / Dark Theme"
            aria-label="Toggle theme"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#C2A773]" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="hidden lg:flex w-8 h-8 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.07] items-center justify-center text-stone-600 dark:text-[#D5D2CA]"
            title="Toggle Fullscreen"
            aria-label="Toggle fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* PA Quick Link */}
          <Link
            href="/pa/trading/accounts"
            className="hidden lg:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] hover:bg-stone-300/70 dark:hover:bg-white/[0.08] border border-stone-300/60 dark:border-white/[0.07] text-xs font-semibold"
          >
            <LayoutDashboard className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
            <span>PA</span>
          </Link>

          {/* Admin Quick Link */}
          {user?.role === 'ADMIN' && (
            <Link
              href="/admin"
              className="hidden lg:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#8B78B5]/15 text-[#6E5C94] dark:text-[#B4A3DB] hover:bg-[#8B78B5]/25 text-xs font-bold shrink-0"
              title="Admin Console"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Admin</span>
            </Link>
          )}

          {/* Mobile Overflow Menu (< lg) */}
          <div className="relative lg:hidden" ref={mobileMenuRef}>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="w-9 h-9 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.07] flex items-center justify-center"
              aria-label="Menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            {mobileMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-56 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.1] shadow-2xl p-1.5 z-50 space-y-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setOneClick((v) => !v);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full min-h-[40px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center justify-between"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <Zap className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
                    One-Click Trading
                  </span>
                  <span className={`font-bold ${oneClick ? 'text-[#10B981]' : 'text-stone-400'}`}>
                    {oneClick ? 'ON' : 'OFF'}
                  </span>
                </button>
                <Link
                  href="/pa/payments/deposit"
                  className="w-full min-h-[40px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center gap-2 font-bold text-[#059669] dark:text-[#2BD391]"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  Deposit Funds
                </Link>
                <Link
                  href="/pa/trading/accounts"
                  className="w-full min-h-[40px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center gap-2 font-medium"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
                  Personal Area
                </Link>
                {user?.role === 'ADMIN' && (
                  <Link
                    href="/admin"
                    className="w-full min-h-[40px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center gap-2 font-semibold text-[#8B78B5]"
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

      {/* ===== Mobile Horizontal Scrollable Multi-Symbol Open Tabs Strip (< lg) ===== */}
      <div className="lg:hidden h-9 shrink-0 bg-[#FAF9F7] dark:bg-[#141418] border-b border-stone-300/70 dark:border-white/[0.065] px-2 flex items-center gap-1 overflow-x-auto no-scrollbar">
        {openTabs.map((sym) => {
          const q = quoteMap.get(sym);
          const cat = getCategoryStyle(q?.category || 'METALS');
          const isActive = sym === activeSymbol;
          return (
            <div
              key={sym}
              role="button"
              tabIndex={0}
              onClick={() => selectSymbol(sym)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  selectSymbol(sym);
                }
              }}
              className={`h-7 px-2 rounded-md flex items-center gap-1.5 shrink-0 text-[11px] font-bold transition-colors border ${
                isActive
                  ? 'bg-[#9A8050]/15 border-[#9A8050]/50 text-stone-900 dark:bg-[#C2A773]/18 dark:border-[#C2A773]/45 dark:text-[#F1F0EC]'
                  : 'border-transparent text-stone-500 dark:text-[#98968F]'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${cat.bg} shrink-0`} />
              <span>{sym}</span>
              {openTabs.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => closeTab(sym, e)}
                  className="ml-0.5 text-stone-400 hover:text-stone-900 dark:hover:text-white"
                  aria-label={`Close ${sym}`}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => {
            setModalSearchQuery('');
            setSymbolSearchOpen(true);
          }}
          className="w-7 h-7 rounded-md border border-dashed border-stone-300 dark:border-white/[0.15] flex items-center justify-center text-stone-500 dark:text-[#98968F] shrink-0"
          aria-label="Add symbol tab"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* ===== 2 & 3. MAIN WORKSPACE (3-Pane Top + Bottom Portfolio Panel) ===== */}
      <div className="flex-1 min-h-0 flex flex-col gap-1 overflow-hidden">
        {/* Top Row: Left Instruments + Center Chart + Right Order Panel */}
        <div className="flex-1 min-h-0 flex gap-1 overflow-hidden relative">
          {/* Desktop Docked Left Collapsible Instruments Panel (xl+) */}
          {desktopSidebarOpen && (
            <aside className="hidden xl:flex w-[285px] shrink-0 border-r border-stone-300/70 dark:border-white/[0.065] flex-col min-h-0 overflow-hidden">
              {renderInstrumentsContent(false)}
            </aside>
          )}

          {/* Tablet Slide-over Instruments Drawer (md .. xl) */}
          {tabletDrawerOpen && (
            <div className="hidden md:flex xl:hidden fixed inset-0 top-12 z-40">
              <div
                onClick={() => setTabletDrawerOpen(false)}
                className="fixed inset-0 top-12 bg-black/50 backdrop-blur-[1px]"
              />
              <aside className="relative z-10 w-[290px] h-full border-r border-stone-300/80 dark:border-white/[0.1] shadow-2xl flex flex-col overflow-hidden">
                {renderInstrumentsContent(true)}
              </aside>
            </div>
          )}

          {/* Mobile Full-Height Instruments View (< lg) */}
          <div
            className={`${
              mobileTab === 'instruments' ? 'flex' : 'hidden'
            } lg:hidden flex-1 min-h-0 flex-col overflow-hidden`}
          >
            {renderInstrumentsContent(true)}
          </div>

          {/* Center TradingView Chart */}
          <main
            className={`${
              mobileTab === 'chart' ? 'flex' : 'hidden'
            } lg:flex flex-1 min-w-0 min-h-0 bg-[#FAF9F7] dark:bg-[#141418] relative flex-col overflow-hidden`}
          >
            <div className="flex-1 min-h-0 w-full relative">
              <TradingViewChart
                symbol={activeSymbol}
                interval="15"
                theme={resolvedTheme}
                accountType={accountType}
                onSymbolChange={selectSymbol}
              />
            </div>

            {/* Mobile Floating Dual Sell / Buy Action Bar when on Chart Tab */}
            {activeQuote && (
              <div className="lg:hidden absolute left-2 right-2 bottom-2 z-20 pointer-events-auto">
                <div className="relative grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleMobileFloatingTrade('SELL')}
                    className="min-h-[46px] h-12 px-3 rounded-xl bg-[#C9626A] active:scale-[0.98] text-white shadow-lg flex flex-col items-start justify-center leading-tight disabled:opacity-50"
                  >
                    <span className="text-[10px] font-bold uppercase opacity-90 flex items-center gap-1">
                      Sell {oneClick ? `(${volume})` : ''}
                      {oneClick && <Zap className="w-2.5 h-2.5 fill-white" />}
                    </span>
                    <span className="text-sm font-mono font-bold tabular-nums">
                      {activeQuote.bid.toFixed(activeQuote.digits)}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleMobileFloatingTrade('BUY')}
                    className="min-h-[46px] h-12 px-3 rounded-xl bg-[#10B981] active:scale-[0.98] text-white shadow-lg flex flex-col items-end justify-center leading-tight disabled:opacity-50"
                  >
                    <span className="text-[10px] font-bold uppercase opacity-90 flex items-center gap-1">
                      {oneClick && <Zap className="w-2.5 h-2.5 fill-white" />}
                      Buy {oneClick ? `(${volume})` : ''}
                    </span>
                    <span className="text-sm font-mono font-bold tabular-nums">
                      {activeQuote.ask.toFixed(activeQuote.digits)}
                    </span>
                  </button>
                  <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.15] text-[10px] font-mono font-bold text-stone-800 dark:text-[#C2A773] tabular-nums shadow">
                    {activeQuote.spread.toFixed(activeQuote.digits)}
                  </div>
                </div>
              </div>
            )}
          </main>

          {/* Mobile Full-Height Trade / Order Ticket View (< lg) */}
          <div
            className={`${
              mobileTab === 'trade' ? 'flex' : 'hidden'
            } lg:hidden flex-1 min-h-0 bg-[#FAF9F7] dark:bg-[#141418] flex-col overflow-y-auto`}
          >
            {renderOrderPanel()}
          </div>

          {/* Right Exness Order Panel (Desktop & Tablet >= lg) */}
          <aside className="hidden lg:flex w-[315px] shrink-0 bg-[#FAF9F7] dark:bg-[#141418] border-l border-stone-300/70 dark:border-white/[0.065] flex-col min-h-0 overflow-y-auto">
            {renderOrderPanel()}
          </aside>
        </div>

        {/* ===== 3. EXNESS BOTTOM PORTFOLIO PANEL (Desktop/Tablet collapsible + Mobile Portfolio Tab) ===== */}
        <section
          className={`${
            mobileTab === 'portfolio' ? 'flex flex-1 min-h-0' : 'hidden'
          } lg:flex lg:flex-none flex-col bg-[#FAF9F7] dark:bg-[#141418] border-t border-stone-300/70 dark:border-white/[0.065] overflow-hidden transition-all ${
            portfolioOpen ? 'lg:h-[230px]' : 'lg:h-10'
          }`}
          aria-label="Portfolio"
        >
          {/* Portfolio Header Bar */}
          <div className="h-10 px-2.5 border-b border-stone-200/80 dark:border-white/[0.065] flex items-center justify-between gap-2 shrink-0 overflow-x-auto no-scrollbar">
            {/* Tabs: Open (N), Pending (N), Closed */}
            <div className="flex items-center gap-1 shrink-0">
              {(
                [
                  { id: 'OPEN', label: 'Open', count: openPositions.length },
                  { id: 'PENDING', label: 'Pending', count: pendingOrders.length },
                  { id: 'CLOSED', label: 'Closed', count: null },
                ] as const
              ).map((t) => {
                const active = portfolioTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setPortfolioTab(t.id);
                      if (!portfolioOpen) setPortfolioOpen(true);
                    }}
                    className={`h-7 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#9A8050]/15 text-[#856D41] dark:bg-[#C2A773]/18 dark:text-[#C2A773]'
                        : 'text-stone-500 dark:text-[#98968F] hover:bg-stone-200/60 dark:hover:bg-white/[0.06] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
                    }`}
                  >
                    <span>{t.label}</span>
                    {t.count !== null && (
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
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

            {/* Right-aligned Live Account Metrics Bar */}
            <div className="hidden lg:flex items-center gap-3 xl:gap-4 text-[11px] font-mono tabular-nums ml-auto shrink-0">
              {selectedAccount && (
                <>
                  <span className="text-stone-500 dark:text-[#8E8C85]">
                    Balance:{' '}
                    <strong className="text-stone-900 dark:text-[#F1F0EC]">
                      {formatUsdCents(selectedAccount.balanceCents, { hide: hideBalance })}
                    </strong>
                  </span>
                  <span className="text-stone-500 dark:text-[#8E8C85]">
                    Equity:{' '}
                    <strong className="text-stone-900 dark:text-[#F1F0EC]">
                      {formatUsdCents(metrics?.equityCents ?? selectedAccount.balanceCents, {
                        hide: hideBalance,
                      })}
                    </strong>
                  </span>
                  <span className="hidden xl:inline text-stone-500 dark:text-[#8E8C85]">
                    Margin:{' '}
                    <strong className="text-stone-900 dark:text-[#F1F0EC]">
                      {formatUsdCents(usedMarginCents, { hide: hideBalance })}
                    </strong>
                  </span>
                  <span className="text-stone-500 dark:text-[#8E8C85]">
                    Free margin:{' '}
                    <strong className="text-stone-900 dark:text-[#F1F0EC]">
                      {formatUsdCents(freeMarginCents, { hide: hideBalance })}
                    </strong>
                  </span>
                  <span className="hidden xl:inline text-stone-500 dark:text-[#8E8C85]">
                    Margin level:{' '}
                    <strong className={getMarginLevelTone(marginLevel)}>
                      {marginLevel !== null ? `${marginLevel.toFixed(0)}%` : '∞'}
                    </strong>
                  </span>
                  <span className="text-stone-500 dark:text-[#8E8C85]">
                    Total P/L:{' '}
                    <strong
                      className={
                        floatingCents >= 0
                          ? 'text-[#059669] dark:text-[#2BD391]'
                          : 'text-[#C9626A]'
                      }
                    >
                      {formatUsdCents(floatingCents, { sign: true, hide: hideBalance })}
                    </strong>
                  </span>
                </>
              )}
            </div>

            {/* Close All + Collapse / Expand Chevron */}
            <div className="flex items-center gap-1.5 shrink-0">
              {openPositions.length > 0 && (
                <button
                  type="button"
                  disabled={closingAll}
                  onClick={handleCloseAllPositions}
                  className="h-7 px-2.5 rounded-md bg-[#C9626A]/15 text-[#B8545C] dark:text-[#DF828A] hover:bg-[#C9626A] hover:text-white text-[11px] font-bold transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {closingAll ? 'Closing…' : 'Close all'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setPortfolioOpen((o) => !o)}
                className="hidden lg:flex w-7 h-7 rounded-md hover:bg-stone-200/70 dark:hover:bg-white/[0.08] items-center justify-center text-stone-500 dark:text-[#98968F]"
                title={portfolioOpen ? 'Collapse Portfolio' : 'Expand Portfolio'}
                aria-label={portfolioOpen ? 'Collapse Portfolio' : 'Expand Portfolio'}
              >
                {portfolioOpen ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronUp className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Metrics Strip inside Portfolio Tab (< lg) */}
          {selectedAccount && (
            <div className="lg:hidden grid grid-cols-3 gap-2 px-3 py-2 bg-[#ECEAE4]/70 dark:bg-[#0C0C0E] border-b border-stone-200 dark:border-white/[0.06] text-[11px] font-mono tabular-nums shrink-0">
              <div>
                <div className="text-[10px] text-stone-400">Balance / Equity</div>
                <div className="font-bold truncate">
                  {formatUsdCents(metrics?.equityCents ?? selectedAccount.balanceCents, {
                    hide: hideBalance,
                  })}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-stone-400">Free margin</div>
                <div className="font-bold truncate">
                  {formatUsdCents(freeMarginCents, { hide: hideBalance })}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-stone-400">Total P/L</div>
                <div
                  className={`font-bold ${
                    floatingCents >= 0 ? 'text-[#059669] dark:text-[#2BD391]' : 'text-[#C9626A]'
                  }`}
                >
                  {formatUsdCents(floatingCents, { sign: true, hide: hideBalance })}
                </div>
              </div>
            </div>
          )}

          {/* Portfolio Body */}
          {(portfolioOpen || mobileTab === 'portfolio') && renderPortfolioContent()}
        </section>
      </div>

      {/* ===== 4. MOBILE FIXED BOTTOM 4-TAB BAR (< lg) ===== */}
      <nav
        className="lg:hidden shrink-0 min-h-[56px] bg-[#FAF9F7] dark:bg-[#141418] border-t border-stone-300/80 dark:border-white/[0.08] grid grid-cols-4 pb-[env(safe-area-inset-bottom,0px)] z-30"
        aria-label="Mobile terminal navigation"
      >
        {(
          [
            { id: 'instruments' as const, label: 'Instruments', icon: List, badge: 0 },
            { id: 'chart' as const, label: 'Chart', icon: CandlestickChart, badge: 0 },
            { id: 'trade' as const, label: 'Trade', icon: SlidersHorizontal, badge: 0 },
            { id: 'portfolio' as const, label: 'Portfolio', icon: Briefcase, badge: openPositions.length },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mobileTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileTab(tab.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                active
                  ? 'text-[#9A8050] dark:text-[#C2A773]'
                  : 'text-stone-500 dark:text-[#98968F]'
              }`}
            >
              <span className="relative">
                <Icon className="w-5 h-5" />
                {tab.badge > 0 && (
                  <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E] text-[9px] font-bold flex items-center justify-center">
                    {tab.badge}
                  </span>
                )}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ===== Order Execution Feedback Toast ===== */}
      {orderFeedback && (
        <div
          role="status"
          className={`fixed top-14 right-3 z-50 max-w-xs px-3.5 py-2.5 rounded-xl shadow-xl border text-xs font-semibold flex items-center gap-2 ${
            orderFeedback.kind === 'ok'
              ? 'bg-[#10B981] border-[#2BD391] text-white'
              : 'bg-[#C9626A] border-[#DF828A] text-white'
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
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ===== Instrument Search Modal (+ Add Tab / Switch Symbol) ===== */}
      <Modal
        open={symbolSearchOpen}
        onClose={() => setSymbolSearchOpen(false)}
        title="Add or Switch Instrument"
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={modalSearchQuery}
              onChange={(e) => setModalSearchQuery(e.target.value)}
              placeholder="Search XAUUSD, BTCUSD, EURUSD, US500..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.1] text-sm outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {MODAL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setModalSearchCat(cat.id)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 transition-colors ${
                  modalSearchCat === cat.id
                    ? 'bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                    : 'bg-[#ECEAE4] dark:bg-white/[0.06] text-stone-500 dark:text-[#98968F]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-stone-200/70 dark:divide-white/[0.06]">
            {modalFilteredQuotes.map((q) => {
              const catStyle = getCategoryStyle(q.category);
              const up = q.changePct >= 0;
              const isOpenTab = openTabs.includes(q.symbol);
              return (
                <button
                  key={q.symbol}
                  type="button"
                  onClick={() => selectSymbol(q.symbol)}
                  className={`w-full py-2.5 px-2.5 rounded-lg flex items-center justify-between text-left transition-colors ${
                    q.symbol === activeSymbol
                      ? 'bg-[#9A8050]/15 dark:bg-[#C2A773]/16'
                      : 'hover:bg-stone-200/60 dark:hover:bg-white/[0.05]'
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
                        <span className="text-[10px] font-medium text-stone-400">{q.category}</span>
                        {isOpenTab && (
                          <span className="px-1.5 py-0.2 rounded bg-[#9A8050]/18 text-[#856D41] dark:text-[#C2A773] text-[9px] font-bold">
                            OPEN
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-[#98968F] truncate">
                        {q.name}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0 ml-2">
                    <div className="text-xs font-bold">{q.bid.toFixed(q.digits)}</div>
                    <div
                      className={`text-[10px] font-bold ${
                        up ? 'text-[#059669] dark:text-[#2BD391]' : 'text-[#C9626A]'
                      }`}
                    >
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

      {/* ===== Modify SL / TP Modal ===== */}
      <Modal
        open={!!editingPos}
        onClose={() => setEditingPos(null)}
        title={editingPos ? `Modify #${editingPos.ticket} (${editingPos.symbol})` : 'Modify Position'}
      >
        <form onSubmit={handleSaveStops} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#059669] dark:text-[#2BD391] mb-1">
              Take Profit
            </label>
            <input
              type="number"
              step="any"
              value={editTp}
              onChange={(e) => setEditTp(e.target.value)}
              placeholder="Leave blank to remove"
              className="w-full h-10 px-3 rounded-xl bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.1] text-sm font-mono outline-none focus:border-[#10B981]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#B8545C] dark:text-[#DF828A] mb-1">
              Stop Loss
            </label>
            <input
              type="number"
              step="any"
              value={editSl}
              onChange={(e) => setEditSl(e.target.value)}
              placeholder="Leave blank to remove"
              className="w-full h-10 px-3 rounded-xl bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.1] text-sm font-mono outline-none focus:border-[#C9626A]"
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
        <div className="fixed inset-0 bg-[#F2F1EE] dark:bg-[#0C0C0E] flex items-center justify-center">
          <div className="flex items-center gap-2 text-xs font-semibold text-stone-500 dark:text-[#98968F]">
            <Activity className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773] animate-pulse" />
            Loading Goltree Terminal…
          </div>
        </div>
      }
    >
      <WebTradingInner />
    </Suspense>
  );
}
