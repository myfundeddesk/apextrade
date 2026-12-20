'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  Bell,
  Briefcase,
  Calculator,
  CandlestickChart,
  Check,
  ChevronDown,
  ChevronUp,
  Columns2,
  Crosshair,
  Eye,
  EyeOff,
  Gauge,
  Grid2x2,
  HelpCircle,
  Layers,
  LayoutDashboard,
  List,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  Minus,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Rows2,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Square,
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
  type AccountType,
  type PublicUser,
  type Side,
} from '@/lib/types';
import {
  DomAndTapePanel,
  PriceAlertsPanel,
  RiskCalculatorPanel,
  ShortcutsModal,
  TechnicalSignalsCalendarPanel,
  convertToUsdClient,
  fallbackContractSize,
  getPriceStep,
  inferQuoteCurrency,
  type AccountItem,
  type ActivityLogItem,
  type CalendarEventItem,
  type ChartInterval,
  type ChartLayoutMode,
  type ChartPane,
  type ClosedPositionItem,
  type InstrumentSpec,
  type NewsArticleItem,
  type OpenPositionItem,
  type PendingOrderItem,
  type PriceAlertItem,
  type QuoteItem,
  type TapePrint,
  type TerminalControls,
} from './_components/ProToolsPanels';
import { ScalperPad } from './_components/ScalperPad';
import {
  BottomAccountManager,
  type AccountManagerTab,
} from './_components/BottomAccountManager';

const DEFAULT_TERMINAL_CONTROLS: TerminalControls = {
  ordersEnabled: true,
  ordersOffMessage: '',
  buyEnabled: true,
  sellEnabled: true,
  pendingOrdersEnabled: true,
  maxLotsPerOrder: null,
};

const DEFAULT_TABS = ['XAUUSD', 'BTCUSD', 'EURUSD', 'US500'] as const;
const DEFAULT_FAVORITES = ['XAUUSD', 'BTCUSD', 'EURUSD', 'GBPUSD', 'ETHUSD', 'US500'] as const;
const DEFAULT_PANES: ChartPane[] = [
  { id: 'pane-0', symbol: 'XAUUSD', interval: '15' },
  { id: 'pane-1', symbol: 'BTCUSD', interval: '15' },
  { id: 'pane-2', symbol: 'EURUSD', interval: '60' },
  { id: 'pane-3', symbol: 'US500', interval: '15' },
];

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

const CHART_TIMEFRAMES: { label: string; value: ChartInterval }[] = [
  { label: '1m', value: '1' },
  { label: '5m', value: '5' },
  { label: '15m', value: '15' },
  { label: '1H', value: '60' },
  { label: '4H', value: '240' },
  { label: '1D', value: '1D' },
];

const LOT_PRESETS = ['0.01', '0.05', '0.10', '0.50', '1.00'] as const;

const TABS_STORAGE_KEY = 'goltree-webtrading-tabs';
const FAVORITES_STORAGE_KEY = 'goltree-webtrading-favorites';
const SOUND_STORAGE_KEY = 'goltree-webtrading-sound';
const LAYOUT_STORAGE_KEY = 'goltree_tv_layout_v2';
const ALERTS_STORAGE_KEY = 'goltree_tv_alerts_v1';

type InstrumentCatId = (typeof INSTRUMENT_CATEGORIES)[number]['id'];
type ModalCatId = (typeof MODAL_CATEGORIES)[number]['id'];
type MobileTab = 'instruments' | 'chart' | 'trade' | 'portfolio';
type RightPanelMode = 'ticket' | 'dom' | 'signals' | 'alerts' | 'calc';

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
    (obj.terminal && typeof obj.terminal === 'object'
      ? (obj.terminal as Record<string, unknown>)
      : null) ||
    (obj.controls && typeof obj.controls === 'object'
      ? (obj.controls as Record<string, unknown>)
      : null) ||
    (obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as Record<string, unknown>)
      : null) ||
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
    ordersOffMessage: readStr(
      ['ordersOffMessage', 'trading.ordersOffMessage', 'terminal.ordersOffMessage'],
      ''
    ),
    buyEnabled: readBool(['buyEnabled', 'trading.buyEnabled', 'terminal.buyEnabled'], true),
    sellEnabled: readBool(['sellEnabled', 'trading.sellEnabled', 'terminal.sellEnabled'], true),
    pendingOrdersEnabled: readBool(
      ['pendingOrdersEnabled', 'trading.pendingOrdersEnabled', 'terminal.pendingOrdersEnabled'],
      true
    ),
    maxLotsPerOrder: readNum([
      'maxLotsPerOrder',
      'trading.maxLotsPerOrder',
      'terminal.maxLotsPerOrder',
    ]),
  };
}

function playTradeChime(kind: 'ok' | 'err' | 'close' | 'alert') {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'err' ? 'triangle' : 'sine';

    if (kind === 'alert') {
      osc.frequency.setValueAtTime(784, now);
      osc.frequency.setValueAtTime(1046.5, now + 0.08);
      osc.frequency.setValueAtTime(1318.5, now + 0.16);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.34);
    } else {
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
    }

    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 400);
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
  const [terminalControls, setTerminalControls] = useState<TerminalControls>(
    DEFAULT_TERMINAL_CONTROLS
  );

  // Market Quotes, Instrument Specs & Time & Sales Tape
  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [instruments, setInstruments] = useState<InstrumentSpec[]>([]);
  const [tickFlashes, setTickFlashes] = useState<Record<string, 'up' | 'down'>>({});
  const [tapePrints, setTapePrints] = useState<TapePrint[]>([]);
  const [openTabs, setOpenTabs] = useState<string[]>([...DEFAULT_TABS]);
  const [favorites, setFavorites] = useState<string[]>([...DEFAULT_FAVORITES]);
  const [storageHydrated, setStorageHydrated] = useState(false);

  // True Multi-Chart Workspace Layout State
  const [layoutMode, setLayoutMode] = useState<ChartLayoutMode>('1');
  const [panes, setPanes] = useState<ChartPane[]>(() =>
    urlSymbol
      ? [{ id: 'pane-0', symbol: urlSymbol, interval: '15' }, ...DEFAULT_PANES.slice(1)]
      : DEFAULT_PANES
  );
  const [activePaneIndex, setActivePaneIndex] = useState(0);
  const [symbolPickerPaneIdx, setSymbolPickerPaneIdx] = useState<number | null>(null);

  const activePane = panes[activePaneIndex] || panes[0];
  const activeSymbol = activePane.symbol;

  // Instruments Panel Filters
  const [instrumentCat, setInstrumentCat] = useState<InstrumentCatId>('POPULAR');
  const [searchQuery, setSearchQuery] = useState('');

  // Orders & Positions
  const [openPositions, setOpenPositions] = useState<OpenPositionItem[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PendingOrderItem[]>([]);
  const [closedPositions, setClosedPositions] = useState<ClosedPositionItem[]>([]);

  // Workspace Panels & Tools
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [tabletDrawerOpen, setTabletDrawerOpen] = useState(false);
  const [portfolioOpen, setPortfolioOpen] = useState(true);
  const [accountManagerTab, setAccountManagerTab] = useState<AccountManagerTab>('OPEN');
  const [mobileTab, setMobileTab] = useState<MobileTab>('chart');
  const [rightPanelMode, setRightPanelMode] = useState<RightPanelMode>('ticket');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [scalperOpen, setScalperOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [ticketCalcOpen, setTicketCalcOpen] = useState(false);

  // Alerts & Live Activity Log
  const [priceAlerts, setPriceAlerts] = useState<PriceAlertItem[]>([]);
  const [activityLog, setActivityLog] = useState<ActivityLogItem[]>([]);

  // Calendar & News Data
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
  const [triggerPrice, setTriggerPrice] = useState('');
  const [showTpSl, setShowTpSl] = useState(true);
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [closingBulk, setClosingBulk] = useState<'ALL' | 'PROFIT' | 'LOSS' | 'BE' | null>(null);
  const [orderFeedback, setOrderFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Modify Open Position Modal
  const [editingPos, setEditingPos] = useState<OpenPositionItem | null>(null);
  const [editSl, setEditSl] = useState('');
  const [editTp, setEditTp] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Modify Pending Order Modal
  const [editingPending, setEditingPending] = useState<PendingOrderItem | null>(null);
  const [editPendingPrice, setEditPendingPrice] = useState('');
  const [editPendingSl, setEditPendingSl] = useState('');
  const [editPendingTp, setEditPendingTp] = useState('');
  const [savingPendingEdit, setSavingPendingEdit] = useState(false);

  const accountDropdownRef = useRef<HTMLDivElement | null>(null);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const alertsRef = useRef(priceAlerts);
  alertsRef.current = priceAlerts;
  const pendingQuotesRef = useRef<QuoteItem[] | null>(null);
  const prevBidsRef = useRef<Record<string, number>>({});
  const flashExpiryRef = useRef<Record<string, { dir: 'up' | 'down'; until: number }>>({});

  const appendLog = useCallback(
    (
      kind: ActivityLogItem['kind'],
      level: ActivityLogItem['level'],
      message: string,
      symbol?: string
    ) => {
      setActivityLog((prev) =>
        [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            time: Date.now(),
            kind,
            level,
            message,
            symbol,
          },
          ...prev,
        ].slice(0, 120)
      );
    },
    []
  );

  const notifyUser = useCallback(
    (
      kind: 'ok' | 'err',
      text: string,
      chimeKind?: 'ok' | 'err' | 'close' | 'alert',
      logKind: ActivityLogItem['kind'] = 'ORDER'
    ) => {
      setOrderFeedback({ kind, text });
      appendLog(logKind, kind, text);
      if (soundEnabledRef.current) {
        playTradeChime(chimeKind ?? kind);
      }
    },
    [appendLog]
  );

  // Hydrate tabs, favorites, sound, multi-chart layout, and price alerts from localStorage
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

      const savedLayoutRaw = localStorage.getItem(LAYOUT_STORAGE_KEY);
      if (savedLayoutRaw) {
        const parsed = JSON.parse(savedLayoutRaw) as {
          layoutMode?: ChartLayoutMode;
          panes?: ChartPane[];
          activePaneIndex?: number;
        };
        if (
          parsed.layoutMode === '1' ||
          parsed.layoutMode === '2-v' ||
          parsed.layoutMode === '2-h' ||
          parsed.layoutMode === '4'
        ) {
          setLayoutMode(parsed.layoutMode);
        }
        if (Array.isArray(parsed.panes) && parsed.panes.length === 4) {
          const validPanes = parsed.panes.map((p, idx) => ({
            id: `pane-${idx}`,
            symbol:
              typeof p?.symbol === 'string' && p.symbol.trim()
                ? p.symbol.trim().toUpperCase()
                : DEFAULT_PANES[idx].symbol,
            interval: (['1', '5', '15', '60', '240', '1D'].includes(p?.interval)
              ? p.interval
              : DEFAULT_PANES[idx].interval) as ChartInterval,
          }));
          if (urlSymbol) {
            validPanes[0] = { ...validPanes[0], symbol: urlSymbol };
            setActivePaneIndex(0);
          } else if (
            typeof parsed.activePaneIndex === 'number' &&
            parsed.activePaneIndex >= 0 &&
            parsed.activePaneIndex < 4
          ) {
            setActivePaneIndex(parsed.activePaneIndex);
          }
          setPanes(validPanes);
        }
      } else if (urlSymbol) {
        setPanes((prev) => [{ ...prev[0], symbol: urlSymbol }, ...prev.slice(1)]);
      }

      const savedAlertsRaw = localStorage.getItem(ALERTS_STORAGE_KEY);
      if (savedAlertsRaw) {
        const parsedAlerts = JSON.parse(savedAlertsRaw);
        if (Array.isArray(parsedAlerts)) {
          setPriceAlerts(parsedAlerts);
        }
      }
    } catch {
      /* ignore corrupted storage */
    } finally {
      setStorageHydrated(true);
    }
  }, [urlSymbol]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      localStorage.setItem(TABS_STORAGE_KEY, JSON.stringify(openTabs));
    } catch {
      /* ignore */
    }
  }, [openTabs, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      /* ignore */
    }
  }, [favorites, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, String(soundEnabled));
    } catch {
      /* ignore */
    }
  }, [soundEnabled, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      localStorage.setItem(
        LAYOUT_STORAGE_KEY,
        JSON.stringify({ layoutMode, panes, activePaneIndex })
      );
    } catch {
      /* ignore */
    }
  }, [layoutMode, panes, activePaneIndex, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(priceAlerts));
    } catch {
      /* ignore */
    }
  }, [priceAlerts, storageHydrated]);

  // Poll Admin Terminal Controls every 8 seconds
  useEffect(() => {
    let active = true;
    const fetchControls = async () => {
      try {
        const res = await fetch('/api/settings/public', { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        if (active) setTerminalControls(parseTerminalControls(json));
      } catch {
        /* keep current controls */
      }
    };
    void fetchControls();
    const timer = setInterval(() => void fetchControls(), 8000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!terminalControls.pendingOrdersEnabled && orderMode === 'PENDING') {
      setOrderMode('MARKET');
    }
  }, [terminalControls.pendingOrdersEnabled, orderMode]);

  // Load Economic Calendar & Market News lazily when Signals/Calendar panel opens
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
    if (rightPanelMode === 'signals' && !feedLoaded && !feedLoading) {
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
        !q || item.symbol.toLowerCase().includes(q) || item.name.toLowerCase().includes(q);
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

  const activeQuoteCurrency = useMemo(() => {
    if (!activeQuote) return 'USD';
    const inst = instrumentMap.get(activeQuote.symbol);
    return inst?.quoteCurrency ?? inferQuoteCurrency(activeQuote.symbol, activeQuote.category);
  }, [activeQuote, instrumentMap]);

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

  const tpSlProjections = useMemo(() => {
    if (!estPrice) {
      return {
        tpUsd: null as number | null,
        slUsd: null as number | null,
        rr: null as string | null,
      };
    }
    const tpNum = Number(takeProfit);
    const slNum = Number(stopLoss);

    const tpQuote =
      takeProfit.trim() !== '' && Number.isFinite(tpNum) && tpNum > 0
        ? (side === 'BUY' ? tpNum - estPrice : estPrice - tpNum) * parsedVol * estContractSize
        : null;
    const slQuote =
      stopLoss.trim() !== '' && Number.isFinite(slNum) && slNum > 0
        ? (side === 'BUY' ? slNum - estPrice : estPrice - slNum) * parsedVol * estContractSize
        : null;

    const tpUsd =
      tpQuote !== null
        ? (convertToUsdClient(tpQuote, activeQuoteCurrency, quoteMap) ?? tpQuote)
        : null;
    const slUsd =
      slQuote !== null
        ? (convertToUsdClient(slQuote, activeQuoteCurrency, quoteMap) ?? slQuote)
        : null;

    let rr: string | null = null;
    if (tpUsd !== null && slUsd !== null && tpUsd > 0 && slUsd < 0) {
      rr = (tpUsd / Math.abs(slUsd)).toFixed(2);
    }

    return { tpUsd, slUsd, rr };
  }, [
    estPrice,
    takeProfit,
    stopLoss,
    side,
    parsedVol,
    estContractSize,
    activeQuoteCurrency,
    quoteMap,
  ]);

  const activeSymbolPositions = useMemo(
    () => liveOpenPositions.filter((p) => p.symbol === activeSymbol),
    [liveOpenPositions, activeSymbol]
  );

  const activeAlertsCount = useMemo(
    () => priceAlerts.filter((a) => !a.triggeredAt).length,
    [priceAlerts]
  );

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

  // Reconcile accounts & orders with server every 5s
  useEffect(() => {
    if (!selectedAccountId) return;
    if (ordersAccountId && ordersAccountId !== selectedAccountId) {
      void loadAccountAndOrders(selectedAccountId);
    }
    const t = setInterval(() => void loadAccountAndOrders(selectedAccountId), 5000);
    return () => clearInterval(t);
  }, [selectedAccountId, ordersAccountId, loadAccountAndOrders]);

  // Initial quotes & instrument specs snapshot + 300ms batched SSE stream + Live Alerts + Live Tape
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
        /* SSE will populate */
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
        const newPrints: TapePrint[] = [];
        const timeStr = new Date(now).toTimeString().slice(0, 8);
        const batchMap = new Map<string, QuoteItem>();

        for (const q of batch) {
          batchMap.set(q.symbol, q);
          const prev = prevBidsRef.current[q.symbol];
          if (prev !== undefined && q.bid !== prev) {
            const dir = q.bid > prev ? 'up' : 'down';
            flashExpiryRef.current[q.symbol] = {
              dir,
              until: now + 480,
            };
            flashDirty = true;

            if (newPrints.length < 4) {
              const syntheticLots = Number(
                (0.05 + (Math.abs(Math.sin(q.bid * 13.7 + now * 0.001)) * 2.4)).toFixed(2)
              );
              newPrints.push({
                id: `${now}-${q.symbol}-${newPrints.length}`,
                symbol: q.symbol,
                price: dir === 'up' ? q.ask : q.bid,
                size: syntheticLots,
                side: dir === 'up' ? 'BUY' : 'SELL',
                timeStr,
              });
            }
          }
          prevBidsRef.current[q.symbol] = q.bid;
        }

        setQuotes(batch);
        if (newPrints.length > 0) {
          setTapePrints((prev) => [...newPrints, ...prev].slice(0, 80));
        }

        // Evaluate Active Price Alerts on every 300ms quote flush
        const currentAlerts = alertsRef.current;
        if (currentAlerts.length > 0) {
          const hitIds: string[] = [];
          const hitMessages: string[] = [];
          for (const al of currentAlerts) {
            if (al.triggeredAt) continue;
            const q = batchMap.get(al.symbol);
            if (!q) continue;
            const crossed =
              (al.condition === 'ABOVE' && q.mid >= al.targetPrice) ||
              (al.condition === 'BELOW' && q.mid <= al.targetPrice);
            if (crossed) {
              hitIds.push(al.id);
              hitMessages.push(
                `Alert: ${al.symbol} ${al.condition === 'ABOVE' ? '≥' : '≤'} ${al.targetPrice.toFixed(
                  q.digits
                )}${al.note ? ` (${al.note})` : ''}`
              );
            }
          }
          if (hitIds.length > 0) {
            const hitSet = new Set(hitIds);
            setPriceAlerts((prev) =>
              prev.map((a) => (hitSet.has(a.id) ? { ...a, triggeredAt: now } : a))
            );
            notifyUser('ok', hitMessages[0], 'alert', 'ALERT');
          }
        }
      }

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
  }, [accountType, notifyUser]);

  // Auto-dismiss feedback toast
  useEffect(() => {
    if (!orderFeedback) return;
    const t = setTimeout(() => setOrderFeedback(null), 4200);
    return () => clearTimeout(t);
  }, [orderFeedback]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      /* ignore */
    }
  }, []);

  const changeLayoutMode = useCallback(
    (next: ChartLayoutMode) => {
      setLayoutMode(next);
      if (next === '2-v' || next === '2-h') {
        setActivePaneIndex((prev) => (prev > 1 ? 0 : prev));
      }
      appendLog('SYSTEM', 'info', `Workspace layout switched to ${next.toUpperCase()}`);
    },
    [appendLog]
  );

  // Outside click & Pro Keyboard Shortcuts (`P`, `Shift+F`, `1-4`, `B`/`S`, `?`, `Esc`)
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
        setShortcutsOpen(false);
        setSymbolSearchOpen(false);
        setEditingPos(null);
        setEditingPending(null);
        return;
      }

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      ) {
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setScalperOpen((v) => !v);
      } else if (e.shiftKey && (e.key === 'F' || e.key === 'f')) {
        e.preventDefault();
        void toggleFullscreen();
      } else if (e.key === '1') {
        changeLayoutMode('1');
      } else if (e.key === '2') {
        changeLayoutMode('2-v');
      } else if (e.key === '3') {
        changeLayoutMode('2-h');
      } else if (e.key === '4') {
        changeLayoutMode('4');
      } else if (e.key === 'b' || e.key === 'B') {
        setSide('BUY');
        setRightPanelMode('ticket');
      } else if (e.key === 's' || e.key === 'S') {
        setSide('SELL');
        setRightPanelMode('ticket');
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [toggleFullscreen, changeLayoutMode]);

  // Select Symbol -> updates active pane (or specific pane index) & open tabs
  const selectSymbolForPane = useCallback(
    (sym: string, targetPaneIdx?: number) => {
      const upper = sym.toUpperCase();
      const idx = targetPaneIdx ?? activePaneIndex;
      setOpenTabs((prev) => (prev.includes(upper) ? prev : [...prev, upper]));
      setPanes((prev) =>
        prev.map((p, i) => (i === idx ? { ...p, symbol: upper } : p))
      );
      if (targetPaneIdx !== undefined) {
        setActivePaneIndex(targetPaneIdx);
      }
      setTriggerPrice('');
      setStopLoss('');
      setTakeProfit('');
      setSymbolSearchOpen(false);
      setSymbolPickerPaneIdx(null);
      setTabletDrawerOpen(false);
      setMobileTab((prev) => (prev === 'instruments' ? 'chart' : prev));
    },
    [activePaneIndex]
  );

  const selectSymbol = useCallback(
    (sym: string) => selectSymbolForPane(sym, symbolPickerPaneIdx ?? activePaneIndex),
    [selectSymbolForPane, symbolPickerPaneIdx, activePaneIndex]
  );

  const updatePaneInterval = useCallback((paneIdx: number, interval: ChartInterval) => {
    setPanes((prev) => prev.map((p, i) => (i === paneIdx ? { ...p, interval } : p)));
  }, []);

  const closeTab = (sym: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenTabs((prev) => {
      if (prev.length <= 1) return prev;
      const idx = prev.indexOf(sym);
      const next = prev.filter((t) => t !== sym);
      if (activeSymbol === sym) {
        const fallback = next[Math.min(idx, next.length - 1)] || next[0];
        setPanes((pList) =>
          pList.map((p, i) => (i === activePaneIndex ? { ...p, symbol: fallback } : p))
        );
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

  const isSideDisabled = (checkSide: Side) =>
    !terminalControls.ordersEnabled ||
    (checkSide === 'BUY' && !terminalControls.buyEnabled) ||
    (checkSide === 'SELL' && !terminalControls.sellEnabled);

  // Core Order Execution (used by Ticket, One-Click, and ScalperPad)
  const executeCustomOrder = useCallback(
    async (params: {
      symbol: string;
      side: Side;
      volume: number;
      orderType: 'MARKET' | 'LIMIT' | 'STOP';
      price?: number;
      stopLoss: number | null;
      takeProfit: number | null;
    }) => {
      if (!terminalControls.ordersEnabled) {
        notifyUser(
          'err',
          terminalControls.ordersOffMessage || 'Trading is temporarily paused by administrator.'
        );
        return false;
      }
      if (params.side === 'BUY' && !terminalControls.buyEnabled) {
        notifyUser('err', 'Buy orders are temporarily paused by administrator.');
        return false;
      }
      if (params.side === 'SELL' && !terminalControls.sellEnabled) {
        notifyUser('err', 'Sell orders are temporarily paused by administrator.');
        return false;
      }
      if (params.orderType !== 'MARKET' && !terminalControls.pendingOrdersEnabled) {
        notifyUser('err', 'Pending orders are temporarily paused by administrator.');
        return false;
      }
      if (!selectedAccount) {
        notifyUser('err', 'Sign in to place live or demo orders.');
        return false;
      }
      setSubmitting(true);
      setOrderFeedback(null);
      try {
        if (!Number.isFinite(params.volume) || params.volume <= 0) {
          throw new Error('Enter a valid lot volume.');
        }
        if (
          terminalControls.maxLotsPerOrder !== null &&
          params.volume > terminalControls.maxLotsPerOrder
        ) {
          throw new Error(
            `Maximum lot size per order is ${terminalControls.maxLotsPerOrder.toFixed(2)}.`
          );
        }
        if (params.orderType !== 'MARKET') {
          if (!params.price || !Number.isFinite(params.price) || params.price <= 0) {
            throw new Error('Enter a valid pending trigger price.');
          }
        }
        await apiFetch('/api/trading/orders', {
          method: 'POST',
          body: JSON.stringify({
            accountId: selectedAccount.id,
            symbol: params.symbol,
            side: params.side,
            volume: params.volume,
            orderType: params.orderType,
            price: params.orderType !== 'MARKET' ? params.price : undefined,
            stopLoss: params.stopLoss,
            takeProfit: params.takeProfit,
          }),
        });
        notifyUser(
          'ok',
          `${params.side} ${params.volume.toFixed(2)} ${params.symbol} (${params.orderType}) executed.`,
          'ok',
          'ORDER'
        );
        await loadAccountAndOrders(selectedAccount.id);
        return true;
      } catch (err) {
        notifyUser('err', err instanceof Error ? err.message : 'Order rejected.', 'err', 'ORDER');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [terminalControls, selectedAccount, notifyUser, loadAccountAndOrders]
  );

  const executeOrder = async (
    execSide: Side,
    execType: 'MARKET' | 'LIMIT' | 'STOP' = effectiveOrderType
  ) => {
    await executeCustomOrder({
      symbol: activeSymbol,
      side: execSide,
      volume: Number(volume),
      orderType: execType,
      price: execType !== 'MARKET' ? Number(triggerPrice) : undefined,
      stopLoss: stopLoss ? Number(stopLoss) : null,
      takeProfit: takeProfit ? Number(takeProfit) : null,
    });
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
        notifyUser('ok', 'Position closed.', 'close', 'CLOSE');
        await loadAccountAndOrders(selectedAccountId);
      } catch (err) {
        notifyUser(
          'err',
          err instanceof Error ? err.message : 'Could not close position.',
          'err',
          'CLOSE'
        );
      }
    },
    [loadAccountAndOrders, notifyUser, selectedAccountId]
  );

  const handleBreakEvenPosition = useCallback(
    async (pos: OpenPositionItem) => {
      try {
        await apiFetch(`/api/trading/positions/${pos.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            stopLoss: pos.openPrice,
            takeProfit: pos.takeProfit,
          }),
        });
        notifyUser(
          'ok',
          `#${pos.ticket} (${pos.symbol}) SL moved to Break-Even (${pos.openPrice.toFixed(pos.digits)}).`,
          'ok',
          'MODIFY'
        );
        await loadAccountAndOrders(selectedAccountId);
      } catch (err) {
        notifyUser(
          'err',
          err instanceof Error ? err.message : 'Could not move to Break-Even.',
          'err',
          'MODIFY'
        );
      }
    },
    [loadAccountAndOrders, notifyUser, selectedAccountId]
  );

  const handlePartialClosePosition = useCallback(
    async (pos: OpenPositionItem) => {
      if (!selectedAccount || pos.volume < 0.02) return;
      const keepVol = Math.max(0.01, Number((pos.volume / 2).toFixed(2)));
      try {
        await apiFetch(`/api/trading/positions/${pos.id}`, { method: 'DELETE' });
        await apiFetch('/api/trading/orders', {
          method: 'POST',
          body: JSON.stringify({
            accountId: selectedAccount.id,
            symbol: pos.symbol,
            side: pos.side,
            volume: keepVol,
            orderType: 'MARKET',
            stopLoss: pos.stopLoss,
            takeProfit: pos.takeProfit,
          }),
        });
        notifyUser(
          'ok',
          `50% partial close on ${pos.symbol}: ${keepVol.toFixed(2)} lots kept open.`,
          'close',
          'CLOSE'
        );
        await loadAccountAndOrders(selectedAccountId);
      } catch (err) {
        notifyUser(
          'err',
          err instanceof Error ? err.message : 'Partial close failed.',
          'err',
          'CLOSE'
        );
      }
    },
    [selectedAccount, loadAccountAndOrders, notifyUser, selectedAccountId]
  );

  const handleReversePosition = useCallback(
    async (pos: OpenPositionItem) => {
      if (!selectedAccount) return;
      const oppositeSide: Side = pos.side === 'BUY' ? 'SELL' : 'BUY';
      try {
        await apiFetch(`/api/trading/positions/${pos.id}`, { method: 'DELETE' });
        await apiFetch('/api/trading/orders', {
          method: 'POST',
          body: JSON.stringify({
            accountId: selectedAccount.id,
            symbol: pos.symbol,
            side: oppositeSide,
            volume: pos.volume,
            orderType: 'MARKET',
            stopLoss: null,
            takeProfit: null,
          }),
        });
        notifyUser(
          'ok',
          `Reversed ${pos.symbol} -> ${oppositeSide} ${pos.volume.toFixed(2)} lots.`,
          'ok',
          'ORDER'
        );
        await loadAccountAndOrders(selectedAccountId);
      } catch (err) {
        notifyUser(
          'err',
          err instanceof Error ? err.message : 'Reverse failed.',
          'err',
          'ORDER'
        );
      }
    },
    [selectedAccount, loadAccountAndOrders, notifyUser, selectedAccountId]
  );

  // ScalperPad Active Symbol Pro Controls
  const handleBreakEvenSymbol = useCallback(async () => {
    const winners = activeSymbolPositions.filter((p) => p.profitCents > 0);
    if (!winners.length) return;
    await Promise.allSettled(
      winners.map((p) =>
        apiFetch(`/api/trading/positions/${p.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ stopLoss: p.openPrice, takeProfit: p.takeProfit }),
        })
      )
    );
    notifyUser(
      'ok',
      `Moved ${winners.length} winning ${activeSymbol} trade(s) to Break-Even.`,
      'ok',
      'MODIFY'
    );
    await loadAccountAndOrders(selectedAccountId);
  }, [activeSymbolPositions, activeSymbol, notifyUser, loadAccountAndOrders, selectedAccountId]);

  const handleFlattenSymbol = useCallback(async () => {
    if (!activeSymbolPositions.length) return;
    await Promise.allSettled(
      activeSymbolPositions.map((p) => apiFetch(`/api/trading/positions/${p.id}`, { method: 'DELETE' }))
    );
    notifyUser(
      'ok',
      `Flattened ${activeSymbolPositions.length} open ${activeSymbol} position(s).`,
      'close',
      'CLOSE'
    );
    await loadAccountAndOrders(selectedAccountId);
  }, [activeSymbolPositions, activeSymbol, notifyUser, loadAccountAndOrders, selectedAccountId]);

  const handleReverseSymbol = useCallback(async () => {
    if (!selectedAccount || !activeSymbolPositions.length) return;
    let net = 0;
    for (const p of activeSymbolPositions) {
      net += p.side === 'BUY' ? p.volume : -p.volume;
    }
    const absNet = Number(Math.abs(net).toFixed(2));
    if (absNet < 0.01) return;
    const nextSide: Side = net > 0 ? 'SELL' : 'BUY';
    await Promise.allSettled(
      activeSymbolPositions.map((p) => apiFetch(`/api/trading/positions/${p.id}`, { method: 'DELETE' }))
    );
    await executeCustomOrder({
      symbol: activeSymbol,
      side: nextSide,
      volume: Math.min(maxAllowedLots, absNet),
      orderType: 'MARKET',
      stopLoss: null,
      takeProfit: null,
    });
  }, [
    selectedAccount,
    activeSymbolPositions,
    activeSymbol,
    maxAllowedLots,
    executeCustomOrder,
  ]);

  const handleBulkClose = useCallback(
    async (mode: 'ALL' | 'PROFIT' | 'LOSS') => {
      if (closingBulk) return;
      const targets =
        mode === 'PROFIT'
          ? liveOpenPositions.filter((p) => p.profitCents > 0)
          : mode === 'LOSS'
            ? liveOpenPositions.filter((p) => p.profitCents < 0)
            : liveOpenPositions;
      if (!targets.length) return;
      setClosingBulk(mode);
      try {
        await Promise.allSettled(
          targets.map((p) => apiFetch(`/api/trading/positions/${p.id}`, { method: 'DELETE' }))
        );
        const label = mode === 'PROFIT' ? 'profitable' : mode === 'LOSS' ? 'losing' : '';
        notifyUser(
          'ok',
          `Closed ${targets.length}${label ? ` ${label}` : ''} position${targets.length === 1 ? '' : 's'}.`,
          'close',
          'CLOSE'
        );
        await loadAccountAndOrders(selectedAccountId);
      } catch {
        notifyUser('err', 'Some positions could not be closed.', 'err', 'CLOSE');
      } finally {
        setClosingBulk(null);
      }
    },
    [closingBulk, liveOpenPositions, notifyUser, loadAccountAndOrders, selectedAccountId]
  );

  const handleBulkBreakEven = useCallback(async () => {
    if (closingBulk) return;
    const winners = liveOpenPositions.filter((p) => p.profitCents > 0);
    if (!winners.length) return;
    setClosingBulk('BE');
    try {
      await Promise.allSettled(
        winners.map((p) =>
          apiFetch(`/api/trading/positions/${p.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ stopLoss: p.openPrice, takeProfit: p.takeProfit }),
          })
        )
      );
      notifyUser(
        'ok',
        `Moved ${winners.length} winning position(s) to Break-Even.`,
        'ok',
        'MODIFY'
      );
      await loadAccountAndOrders(selectedAccountId);
    } finally {
      setClosingBulk(null);
    }
  }, [closingBulk, liveOpenPositions, notifyUser, loadAccountAndOrders, selectedAccountId]);

  const handleCancelPending = useCallback(
    async (id: string) => {
      try {
        await apiFetch(`/api/trading/pending/${id}`, { method: 'DELETE' });
        notifyUser('ok', 'Pending order cancelled.', 'close', 'CLOSE');
        await loadAccountAndOrders(selectedAccountId);
      } catch (err) {
        notifyUser(
          'err',
          err instanceof Error ? err.message : 'Could not cancel order.',
          'err',
          'CLOSE'
        );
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
      notifyUser('ok', `Updated SL/TP on #${editingPos.ticket}.`, 'ok', 'MODIFY');
      await loadAccountAndOrders(selectedAccountId);
    } catch (err) {
      notifyUser(
        'err',
        err instanceof Error ? err.message : 'Failed to update SL/TP.',
        'err',
        'MODIFY'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSavePendingEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPending || !selectedAccount) return;
    const nextPrice = Number(editPendingPrice);
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      notifyUser('err', 'Enter a valid trigger price.');
      return;
    }
    setSavingPendingEdit(true);
    try {
      await apiFetch(`/api/trading/pending/${editingPending.id}`, { method: 'DELETE' });
      await apiFetch('/api/trading/orders', {
        method: 'POST',
        body: JSON.stringify({
          accountId: selectedAccount.id,
          symbol: editingPending.symbol,
          side: editingPending.side,
          volume: editingPending.volume,
          orderType: editingPending.orderType,
          price: nextPrice,
          stopLoss: editPendingSl ? Number(editPendingSl) : null,
          takeProfit: editPendingTp ? Number(editPendingTp) : null,
        }),
      });
      setEditingPending(null);
      notifyUser(
        'ok',
        `Modified pending ${editingPending.symbol} order to ${nextPrice}.`,
        'ok',
        'MODIFY'
      );
      await loadAccountAndOrders(selectedAccountId);
    } catch (err) {
      notifyUser(
        'err',
        err instanceof Error ? err.message : 'Failed to modify pending order.',
        'err',
        'MODIFY'
      );
    } finally {
      setSavingPendingEdit(false);
    }
  };

  const stepVolume = (delta: number) => {
    const raw = Number(((Number(volume) || 0.01) + delta).toFixed(2));
    const clamped = Math.min(maxAllowedLots, Math.max(0.01, raw));
    setVolume(clamped.toFixed(2));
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

  const handleCreateAlert = useCallback(
    (payload: Omit<PriceAlertItem, 'id' | 'createdAt' | 'triggeredAt'>) => {
      const next: PriceAlertItem = {
        ...payload,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
        triggeredAt: null,
      };
      setPriceAlerts((prev) => [next, ...prev]);
      notifyUser(
        'ok',
        `Alert set: ${payload.symbol} ${payload.condition === 'ABOVE' ? '≥' : '≤'} ${payload.targetPrice}`,
        'ok',
        'ALERT'
      );
    },
    [notifyUser]
  );

  const handleDeleteAlert = useCallback((id: string) => {
    setPriceAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const handleResetAlert = useCallback((id: string) => {
    setPriceAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, triggeredAt: null } : a)));
  }, []);

  const activeCatStyle = getCategoryStyle(activeQuote?.category || 'METALS');
  const metrics = selectedAccount?.metrics;
  const hasLiveOrdersSync = Boolean(selectedAccount && ordersAccountId === selectedAccount.id);
  const floatingCents = hasLiveOrdersSync
    ? liveOpenPositions.reduce((sum, p) => sum + p.profitCents, 0)
    : (metrics?.floatingCents ?? 0);
  const usedMarginCents = hasLiveOrdersSync
    ? liveOpenPositions.reduce((sum, p) => sum + p.marginCents, 0)
    : (metrics?.usedMarginCents ?? 0);
  const equityCents = selectedAccount ? selectedAccount.balanceCents + floatingCents : 0;
  const freeMarginCents = equityCents - usedMarginCents;
  const marginLevel = usedMarginCents > 0 ? (equityCents / usedMarginCents) * 100 : null;

  // Compute visible panes for current layout
  const visiblePaneEntries = useMemo(() => {
    if (layoutMode === '1') {
      return [{ pane: panes[activePaneIndex] || panes[0], idx: activePaneIndex }];
    }
    if (layoutMode === '2-v' || layoutMode === '2-h') {
      return panes.slice(0, 2).map((pane, idx) => ({ pane, idx }));
    }
    return panes.slice(0, 4).map((pane, idx) => ({ pane, idx }));
  }, [layoutMode, panes, activePaneIndex]);

  const gridClass =
    layoutMode === '1'
      ? 'grid-cols-1 grid-rows-1'
      : layoutMode === '2-v'
        ? 'grid-cols-1 md:grid-cols-2 grid-rows-1'
        : layoutMode === '2-h'
          ? 'grid-cols-1 md:grid-rows-2'
          : 'grid-cols-1 md:grid-cols-2 md:grid-rows-2';

  // ===== Left Instruments Panel =====
  const renderInstrumentsContent = (isDrawerOrMobile = false) => (
    <div className="flex flex-col h-full min-h-0 bg-[#FAF9F7] dark:bg-[#141418]">
      <div className="h-10 px-3 border-b border-stone-300/70 dark:border-white/[0.065] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <List className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773]" />
          <span className="text-xs font-bold uppercase tracking-wider text-stone-800 dark:text-[#F1F0EC]">
            Watchlist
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
          title="Collapse watchlist"
          aria-label="Collapse watchlist"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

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

      <div className="grid grid-cols-[minmax(0,1fr)_64px_64px_26px] gap-1 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-[#7D7B74] border-b border-stone-200/80 dark:border-white/[0.06] shrink-0">
        <span>Instrument</span>
        <span className="text-right">Sell</span>
        <span className="text-right">Buy</span>
        <span />
      </div>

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
                onClick={() => selectSymbolForPane(q.symbol, activePaneIndex)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectSymbolForPane(q.symbol, activePaneIndex);
                  }
                }}
                className={`w-full grid grid-cols-[minmax(0,1fr)_64px_64px_26px] gap-1 items-center px-2.5 py-2 min-h-[48px] text-left cursor-pointer transition-colors ${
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
                  className="w-6 h-6 rounded flex items-center justify-center text-stone-400 hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                  title={isFav ? 'Remove from favorites' : 'Add to favorites'}
                  aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      isFav
                        ? 'fill-[#9A8050] text-[#9A8050] dark:fill-[#C2A773] dark:text-[#C2A773]'
                        : ''
                    }`}
                  />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Sentiment Footer */}
      {activeQuote && (
        <div className="p-2.5 border-t border-stone-300/70 dark:border-white/[0.065] bg-[#ECEAE4]/60 dark:bg-[#0C0C0E] shrink-0 space-y-1.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-bold text-stone-700 dark:text-[#D5D2CA] truncate">
              {activeQuote.symbol} Sentiment
            </span>
            <span
              className={`font-mono font-bold tabular-nums ${
                activeQuote.changePct >= 0
                  ? 'text-[#059669] dark:text-[#2BD391]'
                  : 'text-[#C9626A]'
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

  // ===== Order Ticket Body (with Embedded Risk %/$ Auto-Lot Calculator) =====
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
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-200/80 dark:border-white/[0.065]">
          <div className="flex items-center gap-2 min-w-0">
            <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="md" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-stone-900 dark:text-[#F1F0EC] truncate">
                  {activeSymbol}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${activeCatStyle.badgeBg}`}
                >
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

        {/* Split Sell / Buy Price Cards */}
        <div className="space-y-2">
          <div className="relative grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={submitting || sellLocked}
              onClick={() => handlePriceCardClick('SELL')}
              className={`min-h-[60px] px-3 py-2 rounded-xl border text-left transition-all duration-300 flex flex-col justify-between active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed ${
                side === 'SELL' || oneClick
                  ? 'bg-[#E11D48] border-[#E11D48] text-white shadow-sm'
                  : 'bg-[#ECEAE4] dark:bg-[#0C0C0E] border-stone-300/70 dark:border-white/[0.08] hover:border-[#E11D48]/70'
              } ${activeFlash === 'down' ? 'ring-1 ring-[#FB7185]/70' : ''}`}
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                    side === 'SELL' || oneClick
                      ? 'text-white/90'
                      : 'text-[#BE123C] dark:text-[#FB7185]'
                  }`}
                >
                  Sell
                  {sellLocked && <Lock className="w-2.5 h-2.5" />}
                </span>
                {oneClick && !sellLocked && <Zap className="w-3 h-3 text-white/90 fill-white/80" />}
              </div>
              <span
                className={`text-base font-mono font-bold tabular-nums leading-tight ${
                  side === 'SELL' || oneClick
                    ? 'text-white'
                    : 'text-stone-900 dark:text-[#F1F0EC]'
                }`}
              >
                {activeQuote ? activeQuote.bid.toFixed(activeQuote.digits) : '—'}
              </span>
            </button>

            <button
              type="button"
              disabled={submitting || buyLocked}
              onClick={() => handlePriceCardClick('BUY')}
              className={`min-h-[60px] px-3 py-2 rounded-xl border text-right transition-all duration-300 flex flex-col justify-between items-end active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed ${
                side === 'BUY' || oneClick
                  ? 'bg-[#10B981] border-[#10B981] text-white shadow-sm'
                  : 'bg-[#ECEAE4] dark:bg-[#0C0C0E] border-stone-300/70 dark:border-white/[0.08] hover:border-[#10B981]/70'
              } ${activeFlash === 'up' ? 'ring-1 ring-[#34D399]/70' : ''}`}
            >
              <div className="flex items-center justify-between w-full">
                {oneClick && !buyLocked ? (
                  <Zap className="w-3 h-3 text-white/90 fill-white/80" />
                ) : (
                  <span />
                )}
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                    side === 'BUY' || oneClick
                      ? 'text-white/90'
                      : 'text-[#059669] dark:text-[#2BD391]'
                  }`}
                >
                  {buyLocked && <Lock className="w-2.5 h-2.5" />}
                  Buy
                </span>
              </div>
              <span
                className={`text-base font-mono font-bold tabular-nums leading-tight ${
                  side === 'BUY' || oneClick
                    ? 'text-white'
                    : 'text-stone-900 dark:text-[#F1F0EC]'
                }`}
              >
                {activeQuote ? activeQuote.ask.toFixed(activeQuote.digits) : '—'}
              </span>
            </button>

            <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.12] text-[10px] font-mono font-bold text-stone-700 dark:text-[#C2A773] tabular-nums shadow-sm">
              {activeQuote ? activeQuote.spread.toFixed(activeQuote.digits) : '—'}
            </div>
          </div>
        </div>

        {/* Market vs Pending */}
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
              >
                {disabledPending && <Lock className="w-3 h-3" />}
                {mode === 'MARKET' ? 'Market' : 'Pending'}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void executeOrder(side, effectiveOrderType);
          }}
          className="space-y-3"
        >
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
                        : 'text-stone-500 dark:text-[#8E8C85]'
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

          {/* Volume + Lot Presets + Embedded Expandable Risk %/$ Auto-Lot Calculator */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] gap-1">
              <span className="font-semibold text-stone-600 dark:text-[#98968F]">Volume (Lots)</span>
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
              {LOT_PRESETS.map((preset) => {
                const overCap = Number(preset) > maxAllowedLots;
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={overCap}
                    onClick={() => setVolume(preset)}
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

            {/* Embedded Expandable Risk % / $ Auto-Lot Calculator */}
            <div className="rounded-xl border border-stone-300/70 dark:border-white/[0.08] bg-[#ECEAE4]/45 dark:bg-[#0C0C0E]/80 overflow-hidden">
              <button
                type="button"
                onClick={() => setTicketCalcOpen((v) => !v)}
                className="w-full px-2.5 py-1.5 flex items-center justify-between text-[11px] font-bold text-[#856D41] dark:text-[#C2A773]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5" />
                  Risk % / $ Auto-Lot Calculator
                </span>
                {ticketCalcOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
              {ticketCalcOpen && (
                <div className="px-2.5 pb-2.5 pt-1 border-t border-stone-200/80 dark:border-white/[0.06]">
                  <RiskCalculatorPanel
                    compact
                    activeQuote={activeQuote}
                    activeSymbol={activeSymbol}
                    side={side}
                    equityCents={equityCents}
                    freeMarginCents={freeMarginCents}
                    leverage={selectedAccount?.leverage ?? 500}
                    contractSize={estContractSize}
                    quoteCurrency={activeQuoteCurrency}
                    quoteMap={quoteMap}
                    maxAllowedLots={maxAllowedLots}
                    currentSlPrice={stopLoss}
                    onApply={({ lots, stopLoss: sl, takeProfit: tp }) => {
                      setVolume(lots);
                      if (sl !== undefined) {
                        setShowTpSl(true);
                        setStopLoss(sl);
                      }
                      if (tp !== undefined) {
                        setShowTpSl(true);
                        setTakeProfit(tp);
                      }
                      notifyUser('ok', `Applied ${lots} lots from Risk Calculator.`, 'ok', 'SYSTEM');
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Take Profit & Stop Loss */}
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
                  className="text-[10px] font-semibold text-stone-500 hover:text-[#E11D48]"
                >
                  Clear
                </button>
              )}
            </div>

            {showTpSl && (
              <div className="px-2.5 pb-2.5 pt-1 space-y-2 border-t border-stone-200/80 dark:border-white/[0.06]">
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
                            ? estPrice +
                                (side === 'BUY' ? 1 : -1) *
                                  getPriceStep(activeQuote?.digits ?? 2) *
                                  10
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
                            ? estPrice +
                                (side === 'BUY' ? 1 : -1) *
                                  getPriceStep(activeQuote?.digits ?? 2) *
                                  10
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
                      onClick={() =>
                        stepPriceField(
                          stopLoss,
                          setStopLoss,
                          -1,
                          estPrice
                            ? estPrice +
                                (side === 'BUY' ? -1 : 1) *
                                  getPriceStep(activeQuote?.digits ?? 2) *
                                  10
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
                            ? estPrice +
                                (side === 'BUY' ? -1 : 1) *
                                  getPriceStep(activeQuote?.digits ?? 2) *
                                  10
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

          {/* Order Margin Summary */}
          <div className="p-2.5 rounded-xl bg-[#ECEAE4]/70 dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.06] space-y-1 text-[11px] tabular-nums">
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
              <span className="text-stone-500 dark:text-[#98968F]">Leverage / Fee</span>
              <span className="font-mono font-semibold text-[#9A8050] dark:text-[#C2A773]">
                1:{selectedAccount?.leverage ?? 500} · {formatUsdCents(estCommissionCents)}
              </span>
            </div>
          </div>

          {/* Submit CTA */}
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

  // ===== Right Dock Rail Panel (5 TradingView-grade Tools) =====
  const renderRightPanel = () => (
    <div className="flex flex-col h-full min-h-0 bg-[#FAF9F7] dark:bg-[#141418]">
      <div className="h-10 px-1 border-b border-stone-300/70 dark:border-white/[0.065] grid grid-cols-5 gap-0.5 items-center shrink-0">
        {(
          [
            { id: 'ticket' as const, label: 'Ticket', icon: SlidersHorizontal, badge: 0 },
            { id: 'dom' as const, label: 'DOM', icon: Layers, badge: 0 },
            { id: 'signals' as const, label: 'Signals', icon: Gauge, badge: 0 },
            { id: 'alerts' as const, label: 'Alerts', icon: Bell, badge: activeAlertsCount },
            { id: 'calc' as const, label: 'Calc', icon: Calculator, badge: 0 },
          ] as const
        ).map((mode) => {
          const Icon = mode.icon;
          const active = rightPanelMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => setRightPanelMode(mode.id)}
              className={`relative h-7 rounded-md text-[10px] font-bold flex items-center justify-center gap-1 transition-colors ${
                active
                  ? 'bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                  : 'text-stone-500 dark:text-[#98968F] hover:bg-stone-200/70 dark:hover:bg-white/[0.06] hover:text-stone-900 dark:hover:text-white'
              }`}
              title={mode.label}
            >
              <Icon className="w-3 h-3 shrink-0" />
              <span className="truncate">{mode.label}</span>
              {mode.badge > 0 && !active && (
                <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#9A8050] dark:bg-[#C2A773] text-[#FAF9F6] dark:text-[#0C0C0E] text-[8px] font-bold flex items-center justify-center">
                  {mode.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {rightPanelMode === 'ticket' && renderOrderTicketBody()}
        {rightPanelMode === 'dom' && (
          <DomAndTapePanel
            activeQuote={activeQuote}
            activeSymbol={activeSymbol}
            tapePrints={tapePrints}
            pendingOrdersEnabled={terminalControls.pendingOrdersEnabled}
            onSelectPriceLevel={({ price, side: lvlSide, orderType }) => {
              setOrderMode('PENDING');
              setPendingKind(orderType);
              setSide(lvlSide);
              setTriggerPrice(price);
              setRightPanelMode('ticket');
              notifyUser(
                'ok',
                `Pre-filled ${lvlSide} ${orderType} @ ${price} from DOM.`,
                'ok',
                'SYSTEM'
              );
            }}
          />
        )}
        {rightPanelMode === 'signals' && (
          <TechnicalSignalsCalendarPanel
            activeQuote={activeQuote}
            activeSymbol={activeSymbol}
            calendarEvents={calendarEvents}
            newsArticles={newsArticles}
            feedLoading={feedLoading}
            onRefreshFeeds={() => void loadMarketFeeds()}
            onUseLevelPrice={(price) => {
              if (terminalControls.pendingOrdersEnabled) {
                setOrderMode('PENDING');
                setTriggerPrice(price);
              }
              setRightPanelMode('ticket');
            }}
          />
        )}
        {rightPanelMode === 'alerts' && (
          <PriceAlertsPanel
            activeSymbol={activeSymbol}
            activeQuote={activeQuote}
            quoteMap={quoteMap}
            alerts={priceAlerts}
            onCreateAlert={handleCreateAlert}
            onDeleteAlert={handleDeleteAlert}
            onResetAlert={handleResetAlert}
            onSelectSymbol={(sym) => selectSymbolForPane(sym, activePaneIndex)}
          />
        )}
        {rightPanelMode === 'calc' && (
          <RiskCalculatorPanel
            activeQuote={activeQuote}
            activeSymbol={activeSymbol}
            side={side}
            equityCents={equityCents}
            freeMarginCents={freeMarginCents}
            leverage={selectedAccount?.leverage ?? 500}
            contractSize={estContractSize}
            quoteCurrency={activeQuoteCurrency}
            quoteMap={quoteMap}
            maxAllowedLots={maxAllowedLots}
            currentSlPrice={stopLoss}
            onApply={({ lots, stopLoss: sl, takeProfit: tp }) => {
              setVolume(lots);
              if (sl !== undefined) {
                setShowTpSl(true);
                setStopLoss(sl);
              }
              if (tp !== undefined) {
                setShowTpSl(true);
                setTakeProfit(tp);
              }
              setRightPanelMode('ticket');
              notifyUser('ok', `Applied ${lots} lots to Order Ticket.`, 'ok', 'SYSTEM');
            }}
          />
        )}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 h-[100dvh] w-full max-w-full flex flex-col pt-[env(safe-area-inset-top,0px)] bg-[#F2F1EE] dark:bg-[#0C0C0E] text-[#181715] dark:text-[#F1F0EC] overflow-hidden overflow-x-clip select-none">
      {/* Dropdown Backdrop on Mobile/Tablet */}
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

      {/* ===== 1. INSTITUTIONAL TOP TOOLBAR ===== */}
      <header className="h-[52px] md:h-12 shrink-0 bg-[#FAF9F7] dark:bg-[#141418] border-b border-stone-300/70 dark:border-white/[0.065] px-1.5 sm:px-2.5 lg:px-3 flex items-center justify-between gap-1 sm:gap-1.5 z-30 min-w-0 max-w-full">
        {/* Left: Brand + Sidebar Toggle + Multi-Symbol Tabs */}
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1">
          <Link
            href={urls.dashboard}
            className="min-h-[44px] md:min-h-0 h-10 md:h-9 px-1.5 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.06] flex items-center gap-1.5 shrink-0 transition-colors"
            title="Goltree Personal Area"
          >
            <img
              src="/images/goltree-logo.png"
              alt="Goltree"
              className="h-6 w-6 object-contain shrink-0"
            />
            <span className="hidden sm:inline text-sm font-bold tracking-tight">
              <span className="text-[#181715] dark:text-[#F1F0EC]">Gol</span>
              <span className="text-[#9A8050] dark:text-[#C2A773]">tree</span>
            </span>
          </Link>

          <button
            type="button"
            onClick={toggleInstrumentsSidebar}
            className={`hidden md:flex w-8 h-8 rounded-lg items-center justify-center shrink-0 transition-colors ${
              desktopSidebarOpen || tabletDrawerOpen
                ? 'bg-[#9A8050]/15 text-[#9A8050] dark:bg-[#C2A773]/18 dark:text-[#C2A773]'
                : 'text-stone-500 dark:text-[#98968F] hover:bg-stone-200/70 dark:hover:bg-white/[0.06]'
            }`}
            title="Toggle Watchlist"
            aria-label="Toggle Watchlist"
          >
            {desktopSidebarOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </button>

          <span className="hidden lg:block w-px h-5 bg-stone-300/80 dark:bg-white/[0.08] shrink-0" />

          {/* Desktop Multi-Symbol Open Tabs Strip */}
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
                  onClick={() => selectSymbolForPane(sym, activePaneIndex)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectSymbolForPane(sym, activePaneIndex);
                    }
                  }}
                  className={`group relative h-8 px-2 rounded-lg flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors border ${
                    isActive
                      ? 'bg-[#ECEAE4] dark:bg-[#1A1A20] border-[#9A8050]/50 dark:border-[#C2A773]/45 text-stone-900 dark:text-[#F1F0EC]'
                      : 'bg-transparent border-transparent hover:bg-stone-200/60 dark:hover:bg-white/[0.05] text-stone-600 dark:text-[#98968F]'
                  }`}
                >
                  <InstrumentIcon symbol={sym} category={q?.category} size="xs" />
                  <span className="text-xs font-bold tracking-tight">{sym}</span>
                  {q && (
                    <span
                      className={`hidden 2xl:inline-flex items-center gap-1 text-[11px] font-mono tabular-nums transition-colors duration-300 ${
                        flash === 'up'
                          ? 'text-[#059669] dark:text-[#34D399]'
                          : flash === 'down'
                            ? 'text-[#BE123C] dark:text-[#FB7185]'
                            : 'opacity-80'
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
                  {openTabs.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => closeTab(sym, e)}
                      className="w-4 h-4 rounded-full flex items-center justify-center text-stone-400 hover:bg-stone-300/80 dark:hover:bg-white/[0.12] hover:text-stone-900 dark:hover:text-white opacity-70 group-hover:opacity-100"
                      aria-label={`Close ${sym} tab`}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setSymbolPickerPaneIdx(activePaneIndex);
                setModalSearchQuery('');
                setSymbolSearchOpen(true);
              }}
              className="w-7 h-7 rounded-lg border border-dashed border-stone-300 dark:border-white/[0.14] hover:border-[#9A8050] dark:hover:border-[#C2A773] text-stone-500 dark:text-[#98968F] flex items-center justify-center shrink-0 transition-colors"
              title="Open new symbol tab"
              aria-label="Add symbol tab"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mobile & Small Tablet Symbol Picker */}
          <button
            type="button"
            onClick={() => {
              setSymbolPickerPaneIdx(activePaneIndex);
              setModalSearchQuery('');
              setSymbolSearchOpen(true);
            }}
            className="lg:hidden min-h-[40px] sm:min-h-0 h-10 md:h-8 px-2 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.08] flex items-center gap-1.5 min-w-0 max-w-[132px] sm:max-w-[170px]"
          >
            <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="xs" />
            <span className="text-[11px] sm:text-xs font-bold truncate">{activeSymbol}</span>
            <ChevronDown className="w-3 h-3 text-stone-400 shrink-0" />
          </button>
        </div>

        {/* Right Controls: Layout Switcher + Scalper Pill + One-Click + Account + Utilities */}
        <div className="flex items-center gap-1 shrink-0">
          {/* True Multi-Chart Layout Switcher (Desktop/Tablet) */}
          <div
            className="hidden md:flex items-center gap-0.5 p-0.5 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.08]"
            role="group"
            aria-label="Chart layout switcher"
          >
            {(
              [
                { id: '1' as const, label: 'Single chart (1)', icon: Square },
                { id: '2-v' as const, label: '2 Charts Side-by-Side (2)', icon: Columns2 },
                { id: '2-h' as const, label: '2 Charts Stacked (3)', icon: Rows2 },
                { id: '4' as const, label: '4-Chart Quad Grid (4)', icon: Grid2x2 },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = layoutMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => changeLayoutMode(opt.id)}
                  className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                    active
                      ? 'bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                      : 'text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-white'
                  }`}
                  title={opt.label}
                  aria-label={opt.label}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>

          {/* Floating 1-Click Scalper Pad Pill (`P` shortcut) */}
          <button
            type="button"
            onClick={() => setScalperOpen((v) => !v)}
            className={`hidden md:flex h-8 px-2.5 rounded-lg items-center gap-1.5 text-xs font-bold border transition-colors ${
              scalperOpen
                ? 'bg-[#9A8050] border-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:border-[#C2A773] dark:text-[#0C0C0E] shadow-sm'
                : 'bg-[#ECEAE4]/80 dark:bg-[#0C0C0E] border-stone-300/60 dark:border-white/[0.08] text-stone-700 dark:text-[#D5D2CA] hover:border-[#9A8050]/60 dark:hover:border-[#C2A773]/60'
            }`}
            title="Toggle Floating 1-Click Scalper Pad (Shortcut: P)"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Scalper</span>
            <kbd
              className={`hidden 2xl:inline px-1 rounded text-[9px] font-mono ${
                scalperOpen
                  ? 'bg-black/15 text-current'
                  : 'bg-stone-300/70 dark:bg-white/[0.08] text-stone-500'
              }`}
            >
              P
            </kbd>
          </button>

          {/* One-Click Trading Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={oneClick}
            onClick={() => setOneClick((v) => !v)}
            className={`hidden xl:flex h-8 px-2 rounded-lg items-center gap-1.5 text-xs font-semibold border transition-colors ${
              oneClick
                ? 'bg-[#9A8050]/15 border-[#9A8050]/40 text-[#856D41] dark:bg-[#C2A773]/15 dark:border-[#C2A773]/40 dark:text-[#C2A773]'
                : 'bg-[#ECEAE4]/70 dark:bg-[#0C0C0E] border-stone-300/60 dark:border-white/[0.07] text-stone-600 dark:text-[#98968F]'
            }`}
            title="Toggle One-Click Trading"
          >
            <Zap className={`w-3.5 h-3.5 ${oneClick ? 'fill-current' : ''}`} />
            <span
              className={`w-6 h-3.5 rounded-full relative transition-colors ${
                oneClick ? 'bg-[#10B981]' : 'bg-stone-300 dark:bg-white/[0.15]'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-2.5 h-2.5 rounded-full bg-white shadow transition-transform ${
                  oneClick ? 'translate-x-2.5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          {/* Account Switcher Pill / Zero-Account CTA / Sign In */}
          {authRequired ? (
            <Link
              href={loginHref}
              className="min-h-[40px] md:min-h-0 h-10 md:h-8 px-3 rounded-lg bg-[#9A8050] hover:bg-[#A88D5B] dark:bg-[#C2A773] dark:hover:bg-[#CEB686] text-[#FAF9F6] dark:text-[#0C0C0E] text-xs font-bold inline-flex items-center whitespace-nowrap transition-colors"
            >
              Sign in
            </Link>
          ) : !accountsLoaded ? (
            <div className="h-8 w-20 sm:w-24 rounded-lg bg-stone-200/80 dark:bg-white/[0.06] animate-pulse shrink-0" />
          ) : accounts.length === 0 ? (
            <Link
              href={urls.newAccount}
              className="min-h-[40px] md:min-h-0 h-10 md:h-8 px-2.5 sm:px-3 rounded-lg bg-[#9A8050] hover:bg-[#A88D5B] dark:bg-[#C2A773] dark:hover:bg-[#CEB686] text-[#FAF9F6] dark:text-[#0C0C0E] text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 shadow-sm whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Open Acc</span>
              <span className="hidden sm:inline">Open Account</span>
            </Link>
          ) : (
            <div className="relative" ref={accountDropdownRef}>
              <div className="h-10 md:h-8 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.08] flex items-center overflow-hidden">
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
                    <span className="hidden 2xl:inline font-mono text-[11px] font-semibold text-stone-500 dark:text-[#98968F]">
                      #{selectedAccount.number}
                    </span>
                  )}
                  <span className="font-mono font-bold tabular-nums text-stone-900 dark:text-[#F1F0EC]">
                    {selectedAccount
                      ? formatUsdCents(equityCents, { hide: hideBalance })
                      : '$0.00'}
                  </span>
                  <ChevronDown className="w-3 h-3 text-stone-400 shrink-0" />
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
                      {hideBalance ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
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
                              Bal: {formatUsdCents(acc.balanceCents, { hide: hideBalance })} · 1:
                              {acc.leverage}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 ml-2">
                            <span className="text-xs font-mono font-bold tabular-nums">
                              {formatUsdCents(accEquity, { hide: hideBalance })}
                            </span>
                            {active && (
                              <Check className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
                            )}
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

          {/* Deposit CTA */}
          <Link
            href={urls.deposit}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 h-9 md:h-8 px-2.5 rounded-lg bg-gradient-to-r from-[#10B981] to-[#2BD391] hover:brightness-105 text-white text-xs font-bold shadow-sm shrink-0 transition-all"
            title="Deposit Funds"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Deposit</span>
          </Link>

          {/* Audio Chime Toggle */}
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="hidden md:flex w-8 h-8 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.07] items-center justify-center text-stone-500 dark:text-[#98968F]"
            title={soundEnabled ? 'Mute trade sound alerts' : 'Enable trade sound alerts'}
            aria-label="Toggle sound"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773]" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>

          {/* Theme Toggle */}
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
            onClick={() => void toggleFullscreen()}
            className="hidden lg:flex w-8 h-8 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.07] items-center justify-center text-stone-600 dark:text-[#D5D2CA]"
            title="Toggle Fullscreen (Shift+F)"
            aria-label="Toggle fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Keyboard Shortcuts (?) Button */}
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            className="hidden lg:flex w-8 h-8 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.07] items-center justify-center text-stone-500 dark:text-[#98968F] hover:text-[#9A8050] dark:hover:text-[#C2A773]"
            title="Keyboard Shortcuts (?)"
            aria-label="Keyboard Shortcuts"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          {/* PA Quick Link */}
          <Link
            href={urls.dashboard}
            className="hidden lg:inline-flex items-center gap-1 h-8 px-2 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] hover:bg-stone-300/70 dark:hover:bg-white/[0.08] border border-stone-300/60 dark:border-white/[0.07] text-xs font-semibold"
          >
            <LayoutDashboard className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
            <span>PA</span>
          </Link>

          {/* Admin Quick Link */}
          {user?.role === 'ADMIN' && (
            <Link
              href={urls.admin}
              className="hidden xl:inline-flex items-center gap-1 h-8 px-2 rounded-lg bg-[#8B78B5]/15 text-[#6E5C94] dark:text-[#B4A3DB] hover:bg-[#8B78B5]/25 text-xs font-bold shrink-0"
              title="Admin Console"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
            </Link>
          )}

          {/* Mobile & Tablet Overflow Menu */}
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
              <div className="absolute right-0 mt-1.5 w-[min(248px,calc(100vw-16px))] rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.1] shadow-2xl p-1.5 z-50 space-y-1 text-xs">
                <Link
                  href={urls.deposit}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full min-h-[42px] px-2.5 py-2 rounded-lg bg-[#10B981]/12 hover:bg-[#10B981]/20 flex items-center gap-2 font-bold text-[#059669] dark:text-[#2BD391]"
                >
                  <Wallet className="w-4 h-4" />
                  Deposit Funds
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setScalperOpen((v) => !v);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full min-h-[42px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center justify-between"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <Crosshair className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
                    Quick Scalper Pad
                  </span>
                  <span className={`font-bold ${scalperOpen ? 'text-[#10B981]' : 'text-stone-400'}`}>
                    {scalperOpen ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOneClick((v) => !v);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full min-h-[42px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center justify-between"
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
                  className="w-full min-h-[42px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center justify-between"
                >
                  <span className="flex items-center gap-2 font-medium">
                    {soundEnabled ? (
                      <Volume2 className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5 text-stone-400" />
                    )}
                    Trade Sound Alerts
                  </span>
                  <span
                    className={`font-bold ${soundEnabled ? 'text-[#10B981]' : 'text-stone-400'}`}
                  >
                    {soundEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleTheme();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full min-h-[42px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center justify-between"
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
                  className="w-full min-h-[42px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center gap-2 font-medium"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
                  Personal Area
                </Link>
                <Link
                  href={urls.newAccount}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full min-h-[42px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center gap-2 font-medium text-[#856D41] dark:text-[#C2A773]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Open Account
                </Link>
                {user?.role === 'ADMIN' && (
                  <Link
                    href={urls.admin}
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full min-h-[42px] px-2.5 py-2 rounded-lg hover:bg-stone-200/60 dark:hover:bg-white/[0.06] flex items-center gap-2 font-semibold text-[#8B78B5]"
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

      {/* Admin Pause Banner */}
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

      {/* Mobile & Small Tablet Open Tabs Strip */}
      <div className="lg:hidden h-9 shrink-0 bg-[#FAF9F7] dark:bg-[#141418] border-b border-stone-300/70 dark:border-white/[0.065] px-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {openTabs.map((sym) => {
          const q = quoteMap.get(sym);
          const isActive = sym === activeSymbol;
          return (
            <div
              key={sym}
              role="button"
              tabIndex={0}
              onClick={() => selectSymbolForPane(sym, activePaneIndex)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  selectSymbolForPane(sym, activePaneIndex);
                }
              }}
              className={`h-7 px-2 rounded-lg flex items-center gap-1.5 shrink-0 text-[11px] font-bold transition-colors border ${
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
            setSymbolPickerPaneIdx(activePaneIndex);
            setModalSearchQuery('');
            setSymbolSearchOpen(true);
          }}
          className="w-7 h-7 rounded-lg border border-dashed border-stone-300 dark:border-white/[0.15] flex items-center justify-center text-stone-500 dark:text-[#98968F] shrink-0"
          aria-label="Add symbol tab"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* ===== 2. MAIN WORKSPACE ===== */}
      <div className="flex-1 min-h-0 flex flex-col gap-1 overflow-hidden">
        <div className="flex-1 min-h-0 flex gap-1 overflow-hidden relative">
          {/* Desktop Docked Left Watchlist */}
          {desktopSidebarOpen && (
            <aside className="hidden xl:flex w-[268px] shrink-0 border-r border-stone-300/70 dark:border-white/[0.065] flex-col min-h-0 overflow-hidden">
              {renderInstrumentsContent(false)}
            </aside>
          )}

          {/* Tablet Slide-over Watchlist Drawer */}
          {tabletDrawerOpen && (
            <div className="hidden md:flex xl:hidden fixed inset-0 top-12 z-40">
              <div
                onClick={() => setTabletDrawerOpen(false)}
                className="fixed inset-0 top-12 bg-black/50 backdrop-blur-[1px]"
              />
              <aside className="relative z-10 w-[284px] h-full border-r border-stone-300/80 dark:border-white/[0.1] shadow-2xl flex flex-col overflow-hidden">
                {renderInstrumentsContent(true)}
              </aside>
            </div>
          )}

          {/* Mobile Instruments Tab View */}
          <div
            className={`${
              mobileTab === 'instruments' ? 'flex' : 'hidden'
            } md:hidden flex-1 min-h-0 flex-col overflow-hidden`}
          >
            {renderInstrumentsContent(true)}
          </div>

          {/* CENTER: TRUE MULTI-CHART WORKSPACE GRID */}
          <main
            className={`${
              mobileTab === 'chart' ? 'flex' : 'hidden'
            } md:flex flex-1 min-w-0 min-h-0 bg-[#E6E4DE] dark:bg-[#0C0C0E] relative flex-col overflow-hidden`}
          >
            <div className={`flex-1 min-h-0 w-full grid gap-1 ${gridClass}`}>
              {visiblePaneEntries.map(({ pane, idx }) => {
                const isFocused = idx === activePaneIndex;
                const pQuote = quoteMap.get(pane.symbol);
                const pFlash = tickFlashes[pane.symbol];
                const isMulti = layoutMode !== '1';
                return (
                  <div
                    key={pane.id}
                    onMouseDown={() => {
                      if (idx !== activePaneIndex) setActivePaneIndex(idx);
                    }}
                    className={`${
                      !isFocused && isMulti ? 'hidden md:flex' : 'flex'
                    } flex-col min-w-0 min-h-0 bg-[#FAF9F7] dark:bg-[#141418] relative overflow-hidden transition-shadow ${
                      isMulti && isFocused
                        ? 'ring-1 ring-inset ring-[#9A8050] dark:ring-[#C2A773]'
                        : isMulti
                          ? 'ring-1 ring-inset ring-stone-300/60 dark:ring-white/[0.06]'
                          : ''
                    }`}
                  >
                    {/* Slim Institutional Pane Header Bar */}
                    <div className="h-8 px-2 border-b border-stone-200/80 dark:border-white/[0.065] bg-[#FAF9F7] dark:bg-[#141418] flex items-center justify-between gap-1.5 shrink-0 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActivePaneIndex(idx);
                            setSymbolPickerPaneIdx(idx);
                            setModalSearchQuery('');
                            setSymbolSearchOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-stone-200/70 dark:hover:bg-white/[0.07] min-w-0"
                          title="Change chart symbol"
                        >
                          <InstrumentIcon
                            symbol={pane.symbol}
                            category={pQuote?.category}
                            size="xs"
                          />
                          <span className="text-[11px] font-extrabold tracking-tight text-stone-900 dark:text-[#F1F0EC] truncate">
                            {pane.symbol}
                          </span>
                          <ChevronDown className="w-3 h-3 text-stone-400 shrink-0" />
                        </button>

                        {pQuote && (
                          <div className="hidden sm:flex items-center gap-1 font-mono text-[10px] tabular-nums shrink-0">
                            <span
                              className={`px-1 rounded font-bold transition-colors ${
                                pFlash === 'down'
                                  ? 'bg-[#E11D48]/18 text-[#E11D48]'
                                  : 'text-[#BE123C] dark:text-[#FB7185]'
                              }`}
                            >
                              {pQuote.bid.toFixed(pQuote.digits)}
                            </span>
                            <span className="text-stone-400">/</span>
                            <span
                              className={`px-1 rounded font-bold transition-colors ${
                                pFlash === 'up'
                                  ? 'bg-[#10B981]/18 text-[#059669] dark:text-[#34D399]'
                                  : 'text-[#059669] dark:text-[#2BD391]'
                              }`}
                            >
                              {pQuote.ask.toFixed(pQuote.digits)}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Timeframe Pills + Maximize-to-1 */}
                      <div className="flex items-center gap-0.5 shrink-0">
                        <div className="flex items-center gap-0.5">
                          {CHART_TIMEFRAMES.map((tf) => {
                            const activeTf = pane.interval === tf.value;
                            return (
                              <button
                                key={tf.value}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActivePaneIndex(idx);
                                  updatePaneInterval(idx, tf.value);
                                }}
                                className={`h-5 px-1.5 rounded text-[10px] font-mono font-bold transition-colors ${
                                  activeTf
                                    ? 'bg-[#9A8050]/18 text-[#856D41] dark:bg-[#C2A773]/20 dark:text-[#C2A773]'
                                    : 'text-stone-500 dark:text-[#8E8C85] hover:text-stone-900 dark:hover:text-white'
                                }`}
                              >
                                {tf.label}
                              </button>
                            );
                          })}
                        </div>

                        {isMulti && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActivePaneIndex(idx);
                              changeLayoutMode('1');
                            }}
                            className="ml-1 w-6 h-6 rounded hover:bg-stone-200/70 dark:hover:bg-white/[0.08] flex items-center justify-center text-stone-400 hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                            title={`Maximize ${pane.symbol} to single chart`}
                            aria-label={`Maximize ${pane.symbol}`}
                          >
                            <Maximize2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Memoized TradingViewChart */}
                    <div className="flex-1 min-h-0 w-full relative">
                      <TradingViewChart
                        symbol={pane.symbol}
                        interval={pane.interval}
                        theme={resolvedTheme}
                        accountType={accountType}
                        onSymbolChange={(nextSym) => selectSymbolForPane(nextSym, idx)}
                        positions={liveOpenPositions}
                        pendingOrders={pendingOrders}
                        onClosePosition={handleClosePosition}
                        onCancelOrder={handleCancelPending}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Mobile Sticky Dual Sell / Buy Action Bar on Chart Tab */}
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
                      {oneClick && !isSideDisabled('SELL') && (
                        <Zap className="w-2.5 h-2.5 fill-white" />
                      )}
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
                      {oneClick && !isSideDisabled('BUY') && (
                        <Zap className="w-2.5 h-2.5 fill-white" />
                      )}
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

          {/* Mobile Trade & Pro Tools Tab View */}
          <div
            className={`${
              mobileTab === 'trade' ? 'flex' : 'hidden'
            } md:hidden flex-1 min-h-0 bg-[#FAF9F7] dark:bg-[#141418] flex-col overflow-hidden`}
          >
            {renderRightPanel()}
          </div>

          {/* Right TradingView-Style Dock Rail Panel (Tablet / Desktop) */}
          <aside className="hidden md:flex w-[306px] xl:w-[328px] shrink-0 bg-[#FAF9F7] dark:bg-[#141418] border-l border-stone-300/70 dark:border-white/[0.065] flex-col min-h-0 overflow-hidden">
            {renderRightPanel()}
          </aside>
        </div>

        {/* ===== 3. RESIZABLE / MAXIMIZABLE 5-TAB BOTTOM ACCOUNT MANAGER ===== */}
        <BottomAccountManager
          visibleOnMobile={mobileTab === 'portfolio'}
          open={portfolioOpen}
          onToggleOpen={() => setPortfolioOpen((o) => !o)}
          activeTab={accountManagerTab}
          onTabChange={setAccountManagerTab}
          selectedAccount={selectedAccount}
          hideBalance={hideBalance}
          equityCents={equityCents}
          floatingCents={floatingCents}
          usedMarginCents={usedMarginCents}
          freeMarginCents={freeMarginCents}
          marginLevel={marginLevel}
          openPositions={liveOpenPositions}
          pendingOrders={pendingOrders}
          closedPositions={closedPositions}
          activityLog={activityLog}
          quoteMap={quoteMap}
          terminalControls={terminalControls}
          closingBulk={closingBulk}
          onSelectSymbol={(sym) => selectSymbolForPane(sym, activePaneIndex)}
          onEditPosition={(pos) => {
            setEditingPos(pos);
            setEditSl(pos.stopLoss ? String(pos.stopLoss) : '');
            setEditTp(pos.takeProfit ? String(pos.takeProfit) : '');
          }}
          onEditPending={(ord) => {
            setEditingPending(ord);
            setEditPendingPrice(String(ord.price));
            setEditPendingSl(ord.stopLoss ? String(ord.stopLoss) : '');
            setEditPendingTp(ord.takeProfit ? String(ord.takeProfit) : '');
          }}
          onBreakEvenPosition={handleBreakEvenPosition}
          onPartialClosePosition={handlePartialClosePosition}
          onReversePosition={handleReversePosition}
          onClosePosition={handleClosePosition}
          onCancelPending={handleCancelPending}
          onBulkClose={handleBulkClose}
          onBulkBreakEven={handleBulkBreakEven}
          onClearLog={() => setActivityLog([])}
        />
      </div>

      {/* ===== 4. MOBILE FIXED BOTTOM 4-TAB BAR (< 768px) ===== */}
      <nav
        className="md:hidden shrink-0 min-h-[58px] bg-[#FAF9F7] dark:bg-[#141418] border-t border-stone-300/80 dark:border-white/[0.08] grid grid-cols-4 pb-[env(safe-area-inset-bottom,0px)] z-30"
        aria-label="Mobile terminal navigation"
      >
        {(
          [
            { id: 'instruments' as const, label: 'Watchlist', icon: List, badge: 0 },
            { id: 'chart' as const, label: 'Chart', icon: CandlestickChart, badge: 0 },
            { id: 'trade' as const, label: 'Trade', icon: SlidersHorizontal, badge: 0 },
            {
              id: 'portfolio' as const,
              label: 'Account',
              icon: Briefcase,
              badge: liveOpenPositions.length,
            },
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

      {/* ===== DRAGGABLE FLOATING 1-CLICK QUICK-SCALPER PAD (`P`) ===== */}
      <ScalperPad
        open={scalperOpen}
        onClose={() => setScalperOpen(false)}
        activeSymbol={activeSymbol}
        activeQuote={activeQuote}
        tickFlash={tickFlashes[activeSymbol]}
        volume={volume}
        onVolumeChange={setVolume}
        maxAllowedLots={maxAllowedLots}
        terminalControls={terminalControls}
        authRequired={authRequired}
        submitting={submitting}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((s) => !s)}
        symbolPositions={activeSymbolPositions}
        onQuickExecute={async ({ side: sSide, volume: sVol, stopLoss: sSl, takeProfit: sTp }) => {
          await executeCustomOrder({
            symbol: activeSymbol,
            side: sSide,
            volume: sVol,
            orderType: 'MARKET',
            stopLoss: sSl,
            takeProfit: sTp,
          });
        }}
        onBreakEvenSymbol={handleBreakEvenSymbol}
        onReverseSymbol={handleReverseSymbol}
        onFlattenSymbol={handleFlattenSymbol}
      />

      {/* ===== PRO KEYBOARD SHORTCUTS MODAL (`?`) ===== */}
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* ===== FEEDBACK TOAST ===== */}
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

      {/* ===== INSTRUMENT SEARCH MODAL ===== */}
      <Modal
        open={symbolSearchOpen}
        onClose={() => {
          setSymbolSearchOpen(false);
          setSymbolPickerPaneIdx(null);
        }}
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

      {/* ===== MODIFY OPEN POSITION SL / TP MODAL ===== */}
      <Modal
        open={!!editingPos}
        onClose={() => setEditingPos(null)}
        title={
          editingPos ? `Modify #${editingPos.ticket} (${editingPos.symbol})` : 'Modify Position'
        }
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

      {/* ===== MODIFY PENDING ORDER MODAL ===== */}
      <Modal
        open={!!editingPending}
        onClose={() => setEditingPending(null)}
        title={
          editingPending
            ? `Modify Pending #${editingPending.ticket} (${editingPending.symbol})`
            : 'Modify Pending Order'
        }
      >
        <form onSubmit={handleSavePendingEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#9A8050] dark:text-[#C2A773] mb-1">
              Trigger Open Price
            </label>
            <input
              type="number"
              step="any"
              required
              value={editPendingPrice}
              onChange={(e) => setEditPendingPrice(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.1] text-sm font-mono outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#059669] dark:text-[#2BD391] mb-1">
              Take Profit
            </label>
            <input
              type="number"
              step="any"
              value={editPendingTp}
              onChange={(e) => setEditPendingTp(e.target.value)}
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
              value={editPendingSl}
              onChange={(e) => setEditPendingSl(e.target.value)}
              placeholder="Leave blank to remove"
              className="w-full h-10 px-3 rounded-xl bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.1] text-sm font-mono outline-none focus:border-[#E11D48]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingPending(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingPendingEdit}>
              {savingPendingEdit ? 'Updating…' : 'Update Pending Order'}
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
