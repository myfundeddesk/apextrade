'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  Briefcase,
  Calculator,
  Calendar,
  CandlestickChart,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  LayoutDashboard,
  List,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  Minus,
  Moon,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Sun,
  TrendingDown,
  TrendingUp,
  Volume2,
  VolumeX,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { getAppUrls } from '@/lib/urls';
import { Button, Modal } from '@/components/ui/AppleUI';
import { InstrumentIcon } from '@/components/InstrumentIcon';
import { TradingViewChart } from '@/components/TradingViewChart';
import {
  ACCOUNT_TYPES,
  type AccountMode,
  type AccountType,
  type PublicUser,
  type Side,
} from '@/lib/types';

interface InstrumentSpec {
  symbol: string;
  contractSize: number;
  quoteCurrency?: string;
  digits?: number;
  category?: string;
}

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

interface TerminalControls {
  ordersEnabled: boolean;
  ordersOffMessage: string;
  buyEnabled: boolean;
  sellEnabled: boolean;
  pendingOrdersEnabled: boolean;
  maxLotsPerOrder: number | null;
}

interface CalendarEventItem {
  title: string;
  country: string;
  date: string;
  impact: string;
  forecast: string;
  previous: string;
}

interface NewsArticleItem {
  id: string;
  title: string;
  link: string;
  pubDate: string;
  source: string;
  summary: string;
  category: string;
}

interface DepthLevel {
  price: number;
  size: number;
  cumSize: number;
  pct: number;
}

const DEFAULT_TERMINAL_CONTROLS: TerminalControls = {
  ordersEnabled: true,
  ordersOffMessage: '',
  buyEnabled: true,
  sellEnabled: true,
  pendingOrdersEnabled: true,
  maxLotsPerOrder: null,
};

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
const RISK_PCT_PRESETS = [0.5, 1, 2] as const;

const TABS_STORAGE_KEY = 'goltree-webtrading-tabs';
const FAVORITES_STORAGE_KEY = 'goltree-webtrading-favorites';
const SOUND_STORAGE_KEY = 'goltree-webtrading-sound';

type InstrumentCatId = (typeof INSTRUMENT_CATEGORIES)[number]['id'];
type ModalCatId = (typeof MODAL_CATEGORIES)[number]['id'];
type PortfolioTab = 'OPEN' | 'PENDING' | 'CLOSED';
type MobileTab = 'instruments' | 'chart' | 'trade' | 'portfolio';
type RightPanelMode = 'ticket' | 'depth' | 'calendar' | 'risk';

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

function fallbackContractSize(symbol: string, category?: string): number {
  const sym = symbol.toUpperCase();
  if (sym === 'XAUUSD') return 100;
  if (sym === 'XAGUSD') return 5000;
  if (sym === 'USOIL' || sym === 'UKOIL' || category?.toUpperCase() === 'ENERGIES') return 1000;
  const cat = category?.toUpperCase();
  if (cat === 'CRYPTO' || cat === 'STOCKS' || cat === 'INDICES') return 1;
  return 100000;
}

function inferQuoteCurrency(symbol: string, category?: string): string {
  const sym = symbol.toUpperCase();
  if (category?.toUpperCase() === 'FOREX' && sym.length === 6) {
    return sym.slice(3);
  }
  return 'USD';
}

function convertToUsdClient(
  amount: number,
  currency: string,
  quoteMap: Map<string, QuoteItem>
): number | null {
  const ccy = (currency || 'USD').toUpperCase();
  if (ccy === 'USD') return amount;
  const direct = quoteMap.get(`${ccy}USD`);
  if (direct && direct.mid > 0) return amount * direct.mid;
  const inverse = quoteMap.get(`USD${ccy}`);
  if (inverse && inverse.mid > 0) return amount / inverse.mid;
  return null;
}

function getMarginLevelTone(level: number | null | undefined): string {
  if (level === null || level === undefined) return 'text-[#10B981]';
  if (level >= 200) return 'text-[#10B981]';
  if (level >= 100) return 'text-[#C2A773]';
  return 'text-[#C9626A]';
}

function getPriceStep(digits: number): number {
  if (digits >= 5) return 0.0001;
  if (digits === 4) return 0.0001;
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

function computeSentiment(quote: QuoteItem | null): { buyers: number; sellers: number } {
  if (!quote) return { buyers: 54, sellers: 46 };
  let score = 50 + quote.changePct * 7.5;
  if (
    quote.high !== null &&
    quote.low !== null &&
    quote.high > quote.low &&
    Number.isFinite(quote.bid)
  ) {
    const posInRange = (quote.bid - quote.low) / (quote.high - quote.low);
    score = score * 0.65 + (25 + posInRange * 50) * 0.35;
  }
  const buyers = Math.round(Math.min(84, Math.max(16, score)));
  return { buyers, sellers: 100 - buyers };
}

function parseTerminalControls(raw: unknown): TerminalControls {
  if (!raw || typeof raw !== 'object') return DEFAULT_TERMINAL_CONTROLS;
  const obj = raw as Record<string, unknown>;
  const nested =
    (obj.terminal && typeof obj.terminal === 'object' ? (obj.terminal as Record<string, unknown>) : null) ||
    (obj.controls && typeof obj.controls === 'object' ? (obj.controls as Record<string, unknown>) : null) ||
    (obj.settings && typeof obj.settings === 'object' ? (obj.settings as Record<string, unknown>) : null) ||
    obj;

  const readBool = (keys: string[], fallback: boolean): boolean => {
    for (const k of keys) {
      if (typeof nested[k] === 'boolean') return nested[k] as boolean;
      if (typeof obj[k] === 'boolean') return obj[k] as boolean;
    }
    return fallback;
  };

  const readStr = (keys: string[], fallback: string): string => {
    for (const k of keys) {
      if (typeof nested[k] === 'string') return nested[k] as string;
      if (typeof obj[k] === 'string') return obj[k] as string;
    }
    return fallback;
  };

  const readNum = (keys: string[]): number | null => {
    for (const k of keys) {
      const v = nested[k] ?? obj[k];
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v;
      if (typeof v === 'string' && v.trim() !== '') {
        const parsed = Number(v);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
      }
    }
    return null;
  };

  return {
    ordersEnabled: readBool(['ordersEnabled', 'trading.ordersEnabled', 'terminal.ordersEnabled'], true),
    ordersOffMessage: readStr(['ordersOffMessage', 'trading.ordersOffMessage', 'terminal.ordersOffMessage'], ''),
    buyEnabled: readBool(['buyEnabled', 'trading.buyEnabled', 'terminal.buyEnabled'], true),
    sellEnabled: readBool(['sellEnabled', 'trading.sellEnabled', 'terminal.sellEnabled'], true),
    pendingOrdersEnabled: readBool(
      ['pendingOrdersEnabled', 'trading.pendingOrdersEnabled', 'terminal.pendingOrdersEnabled'],
      true
    ),
    maxLotsPerOrder: readNum(['maxLotsPerOrder', 'trading.maxLotsPerOrder', 'terminal.maxLotsPerOrder']),
  };
}

function buildSyntheticDepth(quote: QuoteItem | null): {
  asks: DepthLevel[];
  bids: DepthLevel[];
  bidRatio: number;
} {
  if (!quote) return { asks: [], bids: [], bidRatio: 50 };
  const step = Math.max(quote.spread * 0.45, getPriceStep(quote.digits));
  const seedBase = quote.symbol.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const tickPulse = Math.floor((quote.bid * Math.pow(10, Math.min(quote.digits, 4))) % 97);

  const rawAsks: { price: number; size: number }[] = [];
  const rawBids: { price: number; size: number }[] = [];

  for (let i = 0; i < 8; i++) {
    const waveA = Math.abs(Math.sin(seedBase * 0.13 + i * 1.47 + tickPulse * 0.17));
    const waveB = Math.abs(Math.cos(seedBase * 0.19 + i * 1.31 + tickPulse * 0.11));
    const askSize = Number((0.4 + waveA * 6.5 + i * 0.9).toFixed(2));
    const bidSize = Number((0.4 + waveB * 6.5 + i * 0.9).toFixed(2));
    rawAsks.push({ price: quote.ask + step * i, size: askSize });
    rawBids.push({ price: Math.max(0.00001, quote.bid - step * i), size: bidSize });
  }

  let askCum = 0;
  const asksWithCum = rawAsks.map((lvl) => {
    askCum += lvl.size;
    return { ...lvl, cumSize: Number(askCum.toFixed(2)) };
  });

  let bidCum = 0;
  const bidsWithCum = rawBids.map((lvl) => {
    bidCum += lvl.size;
    return { ...lvl, cumSize: Number(bidCum.toFixed(2)) };
  });

  const maxCum = Math.max(askCum, bidCum, 1);
  const asks: DepthLevel[] = asksWithCum
    .map((lvl) => ({ ...lvl, pct: Math.min(100, Math.round((lvl.cumSize / maxCum) * 100)) }))
    .reverse(); // highest ask on top, best ask closest to spread
  const bids: DepthLevel[] = bidsWithCum.map((lvl) => ({
    ...lvl,
    pct: Math.min(100, Math.round((lvl.cumSize / maxCum) * 100)),
  }));

  const bidRatio = Math.round((bidCum / Math.max(askCum + bidCum, 0.01)) * 100);
  return { asks, bids, bidRatio };
}

function formatRelativeTime(dateStr: string): string {
  const ts = new Date(dateStr).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.round((Date.now() - ts) / 60000);
  if (diffMin < 0) {
    const ahead = Math.abs(diffMin);
    if (ahead < 60) return `in ${ahead}m`;
    if (ahead < 1440) return `in ${Math.round(ahead / 60)}h`;
    return `in ${Math.round(ahead / 1440)}d`;
  }
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffMin < 1440) return `${Math.round(diffMin / 60)}h ago`;
  return `${Math.round(diffMin / 1440)}d ago`;
}

function playTradeChime(kind: 'ok' | 'err' | 'close') {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'err' ? 'triangle' : 'sine';
    const f1 = kind === 'ok' ? 660 : kind === 'close' ? 520 : 280;
    const f2 = kind === 'ok' ? 880 : kind === 'close' ? 680 : 210;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(f2, now + 0.09);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 250);
  } catch {
    /* ignore audio restriction */
  }
}

function WebTradingInner() {
  const searchParams = useSearchParams();
  const urlSymbol = searchParams.get('symbol')?.toUpperCase() || '';
  const initialAccountId = searchParams.get('accountId');
  const { resolvedTheme, toggleTheme } = useTheme();
  const [urls, setUrls] = useState(() => getAppUrls(''));

  useEffect(() => {
    setUrls(getAppUrls());
  }, []);

  const loginHref = `${urls.login}?next=${encodeURIComponent(
    urls.isMultiSubdomain ? urls.terminal : '/webtrading'
  )}`;

  // Auth & Accounts
  const [user, setUser] = useState<PublicUser | null>(null);
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [accountsLoaded, setAccountsLoaded] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [ordersAccountId, setOrdersAccountId] = useState<string>('');
  const [authRequired, setAuthRequired] = useState(false);

  // Admin Terminal Controls
  const [terminalControls, setTerminalControls] = useState<TerminalControls>(DEFAULT_TERMINAL_CONTROLS);

  // Market Quotes, Instrument Specs & Multi-Symbol Tabs
  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [instruments, setInstruments] = useState<InstrumentSpec[]>([]);
  const [tickFlashes, setTickFlashes] = useState<Record<string, 'up' | 'down'>>({});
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
  const [rightPanelMode, setRightPanelMode] = useState<RightPanelMode>('ticket');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Calendar & News Data
  const [feedSubTab, setFeedSubTab] = useState<'CALENDAR' | 'NEWS'>('CALENDAR');
  const [calendarImpactFilter, setCalendarImpactFilter] = useState<'ALL' | 'HIGH'>('ALL');
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [newsArticles, setNewsArticles] = useState<NewsArticleItem[]>([]);
  const [feedLoading, setFeedLoading] = useState(false);
  const [feedLoaded, setFeedLoaded] = useState(false);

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
  const [activeRiskPct, setActiveRiskPct] = useState<number | null>(null);
  const [triggerPrice, setTriggerPrice] = useState('');
  const [showTpSl, setShowTpSl] = useState(true);
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [closingBulk, setClosingBulk] = useState<'ALL' | 'PROFIT' | 'LOSS' | null>(null);
  const [orderFeedback, setOrderFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Modify SL/TP Modal
  const [editingPos, setEditingPos] = useState<OpenPositionItem | null>(null);
  const [editSl, setEditSl] = useState('');
  const [editTp, setEditTp] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const accountDropdownRef = useRef<HTMLDivElement | null>(null);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const pendingQuotesRef = useRef<QuoteItem[] | null>(null);
  const prevBidsRef = useRef<Record<string, number>>({});
  const flashExpiryRef = useRef<Record<string, { dir: 'up' | 'down'; until: number }>>({});

  const notifyUser = useCallback((kind: 'ok' | 'err', text: string, chimeKind?: 'ok' | 'err' | 'close') => {
    setOrderFeedback({ kind, text });
    if (soundEnabledRef.current) {
      playTradeChime(chimeKind ?? kind);
    }
  }, []);

  // Hydrate openTabs, favorites, and sound preference from localStorage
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

      const savedSound = localStorage.getItem(SOUND_STORAGE_KEY);
      if (savedSound === 'false') setSoundEnabled(false);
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

  useEffect(() => {
    if (!tabsHydrated) return;
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, String(soundEnabled));
    } catch {
      /* ignore */
    }
  }, [soundEnabled, tabsHydrated]);

  // Poll Admin Terminal Controls every 8 seconds
  useEffect(() => {
    let active = true;
    const fetchControls = async () => {
      try {
        const res = await fetch('/api/settings/public', { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        if (active) {
          setTerminalControls(parseTerminalControls(json));
        }
      } catch {
        /* silently keep current controls if endpoint is unavailable */
      }
    };
    void fetchControls();
    const timer = setInterval(() => {
      void fetchControls();
    }, 8000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  // If admin disables pending orders while Pending tab is active, gracefully switch back to Market
  useEffect(() => {
    if (!terminalControls.pendingOrdersEnabled && orderMode === 'PENDING') {
      setOrderMode('MARKET');
    }
  }, [terminalControls.pendingOrdersEnabled, orderMode]);

  // Load Economic Calendar & Market News lazily when Calendar/News tab opens
  const loadMarketFeeds = useCallback(async () => {
    setFeedLoading(true);
    try {
      const [calRes, newsRes] = await Promise.all([
        fetch('/api/market/calendar', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : { events: [] }))
          .catch(() => ({ events: [] })),
        fetch('/api/market/news', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : { articles: [] }))
          .catch(() => ({ articles: [] })),
      ]);
      setCalendarEvents(Array.isArray(calRes.events) ? calRes.events : []);
      setNewsArticles(Array.isArray(newsRes.articles) ? newsRes.articles : []);
      setFeedLoaded(true);
    } finally {
      setFeedLoading(false);
    }
  }, []);

  useEffect(() => {
    if (rightPanelMode === 'calendar' && !feedLoaded && !feedLoading) {
      void loadMarketFeeds();
    }
  }, [rightPanelMode, feedLoaded, feedLoading, loadMarketFeeds]);

  const quoteMap = useMemo(() => {
    const map = new Map<string, QuoteItem>();
    for (const q of quotes) map.set(q.symbol, q);
    return map;
  }, [quotes]);

  const instrumentMap = useMemo(() => {
    const map = new Map<string, InstrumentSpec>();
    for (const inst of instruments) map.set(inst.symbol, inst);
    return map;
  }, [instruments]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) || null,
    [accounts, selectedAccountId]
  );

  const accountType: AccountType = selectedAccount?.type || 'STANDARD';

  // Live client-side Mark-to-Market P&L on every 300ms quote flush
  const liveOpenPositions = useMemo(() => {
    if (!openPositions.length) return openPositions;
    return openPositions.map((pos) => {
      const q = quoteMap.get(pos.symbol);
      if (!q) return pos;
      const inst = instrumentMap.get(pos.symbol);
      const baseContractSize =
        inst?.contractSize ?? q.contractSize ?? fallbackContractSize(pos.symbol, q.category);
      const effContractSize =
        accountType === 'STANDARD_CENT' ? baseContractSize / 100 : baseContractSize;
      const quoteCurrency = inst?.quoteCurrency ?? inferQuoteCurrency(pos.symbol, q.category);
      const currentPrice = pos.side === 'BUY' ? q.bid : q.ask;
      const diff = (currentPrice - pos.openPrice) * (pos.side === 'BUY' ? 1 : -1);
      const plQuote = diff * pos.volume * effContractSize;
      const plUsd = convertToUsdClient(plQuote, quoteCurrency, quoteMap);
      const profitCents = plUsd !== null ? Math.round(plUsd * 100) : pos.profitCents;
      return {
        ...pos,
        currentPrice,
        profitCents,
      };
    });
  }, [openPositions, quoteMap, instrumentMap, accountType]);

  const activeQuote = useMemo(
    () => quoteMap.get(activeSymbol) || quotes[0] || null,
    [quoteMap, activeSymbol, quotes]
  );

  const activeSentiment = useMemo(() => computeSentiment(activeQuote), [activeQuote]);
  const marketDepth = useMemo(() => buildSyntheticDepth(activeQuote), [activeQuote]);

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
  const maxAllowedLots = terminalControls.maxLotsPerOrder ?? 100;
  const parsedVol = Math.max(0.01, Number(volume) || 0.01);
  const estContractSize = useMemo(() => {
    if (!activeQuote) return 100000;
    const inst = instrumentMap.get(activeQuote.symbol);
    const base =
      inst?.contractSize ??
      activeQuote.contractSize ??
      fallbackContractSize(activeQuote.symbol, activeQuote.category);
    return accountType === 'STANDARD_CENT' ? base / 100 : base;
  }, [activeQuote, instrumentMap, accountType]);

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

  // Profitable / Losing open position partitions (live MTM)
  const profitablePositions = useMemo(
    () => liveOpenPositions.filter((p) => p.profitCents > 0),
    [liveOpenPositions]
  );
  const losingPositions = useMemo(
    () => liveOpenPositions.filter((p) => p.profitCents < 0),
    [liveOpenPositions]
  );

  // Symbol Exposure Summary for Risk Panel (live MTM)
  const symbolExposure = useMemo(() => {
    const grouped = new Map<
      string,
      { symbol: string; buyLots: number; sellLots: number; pnlCents: number; marginCents: number }
    >();
    for (const p of liveOpenPositions) {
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
      (a, b) => Math.abs(b.pnlCents) - Math.abs(a.pnlCents)
    );
  }, [liveOpenPositions]);

  // Filtered Calendar Events
  const visibleCalendarEvents = useMemo(() => {
    return calendarEvents
      .filter((ev) =>
        calendarImpactFilter === 'HIGH' ? ev.impact.toLowerCase() === 'high' : true
      )
      .slice(0, 30);
  }, [calendarEvents, calendarImpactFilter]);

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
          setOrdersAccountId(targetId);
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

  // Reconcile accounts & orders with server every 5s (and immediately on account switch)
  useEffect(() => {
    if (!selectedAccountId) return;
    if (ordersAccountId && ordersAccountId !== selectedAccountId) {
      void loadAccountAndOrders(selectedAccountId);
    }
    const t = setInterval(() => {
      void loadAccountAndOrders(selectedAccountId);
    }, 5000);
    return () => clearInterval(t);
  }, [selectedAccountId, ordersAccountId, loadAccountAndOrders]);

  // Initial quotes & instrument specs snapshot + 300ms batched SSE quotes stream
  useEffect(() => {
    let cancelled = false;
    pendingQuotesRef.current = null;

    fetch(`/api/market/quotes?accountType=${encodeURIComponent(accountType)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { quotes?: QuoteItem[]; instruments?: InstrumentSpec[] } | null) => {
        if (cancelled || !data) return;
        if (Array.isArray(data.instruments) && data.instruments.length > 0) {
          setInstruments(data.instruments);
        }
        if (Array.isArray(data.quotes) && data.quotes.length > 0) {
          for (const q of data.quotes) {
            prevBidsRef.current[q.symbol] = q.bid;
          }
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
        if (data.quotes?.length) {
          pendingQuotesRef.current = data.quotes;
        }
      } catch {
        /* ignore malformed tick */
      }
    };

    const flushTimer = setInterval(() => {
      const now = Date.now();
      const batch = pendingQuotesRef.current;
      let flashDirty = false;

      if (batch) {
        pendingQuotesRef.current = null;
        for (const q of batch) {
          const prev = prevBidsRef.current[q.symbol];
          if (prev !== undefined && q.bid !== prev) {
            flashExpiryRef.current[q.symbol] = {
              dir: q.bid > prev ? 'up' : 'down',
              until: now + 480,
            };
            flashDirty = true;
          }
          prevBidsRef.current[q.symbol] = q.bid;
        }
        setQuotes(batch);
      }

      // Prune expired tick flashes cleanly
      const nextFlashes: Record<string, 'up' | 'down'> = {};
      for (const [sym, entry] of Object.entries(flashExpiryRef.current)) {
        if (entry.until > now) {
          nextFlashes[sym] = entry.dir;
        } else {
          delete flashExpiryRef.current[sym];
          flashDirty = true;
        }
      }
      if (flashDirty) {
        setTickFlashes(nextFlashes);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearInterval(flushTimer);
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

  // Outside click & Escape key handler for dropdowns / drawers / modals
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (accountDropdownRef.current && !accountDropdownRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
        setMobileMenuOpen(false);
        setTabletDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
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
    setActiveRiskPct(null);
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
        setActiveRiskPct(null);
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

  const isSideDisabled = (checkSide: Side) =>
    !terminalControls.ordersEnabled ||
    (checkSide === 'BUY' && !terminalControls.buyEnabled) ||
    (checkSide === 'SELL' && !terminalControls.sellEnabled);

  const executeOrder = async (execSide: Side, execType: 'MARKET' | 'LIMIT' | 'STOP' = effectiveOrderType) => {
    if (!terminalControls.ordersEnabled) {
      notifyUser(
        'err',
        terminalControls.ordersOffMessage || 'Trading is temporarily paused by administrator.'
      );
      return;
    }
    if (execSide === 'BUY' && !terminalControls.buyEnabled) {
      notifyUser('err', 'Buy orders are temporarily paused by administrator.');
      return;
    }
    if (execSide === 'SELL' && !terminalControls.sellEnabled) {
      notifyUser('err', 'Sell orders are temporarily paused by administrator.');
      return;
    }
    if (execType !== 'MARKET' && !terminalControls.pendingOrdersEnabled) {
      notifyUser('err', 'Pending orders are temporarily paused by administrator.');
      return;
    }
    if (!selectedAccount) {
      notifyUser('err', 'Sign in to place live or demo orders.');
      return;
    }
    setSubmitting(true);
    setOrderFeedback(null);
    try {
      const vol = Number(volume);
      if (!Number.isFinite(vol) || vol <= 0) throw new Error('Enter a valid lot volume.');
      if (terminalControls.maxLotsPerOrder !== null && vol > terminalControls.maxLotsPerOrder) {
        throw new Error(`Maximum lot size per order is ${terminalControls.maxLotsPerOrder.toFixed(2)}.`);
      }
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
      notifyUser('ok', `${execSide} ${vol.toFixed(2)} ${activeSymbol} (${execType}) executed.`, 'ok');
      await loadAccountAndOrders(selectedAccount.id);
    } catch (err) {
      notifyUser('err', err instanceof Error ? err.message : 'Order rejected.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePriceCardClick = (execSide: Side) => {
    setSide(execSide);
    if (oneClick && !isSideDisabled(execSide)) {
      void executeOrder(execSide, 'MARKET');
    }
  };

  const handleMobileFloatingTrade = (execSide: Side) => {
    setSide(execSide);
    if (oneClick) {
      void executeOrder(execSide, 'MARKET');
    } else {
      setOrderMode('MARKET');
      setRightPanelMode('ticket');
      setMobileTab('trade');
    }
  };

  const handleClosePosition = useCallback(
    async (id: string) => {
      try {
        await apiFetch(`/api/trading/positions/${id}`, { method: 'DELETE' });
        notifyUser('ok', 'Position closed.', 'close');
        await loadAccountAndOrders(selectedAccountId);
      } catch (err) {
        notifyUser('err', err instanceof Error ? err.message : 'Could not close position.');
      }
    },
    [loadAccountAndOrders, notifyUser, selectedAccountId]
  );

  const handleBulkClose = async (mode: 'ALL' | 'PROFIT' | 'LOSS') => {
    if (closingBulk) return;
    const targets =
      mode === 'PROFIT'
        ? profitablePositions
        : mode === 'LOSS'
          ? losingPositions
          : liveOpenPositions;
    if (!targets.length) return;
    setClosingBulk(mode);
    try {
      await Promise.allSettled(
        targets.map((p) => apiFetch(`/api/trading/positions/${p.id}`, { method: 'DELETE' }))
      );
      const label =
        mode === 'PROFIT' ? 'profitable' : mode === 'LOSS' ? 'losing' : '';
      notifyUser(
        'ok',
        `Closed ${targets.length}${label ? ` ${label}` : ''} position${targets.length === 1 ? '' : 's'}.`,
        'close'
      );
      await loadAccountAndOrders(selectedAccountId);
    } catch {
      notifyUser('err', 'Some positions could not be closed.');
    } finally {
      setClosingBulk(null);
    }
  };

  const handleCancelPending = useCallback(
    async (id: string) => {
      try {
        await apiFetch(`/api/trading/pending/${id}`, { method: 'DELETE' });
        notifyUser('ok', 'Pending order cancelled.', 'close');
        await loadAccountAndOrders(selectedAccountId);
      } catch (err) {
        notifyUser('err', err instanceof Error ? err.message : 'Could not cancel order.');
      }
    },
    [loadAccountAndOrders, notifyUser, selectedAccountId]
  );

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
      notifyUser('ok', 'SL/TP updated.');
      await loadAccountAndOrders(selectedAccountId);
    } catch (err) {
      notifyUser('err', err instanceof Error ? err.message : 'Failed to update SL/TP.');
    } finally {
      setSavingEdit(false);
    }
  };

  const stepVolume = (delta: number) => {
    const raw = Number(((Number(volume) || 0.01) + delta).toFixed(2));
    const clamped = Math.min(maxAllowedLots, Math.max(0.01, raw));
    setVolume(clamped.toFixed(2));
    setActiveRiskPct(null);
  };

  const applyRiskPercent = (riskPct: number) => {
    const liveEq = selectedAccount
      ? selectedAccount.balanceCents +
        (ordersAccountId === selectedAccount.id
          ? liveOpenPositions.reduce((s, p) => s + p.profitCents, 0)
          : (selectedAccount.metrics?.floatingCents ?? 0))
      : 1_000_000;
    const equityUsd = Math.max(10, liveEq / 100);
    const riskUsd = equityUsd * (riskPct / 100);
    const digits = activeQuote?.digits ?? 2;
    const entry = estPrice || activeQuote?.mid || 0;
    if (entry <= 0) {
      notifyUser('err', 'Waiting for live quote to calculate lot size.');
      return;
    }

    let slPrice = Number(stopLoss);
    let slDistance = stopLoss.trim() !== '' && Number.isFinite(slPrice) && slPrice > 0 ? Math.abs(entry - slPrice) : 0;

    if (slDistance <= 0) {
      const defaultDist = Math.max(getPriceStep(digits) * 25, entry * 0.0035);
      slPrice = Math.max(getPriceStep(digits), side === 'BUY' ? entry - defaultDist : entry + defaultDist);
      slDistance = Math.abs(entry - slPrice);
      setShowTpSl(true);
      setStopLoss(slPrice.toFixed(digits));
    }

    const rawLots = riskUsd / Math.max(slDistance * estContractSize, 0.000001);
    const floored = Math.floor(rawLots * 100) / 100;
    const clamped = Math.min(maxAllowedLots, Math.max(0.01, floored));
    setVolume(clamped.toFixed(2));
    setActiveRiskPct(riskPct);
    notifyUser(
      'ok',
      `Auto-sized ${clamped.toFixed(2)} lots for ${riskPct}% risk ($${riskUsd.toFixed(2)}).`,
      'ok'
    );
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
  const hasLiveOrdersSync = Boolean(selectedAccount && ordersAccountId === selectedAccount.id);
  const floatingCents = hasLiveOrdersSync
    ? liveOpenPositions.reduce((sum, p) => sum + p.profitCents, 0)
    : (metrics?.floatingCents ?? 0);
  const usedMarginCents = hasLiveOrdersSync
    ? liveOpenPositions.reduce((sum, p) => sum + p.marginCents, 0)
    : (metrics?.usedMarginCents ?? 0);
  const equityCents = selectedAccount
    ? selectedAccount.balanceCents + floatingCents
    : 0;
  const freeMarginCents = equityCents - usedMarginCents;
  const marginLevel = usedMarginCents > 0 ? (equityCents / usedMarginCents) * 100 : null;
  const marginUtilPct = equityCents > 0 ? Math.min(100, (usedMarginCents / equityCents) * 100) : 0;

  // ===== Left Instruments Panel Content =====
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
      <div className="grid grid-cols-[minmax(0,1fr)_66px_66px_28px] gap-1 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-[#7D7B74] border-b border-stone-200/80 dark:border-white/[0.06] shrink-0">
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
            const up = q.changePct >= 0;
            const isFav = favorites.includes(q.symbol);
            const flash = tickFlashes[q.symbol];
            const bidClass =
              flash === 'up'
                ? 'bg-[#10B981]/14 text-[#059669] dark:text-[#34D399]'
                : flash === 'down'
                  ? 'bg-[#E11D48]/14 text-[#BE123C] dark:text-[#FB7185]'
                  : 'text-[#B8545C] dark:text-[#DF828A]';
            const askClass =
              flash === 'up'
                ? 'bg-[#10B981]/14 text-[#059669] dark:text-[#34D399]'
                : flash === 'down'
                  ? 'bg-[#E11D48]/14 text-[#BE123C] dark:text-[#FB7185]'
                  : 'text-[#059669] dark:text-[#2BD391]';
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
                className={`w-full grid grid-cols-[minmax(0,1fr)_66px_66px_28px] gap-1 items-center px-2.5 py-2.5 min-h-[50px] text-left cursor-pointer transition-colors ${
                  selected
                    ? 'bg-[#9A8050]/12 dark:bg-[#C2A773]/14 border-l-2 border-l-[#9A8050] dark:border-l-[#C2A773]'
                    : 'hover:bg-stone-200/50 dark:hover:bg-white/[0.035]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <InstrumentIcon symbol={q.symbol} category={q.category} size="sm" />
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

                <span
                  className={`text-right font-mono text-[11px] font-semibold tabular-nums rounded px-1 py-0.5 transition-colors duration-300 ${bidClass}`}
                >
                  {q.bid.toFixed(q.digits)}
                </span>

                <span
                  className={`text-right font-mono text-[11px] font-semibold tabular-nums rounded px-1 py-0.5 transition-colors duration-300 ${askClass}`}
                >
                  {q.ask.toFixed(q.digits)}
                </span>

                <button
                  type="button"
                  onClick={(e) => toggleFavorite(q.symbol, e)}
                  className="w-7 h-7 rounded flex items-center justify-center text-stone-400 hover:text-[#9A8050] dark:hover:text-[#C2A773]"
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

      {/* Mini Exness Active Instrument Info + Sentiment Footer */}
      {activeQuote && (
        <div className="p-2.5 border-t border-stone-300/70 dark:border-white/[0.065] bg-[#ECEAE4]/60 dark:bg-[#0C0C0E] shrink-0 space-y-1.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-bold text-stone-700 dark:text-[#D5D2CA] truncate">
              {activeQuote.symbol} Sentiment
            </span>
            <span
              className={`font-mono font-bold tabular-nums ${
                activeQuote.changePct >= 0 ? 'text-[#059669] dark:text-[#2BD391]' : 'text-[#C9626A]'
              }`}
            >
              {activeQuote.changePct >= 0 ? '+' : ''}
              {activeQuote.changePct.toFixed(2)}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full overflow-hidden flex gap-0.5 bg-stone-300/60 dark:bg-white/[0.08]">
            <div
              className="h-full bg-[#E11D48] transition-all duration-500"
              style={{ width: `${activeSentiment.sellers}%` }}
            />
            <div
              className="h-full bg-[#10B981] transition-all duration-500"
              style={{ width: `${activeSentiment.buyers}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
            <span className="text-[#B8545C] dark:text-[#FB7185] font-semibold">
              {activeSentiment.sellers}% Sell
            </span>
            <span className="text-stone-400">
              Spr {activeQuote.spread.toFixed(activeQuote.digits)}
            </span>
            <span className="text-[#059669] dark:text-[#2BD391] font-semibold">
              {activeSentiment.buyers}% Buy
            </span>
          </div>
        </div>
      )}
    </div>
  );

  // ===== Right Panel Mode Switcher + Pro Tool Views =====
  const renderOrderTicketBody = () => {
    const buyLocked = isSideDisabled('BUY');
    const sellLocked = isSideDisabled('SELL');
    const activeFlash = tickFlashes[activeSymbol];
    const submitLocked =
      submitting ||
      authRequired ||
      isSideDisabled(side) ||
      (orderMode === 'PENDING' && !terminalControls.pendingOrdersEnabled);

    return (
      <div className="p-3 space-y-3 bg-[#FAF9F7] dark:bg-[#141418]">
        {/* Header: Active Symbol + Category Badge + Live Spread Pill */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-200/80 dark:border-white/[0.065]">
          <div className="flex items-center gap-2 min-w-0">
            <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="md" />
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

        {/* Split Sell / Buy Price Cards with Centered Spread Pill */}
        <div className="space-y-2">
          <div className="relative grid grid-cols-2 gap-1.5">
            {/* SELL Card */}
            <button
              type="button"
              disabled={submitting || sellLocked}
              onClick={() => handlePriceCardClick('SELL')}
              className={`min-h-[62px] px-3 py-2 rounded-xl border text-left transition-all duration-300 flex flex-col justify-between active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed ${
                side === 'SELL' || oneClick
                  ? 'bg-[#E11D48] border-[#E11D48] text-white shadow-sm'
                  : 'bg-[#ECEAE4] dark:bg-[#0C0C0E] border-stone-300/70 dark:border-white/[0.08] hover:border-[#E11D48]/70'
              } ${
                activeFlash === 'down'
                  ? 'ring-1 ring-[#FB7185]/70'
                  : activeFlash === 'up'
                    ? 'ring-1 ring-[#34D399]/40'
                    : ''
              }`}
              title={
                sellLocked
                  ? 'Sell orders are currently paused'
                  : oneClick
                    ? `1-Click Sell ${parsedVol.toFixed(2)} ${activeSymbol}`
                    : 'Select Sell'
              }
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                    side === 'SELL' || oneClick ? 'text-white/90' : 'text-[#BE123C] dark:text-[#FB7185]'
                  }`}
                >
                  Sell
                  {sellLocked && <Lock className="w-2.5 h-2.5" />}
                </span>
                {oneClick && !sellLocked && <Zap className="w-3 h-3 text-white/90 fill-white/80" />}
              </div>
              <span
                className={`text-base font-mono font-bold tabular-nums leading-tight transition-colors duration-300 ${
                  side === 'SELL' || oneClick
                    ? 'text-white'
                    : activeFlash === 'up'
                      ? 'text-[#059669] dark:text-[#34D399]'
                      : activeFlash === 'down'
                        ? 'text-[#BE123C] dark:text-[#FB7185]'
                        : 'text-stone-900 dark:text-[#F1F0EC]'
                }`}
              >
                {activeQuote ? activeQuote.bid.toFixed(activeQuote.digits) : '—'}
              </span>
            </button>

            {/* BUY Card */}
            <button
              type="button"
              disabled={submitting || buyLocked}
              onClick={() => handlePriceCardClick('BUY')}
              className={`min-h-[62px] px-3 py-2 rounded-xl border text-right transition-all duration-300 flex flex-col justify-between items-end active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed ${
                side === 'BUY' || oneClick
                  ? 'bg-[#10B981] border-[#10B981] text-white shadow-sm'
                  : 'bg-[#ECEAE4] dark:bg-[#0C0C0E] border-stone-300/70 dark:border-white/[0.08] hover:border-[#10B981]/70'
              } ${
                activeFlash === 'up'
                  ? 'ring-1 ring-[#34D399]/70'
                  : activeFlash === 'down'
                    ? 'ring-1 ring-[#FB7185]/40'
                    : ''
              }`}
              title={
                buyLocked
                  ? 'Buy orders are currently paused'
                  : oneClick
                    ? `1-Click Buy ${parsedVol.toFixed(2)} ${activeSymbol}`
                    : 'Select Buy'
              }
            >
              <div className="flex items-center justify-between w-full">
                {oneClick && !buyLocked ? <Zap className="w-3 h-3 text-white/90 fill-white/80" /> : <span />}
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                    side === 'BUY' || oneClick ? 'text-white/90' : 'text-[#059669] dark:text-[#2BD391]'
                  }`}
                >
                  {buyLocked && <Lock className="w-2.5 h-2.5" />}
                  Buy
                </span>
              </div>
              <span
                className={`text-base font-mono font-bold tabular-nums leading-tight transition-colors duration-300 ${
                  side === 'BUY' || oneClick
                    ? 'text-white'
                    : activeFlash === 'up'
                      ? 'text-[#059669] dark:text-[#34D399]'
                      : activeFlash === 'down'
                        ? 'text-[#BE123C] dark:text-[#FB7185]'
                        : 'text-stone-900 dark:text-[#F1F0EC]'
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

          {/* Exness Traders' Sentiment Bar */}
          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full overflow-hidden flex gap-0.5 bg-stone-200 dark:bg-white/[0.08]">
              <div
                className="h-full bg-[#E11D48] transition-all duration-500"
                style={{ width: `${activeSentiment.sellers}%` }}
              />
              <div
                className="h-full bg-[#10B981] transition-all duration-500"
                style={{ width: `${activeSentiment.buyers}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-semibold tabular-nums">
              <span className="text-[#BE123C] dark:text-[#FB7185]">{activeSentiment.sellers}% Sellers</span>
              <span className="text-[9px] uppercase tracking-wider text-stone-400">Sentiment</span>
              <span className="text-[#059669] dark:text-[#2BD391]">{activeSentiment.buyers}% Buyers</span>
            </div>
          </div>
        </div>

        {/* Order Mode Tabs: Market vs Pending */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.07]">
          {(['MARKET', 'PENDING'] as const).map((mode) => {
            const disabledPending = mode === 'PENDING' && !terminalControls.pendingOrdersEnabled;
            return (
              <button
                key={mode}
                type="button"
                disabled={disabledPending}
                onClick={() => setOrderMode(mode)}
                className={`h-8 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed ${
                  orderMode === mode
                    ? 'bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                    : 'text-stone-600 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
                }`}
                title={disabledPending ? 'Pending orders are paused by administrator' : undefined}
              >
                {disabledPending && <Lock className="w-3 h-3" />}
                {mode === 'MARKET' ? 'Market' : 'Pending'}
              </button>
            );
          })}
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

          {/* Volume (Lots) Control + Preset Chips + Risk % Auto-Lot Calculator */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] gap-1">
              <span className="font-semibold text-stone-600 dark:text-[#98968F] flex items-center gap-1">
                Volume (Lots)
                {terminalControls.maxLotsPerOrder !== null && (
                  <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    Max {terminalControls.maxLotsPerOrder}
                  </span>
                )}
              </span>
              <span className="font-mono text-[10px] text-stone-500 dark:text-[#8E8C85] tabular-nums truncate">
                {(parsedVol * estContractSize).toLocaleString()} u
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
                max={maxAllowedLots}
                value={volume}
                onChange={(e) => {
                  setVolume(e.target.value);
                  setActiveRiskPct(null);
                }}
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

            {/* Lot Presets */}
            <div className="grid grid-cols-5 gap-1">
              {LOT_PRESETS.map((preset) => {
                const overCap = Number(preset) > maxAllowedLots;
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={overCap}
                    onClick={() => {
                      setVolume(preset);
                      setActiveRiskPct(null);
                    }}
                    className={`h-7 rounded-md text-[11px] font-mono font-semibold transition-colors disabled:opacity-35 ${
                      volume === preset
                        ? 'bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                        : 'bg-[#ECEAE4] dark:bg-[#0C0C0E] text-stone-600 dark:text-[#98968F] hover:bg-stone-300/70 dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>

            {/* Better-than-Exness Risk % Auto-Lot Calculator */}
            <div className="flex items-center gap-1 pt-0.5">
              <span
                className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#9A8050] dark:text-[#C2A773] shrink-0 pr-1"
                title="Auto-calculate exact lot size from Account Equity and Stop Loss distance"
              >
                <Calculator className="w-3 h-3" />
                Risk %
              </span>
              <div className="grid grid-cols-3 gap-1 flex-1">
                {RISK_PCT_PRESETS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => applyRiskPercent(pct)}
                    className={`h-7 rounded-md text-[10px] font-mono font-bold border transition-colors ${
                      activeRiskPct === pct
                        ? 'bg-[#9A8050]/18 border-[#9A8050] text-[#856D41] dark:bg-[#C2A773]/20 dark:border-[#C2A773] dark:text-[#C2A773]'
                        : 'bg-[#ECEAE4]/70 dark:bg-[#0C0C0E] border-stone-300/60 dark:border-white/[0.07] text-stone-600 dark:text-[#98968F] hover:border-[#9A8050]/60 dark:hover:border-[#C2A773]/60'
                    }`}
                    title={`Size lot for ${pct}% of equity risk`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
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
                    setActiveRiskPct(null);
                  }}
                  className="text-[10px] font-semibold text-stone-500 hover:text-[#E11D48]"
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
                            : 'text-[#E11D48]'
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
                    <label className="font-semibold text-[#BE123C] dark:text-[#FB7185]">
                      Stop Loss
                    </label>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        tpSlProjections.slUsd === null
                          ? 'text-stone-400'
                          : tpSlProjections.slUsd >= 0
                            ? 'text-[#059669] dark:text-[#2BD391]'
                            : 'text-[#E11D48]'
                      }`}
                    >
                      {tpSlProjections.slUsd !== null
                        ? formatSignedUsd(tpSlProjections.slUsd)
                        : 'Optional'}
                    </span>
                  </div>
                  <div className="flex items-center h-9 rounded-lg border border-stone-300/80 dark:border-white/[0.09] bg-[#FAF9F7] dark:bg-[#141418] overflow-hidden focus-within:border-[#E11D48]">
                    <button
                      type="button"
                      onClick={() => {
                        stepPriceField(
                          stopLoss,
                          setStopLoss,
                          -1,
                          estPrice
                            ? estPrice + (side === 'BUY' ? -1 : 1) * getPriceStep(activeQuote?.digits ?? 2) * 10
                            : undefined
                        );
                        setActiveRiskPct(null);
                      }}
                      className="w-8 h-full flex items-center justify-center text-stone-500 hover:bg-stone-200/70 dark:hover:bg-white/[0.07]"
                      aria-label="Decrease stop loss"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      step="any"
                      value={stopLoss}
                      onChange={(e) => {
                        setStopLoss(e.target.value);
                        setActiveRiskPct(null);
                      }}
                      placeholder="Price"
                      className="flex-1 min-w-0 h-full bg-transparent text-center font-mono text-xs font-semibold tabular-nums outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        stepPriceField(
                          stopLoss,
                          setStopLoss,
                          1,
                          estPrice
                            ? estPrice + (side === 'BUY' ? -1 : 1) * getPriceStep(activeQuote?.digits ?? 2) * 10
                            : undefined
                        );
                        setActiveRiskPct(null);
                      }}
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
            disabled={submitLocked}
            className={`w-full min-h-[44px] h-11 px-3 rounded-xl text-xs sm:text-sm font-bold text-white transition-all active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed shadow-md ${
              side === 'BUY'
                ? 'bg-gradient-to-r from-[#10B981] to-[#2BD391] hover:brightness-105 shadow-[#10B981]/20'
                : 'bg-gradient-to-r from-[#E11D48] to-[#BE123C] hover:brightness-105 shadow-[#E11D48]/20'
            }`}
          >
            {authRequired
              ? 'Sign in to trade'
              : !terminalControls.ordersEnabled
                ? 'Trading Paused (Close-Only)'
                : isSideDisabled(side)
                  ? `${side === 'BUY' ? 'Buy' : 'Sell'} Orders Paused`
                  : submitting
                    ? 'Executing…'
                    : `${side === 'BUY' ? 'Buy' : 'Sell'} ${parsedVol.toFixed(2)} ${activeSymbol} @ ${
                        estPrice && activeQuote ? estPrice.toFixed(activeQuote.digits) : 'MKT'
                      }`}
          </button>
        </form>
      </div>
    );
  };

  const renderDepthL2Panel = () => {
    const digits = activeQuote?.digits ?? 2;
    return (
      <div className="p-3 space-y-3 bg-[#FAF9F7] dark:bg-[#141418]">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-200/80 dark:border-white/[0.065]">
          <div className="flex items-center gap-2 min-w-0">
            <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="sm" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-stone-900 dark:text-[#F1F0EC] truncate">
                {activeSymbol} Depth (L2)
              </div>
              <div className="text-[10px] text-stone-500 dark:text-[#8E8C85] truncate">
                Click any price to pre-fill pending order
              </div>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded bg-[#10B981]/15 text-[#059669] dark:text-[#2BD391] text-[10px] font-bold shrink-0">
            LIVE
          </span>
        </div>

        {/* Bid / Ask Liquidity Ratio Bar */}
        <div className="space-y-1">
          <div className="h-1.5 w-full rounded-full overflow-hidden flex gap-0.5 bg-stone-200 dark:bg-white/[0.08]">
            <div
              className="h-full bg-[#10B981] transition-all duration-300"
              style={{ width: `${marketDepth.bidRatio}%` }}
            />
            <div
              className="h-full bg-[#E11D48] transition-all duration-300"
              style={{ width: `${100 - marketDepth.bidRatio}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono font-semibold tabular-nums">
            <span className="text-[#059669] dark:text-[#2BD391]">Bids {marketDepth.bidRatio}%</span>
            <span className="text-[#BE123C] dark:text-[#FB7185]">
              Asks {100 - marketDepth.bidRatio}%
            </span>
          </div>
        </div>

        {/* Column Header */}
        <div className="grid grid-cols-3 text-[10px] font-semibold uppercase tracking-wider text-stone-400 px-1">
          <span>Price</span>
          <span className="text-right">Lots</span>
          <span className="text-right">Total</span>
        </div>

        {/* Asks Ladder */}
        <div className="space-y-0.5">
          {marketDepth.asks.map((lvl, idx) => (
            <button
              key={`ask-${idx}`}
              type="button"
              onClick={() => {
                if (terminalControls.pendingOrdersEnabled) {
                  setOrderMode('PENDING');
                  setPendingKind('LIMIT');
                  setSide('SELL');
                  setTriggerPrice(lvl.price.toFixed(digits));
                }
                setRightPanelMode('ticket');
              }}
              className="relative w-full h-6 px-1.5 rounded overflow-hidden grid grid-cols-3 items-center font-mono text-[11px] tabular-nums hover:ring-1 hover:ring-[#E11D48]/50 transition-all"
            >
              <span
                className="pointer-events-none absolute right-0 top-0 bottom-0 bg-[#E11D48]/14 dark:bg-[#E11D48]/18"
                style={{ width: `${lvl.pct}%` }}
              />
              <span className="relative text-left font-semibold text-[#BE123C] dark:text-[#FB7185]">
                {lvl.price.toFixed(digits)}
              </span>
              <span className="relative text-right text-stone-700 dark:text-[#D5D2CA]">
                {lvl.size.toFixed(2)}
              </span>
              <span className="relative text-right text-stone-400 dark:text-[#8E8C85]">
                {lvl.cumSize.toFixed(2)}
              </span>
            </button>
          ))}
        </div>

        {/* Live Spread Mid Divider */}
        <div className="py-1.5 px-2.5 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.08] flex items-center justify-between font-mono text-[11px] tabular-nums">
          <span className="font-bold text-stone-900 dark:text-[#F1F0EC]">
            Mid {activeQuote ? activeQuote.mid.toFixed(digits) : '—'}
          </span>
          <span className="text-[#9A8050] dark:text-[#C2A773] font-semibold">
            Spread {activeQuote ? activeQuote.spread.toFixed(digits) : '—'}
          </span>
        </div>

        {/* Bids Ladder */}
        <div className="space-y-0.5">
          {marketDepth.bids.map((lvl, idx) => (
            <button
              key={`bid-${idx}`}
              type="button"
              onClick={() => {
                if (terminalControls.pendingOrdersEnabled) {
                  setOrderMode('PENDING');
                  setPendingKind('LIMIT');
                  setSide('BUY');
                  setTriggerPrice(lvl.price.toFixed(digits));
                }
                setRightPanelMode('ticket');
              }}
              className="relative w-full h-6 px-1.5 rounded overflow-hidden grid grid-cols-3 items-center font-mono text-[11px] tabular-nums hover:ring-1 hover:ring-[#10B981]/50 transition-all"
            >
              <span
                className="pointer-events-none absolute right-0 top-0 bottom-0 bg-[#10B981]/14 dark:bg-[#10B981]/18"
                style={{ width: `${lvl.pct}%` }}
              />
              <span className="relative text-left font-semibold text-[#059669] dark:text-[#2BD391]">
                {lvl.price.toFixed(digits)}
              </span>
              <span className="relative text-right text-stone-700 dark:text-[#D5D2CA]">
                {lvl.size.toFixed(2)}
              </span>
              <span className="relative text-right text-stone-400 dark:text-[#8E8C85]">
                {lvl.cumSize.toFixed(2)}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderCalendarNewsPanel = () => (
    <div className="p-3 space-y-2.5 bg-[#FAF9F7] dark:bg-[#141418]">
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.07] flex-1">
          {(['CALENDAR', 'NEWS'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFeedSubTab(tab)}
              className={`h-7 rounded-md text-[11px] font-bold flex items-center justify-center gap-1 transition-colors ${
                feedSubTab === tab
                  ? 'bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                  : 'text-stone-600 dark:text-[#98968F]'
              }`}
            >
              {tab === 'CALENDAR' ? <Calendar className="w-3 h-3" /> : <Newspaper className="w-3 h-3" />}
              {tab === 'CALENDAR' ? 'Calendar' : 'News'}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void loadMarketFeeds()}
          disabled={feedLoading}
          className="w-8 h-8 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.07] flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-white"
          title="Refresh calendar & news"
          aria-label="Refresh calendar and news"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${feedLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {feedSubTab === 'CALENDAR' ? (
        <div className="space-y-2">
          <div className="flex items-center gap-1">
            {(['ALL', 'HIGH'] as const).map((flt) => (
              <button
                key={flt}
                type="button"
                onClick={() => setCalendarImpactFilter(flt)}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                  calendarImpactFilter === flt
                    ? 'bg-[#9A8050]/18 text-[#856D41] dark:bg-[#C2A773]/20 dark:text-[#C2A773]'
                    : 'bg-[#ECEAE4] dark:bg-[#0C0C0E] text-stone-500'
                }`}
              >
                {flt === 'ALL' ? 'All Events' : 'High Impact'}
              </button>
            ))}
          </div>

          {feedLoading && !calendarEvents.length ? (
            <div className="py-10 text-center text-xs text-stone-500">Loading economic calendar…</div>
          ) : visibleCalendarEvents.length === 0 ? (
            <div className="py-10 text-center text-xs text-stone-500">
              No scheduled events found.
            </div>
          ) : (
            <div className="space-y-1.5">
              {visibleCalendarEvents.map((ev, idx) => {
                const imp = ev.impact.toLowerCase();
                const dotColor =
                  imp === 'high'
                    ? 'bg-[#E11D48]'
                    : imp === 'medium'
                      ? 'bg-amber-500'
                      : 'bg-stone-400';
                return (
                  <div
                    key={`${ev.title}-${ev.date}-${idx}`}
                    className="p-2 rounded-xl bg-[#ECEAE4]/60 dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.06] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-1.5 text-[10px]">
                      <span className="inline-flex items-center gap-1.5 font-bold">
                        <span className={`w-2 h-2 rounded-full ${dotColor}`} />
                        <span className="px-1.5 py-0.2 rounded bg-stone-200 dark:bg-white/[0.08] font-mono">
                          {ev.country}
                        </span>
                        <span className="uppercase text-stone-500">{ev.impact}</span>
                      </span>
                      <span className="font-mono text-stone-400">{formatRelativeTime(ev.date)}</span>
                    </div>
                    <div className="text-xs font-semibold text-stone-900 dark:text-[#F1F0EC] leading-snug">
                      {ev.title}
                    </div>
                    {(ev.forecast || ev.previous) && (
                      <div className="flex items-center gap-3 text-[10px] font-mono text-stone-500 dark:text-[#8E8C85]">
                        {ev.forecast && <span>Fcst: {ev.forecast}</span>}
                        {ev.previous && <span>Prev: {ev.previous}</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {feedLoading && !newsArticles.length ? (
            <div className="py-10 text-center text-xs text-stone-500">Loading live headlines…</div>
          ) : newsArticles.length === 0 ? (
            <div className="py-10 text-center text-xs text-stone-500">
              No market headlines available right now.
            </div>
          ) : (
            newsArticles.slice(0, 20).map((art) => (
              <a
                key={art.id}
                href={art.link}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-2.5 rounded-xl bg-[#ECEAE4]/60 dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.06] hover:border-[#9A8050]/60 dark:hover:border-[#C2A773]/60 transition-colors space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="px-1.5 py-0.5 rounded bg-[#9A8050]/15 text-[#856D41] dark:bg-[#C2A773]/18 dark:text-[#C2A773] font-bold">
                    {art.source}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-stone-400">
                    {formatRelativeTime(art.pubDate)}
                    <ExternalLink className="w-2.5 h-2.5" />
                  </span>
                </div>
                <div className="text-xs font-bold text-stone-900 dark:text-[#F1F0EC] leading-snug">
                  {art.title}
                </div>
                {art.summary && (
                  <p className="text-[11px] text-stone-500 dark:text-[#8E8C85] line-clamp-2 leading-relaxed">
                    {art.summary}
                  </p>
                )}
              </a>
            ))
          )}
        </div>
      )}
    </div>
  );

  const renderRiskPanel = () => {
    const healthLabel =
      marginLevel === null
        ? 'Optimal'
        : marginLevel >= 200
          ? 'Healthy'
          : marginLevel >= 100
            ? 'Caution'
            : marginLevel >= 60
              ? 'Margin Call'
              : 'Critical';

    const healthBadgeClass =
      marginLevel === null || marginLevel >= 200
        ? 'bg-[#10B981]/15 text-[#059669] dark:text-[#2BD391]'
        : marginLevel >= 100
          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
          : 'bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FB7185]';

    const healthBarPct =
      marginLevel === null ? 100 : Math.min(100, Math.max(4, Math.round((marginLevel / 300) * 100)));

    return (
      <div className="p-3 space-y-3 bg-[#FAF9F7] dark:bg-[#141418]">
        {/* Margin Health Header Card */}
        <div className="p-3 rounded-xl bg-[#ECEAE4]/70 dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.07] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-900 dark:text-[#F1F0EC]">
              Margin Health
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${healthBadgeClass}`}>
              {healthLabel}
            </span>
          </div>

          <div className="flex items-baseline justify-between font-mono tabular-nums">
            <span className={`text-xl font-extrabold ${getMarginLevelTone(marginLevel)}`}>
              {marginLevel !== null ? `${marginLevel.toFixed(0)}%` : '∞'}
            </span>
            <span className="text-[10px] text-stone-500 dark:text-[#8E8C85]">
              MC 60% · SO 20%
            </span>
          </div>

          <div className="h-2 w-full rounded-full overflow-hidden bg-stone-300/60 dark:bg-white/[0.08]">
            <div
              className={`h-full transition-all duration-500 ${
                marginLevel === null || marginLevel >= 200
                  ? 'bg-[#10B981]'
                  : marginLevel >= 100
                    ? 'bg-amber-500'
                    : 'bg-[#E11D48]'
              }`}
              style={{ width: `${healthBarPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-stone-500 dark:text-[#8E8C85]">
            <span>Margin Used: {marginUtilPct.toFixed(1)}%</span>
            <span>Lev 1:{selectedAccount?.leverage ?? 500}</span>
          </div>
        </div>

        {/* Account Balance / Equity / Free Margin / Floating PnL Grid */}
        <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono tabular-nums">
          <div className="p-2 rounded-xl bg-[#ECEAE4]/60 dark:bg-[#0C0C0E] border border-stone-300/50 dark:border-white/[0.06]">
            <div className="text-[10px] font-sans text-stone-500">Balance</div>
            <div className="font-bold text-stone-900 dark:text-[#F1F0EC] truncate">
              {selectedAccount
                ? formatUsdCents(selectedAccount.balanceCents, { hide: hideBalance })
                : '—'}
            </div>
          </div>
          <div className="p-2 rounded-xl bg-[#ECEAE4]/60 dark:bg-[#0C0C0E] border border-stone-300/50 dark:border-white/[0.06]">
            <div className="text-[10px] font-sans text-stone-500">Equity</div>
            <div className="font-bold text-stone-900 dark:text-[#F1F0EC] truncate">
              {selectedAccount ? formatUsdCents(equityCents, { hide: hideBalance }) : '—'}
            </div>
          </div>
          <div className="p-2 rounded-xl bg-[#ECEAE4]/60 dark:bg-[#0C0C0E] border border-stone-300/50 dark:border-white/[0.06]">
            <div className="text-[10px] font-sans text-stone-500">Used Margin</div>
            <div className="font-bold text-stone-900 dark:text-[#F1F0EC] truncate">
              {formatUsdCents(usedMarginCents, { hide: hideBalance })}
            </div>
          </div>
          <div className="p-2 rounded-xl bg-[#ECEAE4]/60 dark:bg-[#0C0C0E] border border-stone-300/50 dark:border-white/[0.06]">
            <div className="text-[10px] font-sans text-stone-500">Floating P/L</div>
            <div
              className={`font-bold truncate ${
                floatingCents >= 0 ? 'text-[#059669] dark:text-[#2BD391]' : 'text-[#E11D48]'
              }`}
            >
              {formatUsdCents(floatingCents, { sign: true, hide: hideBalance })}
            </div>
          </div>
        </div>

        {/* Open Exposure by Symbol */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-stone-400">
            <span>Open Exposure</span>
            <span>{liveOpenPositions.length} Pos</span>
          </div>
          {symbolExposure.length === 0 ? (
            <div className="py-5 text-center text-xs text-stone-500 rounded-xl bg-[#ECEAE4]/50 dark:bg-[#0C0C0E] border border-stone-300/50 dark:border-white/[0.06]">
              No active market exposure.
            </div>
          ) : (
            <div className="space-y-1">
              {symbolExposure.map((item) => (
                <button
                  key={item.symbol}
                  type="button"
                  onClick={() => selectSymbol(item.symbol)}
                  className="w-full min-h-[46px] p-2 rounded-xl bg-[#ECEAE4]/60 dark:bg-[#0C0C0E] border border-stone-300/50 dark:border-white/[0.06] hover:border-[#9A8050]/60 dark:hover:border-[#C2A773]/60 flex items-center justify-between text-left transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <InstrumentIcon
                      symbol={item.symbol}
                      category={quoteMap.get(item.symbol)?.category}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.symbol}</div>
                      <div className="text-[10px] font-mono text-stone-500">
                        {item.buyLots > 0 ? `B ${item.buyLots.toFixed(2)}` : ''}
                        {item.buyLots > 0 && item.sellLots > 0 ? ' · ' : ''}
                        {item.sellLots > 0 ? `S ${item.sellLots.toFixed(2)}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0 ml-2">
                    <div
                      className={`text-xs font-bold ${
                        item.pnlCents >= 0 ? 'text-[#059669] dark:text-[#2BD391]' : 'text-[#E11D48]'
                      }`}
                    >
                      {formatUsdCents(item.pnlCents, { sign: true })}
                    </div>
                    <div className="text-[10px] text-stone-400">
                      Mgn {formatUsdCents(item.marginCents)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <Link
            href={urls.deposit}
            className="min-h-[44px] h-10 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Wallet className="w-3.5 h-3.5" />
            Deposit
          </Link>
          <Link
            href={urls.dashboard}
            className="min-h-[44px] h-10 rounded-xl bg-[#ECEAE4] dark:bg-white/[0.08] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <LayoutDashboard className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
            Accounts
          </Link>
        </div>
      </div>
    );
  };

  const renderRightPanel = () => (
    <div className="flex flex-col h-full min-h-0 bg-[#FAF9F7] dark:bg-[#141418]">
      {/* Slim Exness+ Pro Tools Mode Switcher */}
      <div className="h-10 px-1.5 border-b border-stone-300/70 dark:border-white/[0.065] grid grid-cols-4 gap-1 items-center shrink-0">
        {(
          [
            { id: 'ticket' as const, label: 'Ticket', icon: SlidersHorizontal },
            { id: 'depth' as const, label: 'Depth L2', icon: Layers },
            { id: 'calendar' as const, label: 'News', icon: Newspaper },
            { id: 'risk' as const, label: 'Risk', icon: ShieldAlert },
          ] as const
        ).map((mode) => {
          const Icon = mode.icon;
          const active = rightPanelMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => setRightPanelMode(mode.id)}
              className={`h-7 rounded-md text-[10px] font-bold flex items-center justify-center gap-1 transition-colors ${
                active
                  ? 'bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                  : 'text-stone-500 dark:text-[#98968F] hover:bg-stone-200/70 dark:hover:bg-white/[0.06] hover:text-stone-900 dark:hover:text-white'
              }`}
              title={mode.label}
            >
              <Icon className="w-3 h-3 shrink-0" />
              <span className="truncate">{mode.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Mode Body */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {rightPanelMode === 'ticket' && renderOrderTicketBody()}
        {rightPanelMode === 'depth' && renderDepthL2Panel()}
        {rightPanelMode === 'calendar' && renderCalendarNewsPanel()}
        {rightPanelMode === 'risk' && renderRiskPanel()}
      </div>
    </div>
  );

  // ===== Bottom Portfolio Panel Body =====
  const renderPortfolioContent = () => (
    <div className="flex-1 min-h-0 overflow-auto bg-[#FAF9F7] dark:bg-[#141418]">
      {portfolioTab === 'OPEN' && (
        <>
          {/* Mobile Cards (< sm) */}
          <div className="sm:hidden divide-y divide-stone-200/80 dark:divide-white/[0.06]">
            {liveOpenPositions.length === 0 ? (
              <div className="py-10 text-center text-xs text-stone-500 dark:text-[#98968F]">
                No open positions on this account.
              </div>
            ) : (
              liveOpenPositions.map((p) => {
                const q = quoteMap.get(p.symbol);
                return (
                  <div key={p.id} className="p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => selectSymbol(p.symbol)}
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
                          <div className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-[#8E8C85]">
                            {p.openPrice.toFixed(p.digits)} →{' '}
                            {p.currentPrice !== null ? p.currentPrice.toFixed(p.digits) : '—'}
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
                        className="min-h-[44px] px-3 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] text-[11px] font-mono text-stone-600 dark:text-[#98968F] inline-flex items-center gap-1.5"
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
                        className="min-h-[44px] px-4 rounded-lg bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FB7185] hover:bg-[#E11D48] hover:text-white text-xs font-bold transition-colors"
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
              {liveOpenPositions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-stone-500 dark:text-[#98968F]">
                    No open positions on this account.
                  </td>
                </tr>
              ) : (
                liveOpenPositions.map((p) => {
                  const q = quoteMap.get(p.symbol);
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
                          <InstrumentIcon symbol={p.symbol} category={q?.category} size="xs" />
                          <span>{p.symbol}</span>
                        </button>
                      </td>
                      <td className="py-2 px-2 whitespace-nowrap">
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
                            : 'text-[#E11D48]'
                        }`}
                      >
                        {formatUsdCents(p.profitCents, { sign: true })}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleClosePosition(p.id)}
                          className="px-2.5 py-1 rounded-md bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FB7185] hover:bg-[#E11D48] hover:text-white text-[11px] font-bold transition-colors"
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
              <th className="py-2 px-2 font-semibold text-right hidden sm:table-cell">TP / SL</th>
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
                        {o.side === 'BUY' ? 'Buy' : 'Sell'} {o.orderType === 'LIMIT' ? 'Limit' : 'Stop'}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{o.volume.toFixed(2)}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{o.price}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      {currentP !== null && liveQ ? currentP.toFixed(liveQ.digits) : '—'}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-[11px] text-stone-500 hidden sm:table-cell">
                      {o.takeProfit ?? '—'} / {o.stopLoss ?? '—'}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleCancelPending(o.id)}
                        className="px-2.5 py-1 rounded-md bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FB7185] hover:bg-[#E11D48] hover:text-white text-[11px] font-bold transition-colors"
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
              <th className="py-2 px-2 font-semibold text-right hidden sm:table-cell">Reason</th>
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
                const q = quoteMap.get(c.symbol);
                return (
                  <tr key={c.id} className="hover:bg-stone-200/40 dark:hover:bg-white/[0.03]">
                    <td className="py-2 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => selectSymbol(c.symbol)}
                        className="inline-flex items-center gap-2 font-bold hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                      >
                        <InstrumentIcon symbol={c.symbol} category={q?.category} size="xs" />
                        <span>{c.symbol}</span>
                      </button>
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">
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
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{c.volume.toFixed(2)}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-stone-500 dark:text-[#98968F] whitespace-nowrap">
                      {c.openPrice} → {c.closePrice ?? '—'}
                    </td>
                    <td className="py-2 px-2 text-right text-[10px] font-semibold uppercase text-stone-400 hidden sm:table-cell">
                      {c.closeReason || 'MANUAL'}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        c.profitCents >= 0 ? 'text-[#059669] dark:text-[#2BD391]' : 'text-[#E11D48]'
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
    <div className="fixed inset-0 h-[100dvh] w-full max-w-full flex flex-col pt-[env(safe-area-inset-top,0px)] bg-[#F2F1EE] dark:bg-[#0C0C0E] text-[#181715] dark:text-[#F1F0EC] overflow-hidden overflow-x-clip select-none">
      {/* Clean Dropdown Backdrop on Mobile/Tablet */}
      {(accountMenuOpen || mobileMenuOpen) && (
        <div
          aria-hidden="true"
          onClick={() => {
            setAccountMenuOpen(false);
            setMobileMenuOpen(false);
          }}
          className="fixed inset-0 z-20 bg-black/25 dark:bg-black/45 md:bg-transparent md:dark:bg-transparent backdrop-blur-[1px] md:backdrop-blur-none"
        />
      )}

      {/* ===== 1. APPLE-MINIMAL MATTE OBSIDIAN-GOLD TOP BAR ===== */}
      <header className="h-[52px] md:h-12 shrink-0 bg-[#FAF9F7] dark:bg-[#141418] border-b border-stone-300/70 dark:border-white/[0.065] px-1.5 sm:px-2.5 lg:px-3 flex items-center justify-between gap-1 sm:gap-2 z-30 min-w-0 max-w-full">
        {/* Left: Goltree Brand + Instruments Sidebar Toggle + Multi-Symbol Open Tabs Strip */}
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1">
          <Link
            href={urls.dashboard}
            className="min-h-[44px] md:min-h-0 h-10 md:h-9 px-1.5 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.06] flex items-center gap-1.5 shrink-0 transition-colors"
            title="Goltree Personal Area"
          >
            <img src="/images/goltree-logo.png" alt="Goltree" className="h-6 w-6 object-contain shrink-0" />
            <span className="hidden sm:inline text-sm font-bold tracking-tight">
              <span className="text-[#181715] dark:text-[#F1F0EC]">Gol</span>
              <span className="text-[#9A8050] dark:text-[#C2A773]">tree</span>
            </span>
          </Link>

          {/* Instruments Sidebar Toggle (Tablet 768px+ / Desktop 1280px+) */}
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

          {/* Desktop / Large Tablet Multi-Symbol Open Tabs Strip (>= lg) */}
          <div className="hidden lg:flex items-center gap-1 min-w-0 flex-1 overflow-x-auto no-scrollbar">
            {openTabs.map((sym) => {
              const q = quoteMap.get(sym);
              const isActive = sym === activeSymbol;
              const up = (q?.changePct ?? 0) >= 0;
              const flash = tickFlashes[sym];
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
                  <InstrumentIcon symbol={sym} category={q?.category} size="xs" />
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold tracking-tight">{sym}</span>
                    {q && (
                      <span
                        className={`hidden xl:inline-flex items-center gap-1 text-[11px] font-mono tabular-nums transition-colors duration-300 ${
                          flash === 'up'
                            ? 'text-[#059669] dark:text-[#34D399]'
                            : flash === 'down'
                              ? 'text-[#BE123C] dark:text-[#FB7185]'
                              : 'opacity-85'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            up ? 'bg-[#10B981]' : 'bg-[#E11D48]'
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

          {/* Mobile & Small Tablet Active Symbol Picker (< lg) */}
          <button
            type="button"
            onClick={() => {
              setModalSearchQuery('');
              setSymbolSearchOpen(true);
            }}
            className="lg:hidden min-h-[40px] sm:min-h-0 h-10 md:h-9 px-2 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.08] flex items-center gap-1.5 min-w-0 max-w-[136px] sm:max-w-[175px]"
          >
            <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="xs" />
            <span className="text-[11px] sm:text-xs font-bold truncate">{activeSymbol}</span>
            <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-stone-400 shrink-0" />
          </button>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* One-Click Trading Switch (Tablet / Desktop) */}
          <button
            type="button"
            role="switch"
            aria-checked={oneClick}
            onClick={() => setOneClick((v) => !v)}
            className={`hidden md:flex h-8 px-2 rounded-lg items-center gap-1.5 text-xs font-semibold border transition-colors ${
              oneClick
                ? 'bg-[#9A8050]/15 border-[#9A8050]/40 text-[#856D41] dark:bg-[#C2A773]/15 dark:border-[#C2A773]/40 dark:text-[#C2A773]'
                : 'bg-[#ECEAE4]/70 dark:bg-[#0C0C0E] border-stone-300/60 dark:border-white/[0.07] text-stone-600 dark:text-[#98968F]'
            }`}
            title="Toggle One-Click Trading & On-Chart Overlay"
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

          {/* Account Switcher Pill / Zero-Account Gold CTA / Sign In */}
          {authRequired ? (
            <Link
              href={loginHref}
              className="min-h-[40px] md:min-h-0 h-10 md:h-9 px-3 rounded-lg bg-[#9A8050] hover:bg-[#A88D5B] dark:bg-[#C2A773] dark:hover:bg-[#CEB686] text-[#FAF9F6] dark:text-[#0C0C0E] text-xs font-bold inline-flex items-center whitespace-nowrap transition-colors"
            >
              Sign in
            </Link>
          ) : !accountsLoaded ? (
            <div className="h-9 w-20 sm:w-24 rounded-lg bg-stone-200/80 dark:bg-white/[0.06] animate-pulse shrink-0" />
          ) : accounts.length === 0 ? (
            <Link
              href={urls.newAccount}
              className="min-h-[40px] md:min-h-0 h-10 md:h-9 px-2.5 sm:px-3.5 rounded-lg bg-[#9A8050] hover:bg-[#A88D5B] dark:bg-[#C2A773] dark:hover:bg-[#CEB686] text-[#FAF9F6] dark:text-[#0C0C0E] text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 shadow-sm whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Open Acc</span>
              <span className="hidden sm:inline">Open Account</span>
            </Link>
          ) : (
            <div className="relative" ref={accountDropdownRef}>
              <div className="h-10 md:h-9 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.08] flex items-center overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAccountMenuOpen((o) => !o);
                  }}
                  className="h-full px-2 sm:px-2.5 flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs hover:bg-stone-300/40 dark:hover:bg-white/[0.05] transition-colors whitespace-nowrap"
                >
                  {selectedAccount && (
                    <span
                      className={`hidden sm:inline-block px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                        selectedAccount.mode === 'REAL'
                          ? 'bg-[#10B981]/18 text-[#059669] dark:text-[#2BD391]'
                          : 'bg-[#9A8050]/20 text-[#856D41] dark:text-[#C2A773]'
                      }`}
                    >
                      {selectedAccount.mode}
                    </span>
                  )}
                  {selectedAccount && (
                    <span className="hidden lg:inline font-mono text-[11px] font-semibold text-stone-500 dark:text-[#98968F]">
                      #{selectedAccount.number}
                    </span>
                  )}
                  <span className="font-mono font-bold tabular-nums text-stone-900 dark:text-[#F1F0EC]">
                    {selectedAccount
                      ? formatUsdCents(equityCents, { hide: hideBalance })
                      : '$0.00'}
                  </span>
                  <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-stone-400 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => setHideBalance((h) => !h)}
                  className="hidden sm:flex h-full px-2 border-l border-stone-300/70 dark:border-white/[0.08] text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-white items-center justify-center"
                  title={hideBalance ? 'Show balance' : 'Hide balance'}
                  aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
                >
                  {hideBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-[min(320px,calc(100vw-16px))] rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.1] shadow-2xl p-2 z-50">
                  <div className="px-2 py-1.5 flex items-center justify-between border-b border-stone-200 dark:border-white/[0.06] mb-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                      Trading Accounts
                    </span>
                    <button
                      type="button"
                      onClick={() => setHideBalance((h) => !h)}
                      className="min-h-[32px] px-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 hover:text-stone-900 dark:hover:text-white"
                    >
                      {hideBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {hideBalance ? 'Show' : 'Hide'}
                    </button>
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-1">
                    {accounts.map((acc) => {
                      const active = acc.id === selectedAccountId;
                      const accEquity = active
                        ? equityCents
                        : (acc.metrics?.equityCents ?? acc.balanceCents);
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => {
                            setSelectedAccountId(acc.id);
                            setAccountMenuOpen(false);
                          }}
                          className={`w-full min-h-[48px] px-2.5 py-2 rounded-lg text-left flex items-center justify-between transition-colors ${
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
                              {formatUsdCents(accEquity, { hide: hideBalance })}
                            </span>
                            {active && <Check className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-2 mt-1.5 border-t border-stone-200 dark:border-white/[0.06] flex gap-1.5">
                    <Link
                      href={urls.deposit}
                      className="flex-1 min-h-[40px] rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      Deposit
                    </Link>
                    <Link
                      href={urls.newAccount}
                      className="flex-1 min-h-[40px] rounded-lg bg-[#9A8050]/15 dark:bg-[#C2A773]/18 text-[#856D41] dark:text-[#C2A773] hover:bg-[#9A8050]/25 text-xs font-bold flex items-center justify-center gap-1 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      New Acc
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Deposit CTA (>= sm in top bar; also featured in Mobile Overflow Menu & Account Dropdown) */}
          <Link
            href={urls.deposit}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 h-9 md:h-8 px-3 rounded-lg bg-gradient-to-r from-[#10B981] to-[#2BD391] hover:brightness-105 text-white text-xs font-bold shadow-sm shrink-0 transition-all"
            title="Deposit Funds"
            aria-label="Deposit Funds"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Deposit</span>
          </Link>

          {/* Audio Beep Toggle (Desktop/Tablet) */}
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="hidden md:flex w-8 h-8 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.07] items-center justify-center text-stone-500 dark:text-[#98968F]"
            title={soundEnabled ? 'Mute trade sound alerts' : 'Enable trade sound alerts'}
            aria-label={soundEnabled ? 'Mute trade sounds' : 'Enable trade sounds'}
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773]" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>

          {/* Theme Toggle (visible on >= 380px; also in Mobile Overflow Menu for 320px screens) */}
          <button
            type="button"
            onClick={toggleTheme}
            className="hidden min-[380px]:flex min-w-[36px] min-h-[40px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.07] items-center justify-center text-stone-600 dark:text-[#D5D2CA] shrink-0"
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
            href={urls.dashboard}
            className="hidden lg:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] hover:bg-stone-300/70 dark:hover:bg-white/[0.08] border border-stone-300/60 dark:border-white/[0.07] text-xs font-semibold"
          >
            <LayoutDashboard className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
            <span>PA</span>
          </Link>

          {/* Admin Quick Link */}
          {user?.role === 'ADMIN' && (
            <Link
              href={urls.admin}
              className="hidden lg:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#8B78B5]/15 text-[#6E5C94] dark:text-[#B4A3DB] hover:bg-[#8B78B5]/25 text-xs font-bold shrink-0"
              title="Admin Console"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Admin</span>
            </Link>
          )}

          {/* Mobile & Tablet Overflow Menu (< lg) */}
          <div className="relative lg:hidden" ref={mobileMenuRef}>
            <button
              type="button"
              onClick={() => {
                setAccountMenuOpen(false);
                setMobileMenuOpen((o) => !o);
              }}
              className="min-w-[40px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.07] flex items-center justify-center"
              aria-label="Menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            {mobileMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-[min(240px,calc(100vw-16px))] rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.1] shadow-2xl p-1.5 z-50 space-y-1 text-xs">
                <Link
                  href={urls.deposit}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full min-h-[44px] px-2.5 py-2 rounded-lg bg-[#10B981]/12 hover:bg-[#10B981]/20 flex items-center gap-2 font-bold text-[#059669] dark:text-[#2BD391]"
                >
                  <Wallet className="w-4 h-4" />
                  Deposit Funds
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setOneClick((v) => !v);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full min-h-[44px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center justify-between"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <Zap className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
                    One-Click Trading
                  </span>
                  <span className={`font-bold ${oneClick ? 'text-[#10B981]' : 'text-stone-400'}`}>
                    {oneClick ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSoundEnabled((s) => !s);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full min-h-[44px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center justify-between"
                >
                  <span className="flex items-center gap-2 font-medium">
                    {soundEnabled ? (
                      <Volume2 className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5 text-stone-400" />
                    )}
                    Trade Sound Alerts
                  </span>
                  <span className={`font-bold ${soundEnabled ? 'text-[#10B981]' : 'text-stone-400'}`}>
                    {soundEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleTheme();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full min-h-[44px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center justify-between"
                >
                  <span className="flex items-center gap-2 font-medium">
                    {resolvedTheme === 'dark' ? (
                      <Sun className="w-3.5 h-3.5 text-[#C2A773]" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-[#9A8050]" />
                    )}
                    Appearance
                  </span>
                  <span className="font-bold text-stone-500 dark:text-[#98968F]">
                    {resolvedTheme === 'dark' ? 'Dark' : 'Light'}
                  </span>
                </button>
                <Link
                  href={urls.dashboard}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full min-h-[44px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center gap-2 font-medium"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
                  Personal Area
                </Link>
                <Link
                  href={urls.newAccount}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full min-h-[44px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center gap-2 font-medium text-[#856D41] dark:text-[#C2A773]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Open Account
                </Link>
                {user?.role === 'ADMIN' && (
                  <Link
                    href={urls.admin}
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full min-h-[44px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center gap-2 font-semibold text-[#8B78B5]"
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

      {/* ===== Admin Terminal Pause Banner ===== */}
      {!terminalControls.ordersEnabled && (
        <div
          role="alert"
          className="shrink-0 px-3 py-1.5 bg-gradient-to-r from-amber-500/18 via-rose-500/15 to-amber-500/18 border-b border-amber-500/35 text-amber-900 dark:text-amber-200 flex items-center justify-center gap-2 text-[11px] sm:text-xs font-semibold"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="truncate">
            {terminalControls.ordersOffMessage || 'Trading is temporarily paused by administrator'}
          </span>
          <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-amber-500/20 text-[10px] font-bold uppercase shrink-0">
            Close-only active
          </span>
        </div>
      )}

      {/* ===== Mobile & Small Tablet Horizontal Scrollable Multi-Symbol Open Tabs Strip (< lg) ===== */}
      <div className="lg:hidden h-10 shrink-0 bg-[#FAF9F7] dark:bg-[#141418] border-b border-stone-300/70 dark:border-white/[0.065] px-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {openTabs.map((sym) => {
          const q = quoteMap.get(sym);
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
              className={`h-8 px-2 rounded-lg flex items-center gap-1.5 shrink-0 text-[11px] font-bold transition-colors border ${
                isActive
                  ? 'bg-[#9A8050]/15 border-[#9A8050]/50 text-stone-900 dark:bg-[#C2A773]/18 dark:border-[#C2A773]/45 dark:text-[#F1F0EC]'
                  : 'border-transparent text-stone-500 dark:text-[#98968F]'
              }`}
            >
              <InstrumentIcon symbol={sym} category={q?.category} size="xs" />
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
          className="w-8 h-8 rounded-lg border border-dashed border-stone-300 dark:border-white/[0.15] flex items-center justify-center text-stone-500 dark:text-[#98968F] shrink-0"
          aria-label="Add symbol tab"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* ===== 2 & 3. MAIN WORKSPACE (3-Pane Top + Bottom Portfolio Panel) ===== */}
      <div className="flex-1 min-h-0 flex flex-col gap-1 overflow-hidden">
        {/* Top Row: Left Instruments + Center Chart + Right Order Panel */}
        <div className="flex-1 min-h-0 flex gap-1 overflow-hidden relative">
          {/* Desktop Docked Left Collapsible Instruments Panel (1280px+ / xl+) */}
          {desktopSidebarOpen && (
            <aside className="hidden xl:flex w-[280px] shrink-0 border-r border-stone-300/70 dark:border-white/[0.065] flex-col min-h-0 overflow-hidden">
              {renderInstrumentsContent(false)}
            </aside>
          )}

          {/* Tablet Slide-over Instruments Drawer (768px–1279px / md..xl) */}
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

          {/* Mobile Full-Height Instruments View (< 768px / < md) */}
          <div
            className={`${
              mobileTab === 'instruments' ? 'flex' : 'hidden'
            } md:hidden flex-1 min-h-0 flex-col overflow-hidden`}
          >
            {renderInstrumentsContent(true)}
          </div>

          {/* Center TradingView Chart */}
          <main
            className={`${
              mobileTab === 'chart' ? 'flex' : 'hidden'
            } md:flex flex-1 min-w-0 min-h-0 bg-[#FAF9F7] dark:bg-[#141418] relative flex-col overflow-hidden`}
          >
            <div className="flex-1 min-h-0 w-full relative">
              <TradingViewChart
                symbol={activeSymbol}
                interval="15"
                theme={resolvedTheme}
                accountType={accountType}
                onSymbolChange={selectSymbol}
                positions={liveOpenPositions}
                pendingOrders={pendingOrders}
                onClosePosition={handleClosePosition}
                onCancelOrder={handleCancelPending}
              />

              {/* Floating On-Chart One-Click Quick-Trade Overlay (Exness Style, Desktop/Tablet) */}
              {oneClick && activeQuote && (
                <div className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-[#FAF9F7]/92 dark:bg-[#141418]/90 backdrop-blur-md border border-stone-300/80 dark:border-white/[0.14] shadow-2xl absolute top-12 left-14 z-20">
                  <button
                    type="button"
                    disabled={submitting || authRequired || isSideDisabled('SELL')}
                    onClick={() => void executeOrder('SELL', 'MARKET')}
                    className="h-10 px-2.5 rounded-lg bg-[#E11D48] hover:brightness-110 active:scale-[0.98] text-white flex flex-col items-start justify-center leading-none disabled:opacity-45 transition-all"
                    title={`1-Click Sell ${parsedVol.toFixed(2)} ${activeSymbol}`}
                  >
                    <span className="text-[9px] font-bold uppercase tracking-wider opacity-90">
                      Sell
                    </span>
                    <span className="text-xs font-mono font-bold tabular-nums mt-0.5">
                      {activeQuote.bid.toFixed(activeQuote.digits)}
                    </span>
                  </button>

                  <div className="flex flex-col items-center px-1">
                    <div className="flex items-center h-6 rounded-md bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.1] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => stepVolume(-0.01)}
                        className="w-5 h-full flex items-center justify-center text-stone-500 hover:bg-stone-300/60 dark:hover:bg-white/[0.08]"
                        aria-label="Decrease quick-trade lots"
                      >
                        <Minus className="w-2.5 h-2.5" />
                      </button>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        max={maxAllowedLots}
                        value={volume}
                        onChange={(e) => {
                          setVolume(e.target.value);
                          setActiveRiskPct(null);
                        }}
                        className="w-12 h-full bg-transparent text-center font-mono text-[11px] font-bold tabular-nums outline-none"
                        aria-label="Quick-trade lot volume"
                      />
                      <button
                        type="button"
                        onClick={() => stepVolume(0.01)}
                        className="w-5 h-full flex items-center justify-center text-stone-500 hover:bg-stone-300/60 dark:hover:bg-white/[0.08]"
                        aria-label="Increase quick-trade lots"
                      >
                        <Plus className="w-2.5 h-2.5" />
                      </button>
                    </div>
                    <span className="text-[9px] font-mono text-stone-500 dark:text-[#98968F] tabular-nums mt-0.5">
                      Spr {activeQuote.spread.toFixed(activeQuote.digits)}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={submitting || authRequired || isSideDisabled('BUY')}
                    onClick={() => void executeOrder('BUY', 'MARKET')}
                    className="h-10 px-2.5 rounded-lg bg-[#10B981] hover:brightness-110 active:scale-[0.98] text-white flex flex-col items-end justify-center leading-none disabled:opacity-45 transition-all"
                    title={`1-Click Buy ${parsedVol.toFixed(2)} ${activeSymbol}`}
                  >
                    <span className="text-[9px] font-bold uppercase tracking-wider opacity-90">
                      Buy
                    </span>
                    <span className="text-xs font-mono font-bold tabular-nums mt-0.5">
                      {activeQuote.ask.toFixed(activeQuote.digits)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOneClick(false)}
                    className="w-6 h-6 rounded-md hover:bg-stone-200/80 dark:hover:bg-white/[0.08] flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-white"
                    title="Hide One-Click overlay"
                    aria-label="Hide One-Click overlay"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>

            {/* Mobile Sticky Floating Dual Sell / Buy Action Bar on Chart Tab (< 768px) */}
            {activeQuote && (
              <div className="md:hidden absolute left-2 right-2 bottom-2.5 z-20 pointer-events-auto">
                <div className="relative grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={submitting || isSideDisabled('SELL')}
                    onClick={() => handleMobileFloatingTrade('SELL')}
                    className={`min-h-[48px] h-12 px-3 rounded-xl bg-[#E11D48] active:scale-[0.98] text-white shadow-lg flex flex-col items-start justify-center leading-tight disabled:opacity-45 transition-all duration-300 ${
                      tickFlashes[activeSymbol] === 'down' ? 'ring-2 ring-[#FB7185]/70' : ''
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase opacity-90 flex items-center gap-1">
                      Sell {oneClick ? `(${volume})` : ''}
                      {oneClick && !isSideDisabled('SELL') && <Zap className="w-2.5 h-2.5 fill-white" />}
                    </span>
                    <span className="text-sm font-mono font-bold tabular-nums">
                      {activeQuote.bid.toFixed(activeQuote.digits)}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting || isSideDisabled('BUY')}
                    onClick={() => handleMobileFloatingTrade('BUY')}
                    className={`min-h-[48px] h-12 px-3 rounded-xl bg-[#10B981] active:scale-[0.98] text-white shadow-lg flex flex-col items-end justify-center leading-tight disabled:opacity-45 transition-all duration-300 ${
                      tickFlashes[activeSymbol] === 'up' ? 'ring-2 ring-[#34D399]/70' : ''
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase opacity-90 flex items-center gap-1">
                      {oneClick && !isSideDisabled('BUY') && <Zap className="w-2.5 h-2.5 fill-white" />}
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

          {/* Mobile Full-Height Trade / Pro Tools View (< 768px) */}
          <div
            className={`${
              mobileTab === 'trade' ? 'flex' : 'hidden'
            } md:hidden flex-1 min-h-0 bg-[#FAF9F7] dark:bg-[#141418] flex-col overflow-hidden`}
          >
            {renderRightPanel()}
          </div>

          {/* Right Exness+ Order & Pro Tools Panel (Tablet 300px, Desktop 320px) */}
          <aside className="hidden md:flex w-[300px] xl:w-[320px] shrink-0 bg-[#FAF9F7] dark:bg-[#141418] border-l border-stone-300/70 dark:border-white/[0.065] flex-col min-h-0 overflow-hidden">
            {renderRightPanel()}
          </aside>
        </div>

        {/* ===== 3. EXNESS+ BOTTOM PORTFOLIO PANEL (Tablet/Desktop collapsible + Mobile Portfolio Tab) ===== */}
        <section
          className={`${
            mobileTab === 'portfolio' ? 'flex flex-1 min-h-0' : 'hidden'
          } md:flex md:flex-none flex-col bg-[#FAF9F7] dark:bg-[#141418] border-t border-stone-300/70 dark:border-white/[0.065] overflow-hidden transition-all ${
            portfolioOpen ? 'md:h-[225px]' : 'md:h-10'
          }`}
          aria-label="Portfolio"
        >
          {/* Portfolio Header Bar */}
          <div className="h-10 px-2.5 border-b border-stone-200/80 dark:border-white/[0.065] flex items-center justify-between gap-2 shrink-0 overflow-x-auto no-scrollbar">
            {/* Tabs: Open (N), Pending (N), Closed (N) */}
            <div className="flex items-center gap-1 shrink-0">
              {(
                [
                  { id: 'OPEN', label: 'Open', count: liveOpenPositions.length },
                  { id: 'PENDING', label: 'Pending', count: pendingOrders.length },
                  { id: 'CLOSED', label: 'Closed', count: closedPositions.length },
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
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                        active
                          ? 'bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                          : 'bg-stone-200 dark:bg-white/[0.1] text-stone-600 dark:text-[#D5D2CA]'
                      }`}
                    >
                      {t.count}
                    </span>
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
                      {formatUsdCents(equityCents, { hide: hideBalance })}
                    </strong>
                  </span>
                  <span className="hidden xl:inline text-stone-500 dark:text-[#8E8C85]">
                    Margin:{' '}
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
                  <span className="hidden xl:inline text-stone-500 dark:text-[#8E8C85]">
                    Level:{' '}
                    <strong className={getMarginLevelTone(marginLevel)}>
                      {marginLevel !== null ? `${marginLevel.toFixed(0)}%` : '∞'}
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
                </>
              )}
            </div>

            {/* Bulk Close Actions (Close Profitable / Close Losing / Close All) + Collapse Toggle */}
            <div className="flex items-center gap-1 shrink-0">
              {liveOpenPositions.length > 1 && profitablePositions.length > 0 && (
                <button
                  type="button"
                  disabled={closingBulk !== null}
                  onClick={() => void handleBulkClose('PROFIT')}
                  className="h-7 px-2 rounded-md bg-[#10B981]/15 text-[#059669] dark:text-[#2BD391] hover:bg-[#10B981] hover:text-white text-[10px] sm:text-[11px] font-bold transition-colors disabled:opacity-50 whitespace-nowrap"
                  title={`Close ${profitablePositions.length} profitable position(s)`}
                >
                  {closingBulk === 'PROFIT'
                    ? 'Closing…'
                    : `Close Profitable (${profitablePositions.length})`}
                </button>
              )}
              {liveOpenPositions.length > 1 && losingPositions.length > 0 && (
                <button
                  type="button"
                  disabled={closingBulk !== null}
                  onClick={() => void handleBulkClose('LOSS')}
                  className="h-7 px-2 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400 hover:bg-amber-500 hover:text-white text-[10px] sm:text-[11px] font-bold transition-colors disabled:opacity-50 whitespace-nowrap"
                  title={`Close ${losingPositions.length} losing position(s)`}
                >
                  {closingBulk === 'LOSS'
                    ? 'Closing…'
                    : `Close Losing (${losingPositions.length})`}
                </button>
              )}
              {liveOpenPositions.length > 0 && (
                <button
                  type="button"
                  disabled={closingBulk !== null}
                  onClick={() => void handleBulkClose('ALL')}
                  className="h-7 px-2.5 rounded-md bg-[#E11D48]/15 text-[#BE123C] dark:text-[#FB7185] hover:bg-[#E11D48] hover:text-white text-[10px] sm:text-[11px] font-bold transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {closingBulk === 'ALL' ? 'Closing…' : 'Close All'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setPortfolioOpen((o) => !o)}
                className="hidden md:flex w-7 h-7 rounded-md hover:bg-stone-200/70 dark:hover:bg-white/[0.08] items-center justify-center text-stone-500 dark:text-[#98968F]"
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

          {/* Mobile & Small Tablet Metrics Strip inside Portfolio (< lg) */}
          {selectedAccount && (
            <div className="lg:hidden grid grid-cols-3 gap-2 px-3 py-2 bg-[#ECEAE4]/70 dark:bg-[#0C0C0E] border-b border-stone-200 dark:border-white/[0.06] text-[11px] font-mono tabular-nums shrink-0">
              <div>
                <div className="text-[10px] text-stone-400">Equity</div>
                <div className="font-bold truncate">
                  {formatUsdCents(equityCents, { hide: hideBalance })}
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
                    floatingCents >= 0 ? 'text-[#059669] dark:text-[#2BD391]' : 'text-[#E11D48]'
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

      {/* ===== 4. MOBILE FIXED BOTTOM 4-TAB BAR (< 768px / < md) ===== */}
      <nav
        className="md:hidden shrink-0 min-h-[58px] bg-[#FAF9F7] dark:bg-[#141418] border-t border-stone-300/80 dark:border-white/[0.08] grid grid-cols-4 pb-[env(safe-area-inset-bottom,0px)] z-30"
        aria-label="Mobile terminal navigation"
      >
        {(
          [
            { id: 'instruments' as const, label: 'Instruments', icon: List, badge: 0 },
            { id: 'chart' as const, label: 'Chart', icon: CandlestickChart, badge: 0 },
            { id: 'trade' as const, label: 'Trade', icon: SlidersHorizontal, badge: 0 },
            { id: 'portfolio' as const, label: 'Portfolio', icon: Briefcase, badge: liveOpenPositions.length },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mobileTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileTab(tab.id)}
              className={`relative min-h-[50px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                active
                  ? 'text-[#9A8050] dark:text-[#C2A773]'
                  : 'text-stone-500 dark:text-[#98968F]'
              }`}
            >
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#9A8050] dark:bg-[#C2A773]" />
              )}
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
              : 'bg-[#E11D48] border-[#FB7185] text-white'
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
              const up = q.changePct >= 0;
              const isOpenTab = openTabs.includes(q.symbol);
              return (
                <button
                  key={q.symbol}
                  type="button"
                  onClick={() => selectSymbol(q.symbol)}
                  className={`w-full min-h-[50px] py-2.5 px-2.5 rounded-lg flex items-center justify-between text-left transition-colors ${
                    q.symbol === activeSymbol
                      ? 'bg-[#9A8050]/15 dark:bg-[#C2A773]/16'
                      : 'hover:bg-stone-200/60 dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <InstrumentIcon symbol={q.symbol} category={q.category} size="md" />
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
                        up ? 'text-[#059669] dark:text-[#2BD391]' : 'text-[#E11D48]'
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
            <label className="block text-xs font-semibold text-[#BE123C] dark:text-[#FB7185] mb-1">
              Stop Loss
            </label>
            <input
              type="number"
              step="any"
              value={editSl}
              onChange={(e) => setEditSl(e.target.value)}
              placeholder="Leave blank to remove"
              className="w-full h-10 px-3 rounded-xl bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.1] text-sm font-mono outline-none focus:border-[#E11D48]"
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
        <div className="fixed inset-0 h-[100dvh] w-full bg-[#F2F1EE] dark:bg-[#0C0C0E] flex items-center justify-center">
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
