'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  BarChart2,
  Bell,
  Briefcase,
  Calculator,
  Camera,
  CandlestickChart,
  Check,
  ChevronDown,
  ChevronUp,
  Columns2,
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
  Minimize2,
  Minus,
  Moon,
  MoreHorizontal,
  Plus,
  Redo2,
  Rows2,
  Search,
  Settings,
  SlidersHorizontal,
  Square,
  Star,
  Sun,
  TrendingDown,
  TrendingUp,
  Undo2,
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
import { TradingViewChart, type TradingViewChartApi } from '@/components/TradingViewChart';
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
  getPipSize,
  getPriceStep,
  inferQuoteCurrency,
  type AccountItem,
  type ActivityLogItem,
  type CalendarEventItem,
  type ChartLayoutMode,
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

type TerminalInterval =
  | '1'
  | '3'
  | '5'
  | '15'
  | '30'
  | '60'
  | '120'
  | '240'
  | '1D'
  | '1W'
  | '1M';

interface TerminalPane {
  id: string;
  symbol: string;
  interval: TerminalInterval;
  chartType: number;
}

type SideViewId = 'watchlist' | 'order' | 'dom' | 'calc' | 'signals' | 'alerts';
type PhoneTabId = 'chart' | 'watchlist' | 'order' | 'positions' | 'more';
type HeaderMenuId =
  | 'interval'
  | 'chartType'
  | 'layout'
  | 'account'
  | 'more'
  | null;

const VALID_INTERVALS = new Set<string>([
  '1',
  '3',
  '5',
  '15',
  '30',
  '60',
  '120',
  '240',
  '1D',
  '1W',
  '1M',
]);

const INTERVAL_GROUPS: { label: string; items: { value: TerminalInterval; short: string; name: string }[] }[] = [
  {
    label: 'Minutes',
    items: [
      { value: '1', short: '1m', name: '1 minute' },
      { value: '3', short: '3m', name: '3 minutes' },
      { value: '5', short: '5m', name: '5 minutes' },
      { value: '15', short: '15m', name: '15 minutes' },
      { value: '30', short: '30m', name: '30 minutes' },
    ],
  },
  {
    label: 'Hours',
    items: [
      { value: '60', short: '1h', name: '1 hour' },
      { value: '120', short: '2h', name: '2 hours' },
      { value: '240', short: '4h', name: '4 hours' },
    ],
  },
  {
    label: 'Higher',
    items: [
      { value: '1D', short: 'D', name: '1 day' },
      { value: '1W', short: 'W', name: '1 week' },
      { value: '1M', short: 'M', name: '1 month' },
    ],
  },
];

const ALL_INTERVALS = INTERVAL_GROUPS.flatMap((g) => g.items);

function getIntervalShort(val: string): string {
  const norm = val === 'D' ? '1D' : val === 'W' ? '1W' : val === 'M' ? '1M' : val;
  return ALL_INTERVALS.find((i) => i.value === norm)?.short ?? norm;
}

const CHART_TYPES: { id: number; label: string; short: string }[] = [
  { id: 1, label: 'Candles', short: 'Candles' },
  { id: 0, label: 'Bars', short: 'Bars' },
  { id: 9, label: 'Hollow candles', short: 'Hollow' },
  { id: 8, label: 'Heikin Ashi', short: 'HA' },
  { id: 2, label: 'Line', short: 'Line' },
  { id: 3, label: 'Area', short: 'Area' },
  { id: 10, label: 'Baseline', short: 'Base' },
];

const DEFAULT_TERMINAL_CONTROLS: TerminalControls = {
  ordersEnabled: true,
  ordersOffMessage: '',
  buyEnabled: true,
  sellEnabled: true,
  pendingOrdersEnabled: true,
  maxLotsPerOrder: null,
};

const DEFAULT_FAVORITES = ['XAUUSD', 'BTCUSD', 'EURUSD', 'GBPUSD', 'ETHUSD', 'US500'] as const;
const DEFAULT_PANES: TerminalPane[] = [
  { id: 'pane-0', symbol: 'XAUUSD', interval: '15', chartType: 1 },
  { id: 'pane-1', symbol: 'BTCUSD', interval: '15', chartType: 1 },
  { id: 'pane-2', symbol: 'EURUSD', interval: '60', chartType: 1 },
  { id: 'pane-3', symbol: 'US500', interval: '15', chartType: 1 },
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

const WATCHLIST_CATEGORIES = [
  { id: 'POPULAR', label: 'Popular' },
  { id: 'ALL', label: 'All' },
  { id: 'FAVORITES', label: 'Fav' },
  { id: 'FOREX', label: 'Forex' },
  { id: 'METALS', label: 'Metals' },
  { id: 'CRYPTO', label: 'Crypto' },
  { id: 'INDICES', label: 'Indices' },
  { id: 'STOCKS', label: 'Stocks' },
  { id: 'ENERGIES', label: 'Oil' },
] as const;

type WatchlistCatId = (typeof WATCHLIST_CATEGORIES)[number]['id'];

const LOT_PRESETS = ['0.01', '0.05', '0.10', '0.50', '1.00'] as const;

const FAVORITES_STORAGE_KEY = 'goltree-webtrading-favorites';
const SOUND_STORAGE_KEY = 'goltree-webtrading-sound';
const LAYOUT_STORAGE_KEY = 'goltree_tv_layout_v3';
const ALERTS_STORAGE_KEY = 'goltree_tv_alerts_v1';

const SIDE_TITLES: Record<SideViewId, string> = {
  watchlist: 'Watchlist',
  order: 'Order',
  dom: 'Depth & Tape',
  calc: 'Risk Calculator',
  signals: 'Signals & News',
  alerts: 'Price Alerts',
};

function ChartTypeIcon({ typeId, className = 'w-4 h-4' }: { typeId: number; className?: string }) {
  if (typeId === 0) return <BarChart2 className={className} />;
  if (typeId === 2 || typeId === 3 || typeId === 10) return <Activity className={className} />;
  return <CandlestickChart className={className} />;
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

function TerminalLink({
  href,
  className,
  onClick,
  title,
  children,
}: {
  href: string;
  className?: string;
  onClick?: () => void;
  title?: string;
  children: React.ReactNode;
}) {
  if (/^https?:\/\//i.test(href)) {
    return (
      <a href={href} className={className} onClick={onClick} title={title}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} onClick={onClick} title={title}>
      {children}
    </Link>
  );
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

  const dashboardUrl = urls.isMultiSubdomain
    ? 'https://dash.goltree.com/pa/trading/accounts'
    : '/pa/trading/accounts';

  const loginHref = `${urls.login}?next=${encodeURIComponent(
    urls.isMultiSubdomain ? 'https://tv.goltree.com/' : '/webtrading'
  )}`;

  // Viewport detection
  const [isMobile, setIsMobile] = useState(false);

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

  // Market Quotes, Specs, Tape
  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [instruments, setInstruments] = useState<InstrumentSpec[]>([]);
  const [tickFlashes, setTickFlashes] = useState<Record<string, 'up' | 'down'>>({});
  const [tapePrints, setTapePrints] = useState<TapePrint[]>([]);
  const [favorites, setFavorites] = useState<string[]>([...DEFAULT_FAVORITES]);
  const [storageHydrated, setStorageHydrated] = useState(false);

  // Multi-Chart Workspace Layout State
  const [layoutMode, setLayoutMode] = useState<ChartLayoutMode>('1');
  const [panes, setPanes] = useState<TerminalPane[]>(() =>
    urlSymbol
      ? [{ ...DEFAULT_PANES[0], symbol: urlSymbol }, ...DEFAULT_PANES.slice(1)]
      : DEFAULT_PANES
  );
  const [activePaneIndex, setActivePaneIndex] = useState(0);
  const activePaneIndexRef = useRef(activePaneIndex);
  activePaneIndexRef.current = activePaneIndex;
  const undoRedoByPaneRef = useRef<Record<number, { enableUndo: boolean; enableRedo: boolean }>>({});
  const [symbolPickerPaneIdx, setSymbolPickerPaneIdx] = useState<number | null>(null);
  const [undoRedoState, setUndoRedoState] = useState<{ enableUndo: boolean; enableRedo: boolean }>({
    enableUndo: false,
    enableRedo: false,
  });

  useEffect(() => {
    setUndoRedoState(
      undoRedoByPaneRef.current[activePaneIndex] || { enableUndo: false, enableRedo: false }
    );
  }, [activePaneIndex]);

  const activePane = panes[activePaneIndex] || panes[0];
  const activeSymbol = activePane.symbol;

  // Imperative TradingView Chart APIs keyed by pane index
  const chartApisRef = useRef<Record<number, TradingViewChartApi | null>>({});

  // Chrome Panels (MyFundedDesk architecture)
  const [sideView, setSideView] = useState<SideViewId | null>(null);
  const [sideWidth, setSideWidth] = useState(320);
  const [resizingSide, setResizingSide] = useState(false);
  const [accountMgrOpen, setAccountMgrOpen] = useState(false);
  const [accountManagerTab, setAccountManagerTab] = useState<AccountManagerTab>('OPEN');
  const [phoneTab, setPhoneTab] = useState<PhoneTabId>('chart');
  const [phoneMoreOpen, setPhoneMoreOpen] = useState(false);

  // Watchlist filters
  const [watchlistCat, setWatchlistCat] = useState<WatchlistCatId>('POPULAR');
  const [watchlistSearch, setWatchlistSearch] = useState('');

  // Orders & Positions
  const [openPositions, setOpenPositions] = useState<OpenPositionItem[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PendingOrderItem[]>([]);
  const [closedPositions, setClosedPositions] = useState<ClosedPositionItem[]>([]);

  // Header Popover Menus (fixed-position so overflow-hidden header never clips)
  const [openMenu, setOpenMenu] = useState<{ id: HeaderMenuId; rect: DOMRect | null }>({
    id: null,
    rect: null,
  });

  // Utilities & Tools
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [scalperOpen, setScalperOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [ticketCalcOpen, setTicketCalcOpen] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);
  const [oneClick, setOneClick] = useState(false);

  // Alerts & Log
  const [priceAlerts, setPriceAlerts] = useState<PriceAlertItem[]>([]);
  const [activityLog, setActivityLog] = useState<ActivityLogItem[]>([]);

  // Calendar & News
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [newsArticles, setNewsArticles] = useState<NewsArticleItem[]>([]);
  const [feedLoading, setFeedLoading] = useState(false);
  const [feedLoaded, setFeedLoaded] = useState(false);

  // Symbol Search Modal
  const [symbolSearchOpen, setSymbolSearchOpen] = useState(false);
  const [modalSearchQuery, setModalSearchQuery] = useState('');
  const [modalSearchCat, setModalSearchCat] = useState<string>('ALL');

  // Order Ticket State
  const [orderTypeTab, setOrderTypeTab] = useState<'MARKET' | 'LIMIT' | 'STOP'>('MARKET');
  const [side, setSide] = useState<Side>('BUY');
  const [volume, setVolume] = useState('0.10');
  const [triggerPrice, setTriggerPrice] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [closingBulk, setClosingBulk] = useState<'ALL' | 'PROFIT' | 'LOSS' | 'BE' | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Edit Position Modal
  const [editingPos, setEditingPos] = useState<OpenPositionItem | null>(null);
  const [editSl, setEditSl] = useState('');
  const [editTp, setEditTp] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Edit Pending Order Modal
  const [editingPending, setEditingPending] = useState<PendingOrderItem | null>(null);
  const [editPendingPrice, setEditPendingPrice] = useState('');
  const [editPendingSl, setEditPendingSl] = useState('');
  const [editPendingTp, setEditPendingTp] = useState('');
  const [savingPendingEdit, setSavingPendingEdit] = useState(false);

  const sideResizeStartRef = useRef<{ startX: number; startW: number }>({ startX: 0, startW: 320 });
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const alertsRef = useRef(priceAlerts);
  alertsRef.current = priceAlerts;
  const pendingQuotesRef = useRef<QuoteItem[] | null>(null);
  const prevBidsRef = useRef<Record<string, number>>({});
  const flashExpiryRef = useRef<Record<string, { dir: 'up' | 'down'; until: number }>>({});

  // Initial responsive breakpoint defaults (open watchlist on >=1280px, collapsed on tablet/phone)
  useEffect(() => {
    const sync = () => setIsMobile(window.innerWidth < 768);
    sync();
    if (window.innerWidth >= 1280) {
      setSideView('watchlist');
    }
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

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
      setToast({ kind, text });
      appendLog(logKind, kind, text);
      if (soundEnabledRef.current) {
        playTradeChime(chimeKind ?? kind);
      }
    },
    [appendLog]
  );

  // Hydrate persisted state from localStorage
  useEffect(() => {
    try {
      const savedFavs = localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (savedFavs) {
        const parsed = JSON.parse(savedFavs);
        if (Array.isArray(parsed)) {
          setFavorites(
            Array.from(
              new Set(
                parsed
                  .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
                  .map((s) => s.trim().toUpperCase())
              )
            )
          );
        }
      }

      const savedSound = localStorage.getItem(SOUND_STORAGE_KEY);
      if (savedSound === 'false') setSoundEnabled(false);

      const savedLayout = localStorage.getItem(LAYOUT_STORAGE_KEY);
      if (savedLayout) {
        const parsed = JSON.parse(savedLayout) as {
          layoutMode?: ChartLayoutMode;
          panes?: Partial<TerminalPane>[];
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
          const validPanes: TerminalPane[] = parsed.panes.map((p, idx) => ({
            id: `pane-${idx}`,
            symbol:
              typeof p?.symbol === 'string' && p.symbol.trim()
                ? p.symbol.trim().toUpperCase()
                : DEFAULT_PANES[idx].symbol,
            interval: (VALID_INTERVALS.has(String(p?.interval))
              ? String(p?.interval)
              : DEFAULT_PANES[idx].interval) as TerminalInterval,
            chartType: typeof p?.chartType === 'number' ? p.chartType : 1,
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

      const savedAlerts = localStorage.getItem(ALERTS_STORAGE_KEY);
      if (savedAlerts) {
        const parsed = JSON.parse(savedAlerts);
        if (Array.isArray(parsed)) setPriceAlerts(parsed);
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
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {}
  }, [favorites, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, String(soundEnabled));
    } catch {}
  }, [soundEnabled, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      localStorage.setItem(
        LAYOUT_STORAGE_KEY,
        JSON.stringify({ layoutMode, panes, activePaneIndex })
      );
    } catch {}
  }, [layoutMode, panes, activePaneIndex, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(priceAlerts));
    } catch {}
  }, [priceAlerts, storageHydrated]);

  // Poll Admin Terminal Controls every 8s
  useEffect(() => {
    let active = true;
    const fetchControls = async () => {
      try {
        const res = await fetch('/api/settings/public', { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        if (active) setTerminalControls(parseTerminalControls(json));
      } catch {}
    };
    void fetchControls();
    const timer = setInterval(() => void fetchControls(), 8000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!terminalControls.pendingOrdersEnabled && orderTypeTab !== 'MARKET') {
      setOrderTypeTab('MARKET');
    }
  }, [terminalControls.pendingOrdersEnabled, orderTypeTab]);

  // Lazily load Calendar & News when Signals drawer opens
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
    if (sideView === 'signals' && !feedLoaded && !feedLoading) {
      void loadMarketFeeds();
    }
  }, [sideView, feedLoaded, feedLoading, loadMarketFeeds]);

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

  // Live client-side Mark-to-Market P&L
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
      return { ...pos, currentPrice, profitCents };
    });
  }, [openPositions, quoteMap, instrumentMap, accountType]);

  const activeQuote = useMemo(
    () => quoteMap.get(activeSymbol) || quotes[0] || null,
    [quoteMap, activeSymbol, quotes]
  );

  // Sync browser tab title with live quote (matches MFD updateTitle())
  useEffect(() => {
    if (!activeQuote) return;
    const arrow = activeQuote.changePct >= 0 ? '▲' : '▼';
    document.title = `${activeQuote.symbol} ${activeQuote.bid.toFixed(
      activeQuote.digits
    )} ${arrow} ${activeQuote.changePct >= 0 ? '+' : ''}${activeQuote.changePct.toFixed(
      2
    )}% — Goltree`;
  }, [activeQuote]);

  const filteredWatchlist = useMemo(() => {
    const q = watchlistSearch.trim().toLowerCase();
    return quotes.filter((item) => {
      if (q) {
        return (
          item.symbol.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      if (watchlistCat === 'ALL') return true;
      if (watchlistCat === 'FAVORITES') return favorites.includes(item.symbol);
      if (watchlistCat === 'POPULAR') return POPULAR_SYMBOLS.has(item.symbol);
      return item.category.toUpperCase() === watchlistCat;
    });
  }, [quotes, watchlistCat, watchlistSearch, favorites]);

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

  // Pre-trade calculations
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
    if (orderTypeTab !== 'MARKET' && Number(triggerPrice) > 0) return Number(triggerPrice);
    return side === 'BUY' ? activeQuote.ask : activeQuote.bid;
  }, [activeQuote, orderTypeTab, triggerPrice, side]);

  const estMarginCents = useMemo(() => {
    if (!selectedAccount || !estPrice) return 0;
    const lev = selectedAccount.leverage || 500;
    return Math.ceil(((parsedVol * estContractSize * estPrice) / lev) * 100);
  }, [selectedAccount, estPrice, parsedVol, estContractSize]);

  const pipSize = activeQuote
    ? getPipSize(activeQuote.symbol, activeQuote.digits, activeQuote.category)
    : 0.0001;
  const spreadPips = activeQuote ? activeQuote.spread / pipSize : 0;

  const estPipValueUsd = useMemo(() => {
    if (!activeQuote) return 0;
    const raw = pipSize * estContractSize * parsedVol;
    return convertToUsdClient(raw, activeQuoteCurrency, quoteMap) ?? raw;
  }, [activeQuote, pipSize, estContractSize, parsedVol, activeQuoteCurrency, quoteMap]);

  const estCommissionCents = useMemo(() => {
    const spec = ACCOUNT_TYPES[accountType] || ACCOUNT_TYPES.STANDARD;
    return Math.round(spec.commissionPerLotCents * parsedVol);
  }, [accountType, parsedVol]);

  const tpSlProjections = useMemo(() => {
    if (!estPrice) {
      return { tpUsd: null as number | null, slUsd: null as number | null, rr: null as string | null };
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
  }, [estPrice, takeProfit, stopLoss, side, parsedVol, estContractSize, activeQuoteCurrency, quoteMap]);

  const activeSymbolPositions = useMemo(
    () => liveOpenPositions.filter((p) => p.symbol === activeSymbol),
    [liveOpenPositions, activeSymbol]
  );
  const activeAlertsCount = useMemo(
    () => priceAlerts.filter((a) => !a.triggeredAt).length,
    [priceAlerts]
  );

  // Load current user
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

  // Load accounts & orders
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

  useEffect(() => {
    if (!selectedAccountId) return;
    if (ordersAccountId && ordersAccountId !== selectedAccountId) {
      void loadAccountAndOrders(selectedAccountId);
    }
    const t = setInterval(() => void loadAccountAndOrders(selectedAccountId), 5000);
    return () => clearInterval(t);
  }, [selectedAccountId, ordersAccountId, loadAccountAndOrders]);

  // 300ms batched SSE quote stream + fallback quotes fetch + price alerts + live tape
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
      .catch(() => {});

    const es = new EventSource(`/api/market/stream?accountType=${encodeURIComponent(accountType)}`);
    es.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data) as { quotes?: QuoteItem[] };
        if (data.quotes?.length) {
          pendingQuotesRef.current = data.quotes;
        }
      } catch {}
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
            flashExpiryRef.current[q.symbol] = { dir, until: now + 480 };
            flashDirty = true;

            if (newPrints.length < 4) {
              newPrints.push({
                id: `${now}-${q.symbol}-${newPrints.length}`,
                symbol: q.symbol,
                price: dir === 'up' ? q.ask : q.bid,
                size: Number((0.05 + Math.abs(Math.sin(q.bid * 13.7 + now * 0.001)) * 2.4).toFixed(2)),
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
        if (entry.until > now) nextFlashes[sym] = entry.dir;
        else {
          delete flashExpiryRef.current[sym];
          flashDirty = true;
        }
      }
      if (flashDirty) setTickFlashes(nextFlashes);
    }, 300);

    return () => {
      cancelled = true;
      clearInterval(flushTimer);
      es.close();
    };
  }, [accountType, notifyUser]);

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {}
  }, []);

  const changeLayoutMode = useCallback(
    (next: ChartLayoutMode) => {
      setLayoutMode(next);
      if (next === '2-v' || next === '2-h') {
        setActivePaneIndex((prev) => (prev > 1 ? 0 : prev));
      }
      appendLog('SYSTEM', 'info', `Layout switched to ${next.toUpperCase()}`);
    },
    [appendLog]
  );

  const toggleMenu = (id: HeaderMenuId, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setOpenMenu((prev) => (prev.id === id ? { id: null, rect: null } : { id, rect }));
  };

  const closeMenu = useCallback(() => setOpenMenu({ id: null, rect: null }), []);

  // Keyboard shortcuts (`P`, `Shift+F`, `1-4`, `B`, `S`, `?`, `Esc`)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMenu();
        setPhoneMoreOpen(false);
        setShortcutsOpen(false);
        setSymbolSearchOpen(false);
        setEditingPos(null);
        setEditingPending(null);
        setScalperOpen(false);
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
        setSideView('order');
      } else if (e.key === 's' || e.key === 'S') {
        setSide('SELL');
        setSideView('order');
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [closeMenu, toggleFullscreen, changeLayoutMode]);

  // Drag-resize right drawer width on desktop
  const handleSideResizeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    sideResizeStartRef.current = { startX: e.clientX, startW: sideWidth };
    setResizingSide(true);
  };
  const handleSideResizeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizingSide) return;
    const dx = sideResizeStartRef.current.startX - e.clientX;
    setSideWidth(Math.max(268, Math.min(460, sideResizeStartRef.current.startW + dx)));
  };
  const handleSideResizeUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizingSide) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    setResizingSide(false);
  };

  // Pane selection & updates
  const getActiveApi = useCallback(
    () => chartApisRef.current[activePaneIndex] ?? null,
    [activePaneIndex]
  );

  const selectSymbolForPane = useCallback(
    (sym: string, targetPaneIdx?: number) => {
      const upper = sym.toUpperCase();
      const idx = targetPaneIdx ?? activePaneIndex;
      setPanes((prev) => prev.map((p, i) => (i === idx ? { ...p, symbol: upper } : p)));
      if (targetPaneIdx !== undefined) setActivePaneIndex(targetPaneIdx);
      setTriggerPrice('');
      setStopLoss('');
      setTakeProfit('');
      setSymbolSearchOpen(false);
      setSymbolPickerPaneIdx(null);
      if (isMobile) {
        setPhoneTab((prev) => (prev === 'watchlist' ? 'chart' : prev));
        setSideView((prev) => (prev === 'watchlist' ? null : prev));
      }
    },
    [activePaneIndex, isMobile]
  );

  const setActiveInterval = useCallback(
    (next: TerminalInterval) => {
      setPanes((prev) => prev.map((p, i) => (i === activePaneIndex ? { ...p, interval: next } : p)));
      getActiveApi()?.setResolution(next);
    },
    [activePaneIndex, getActiveApi]
  );

  const setActiveChartType = useCallback(
    (next: number) => {
      setPanes((prev) => prev.map((p, i) => (i === activePaneIndex ? { ...p, chartType: next } : p)));
      getActiveApi()?.setChartType(next);
    },
    [activePaneIndex, getActiveApi]
  );

  const toggleFavorite = (sym: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) =>
      prev.includes(sym) ? prev.filter((item) => item !== sym) : [...prev, sym]
    );
  };

  const openSideView = useCallback((view: SideViewId) => {
    setSideView((prev) => (prev === view ? null : view));
    if (isMobile) {
      if (view === 'watchlist') setPhoneTab('watchlist');
      else if (view === 'order') setPhoneTab('order');
      else setPhoneTab('chart');
    }
  }, [isMobile]);

  const handlePhoneTab = (tab: PhoneTabId) => {
    setPhoneMoreOpen(false);
    if (tab === 'more') {
      setPhoneMoreOpen((v) => !v);
      return;
    }
    setPhoneTab(tab);
    if (tab === 'chart') {
      setSideView(null);
    } else if (tab === 'watchlist') {
      setSideView('watchlist');
    } else if (tab === 'order') {
      setSideView('order');
    } else if (tab === 'positions') {
      setSideView(null);
    }
  };

  const isSideDisabled = (checkSide: Side) =>
    !terminalControls.ordersEnabled ||
    (checkSide === 'BUY' && !terminalControls.buyEnabled) ||
    (checkSide === 'SELL' && !terminalControls.sellEnabled);

  // Order Execution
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
          `${params.side} ${params.volume.toFixed(2)} ${params.symbol} (${params.orderType}) filled.`,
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

  const handleQuickPillTrade = (execSide: Side) => {
    setSide(execSide);
    if (oneClick && !isSideDisabled(execSide) && !authRequired && selectedAccount) {
      void executeCustomOrder({
        symbol: activeSymbol,
        side: execSide,
        volume: parsedVol,
        orderType: 'MARKET',
        stopLoss: null,
        takeProfit: null,
      });
    } else {
      setOrderTypeTab('MARKET');
      setSideView('order');
      if (isMobile) setPhoneTab('order');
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
          body: JSON.stringify({ stopLoss: pos.openPrice, takeProfit: pos.takeProfit }),
        });
        notifyUser(
          'ok',
          `#${pos.ticket} SL moved to Break-Even (${pos.openPrice.toFixed(pos.digits)}).`,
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
        notifyUser('ok', `50% partial close on ${pos.symbol}: ${keepVol.toFixed(2)} kept.`, 'close', 'CLOSE');
        await loadAccountAndOrders(selectedAccountId);
      } catch (err) {
        notifyUser('err', err instanceof Error ? err.message : 'Partial close failed.', 'err', 'CLOSE');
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
          `Reversed ${pos.symbol} → ${oppositeSide} ${pos.volume.toFixed(2)}.`,
          'ok',
          'ORDER'
        );
        await loadAccountAndOrders(selectedAccountId);
      } catch (err) {
        notifyUser('err', err instanceof Error ? err.message : 'Reverse failed.', 'err', 'ORDER');
      }
    },
    [selectedAccount, loadAccountAndOrders, notifyUser, selectedAccountId]
  );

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
    notifyUser('ok', `Moved ${winners.length} ${activeSymbol} winner(s) to BE.`, 'ok', 'MODIFY');
    await loadAccountAndOrders(selectedAccountId);
  }, [activeSymbolPositions, activeSymbol, notifyUser, loadAccountAndOrders, selectedAccountId]);

  const handleFlattenSymbol = useCallback(async () => {
    if (!activeSymbolPositions.length) return;
    await Promise.allSettled(
      activeSymbolPositions.map((p) =>
        apiFetch(`/api/trading/positions/${p.id}`, { method: 'DELETE' })
      )
    );
    notifyUser('ok', `Flattened ${activeSymbolPositions.length} ${activeSymbol} position(s).`, 'close', 'CLOSE');
    await loadAccountAndOrders(selectedAccountId);
  }, [activeSymbolPositions, activeSymbol, notifyUser, loadAccountAndOrders, selectedAccountId]);

  const handleReverseSymbol = useCallback(async () => {
    if (!selectedAccount || !activeSymbolPositions.length) return;
    let net = 0;
    for (const p of activeSymbolPositions) net += p.side === 'BUY' ? p.volume : -p.volume;
    const absNet = Number(Math.abs(net).toFixed(2));
    if (absNet < 0.01) return;
    const nextSide: Side = net > 0 ? 'SELL' : 'BUY';
    await Promise.allSettled(
      activeSymbolPositions.map((p) =>
        apiFetch(`/api/trading/positions/${p.id}`, { method: 'DELETE' })
      )
    );
    await executeCustomOrder({
      symbol: activeSymbol,
      side: nextSide,
      volume: Math.min(maxAllowedLots, absNet),
      orderType: 'MARKET',
      stopLoss: null,
      takeProfit: null,
    });
  }, [selectedAccount, activeSymbolPositions, activeSymbol, maxAllowedLots, executeCustomOrder]);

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
        notifyUser('ok', `Closed ${targets.length} position(s).`, 'close', 'CLOSE');
        await loadAccountAndOrders(selectedAccountId);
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
      notifyUser('ok', `Moved ${winners.length} winner(s) to BE.`, 'ok', 'MODIFY');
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
        notifyUser('err', err instanceof Error ? err.message : 'Cancel failed.', 'err', 'CLOSE');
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
      notifyUser('err', err instanceof Error ? err.message : 'Update failed.', 'err', 'MODIFY');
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
      notifyUser('ok', `Updated pending #${editingPending.ticket} @ ${nextPrice}.`, 'ok', 'MODIFY');
      await loadAccountAndOrders(selectedAccountId);
    } catch (err) {
      notifyUser('err', err instanceof Error ? err.message : 'Update failed.', 'err', 'MODIFY');
    } finally {
      setSavingPendingEdit(false);
    }
  };

  const stepVolume = (delta: number) => {
    const raw = Number(((Number(volume) || 0.01) + delta).toFixed(2));
    setVolume(Math.min(maxAllowedLots, Math.max(0.01, raw)).toFixed(2));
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
    setter(Math.max(step, base + direction * step).toFixed(digits));
  };

  const handleCreateAlert = useCallback(
    (payload: Omit<PriceAlertItem, 'id' | 'createdAt' | 'triggeredAt'>) => {
      setPriceAlerts((prev) => [
        {
          ...payload,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          createdAt: Date.now(),
          triggeredAt: null,
        },
        ...prev,
      ]);
      notifyUser(
        'ok',
        `Alert set: ${payload.symbol} ${payload.condition === 'ABOVE' ? '≥' : '≤'} ${payload.targetPrice}`,
        'ok',
        'ALERT'
      );
    },
    [notifyUser]
  );
  const handleDeleteAlert = useCallback(
    (id: string) => setPriceAlerts((prev) => prev.filter((a) => a.id !== id)),
    []
  );
  const handleResetAlert = useCallback(
    (id: string) =>
      setPriceAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, triggeredAt: null } : a))),
    []
  );

  // Account metrics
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

  // Visible panes
  const visiblePaneEntries = useMemo(() => {
    if (layoutMode === '1') {
      return [{ pane: panes[activePaneIndex] || panes[0], idx: activePaneIndex }];
    }
    if (layoutMode === '2-v' || layoutMode === '2-h') {
      return panes.slice(0, 2).map((pane, idx) => ({ pane, idx }));
    }
    return panes.slice(0, 4).map((pane, idx) => ({ pane, idx }));
  }, [layoutMode, panes, activePaneIndex]);

  const isMulti = layoutMode !== '1';
  const gridClass =
    layoutMode === '1'
      ? 'grid-cols-1 grid-rows-1'
      : layoutMode === '2-v'
        ? 'grid-cols-1 md:grid-cols-2 grid-rows-1'
        : layoutMode === '2-h'
          ? 'grid-cols-1 md:grid-rows-2'
          : 'grid-cols-1 md:grid-cols-2 md:grid-rows-2';

  const handleTakeScreenshot = async () => {
    const chartApi = getActiveApi();
    const ok = await chartApi?.takeScreenshot(activeSymbol);
    if (ok) {
      const isNativeApp = Boolean(
        typeof window !== 'undefined' &&
          (window as unknown as { __GOLTREE_NATIVE_APP__?: boolean }).__GOLTREE_NATIVE_APP__
      );
      notifyUser(
        'ok',
        isNativeApp ? 'Snapshot saved to Gallery / Photos' : 'Chart snapshot saved as PNG',
        'ok',
        'SYSTEM'
      );
    } else {
      notifyUser('err', 'Chart not ready for snapshot yet.', 'err', 'SYSTEM');
    }
  };

  // Day range pointer % for Watchlist detail card
  const dayRangePct = useMemo(() => {
    if (!activeQuote || !activeQuote.high || !activeQuote.low || activeQuote.high <= activeQuote.low) {
      return 50;
    }
    return Math.min(100, Math.max(0, ((activeQuote.bid - activeQuote.low) / (activeQuote.high - activeQuote.low)) * 100));
  }, [activeQuote]);

  // Fixed popover style helper
  const getPopoverStyle = (rect: DOMRect | null, alignRight = false, minW = 200): React.CSSProperties => {
    if (!rect || typeof window === 'undefined') return { top: 44, left: 8, minWidth: minW };
    const top = Math.min(window.innerHeight - 80, rect.bottom + 4);
    if (alignRight) {
      return {
        top,
        right: Math.max(6, window.innerWidth - rect.right),
        minWidth: minW,
        maxWidth: 'calc(100vw - 12px)',
      };
    }
    return {
      top,
      left: Math.max(6, Math.min(rect.left, window.innerWidth - minW - 6)),
      minWidth: minW,
      maxWidth: 'calc(100vw - 12px)',
    };
  };

  // Determine if side drawer is open (on mobile driven by phoneTab/sideView)
  const drawerOpen = sideView !== null;

  return (
    <div
      className="fixed inset-0 h-[100dvh] w-full max-w-full grid grid-cols-[minmax(0,1fr)] grid-rows-[46px_minmax(0,1fr)_calc(56px+env(safe-area-inset-bottom,0px))] md:grid-rows-[40px_minmax(0,1fr)_auto] gap-0 md:gap-[4px] bg-[#E5E3DC] dark:bg-[#23232A] text-[#181715] dark:text-[#E5E3DC] overflow-hidden select-none pt-[env(safe-area-inset-top,0px)]"
      style={{ '--gt-side-w': `${sideWidth}px` } as React.CSSProperties}
    >
      {/* ===== ROW 1: SINGLE SLIM SHARED TOP TOOLBAR (40px desktop / 46px phone, modeled on MFD .hdr) ===== */}
      <header
        role="toolbar"
        aria-label="Chart toolbar"
        className="flex items-center bg-[#FAF9F7] dark:bg-[#0C0C0E] px-1 md:px-1.5 gap-[2px] min-w-0 overflow-hidden border-b border-[#E5E3DC] dark:border-[#23232A] md:border-b-0 z-30"
      >
        {/* Brand */}
        <TerminalLink
          href={dashboardUrl}
          title="Goltree dashboard"
          className="h-[34px] px-1.5 rounded-[4px] inline-flex items-center gap-1.5 shrink-0 hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] transition-colors"
        >
          <img
            src="/images/goltree-logo.png"
            alt="Goltree"
            className="w-[22px] h-[22px] object-contain shrink-0"
          />
          <span className="hidden xl:inline text-[13.5px] font-bold tracking-tight">
            Gol<span className="text-[#9A8050] dark:text-[#C2A773]">tree</span>
          </span>
        </TerminalLink>

        <span className="hidden sm:block w-px h-[20px] bg-[#E5E3DC] dark:bg-[#23232A] mx-1 shrink-0" />

        {/* Symbol Search Pill */}
        <button
          type="button"
          onClick={() => {
            closeMenu();
            setSymbolPickerPaneIdx(activePaneIndex);
            setModalSearchQuery('');
            setSymbolSearchOpen(true);
          }}
          title="Symbol search"
          className="h-[34px] px-1.5 sm:px-2 rounded-[4px] inline-flex items-center gap-1.5 min-w-0 shrink hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] font-semibold text-[13px] transition-colors"
        >
          <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="xs" />
          <span className="truncate max-w-[22vw] sm:max-w-none">{activeSymbol}</span>
          <ChevronDown className="w-3 h-3 text-[#625F58] dark:text-[#8C8A83] shrink-0" />
        </button>

        <span className="hidden sm:block w-px h-[20px] bg-[#E5E3DC] dark:bg-[#23232A] mx-0.5 shrink-0" />

        {/* Interval Dropdown */}
        <button
          type="button"
          onClick={(e) => toggleMenu('interval', e)}
          aria-haspopup="menu"
          title="Interval"
          className={`h-[34px] min-w-[34px] px-1.5 sm:px-2 rounded-[4px] inline-flex items-center justify-center gap-1 text-[13px] font-semibold shrink-0 hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] ${
            openMenu.id === 'interval' ? 'bg-[#ECEAE4] dark:bg-[#1C1C22]' : ''
          }`}
        >
          <span className="tabular-nums">{getIntervalShort(activePane.interval)}</span>
          <ChevronDown className="hidden sm:block w-3 h-3 text-[#625F58] dark:text-[#8C8A83]" />
        </button>

        <span className="hidden sm:block w-px h-[20px] bg-[#E5E3DC] dark:bg-[#23232A] mx-0.5 shrink-0" />

        {/* Chart Type Dropdown */}
        <button
          type="button"
          onClick={(e) => toggleMenu('chartType', e)}
          aria-haspopup="menu"
          title="Chart type"
          className={`h-[34px] min-w-[34px] px-1.5 rounded-[4px] inline-flex items-center justify-center gap-1 shrink-0 hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] ${
            openMenu.id === 'chartType' ? 'bg-[#ECEAE4] dark:bg-[#1C1C22]' : ''
          }`}
        >
          <ChartTypeIcon typeId={activePane.chartType} className="w-[17px] h-[17px]" />
          <ChevronDown className="hidden sm:block w-3 h-3 text-[#625F58] dark:text-[#8C8A83]" />
        </button>

        <span className="hidden sm:block w-px h-[20px] bg-[#E5E3DC] dark:bg-[#23232A] mx-0.5 shrink-0" />

        {/* fx Indicators */}
        <button
          type="button"
          onClick={() => {
            closeMenu();
            getActiveApi()?.openIndicators();
          }}
          title="Indicators, metrics & strategies"
          className="h-[34px] min-w-[34px] px-1.5 sm:px-2 rounded-[4px] inline-flex items-center justify-center gap-1 text-[13px] font-medium shrink-0 hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22]"
        >
          <span className="font-serif italic font-bold text-[14px] leading-none text-[#9A8050] dark:text-[#C2A773]">
            fx
          </span>
          <span className="hidden xl:inline">Indicators</span>
        </button>

        <span className="hidden sm:block w-px h-[20px] bg-[#E5E3DC] dark:bg-[#23232A] mx-0.5 shrink-0" />

        {/* Layout Switcher (1 / 2-H / 2-V / 4) */}
        <button
          type="button"
          onClick={(e) => toggleMenu('layout', e)}
          aria-haspopup="menu"
          title="Select chart layout"
          className={`hidden sm:inline-flex h-[34px] px-2 rounded-[4px] items-center gap-1 shrink-0 hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] ${
            openMenu.id === 'layout' || isMulti
              ? 'text-[#9A8050] dark:text-[#C2A773]'
              : ''
          }`}
        >
          {layoutMode === '1' && <Square className="w-4 h-4" />}
          {layoutMode === '2-v' && <Columns2 className="w-4 h-4" />}
          {layoutMode === '2-h' && <Rows2 className="w-4 h-4" />}
          {layoutMode === '4' && <Grid2x2 className="w-4 h-4" />}
          <ChevronDown className="w-3 h-3 text-[#625F58] dark:text-[#8C8A83]" />
        </button>

        {/* Undo / Redo (xl+) */}
        <span className="hidden xl:block w-px h-[20px] bg-[#E5E3DC] dark:bg-[#23232A] mx-0.5 shrink-0" />
        <button
          type="button"
          disabled={!undoRedoState.enableUndo}
          onClick={() => getActiveApi()?.undo()}
          title="Undo"
          aria-label="Undo"
          className="hidden xl:grid w-[30px] h-[34px] rounded-[4px] place-items-center shrink-0 hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] disabled:text-[#A3A19B] dark:disabled:text-[#4E4C47] disabled:hover:bg-transparent disabled:cursor-default"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={!undoRedoState.enableRedo}
          onClick={() => getActiveApi()?.redo()}
          title="Redo"
          aria-label="Redo"
          className="hidden xl:grid w-[30px] h-[34px] rounded-[4px] place-items-center shrink-0 hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] disabled:text-[#A3A19B] dark:disabled:text-[#4E4C47] disabled:hover:bg-transparent disabled:cursor-default"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        {/* Center Spacer + Scalper Pill Toggle (matches MFD .scalper-center) */}
        <span className="flex-1 min-w-[4px]" />
        <button
          type="button"
          onClick={() => setScalperOpen((v) => !v)}
          title="Scalper (P)"
          aria-pressed={scalperOpen}
          className={`hidden md:inline-flex h-[30px] px-2.5 rounded-[4px] items-center gap-2 text-[12.5px] font-semibold shrink-0 hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] transition-colors ${
            scalperOpen ? 'text-[#9A8050] dark:text-[#C2A773]' : ''
          }`}
        >
          <Zap className={`w-3.5 h-3.5 ${scalperOpen ? 'fill-current' : ''}`} />
          <span className="hidden lg:inline">Scalper</span>
          <span
            className={`w-[28px] h-[16px] rounded-full relative transition-colors ${
              scalperOpen
                ? 'bg-[#9A8050] dark:bg-[#C2A773]'
                : 'bg-[#D4D1C9] dark:bg-[#2E2E38]'
            }`}
          >
            <span
              className={`absolute top-[2px] left-[2px] w-[12px] h-[12px] rounded-full bg-white shadow-sm transition-transform ${
                scalperOpen ? 'translate-x-[12px]' : 'translate-x-0'
              }`}
            />
          </span>
        </button>
        <span className="flex-1 min-w-[4px]" />

        {/* Right Quick Trade Pill: SELL bid | spread | BUY ask (matches MFD .trade-pill) */}
        {activeQuote && (
          <div className="hidden lg:inline-flex items-stretch h-[28px] rounded-[4px] overflow-hidden shrink-0">
            <button
              type="button"
              disabled={isSideDisabled('SELL')}
              onClick={() => handleQuickPillTrade('SELL')}
              className="px-2.5 bg-[#F23645] hover:bg-[#D92D3B] text-white flex flex-col justify-center leading-[1.05] text-[11px] font-mono font-bold tabular-nums disabled:opacity-45"
              title={oneClick ? `1-Click Sell ${parsedVol.toFixed(2)} ${activeSymbol}` : `Sell ${activeSymbol}`}
            >
              <small className="font-sans text-[8.5px] font-semibold opacity-90 uppercase tracking-wider">
                Sell
              </small>
              <span>{activeQuote.bid.toFixed(activeQuote.digits)}</span>
            </button>
            <span className="px-1.5 bg-[#ECEAE4] dark:bg-[#1C1C22] text-[#625F58] dark:text-[#8C8A83] text-[10px] font-mono font-semibold flex items-center tabular-nums">
              {spreadPips.toFixed(1)}
            </span>
            <button
              type="button"
              disabled={isSideDisabled('BUY')}
              onClick={() => handleQuickPillTrade('BUY')}
              className="px-2.5 bg-[#089981] hover:bg-[#06806B] text-white flex flex-col justify-center leading-[1.05] text-[11px] font-mono font-bold tabular-nums disabled:opacity-45"
              title={oneClick ? `1-Click Buy ${parsedVol.toFixed(2)} ${activeSymbol}` : `Buy ${activeSymbol}`}
            >
              <small className="font-sans text-[8.5px] font-semibold opacity-90 uppercase tracking-wider">
                Buy
              </small>
              <span>{activeQuote.ask.toFixed(activeQuote.digits)}</span>
            </button>
          </div>
        )}

        <span className="hidden lg:block w-px h-[20px] bg-[#E5E3DC] dark:bg-[#23232A] mx-1 shrink-0" />

        {/* Sound */}
        <button
          type="button"
          onClick={() => setSoundEnabled((s) => !s)}
          title={soundEnabled ? 'Mute chimes' : 'Enable chimes'}
          aria-label="Toggle sound"
          className="hidden lg:grid w-[32px] h-[34px] rounded-[4px] place-items-center shrink-0 text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22]"
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773]" />
          ) : (
            <VolumeX className="w-4 h-4" />
          )}
        </button>

        {/* Fullscreen */}
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          title="Fullscreen (Shift+F)"
          aria-label="Fullscreen"
          className="hidden lg:grid w-[32px] h-[34px] rounded-[4px] place-items-center shrink-0 text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] hover:text-[#181715] dark:hover:text-[#F1F0EC]"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        {/* Settings */}
        <button
          type="button"
          onClick={() => getActiveApi()?.openSettings()}
          title="Chart settings"
          aria-label="Chart settings"
          className="hidden xl:grid w-[32px] h-[34px] rounded-[4px] place-items-center shrink-0 text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] hover:text-[#181715] dark:hover:text-[#F1F0EC]"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Screenshot */}
        <button
          type="button"
          onClick={() => void handleTakeScreenshot()}
          title="Take snapshot"
          aria-label="Take snapshot"
          className="hidden xl:grid w-[32px] h-[34px] rounded-[4px] place-items-center shrink-0 text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] hover:text-[#181715] dark:hover:text-[#F1F0EC]"
        >
          <Camera className="w-4 h-4" />
        </button>

        {/* Theme Toggle (synced across all 4 Goltree subdomains via useTheme()) */}
        <button
          type="button"
          onClick={toggleTheme}
          title={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label="Toggle theme"
          className="hidden sm:grid w-[32px] h-[34px] rounded-[4px] place-items-center shrink-0 text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] hover:text-[#181715] dark:hover:text-[#F1F0EC]"
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="w-4 h-4 text-[#C2A773]" />
          ) : (
            <Moon className="w-4 h-4 text-[#9A8050]" />
          )}
        </button>

        {/* Account Switcher Pill / Clean + Open Account CTA */}
        {authRequired ? (
          <TerminalLink
            href={loginHref}
            className="h-[30px] px-2.5 rounded-[4px] bg-[#9A8050] hover:bg-[#8A7143] dark:bg-[#C2A773] dark:hover:bg-[#D2B986] text-[#FAF9F6] dark:text-[#0C0C0E] text-[12px] font-bold inline-flex items-center whitespace-nowrap shrink-0 transition-colors"
          >
            Sign in
          </TerminalLink>
        ) : !accountsLoaded ? (
          <span className="h-[28px] w-[80px] rounded-[4px] bg-[#ECEAE4] dark:bg-[#1C1C22] animate-pulse shrink-0" />
        ) : accounts.length === 0 ? (
          <TerminalLink
            href={urls.newAccount}
            className="h-[30px] px-2.5 rounded-[4px] bg-[#9A8050] hover:bg-[#8A7143] dark:bg-[#C2A773] dark:hover:bg-[#D2B986] text-[#FAF9F6] dark:text-[#0C0C0E] text-[11.5px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Open Account</span>
          </TerminalLink>
        ) : (
          <button
            type="button"
            onClick={(e) => toggleMenu('account', e)}
            aria-haspopup="menu"
            className={`h-[30px] px-2 rounded-[4px] bg-[#ECEAE4] dark:bg-[#141418] border border-[#D8D5CD] dark:border-[#2C2C35] inline-flex items-center gap-1.5 text-[11.5px] shrink-0 whitespace-nowrap hover:border-[#9A8050]/60 dark:hover:border-[#C2A773]/60 transition-colors ${
              openMenu.id === 'account' ? 'border-[#9A8050] dark:border-[#C2A773]' : ''
            }`}
          >
            {selectedAccount && (
              <span className="hidden xl:inline font-mono text-[#625F58] dark:text-[#8C8A83] font-semibold">
                #{selectedAccount.number} ·
              </span>
            )}
            <span className="font-mono font-bold tabular-nums">
              {selectedAccount
                ? formatUsdCents(equityCents, { hide: hideBalance })
                : '$0.00'}
            </span>
            <ChevronDown className="w-3 h-3 text-[#625F58] dark:text-[#8C8A83] shrink-0" />
          </button>
        )}

        {/* Mobile / Compact 1-Tap Chart Snapshot Camera Button */}
        <button
          type="button"
          onClick={() => void handleTakeScreenshot()}
          title="Save chart snapshot"
          aria-label="Save chart snapshot"
          className="xl:hidden grid w-[32px] h-[34px] rounded-[4px] place-items-center shrink-0 text-[#9A8050] dark:text-[#C2A773] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] active:scale-95 transition-all"
        >
          <Camera className="w-4 h-4" />
        </button>

        {/* More Overflow Menu (compact screens & phone) */}
        <button
          type="button"
          onClick={(e) => toggleMenu('more', e)}
          aria-haspopup="menu"
          title="More"
          aria-label="More options"
          className="xl:hidden grid w-[32px] h-[34px] rounded-[4px] place-items-center shrink-0 hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22]"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </header>

      {/* ===== ROW 2: MAIN GRID (Charts + Collapsible Right Drawer + 46px Right Icon Strip) ===== */}
      <div
        className={`relative min-h-0 min-w-0 grid gap-0 md:gap-[4px] ${
          drawerOpen
            ? 'grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_46px] lg:grid-cols-[minmax(0,1fr)_var(--gt-side-w)_46px]'
            : 'grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_46px]'
        }`}
      >
        {/* Charts Container */}
        <main
          aria-label="Charts"
          className="relative min-w-0 min-h-0 bg-[#E5E3DC] dark:bg-[#23232A] overflow-hidden"
        >
          {/* Admin Trading Pause Banner */}
          {!terminalControls.ordersEnabled && (
            <div
              role="alert"
              className="absolute top-0 left-0 right-0 z-20 px-3 py-1 bg-amber-500/95 text-[#1A1408] flex items-center justify-center gap-2 text-[11px] font-semibold"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {terminalControls.ordersOffMessage || 'Trading temporarily paused (close-only)'}
              </span>
            </div>
          )}

          {/* Chart Grid (lifted cleanly above mobile floating bar on phones) */}
          <div
            className={`absolute inset-x-0 bottom-[56px] md:bottom-0 grid gap-[4px] ${
              !terminalControls.ordersEnabled ? 'top-[26px]' : 'top-0'
            } ${gridClass}`}
          >
            {visiblePaneEntries.map(({ pane, idx }) => {
              const isFocused = idx === activePaneIndex;
              const pQuote = quoteMap.get(pane.symbol);
              const pFlash = tickFlashes[pane.symbol];
              return (
                <div
                  key={pane.id}
                  onPointerDown={() => {
                    if (idx !== activePaneIndex) setActivePaneIndex(idx);
                  }}
                  className={`${
                    !isFocused && isMulti ? 'hidden md:flex' : 'flex'
                  } relative flex-col min-w-0 min-h-0 bg-[#FAF9F7] dark:bg-[#0C0C0E] overflow-hidden`}
                >
                  {/* Slim 28px Pane Strip ONLY in Multi-Chart Mode */}
                  {isMulti && (
                    <div className="h-[28px] px-2 flex items-center justify-between gap-1.5 border-b border-[#E5E3DC] dark:border-[#23232A] bg-[#FAF9F7] dark:bg-[#0C0C0E] shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActivePaneIndex(idx);
                          setSymbolPickerPaneIdx(idx);
                          setModalSearchQuery('');
                          setSymbolSearchOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-[3px] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] min-w-0"
                      >
                        <InstrumentIcon symbol={pane.symbol} category={pQuote?.category} size="xs" />
                        <span className="text-[11px] font-bold truncate">{pane.symbol}</span>
                        <span className="text-[10px] font-mono text-[#625F58] dark:text-[#8C8A83]">
                          {getIntervalShort(pane.interval)}
                        </span>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        {pQuote && (
                          <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[10px] tabular-nums">
                            <span
                              className={
                                pFlash === 'down'
                                  ? 'text-[#F23645] font-bold'
                                  : 'text-[#625F58] dark:text-[#8C8A83]'
                              }
                            >
                              {pQuote.bid.toFixed(pQuote.digits)}
                            </span>
                            <span className="text-[#8C8A83]">/</span>
                            <span
                              className={
                                pFlash === 'up'
                                  ? 'text-[#089981] font-bold'
                                  : 'text-[#625F58] dark:text-[#8C8A83]'
                              }
                            >
                              {pQuote.ask.toFixed(pQuote.digits)}
                            </span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActivePaneIndex(idx);
                            changeLayoutMode('1');
                          }}
                          title="Maximize chart"
                          aria-label={`Maximize ${pane.symbol}`}
                          className="w-[20px] h-[20px] rounded-[3px] grid place-items-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] hover:text-[#9A8050] dark:hover:text-[#C2A773]"
                        >
                          <Maximize2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Full-bleed TradingView Chart */}
                  <div className="relative flex-1 min-h-0 min-w-0">
                    <TradingViewChart
                      symbol={pane.symbol}
                      interval={pane.interval}
                      chartType={pane.chartType}
                      theme={resolvedTheme}
                      accountType={accountType}
                      isMobile={isMobile}
                      isMulti={isMulti}
                      onReady={(api) => {
                        chartApisRef.current[idx] = api;
                      }}
                      onPointerActivate={() => {
                        setActivePaneIndex(idx);
                      }}
                      onSymbolChange={(nextSym) => {
                        setPanes((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, symbol: nextSym } : p))
                        );
                      }}
                      onIntervalChange={(nextRes) => {
                        if (VALID_INTERVALS.has(nextRes)) {
                          setPanes((prev) =>
                            prev.map((p, i) =>
                              i === idx ? { ...p, interval: nextRes as TerminalInterval } : p
                            )
                          );
                        }
                      }}
                      onChartTypeChange={(nextType) => {
                        setPanes((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, chartType: nextType } : p))
                        );
                      }}
                      onUndoRedoChange={(st) => {
                        undoRedoByPaneRef.current[idx] = st;
                        if (idx === activePaneIndexRef.current) setUndoRedoState(st);
                      }}
                      positions={liveOpenPositions}
                      pendingOrders={pendingOrders}
                      onClosePosition={handleClosePosition}
                      onCancelOrder={handleCancelPending}
                    />
                  </div>

                  {/* Crisp 2px gold focus ring ONLY in multi-chart mode */}
                  {isMulti && isFocused && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 border-2 border-[#9A8050] dark:border-[#C2A773] z-[5]"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Phone floating SELL bid | spread | BUY ask bar (modeled on MFD .m-trade-bar) */}
          {activeQuote && (
            <div className="md:hidden absolute left-2 right-2 bottom-2 h-[42px] z-20 flex gap-2">
              <button
                type="button"
                disabled={submitting || isSideDisabled('SELL')}
                onClick={() => handleQuickPillTrade('SELL')}
                className={`flex-1 h-full rounded-[6px] bg-[#F23645] active:scale-[0.98] text-white font-semibold flex flex-col items-center justify-center leading-[1.1] shadow-md disabled:opacity-45 ${
                  tickFlashes[activeSymbol] === 'down' ? 'ring-2 ring-[#F23645]/60' : ''
                }`}
              >
                <small className="text-[9.5px] uppercase tracking-wider opacity-90">
                  Sell {oneClick ? parsedVol.toFixed(2) : ''}
                </small>
                <span className="text-[13px] font-mono font-bold tabular-nums">
                  {activeQuote.bid.toFixed(activeQuote.digits)}
                </span>
              </button>
              <button
                type="button"
                disabled={submitting || isSideDisabled('BUY')}
                onClick={() => handleQuickPillTrade('BUY')}
                className={`flex-1 h-full rounded-[6px] bg-[#089981] active:scale-[0.98] text-white font-semibold flex flex-col items-center justify-center leading-[1.1] shadow-md disabled:opacity-45 ${
                  tickFlashes[activeSymbol] === 'up' ? 'ring-2 ring-[#089981]/60' : ''
                }`}
              >
                <small className="text-[9.5px] uppercase tracking-wider opacity-90">
                  Buy {oneClick ? parsedVol.toFixed(2) : ''}
                </small>
                <span className="text-[13px] font-mono font-bold tabular-nums">
                  {activeQuote.ask.toFixed(activeQuote.digits)}
                </span>
              </button>
              <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-[4px] bg-[#FAF9F7] dark:bg-[#0C0C0E] border border-[#D4D1C9] dark:border-[#2C2C35] text-[9.5px] font-mono font-bold text-[#9A8050] dark:text-[#C2A773] tabular-nums shadow">
                {spreadPips.toFixed(1)}p
              </span>
            </div>
          )}
        </main>

        {/* Collapsible Right Slide Drawer (Docked lg+, Overlay md, Full-screen sheet phone) */}
        {drawerOpen && sideView && (
          <aside
            aria-label={SIDE_TITLES[sideView]}
            className="fixed inset-x-0 top-[46px] bottom-[calc(56px+env(safe-area-inset-bottom,0px))] z-[650] md:left-auto md:right-[50px] md:top-[44px] md:bottom-[42px] md:w-[min(340px,calc(100vw-60px))] md:shadow-2xl lg:relative lg:inset-auto lg:z-auto lg:w-[var(--gt-side-w)] lg:shadow-none flex flex-col min-h-0 bg-[#FAF9F7] dark:bg-[#0C0C0E] overflow-hidden"
          >
            {/* Desktop Left Drag-Resize Handle */}
            <div
              onPointerDown={handleSideResizeDown}
              onPointerMove={handleSideResizeMove}
              onPointerUp={handleSideResizeUp}
              onPointerCancel={handleSideResizeUp}
              aria-hidden="true"
              className={`hidden lg:block absolute -left-[3px] top-0 bottom-0 w-[6px] cursor-ew-resize z-20 ${
                resizingSide
                  ? 'bg-[#9A8050]/55 dark:bg-[#C2A773]/55'
                  : 'hover:bg-[#9A8050]/30 dark:hover:bg-[#C2A773]/30'
              }`}
            />

            {/* Drawer Header (40px, matches MFD .view-hd) */}
            <div className="h-[42px] md:h-[40px] px-3 flex items-center gap-2 shrink-0 border-b border-[#E5E3DC] dark:border-[#23232A]">
              <span className="text-[14px] font-semibold tracking-tight">
                {SIDE_TITLES[sideView]}
              </span>
              <span className="flex-1" />
              {sideView === 'watchlist' && (
                <button
                  type="button"
                  onClick={() => {
                    setSymbolPickerPaneIdx(activePaneIndex);
                    setModalSearchQuery('');
                    setSymbolSearchOpen(true);
                  }}
                  title="Search symbols"
                  aria-label="Search symbols"
                  className="w-[28px] h-[28px] rounded-[4px] grid place-items-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] hover:text-[#181715] dark:hover:text-[#F1F0EC]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSideView(null);
                  if (isMobile) setPhoneTab('chart');
                }}
                title="Close panel"
                aria-label="Close panel"
                className="w-[28px] h-[28px] rounded-[4px] grid place-items-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] hover:text-[#181715] dark:hover:text-[#F1F0EC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* VIEW 1: WATCHLIST */}
            {sideView === 'watchlist' && (
              <div className="flex-1 min-h-0 flex flex-col">
                <div className="p-2 space-y-1.5 border-b border-[#E5E3DC] dark:border-[#23232A] shrink-0">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#8C8A83] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={watchlistSearch}
                      onChange={(e) => setWatchlistSearch(e.target.value)}
                      placeholder="Filter symbols..."
                      className="w-full h-[30px] pl-7 pr-7 rounded-[4px] border border-[#D4D1C9] dark:border-[#2C2C35] bg-[#FFFFFF] dark:bg-[#141418] text-[12px] outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
                    />
                    {watchlistSearch && (
                      <button
                        type="button"
                        onClick={() => setWatchlistSearch('')}
                        aria-label="Clear filter"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8C8A83] hover:text-[#181715] dark:hover:text-[#F1F0EC]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    {WATCHLIST_CATEGORIES.map((cat) => {
                      const active = watchlistCat === cat.id && !watchlistSearch.trim();
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setWatchlistSearch('');
                            setWatchlistCat(cat.id);
                          }}
                          className={`h-[22px] px-2 rounded-[3px] text-[10.5px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            active
                              ? 'bg-[#9A8050] text-white dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                              : 'text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Column Header (MFD .wl-cols) */}
                <div className="h-[26px] px-2.5 grid grid-cols-[minmax(0,1fr)_78px_60px_22px] gap-1 items-center text-[11px] text-[#625F58] dark:text-[#8C8A83] border-b border-[#E5E3DC] dark:border-[#23232A] shrink-0">
                  <span>Symbol</span>
                  <span className="text-right">Bid</span>
                  <span className="text-right">Chg%</span>
                  <span />
                </div>

                {/* Compact Crisp Rows */}
                <div className="flex-1 min-h-0 overflow-y-auto">
                  {filteredWatchlist.length === 0 ? (
                    <div className="py-10 px-4 text-center text-[12px] text-[#625F58] dark:text-[#8C8A83]">
                      {watchlistCat === 'FAVORITES'
                        ? 'Star symbols to pin them here.'
                        : 'No matching instruments.'}
                    </div>
                  ) : (
                    filteredWatchlist.map((q) => {
                      const selected = q.symbol === activeSymbol;
                      const up = q.changePct >= 0;
                      const isFav = favorites.includes(q.symbol);
                      const flash = tickFlashes[q.symbol];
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
                          className={`group h-[38px] md:h-[34px] px-2.5 grid grid-cols-[minmax(0,1fr)_78px_60px_22px] gap-1 items-center cursor-pointer transition-colors ${
                            selected
                              ? 'bg-[#9A8050]/12 dark:bg-[#C2A773]/14'
                              : flash === 'up'
                                ? 'bg-[#089981]/12'
                                : flash === 'down'
                                  ? 'bg-[#F23645]/12'
                                  : 'hover:bg-[#ECEAE4]/70 dark:hover:bg-[#16161B]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <InstrumentIcon symbol={q.symbol} category={q.category} size="xs" />
                            <span className="text-[12.5px] font-semibold truncate">{q.symbol}</span>
                          </div>
                          <span
                            className={`text-right font-mono text-[12px] font-medium tabular-nums ${
                              flash === 'up'
                                ? 'text-[#089981]'
                                : flash === 'down'
                                  ? 'text-[#F23645]'
                                  : ''
                            }`}
                          >
                            {q.bid.toFixed(q.digits)}
                          </span>
                          <span
                            className={`text-right font-mono text-[11.5px] font-semibold tabular-nums ${
                              up ? 'text-[#089981]' : 'text-[#F23645]'
                            }`}
                          >
                            {up ? '+' : ''}
                            {q.changePct.toFixed(2)}%
                          </span>
                          <button
                            type="button"
                            onClick={(e) => toggleFavorite(q.symbol, e)}
                            aria-label={isFav ? 'Unstar' : 'Star'}
                            className={`grid place-items-center w-[20px] h-[20px] rounded transition-opacity ${
                              isFav
                                ? 'opacity-100 text-[#9A8050] dark:text-[#C2A773]'
                                : 'opacity-35 group-hover:opacity-100 text-[#8C8A83]'
                            }`}
                          >
                            <Star className={`w-3 h-3 ${isFav ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Selected Symbol Detail Card (matches MFD .det) */}
                {activeQuote && (
                  <div className="p-3 border-t border-[#E5E3DC] dark:border-[#23232A] shrink-0 space-y-2 bg-[#FAF9F7] dark:bg-[#0C0C0E]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <InstrumentIcon
                          symbol={activeQuote.symbol}
                          category={activeQuote.category}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-bold truncate">
                            {activeQuote.symbol}
                          </div>
                          <div className="text-[11px] text-[#625F58] dark:text-[#8C8A83] truncate">
                            {activeQuote.name}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openSideView('order')}
                        className="h-[28px] px-3 rounded-[4px] bg-[#9A8050] hover:bg-[#8A7143] dark:bg-[#C2A773] dark:hover:bg-[#D2B986] text-[#FAF9F6] dark:text-[#0C0C0E] text-[11.5px] font-bold shrink-0"
                      >
                        Trade
                      </button>
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[24px] font-mono font-bold tabular-nums leading-none tracking-tight">
                        {activeQuote.bid.toFixed(activeQuote.digits)}
                      </span>
                      <span
                        className={`text-[12.5px] font-mono font-semibold tabular-nums ${
                          activeQuote.changePct >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                        }`}
                      >
                        {activeQuote.changePct >= 0 ? '+' : ''}
                        {activeQuote.changePct.toFixed(2)}%
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#625F58] dark:text-[#8C8A83]">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`w-[7px] h-[7px] rounded-full ${
                            activeQuote.marketOpen ? 'bg-[#089981]' : 'bg-[#8C8A83]'
                          }`}
                        />
                        {activeQuote.marketOpen ? 'Market open' : 'Market closed'}
                      </span>
                      <span className="font-mono tabular-nums">
                        Spr {spreadPips.toFixed(1)}p
                      </span>
                    </div>

                    {activeQuote.low !== null && activeQuote.high !== null && (
                      <div className="pt-0.5 space-y-1">
                        <div className="flex justify-between text-[10px] font-mono text-[#625F58] dark:text-[#8C8A83] tabular-nums">
                          <span>L {activeQuote.low.toFixed(activeQuote.digits)}</span>
                          <span className="font-sans">Day&apos;s Range</span>
                          <span>H {activeQuote.high.toFixed(activeQuote.digits)}</span>
                        </div>
                        <div className="relative h-[4px] rounded-full bg-[#E5E3DC] dark:bg-[#23232A]">
                          <div
                            className="absolute inset-y-0 left-0 rounded-full bg-[#9A8050] dark:bg-[#C2A773]"
                            style={{ width: `${dayRangePct}%` }}
                          />
                          <span
                            className="absolute top-[5px] w-0 h-0 border-l-[4px] border-r-[4px] border-b-[5px] border-l-transparent border-r-transparent border-b-[#181715] dark:border-b-[#E5E3DC] -translate-x-1/2"
                            style={{ left: `${dayRangePct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* VIEW 2: ORDER TICKET (modeled on MFD .op) */}
            {sideView === 'order' && (
              <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="sm" />
                    <div className="min-w-0">
                      <div className="text-[14px] font-bold truncate">{activeSymbol}</div>
                      <div className="text-[11px] text-[#625F58] dark:text-[#8C8A83] truncate">
                        {activeQuote?.name || 'Market instrument'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={oneClick}
                    onClick={() => setOneClick((v) => !v)}
                    title="One-Click execution"
                    className={`h-[24px] px-2 rounded-[4px] text-[10px] font-bold inline-flex items-center gap-1 border transition-colors shrink-0 ${
                      oneClick
                        ? 'bg-[#9A8050]/16 border-[#9A8050]/50 text-[#856D41] dark:bg-[#C2A773]/18 dark:border-[#C2A773]/50 dark:text-[#C2A773]'
                        : 'border-[#D4D1C9] dark:border-[#2C2C35] text-[#625F58] dark:text-[#8C8A83]'
                    }`}
                  >
                    <Zap className={`w-3 h-3 ${oneClick ? 'fill-current' : ''}`} />
                    1-Click
                  </button>
                </div>

                {/* Big SELL / BUY Price Cards (MFD .side-toggle) */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={submitting || isSideDisabled('SELL')}
                    onClick={() => {
                      setSide('SELL');
                      if (oneClick && orderTypeTab === 'MARKET') {
                        void executeCustomOrder({
                          symbol: activeSymbol,
                          side: 'SELL',
                          volume: parsedVol,
                          orderType: 'MARKET',
                          stopLoss: stopLoss ? Number(stopLoss) : null,
                          takeProfit: takeProfit ? Number(takeProfit) : null,
                        });
                      }
                    }}
                    className={`h-[52px] rounded-[4px] border px-3 flex flex-col justify-center items-start text-left transition-colors disabled:opacity-45 ${
                      side === 'SELL'
                        ? 'bg-[#F23645] border-[#F23645] text-white'
                        : 'border-[#D4D1C9] dark:border-[#34343F] bg-[#FFFFFF] dark:bg-[#141418] hover:border-[#F23645]'
                    }`}
                  >
                    <span className="text-[10.5px] font-semibold uppercase flex items-center gap-1">
                      Sell {isSideDisabled('SELL') && <Lock className="w-2.5 h-2.5" />}
                    </span>
                    <span className="text-[15px] font-mono font-bold tabular-nums leading-tight">
                      {activeQuote ? activeQuote.bid.toFixed(activeQuote.digits) : '—'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting || isSideDisabled('BUY')}
                    onClick={() => {
                      setSide('BUY');
                      if (oneClick && orderTypeTab === 'MARKET') {
                        void executeCustomOrder({
                          symbol: activeSymbol,
                          side: 'BUY',
                          volume: parsedVol,
                          orderType: 'MARKET',
                          stopLoss: stopLoss ? Number(stopLoss) : null,
                          takeProfit: takeProfit ? Number(takeProfit) : null,
                        });
                      }
                    }}
                    className={`h-[52px] rounded-[4px] border px-3 flex flex-col justify-center items-start text-left transition-colors disabled:opacity-45 ${
                      side === 'BUY'
                        ? 'bg-[#089981] border-[#089981] text-white'
                        : 'border-[#D4D1C9] dark:border-[#34343F] bg-[#FFFFFF] dark:bg-[#141418] hover:border-[#089981]'
                    }`}
                  >
                    <span className="text-[10.5px] font-semibold uppercase flex items-center gap-1">
                      Buy {isSideDisabled('BUY') && <Lock className="w-2.5 h-2.5" />}
                    </span>
                    <span className="text-[15px] font-mono font-bold tabular-nums leading-tight">
                      {activeQuote ? activeQuote.ask.toFixed(activeQuote.digits) : '—'}
                    </span>
                  </button>
                </div>

                {/* Market | Limit | Stop tabs */}
                <div className="grid grid-cols-3 border-b border-[#E5E3DC] dark:border-[#23232A]">
                  {(['MARKET', 'LIMIT', 'STOP'] as const).map((t) => {
                    const active = orderTypeTab === t;
                    const disabled = t !== 'MARKET' && !terminalControls.pendingOrdersEnabled;
                    return (
                      <button
                        key={t}
                        type="button"
                        disabled={disabled}
                        onClick={() => setOrderTypeTab(t)}
                        className={`h-[30px] text-[12px] font-semibold border-b-2 transition-colors disabled:opacity-40 ${
                          active
                            ? 'border-[#9A8050] dark:border-[#C2A773] text-[#181715] dark:text-[#F1F0EC]'
                            : 'border-transparent text-[#625F58] dark:text-[#8C8A83] hover:text-[#181715] dark:hover:text-[#E5E3DC]'
                        }`}
                      >
                        {t === 'MARKET' ? 'Market' : t === 'LIMIT' ? 'Limit' : 'Stop'}
                      </button>
                    );
                  })}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void executeCustomOrder({
                      symbol: activeSymbol,
                      side,
                      volume: Number(volume),
                      orderType: orderTypeTab,
                      price: orderTypeTab !== 'MARKET' ? Number(triggerPrice) : undefined,
                      stopLoss: stopLoss ? Number(stopLoss) : null,
                      takeProfit: takeProfit ? Number(takeProfit) : null,
                    });
                  }}
                  className="space-y-3"
                >
                  {/* Trigger price for Limit/Stop */}
                  {orderTypeTab !== 'MARKET' && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[#625F58] dark:text-[#8C8A83]">
                        <span>{orderTypeTab === 'LIMIT' ? 'Limit price' : 'Stop price'}</span>
                        {activeQuote && (
                          <button
                            type="button"
                            onClick={() =>
                              setTriggerPrice(activeQuote.mid.toFixed(activeQuote.digits))
                            }
                            className="text-[10.5px] font-semibold text-[#9A8050] dark:text-[#C2A773] hover:underline"
                          >
                            Use spot
                          </button>
                        )}
                      </div>
                      <div className="flex h-[34px] rounded-[4px] border border-[#D4D1C9] dark:border-[#34343F] bg-[#FFFFFF] dark:bg-[#141418] overflow-hidden focus-within:border-[#9A8050] dark:focus-within:border-[#C2A773]">
                        <button
                          type="button"
                          onClick={() =>
                            stepPriceField(triggerPrice, setTriggerPrice, -1, activeQuote?.mid)
                          }
                          className="w-[34px] grid place-items-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
                          aria-label="Decrease trigger"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          step="any"
                          required
                          value={triggerPrice}
                          onChange={(e) => setTriggerPrice(e.target.value)}
                          placeholder={
                            activeQuote ? activeQuote.mid.toFixed(activeQuote.digits) : '0.00'
                          }
                          className="flex-1 min-w-0 bg-transparent text-center font-mono text-[13px] font-bold tabular-nums outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            stepPriceField(triggerPrice, setTriggerPrice, 1, activeQuote?.mid)
                          }
                          className="w-[34px] grid place-items-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
                          aria-label="Increase trigger"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Lots Stepper + Presets */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-[#625F58] dark:text-[#8C8A83]">
                      <span>Lots</span>
                      <span className="font-mono tabular-nums">
                        {(parsedVol * estContractSize).toLocaleString()} units
                      </span>
                    </div>
                    <div className="flex h-[34px] rounded-[4px] border border-[#D4D1C9] dark:border-[#34343F] bg-[#FFFFFF] dark:bg-[#141418] overflow-hidden focus-within:border-[#9A8050] dark:focus-within:border-[#C2A773]">
                      <button
                        type="button"
                        onClick={() => stepVolume(-0.01)}
                        className="w-[34px] grid place-items-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
                        aria-label="Decrease lots"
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
                        className="flex-1 min-w-0 bg-transparent text-center font-mono text-[13.5px] font-bold tabular-nums outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => stepVolume(0.01)}
                        className="w-[34px] grid place-items-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
                        aria-label="Increase lots"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {LOT_PRESETS.map((p) => (
                        <button
                          key={p}
                          type="button"
                          disabled={Number(p) > maxAllowedLots}
                          onClick={() => setVolume(p)}
                          className={`h-[24px] rounded-[3px] font-mono text-[10.5px] font-semibold transition-colors disabled:opacity-35 ${
                            volume === p
                              ? 'bg-[#9A8050] text-white dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                              : 'bg-[#ECEAE4] dark:bg-[#141418] text-[#625F58] dark:text-[#8C8A83] hover:text-[#181715] dark:hover:text-[#F1F0EC]'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* SL & TP Price Inputs */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-[#F23645] font-semibold">Stop Loss</span>
                        {tpSlProjections.slUsd !== null && (
                          <span className="font-mono text-[10px] text-[#F23645] tabular-nums">
                            {tpSlProjections.slUsd >= 0 ? '+' : '-'}${Math.abs(tpSlProjections.slUsd).toFixed(0)}
                          </span>
                        )}
                      </div>
                      <input
                        type="number"
                        step="any"
                        value={stopLoss}
                        onChange={(e) => setStopLoss(e.target.value)}
                        placeholder="Optional"
                        className="w-full h-[32px] px-2 rounded-[4px] border border-[#D4D1C9] dark:border-[#34343F] bg-[#FFFFFF] dark:bg-[#141418] font-mono text-[12px] outline-none focus:border-[#F23645]"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-[#089981] font-semibold">Take Profit</span>
                        {tpSlProjections.tpUsd !== null && (
                          <span className="font-mono text-[10px] text-[#089981] tabular-nums">
                            +${Math.abs(tpSlProjections.tpUsd).toFixed(0)}
                          </span>
                        )}
                      </div>
                      <input
                        type="number"
                        step="any"
                        value={takeProfit}
                        onChange={(e) => setTakeProfit(e.target.value)}
                        placeholder="Optional"
                        className="w-full h-[32px] px-2 rounded-[4px] border border-[#D4D1C9] dark:border-[#34343F] bg-[#FFFFFF] dark:bg-[#141418] font-mono text-[12px] outline-none focus:border-[#089981]"
                      />
                    </div>
                  </div>

                  {/* Expandable Risk % Auto-Lot Calc */}
                  <div className="rounded-[4px] border border-[#E5E3DC] dark:border-[#23232A] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setTicketCalcOpen((v) => !v)}
                      className="w-full h-[30px] px-2.5 flex items-center justify-between text-[11px] font-semibold text-[#9A8050] dark:text-[#C2A773] bg-[#ECEAE4]/60 dark:bg-[#141418]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Calculator className="w-3.5 h-3.5" />
                        Risk % Auto-Lot Calc
                      </span>
                      {ticketCalcOpen ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {ticketCalcOpen && (
                      <div className="p-2 border-t border-[#E5E3DC] dark:border-[#23232A]">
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
                            if (sl !== undefined) setStopLoss(sl);
                            if (tp !== undefined) setTakeProfit(tp);
                            notifyUser('ok', `Applied ${lots} lots.`, 'ok', 'SYSTEM');
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Summary KV (MFD .summary) */}
                  <div className="pt-2.5 border-t border-[#E5E3DC] dark:border-[#23232A] grid grid-cols-[1fr_auto] gap-y-1.5 text-[11.5px]">
                    <span className="text-[#625F58] dark:text-[#8C8A83]">Required margin</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatUsdCents(estMarginCents)}
                    </span>
                    <span className="text-[#625F58] dark:text-[#8C8A83]">Free margin</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {selectedAccount ? formatUsdCents(freeMarginCents, { hide: hideBalance }) : '—'}
                    </span>
                    <span className="text-[#625F58] dark:text-[#8C8A83]">Pip value</span>
                    <span className="font-mono font-semibold tabular-nums">
                      ${estPipValueUsd.toFixed(2)}
                    </span>
                    {tpSlProjections.slUsd !== null && (
                      <>
                        <span className="text-[#625F58] dark:text-[#8C8A83]">Est. risk / R:R</span>
                        <span className="font-mono font-semibold tabular-nums text-[#F23645]">
                          -${Math.abs(tpSlProjections.slUsd).toFixed(2)}
                          {tpSlProjections.rr ? ` (1:${tpSlProjections.rr})` : ''}
                        </span>
                      </>
                    )}
                    {estCommissionCents > 0 && (
                      <>
                        <span className="text-[#625F58] dark:text-[#8C8A83]">Est. commission</span>
                        <span className="font-mono font-semibold tabular-nums">
                          {formatUsdCents(estCommissionCents)}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Execute Button (MFD .submit) */}
                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      authRequired ||
                      !selectedAccount ||
                      isSideDisabled(side) ||
                      (orderTypeTab !== 'MARKET' && !terminalControls.pendingOrdersEnabled)
                    }
                    className={`w-full h-[42px] rounded-[4px] text-[13.5px] font-bold text-white transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                      side === 'BUY'
                        ? 'bg-[#089981] hover:bg-[#06806B]'
                        : 'bg-[#F23645] hover:bg-[#D92D3B]'
                    }`}
                  >
                    {authRequired
                      ? 'Sign in to trade'
                      : !selectedAccount
                        ? 'Open an account to trade'
                        : !terminalControls.ordersEnabled
                          ? 'Trading paused (close-only)'
                          : submitting
                            ? 'Executing…'
                            : `${side === 'BUY' ? 'Buy' : 'Sell'} ${parsedVol.toFixed(
                                2
                              )} ${activeSymbol} @ ${
                                estPrice && activeQuote ? estPrice.toFixed(activeQuote.digits) : 'MKT'
                              }`}
                  </button>
                </form>
              </div>
            )}

            {/* VIEW 3: DOM LADDER & TAPE (reuses ProToolsPanels.tsx) */}
            {sideView === 'dom' && (
              <div className="flex-1 min-h-0 overflow-y-auto">
                <DomAndTapePanel
                  activeQuote={activeQuote}
                  activeSymbol={activeSymbol}
                  tapePrints={tapePrints}
                  pendingOrdersEnabled={terminalControls.pendingOrdersEnabled}
                  onSelectPriceLevel={({ price, side: lvlSide, orderType }) => {
                    setOrderTypeTab(orderType);
                    setSide(lvlSide);
                    setTriggerPrice(price);
                    setSideView('order');
                    notifyUser('ok', `Pre-filled ${lvlSide} ${orderType} @ ${price}.`, 'ok', 'SYSTEM');
                  }}
                />
              </div>
            )}

            {/* VIEW 4: RISK CALCULATOR (reuses ProToolsPanels.tsx) */}
            {sideView === 'calc' && (
              <div className="flex-1 min-h-0 overflow-y-auto">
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
                    if (sl !== undefined) setStopLoss(sl);
                    if (tp !== undefined) setTakeProfit(tp);
                    setSideView('order');
                    notifyUser('ok', `Applied ${lots} lots to Order ticket.`, 'ok', 'SYSTEM');
                  }}
                />
              </div>
            )}

            {/* VIEW 5: SIGNALS, CALENDAR & NEWS (reuses ProToolsPanels.tsx) */}
            {sideView === 'signals' && (
              <div className="flex-1 min-h-0 overflow-y-auto">
                <TechnicalSignalsCalendarPanel
                  activeQuote={activeQuote}
                  activeSymbol={activeSymbol}
                  calendarEvents={calendarEvents}
                  newsArticles={newsArticles}
                  feedLoading={feedLoading}
                  onRefreshFeeds={() => void loadMarketFeeds()}
                  onUseLevelPrice={(price) => {
                    if (terminalControls.pendingOrdersEnabled) {
                      setOrderTypeTab('LIMIT');
                      setTriggerPrice(price);
                    }
                    setSideView('order');
                  }}
                />
              </div>
            )}

            {/* VIEW 6: PRICE ALERTS (reuses ProToolsPanels.tsx) */}
            {sideView === 'alerts' && (
              <div className="flex-1 min-h-0 overflow-y-auto">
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
              </div>
            )}
          </aside>
        )}

        {/* 46px Right Icon Strip (desktop & tablet, matches MFD .side-strip) */}
        <nav
          aria-label="Panels"
          className="hidden md:flex flex-col items-center py-1.5 gap-1 bg-[#FAF9F7] dark:bg-[#0C0C0E] shrink-0"
        >
          {(
            [
              { id: 'watchlist' as const, title: 'Watchlist', icon: List, badge: 0 },
              { id: 'order' as const, title: 'Order panel', icon: SlidersHorizontal, badge: 0 },
              { id: 'dom' as const, title: 'DOM & tape', icon: Layers, badge: 0 },
              { id: 'calc' as const, title: 'Risk calculator', icon: Calculator, badge: 0 },
              { id: 'signals' as const, title: 'Signals & news', icon: Gauge, badge: 0 },
              { id: 'alerts' as const, title: 'Price alerts', icon: Bell, badge: activeAlertsCount },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = sideView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.title}
                aria-label={item.title}
                aria-pressed={active}
                onClick={() => openSideView(item.id)}
                className={`relative w-[36px] h-[36px] rounded-[4px] grid place-items-center transition-colors ${
                  active
                    ? 'bg-[#9A8050]/14 dark:bg-[#C2A773]/18 text-[#9A8050] dark:text-[#C2A773]'
                    : 'text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] hover:text-[#181715] dark:hover:text-[#F1F0EC]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                {item.badge > 0 && (
                  <span className="absolute top-[2px] right-[2px] min-w-[14px] h-[14px] px-[3px] rounded-full bg-[#9A8050] dark:bg-[#C2A773] text-[#FAF9F6] dark:text-[#0C0C0E] text-[9px] font-bold grid place-items-center">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <span className="flex-1" />

          <button
            type="button"
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
            onClick={() => setShortcutsOpen(true)}
            className="w-[36px] h-[36px] rounded-[4px] grid place-items-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] hover:text-[#181715] dark:hover:text-[#F1F0EC]"
          >
            <HelpCircle className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            title="Account manager"
            aria-label="Account manager"
            onClick={() => setAccountMgrOpen((v) => !v)}
            className={`relative w-[36px] h-[36px] rounded-[4px] grid place-items-center transition-colors ${
              accountMgrOpen
                ? 'bg-[#9A8050]/14 dark:bg-[#C2A773]/18 text-[#9A8050] dark:text-[#C2A773]'
                : 'text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#1C1C22] hover:text-[#181715] dark:hover:text-[#F1F0EC]'
            }`}
          >
            <Briefcase className="w-[18px] h-[18px]" />
            {liveOpenPositions.length > 0 && (
              <span className="absolute top-[2px] right-[2px] min-w-[14px] h-[14px] px-[3px] rounded-full bg-[#089981] text-white text-[9px] font-bold grid place-items-center">
                {liveOpenPositions.length}
              </span>
            )}
          </button>
        </nav>
      </div>

      {/* ===== ROW 3: BOTTOM ACCOUNT MANAGER (34px collapsed desktop, full-screen sheet phone) ===== */}
      <BottomAccountManager
        visibleOnMobile={phoneTab === 'positions'}
        open={accountMgrOpen}
        onToggleOpen={() => setAccountMgrOpen((o) => !o)}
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
        onSelectSymbol={(sym) => {
          selectSymbolForPane(sym, activePaneIndex);
          if (isMobile) setPhoneTab('chart');
        }}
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

      {/* ===== ROW 4: PHONE BOTTOM 5-TAB BAR (56px + safe-area, matches MFD .m-tabs) ===== */}
      <nav
        aria-label="Terminal sections"
        className="md:hidden grid grid-cols-5 bg-[#FAF9F7] dark:bg-[#0C0C0E] border-t border-[#E5E3DC] dark:border-[#23232A] pb-[env(safe-area-inset-bottom,0px)] z-[720]"
      >
        {(
          [
            { id: 'chart' as const, label: 'Chart', icon: CandlestickChart, badge: 0 },
            { id: 'watchlist' as const, label: 'Watchlist', icon: List, badge: 0 },
            { id: 'order' as const, label: 'Trade', icon: SlidersHorizontal, badge: 0 },
            { id: 'positions' as const, label: 'Positions', icon: Briefcase, badge: liveOpenPositions.length },
            { id: 'more' as const, label: 'More', icon: MoreHorizontal, badge: activeAlertsCount },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = tab.id === 'more' ? phoneMoreOpen : phoneTab === tab.id && !phoneMoreOpen;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handlePhoneTab(tab.id)}
              className={`relative h-[56px] flex flex-col items-center justify-center gap-[3px] text-[10.5px] font-medium transition-colors ${
                active
                  ? 'text-[#9A8050] dark:text-[#C2A773]'
                  : 'text-[#625F58] dark:text-[#8C8A83]'
              }`}
            >
              <Icon className="w-[20px] h-[20px]" />
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="absolute top-[6px] left-[calc(50%+6px)] min-w-[16px] h-[16px] px-1 rounded-full bg-[#9A8050] dark:bg-[#C2A773] text-[#FAF9F6] dark:text-[#0C0C0E] text-[9.5px] font-bold grid place-items-center">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* ===== PHONE "MORE" SLIDE-UP SHEET ===== */}
      {phoneMoreOpen && (
        <>
          <div
            onClick={() => setPhoneMoreOpen(false)}
            className="md:hidden fixed inset-0 z-[730] bg-black/50"
          />
          <div className="md:hidden fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom,0px))] z-[740] rounded-t-xl bg-[#FAF9F7] dark:bg-[#141418] border-t border-[#E5E3DC] dark:border-[#2C2C35] p-3 space-y-2 shadow-2xl max-h-[75dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-1 border-b border-[#E5E3DC] dark:border-[#23232A]">
              <span className="text-[13px] font-bold">Tools &amp; Account</span>
              <button
                type="button"
                onClick={() => setPhoneMoreOpen(false)}
                className="w-7 h-7 rounded grid place-items-center text-[#625F58] dark:text-[#8C8A83]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[12px]">
              {(
                [
                  { id: 'dom' as const, label: 'DOM & Tape', icon: Layers },
                  { id: 'calc' as const, label: 'Risk Calc', icon: Calculator },
                  { id: 'signals' as const, label: 'Signals & News', icon: Gauge },
                  { id: 'alerts' as const, label: `Alerts (${activeAlertsCount})`, icon: Bell },
                ] as const
              ).map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      setPhoneMoreOpen(false);
                      setPhoneTab('chart');
                      setSideView(tool.id);
                    }}
                    className="h-[40px] px-3 rounded-[6px] bg-[#ECEAE4] dark:bg-[#1C1C22] flex items-center gap-2 font-semibold"
                  >
                    <Icon className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773]" />
                    <span>{tool.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setPhoneMoreOpen(false);
                  setScalperOpen(true);
                }}
                className="h-[40px] px-3 rounded-[6px] bg-[#ECEAE4] dark:bg-[#1C1C22] flex items-center gap-2 font-semibold"
              >
                <Zap className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773]" />
                <span>Scalper Pad</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleTheme();
                  setPhoneMoreOpen(false);
                }}
                className="h-[40px] px-3 rounded-[6px] bg-[#ECEAE4] dark:bg-[#1C1C22] flex items-center gap-2 font-semibold"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="w-4 h-4 text-[#C2A773]" />
                ) : (
                  <Moon className="w-4 h-4 text-[#9A8050]" />
                )}
                <span>{resolvedTheme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhoneMoreOpen(false);
                  void handleTakeScreenshot();
                }}
                className="col-span-2 h-[42px] px-3 rounded-[6px] bg-[#9A8050]/14 dark:bg-[#C2A773]/16 border border-[#9A8050]/35 dark:border-[#C2A773]/35 text-[#856D41] dark:text-[#C2A773] flex items-center justify-center gap-2 font-bold active:scale-[0.99] transition-transform"
              >
                <Camera className="w-4 h-4" />
                <span>Chart Snapshot (Save PNG)</span>
              </button>
            </div>
            <div className="pt-2 border-t border-[#E5E3DC] dark:border-[#23232A] grid grid-cols-2 gap-1.5 text-[12px]">
              <TerminalLink
                href={urls.deposit}
                onClick={() => setPhoneMoreOpen(false)}
                className="h-[38px] rounded-[6px] bg-[#089981] text-white font-bold flex items-center justify-center gap-1.5"
              >
                <Wallet className="w-4 h-4" />
                Deposit
              </TerminalLink>
              <TerminalLink
                href={dashboardUrl}
                onClick={() => setPhoneMoreOpen(false)}
                className="h-[38px] rounded-[6px] bg-[#ECEAE4] dark:bg-[#1C1C22] font-semibold flex items-center justify-center gap-1.5"
              >
                <LayoutDashboard className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773]" />
                Dashboard
              </TerminalLink>
              <TerminalLink
                href={urls.newAccount}
                onClick={() => setPhoneMoreOpen(false)}
                className="h-[38px] rounded-[6px] bg-[#9A8050]/14 dark:bg-[#C2A773]/16 text-[#856D41] dark:text-[#C2A773] font-bold flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Open Account
              </TerminalLink>
              <button
                type="button"
                onClick={() => {
                  setSoundEnabled((s) => !s);
                  setPhoneMoreOpen(false);
                }}
                className="h-[38px] rounded-[6px] bg-[#ECEAE4] dark:bg-[#1C1C22] font-semibold flex items-center justify-center gap-1.5"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                {soundEnabled ? 'Sound On' : 'Muted'}
              </button>
            </div>
          </div>
        </>
      )}

      {/* ===== FIXED-POSITION HEADER POPOVER MENUS (never clipped by overflow-hidden) ===== */}
      {openMenu.id && (
        <>
          <div className="fixed inset-0 z-[990]" onClick={closeMenu} aria-hidden="true" />
          <div
            role="menu"
            style={getPopoverStyle(
              openMenu.rect,
              openMenu.id === 'account' || openMenu.id === 'more',
              openMenu.id === 'account' ? 280 : openMenu.id === 'layout' ? 220 : 196
            )}
            className="fixed z-[1000] rounded-[6px] bg-[#FFFFFF] dark:bg-[#18181E] border border-[#D8D5CD] dark:border-[#2C2C35] shadow-[0_6px_22px_rgba(0,0,0,0.22)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.65)] py-1.5 max-h-[calc(100dvh-60px)] overflow-y-auto text-[13px]"
          >
            {openMenu.id === 'interval' &&
              INTERVAL_GROUPS.map((g) => (
                <div key={g.label}>
                  <div className="px-3 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#8C8A83]">
                    {g.label}
                  </div>
                  {g.items.map((it) => {
                    const active = activePane.interval === it.value;
                    return (
                      <button
                        key={it.value}
                        type="button"
                        onClick={() => {
                          setActiveInterval(it.value);
                          closeMenu();
                        }}
                        className={`w-full h-[32px] px-3 flex items-center justify-between text-left hover:bg-[#ECEAE4] dark:hover:bg-[#23232A] ${
                          active
                            ? 'text-[#9A8050] dark:text-[#C2A773] bg-[#9A8050]/10 dark:bg-[#C2A773]/12 font-semibold'
                            : ''
                        }`}
                      >
                        <span>{it.name}</span>
                        <span className="font-mono text-[11px] text-[#8C8A83]">{it.short}</span>
                      </button>
                    );
                  })}
                </div>
              ))}

            {openMenu.id === 'chartType' &&
              CHART_TYPES.map((ct) => {
                const active = activePane.chartType === ct.id;
                return (
                  <button
                    key={ct.id}
                    type="button"
                    onClick={() => {
                      setActiveChartType(ct.id);
                      closeMenu();
                    }}
                    className={`w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#ECEAE4] dark:hover:bg-[#23232A] ${
                      active
                        ? 'text-[#9A8050] dark:text-[#C2A773] bg-[#9A8050]/10 dark:bg-[#C2A773]/12 font-semibold'
                        : ''
                    }`}
                  >
                    <ChartTypeIcon typeId={ct.id} className="w-4 h-4 shrink-0" />
                    <span>{ct.label}</span>
                  </button>
                );
              })}

            {openMenu.id === 'layout' && (
              <div className="px-2 py-1 space-y-1">
                <div className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#8C8A83]">
                  Chart layout
                </div>
                {(
                  [
                    { id: '1' as const, label: 'Single chart', key: '1', icon: Square },
                    { id: '2-v' as const, label: '2 side by side', key: '2', icon: Columns2 },
                    { id: '2-h' as const, label: '2 stacked', key: '3', icon: Rows2 },
                    { id: '4' as const, label: '4 quad grid', key: '4', icon: Grid2x2 },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = layoutMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        changeLayoutMode(opt.id);
                        closeMenu();
                      }}
                      className={`w-full h-[32px] px-2 rounded-[4px] flex items-center gap-2.5 text-left hover:bg-[#ECEAE4] dark:hover:bg-[#23232A] ${
                        active
                          ? 'text-[#9A8050] dark:text-[#C2A773] bg-[#9A8050]/10 dark:bg-[#C2A773]/12 font-semibold'
                          : ''
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="flex-1">{opt.label}</span>
                      <span className="font-mono text-[10px] text-[#8C8A83]">{opt.key}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {openMenu.id === 'account' && (
              <div className="space-y-1">
                <div className="px-3 py-1.5 flex items-center justify-between border-b border-[#E5E3DC] dark:border-[#23232A]">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-bold truncate">
                      {[user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Trader'}
                    </div>
                    <div className="text-[11px] text-[#8C8A83] truncate">
                      {user?.email || ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHideBalance((h) => !h)}
                    title={hideBalance ? 'Show balances' : 'Hide balances'}
                    className="w-7 h-7 rounded grid place-items-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
                  >
                    {hideBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="max-h-[220px] overflow-y-auto px-1.5 space-y-0.5">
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
                          closeMenu();
                        }}
                        className={`w-full px-2 py-2 rounded-[4px] flex items-center justify-between text-left hover:bg-[#ECEAE4] dark:hover:bg-[#23232A] ${
                          active ? 'bg-[#9A8050]/12 dark:bg-[#C2A773]/14' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-1 py-0.2 rounded-[2px] text-[9px] font-bold ${
                                acc.mode === 'REAL'
                                  ? 'bg-[#089981]/16 text-[#089981]'
                                  : 'bg-[#9A8050]/18 text-[#856D41] dark:text-[#C2A773]'
                              }`}
                            >
                              {acc.mode}
                            </span>
                            <span className="font-mono text-[12px] font-bold">#{acc.number}</span>
                          </div>
                          <div className="text-[10px] font-mono text-[#8C8A83]">
                            {ACCOUNT_TYPES[acc.type].name} · 1:{acc.leverage}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 ml-2 font-mono text-[12px] font-bold tabular-nums">
                          <span>{formatUsdCents(accEquity, { hide: hideBalance })}</span>
                          {active && <Check className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-1.5 mt-1 border-t border-[#E5E3DC] dark:border-[#23232A] px-2 space-y-1">
                  <div className="grid grid-cols-2 gap-1.5">
                    <TerminalLink
                      href={urls.deposit}
                      onClick={closeMenu}
                      className="h-[32px] rounded-[4px] bg-[#089981] hover:bg-[#06806B] text-white text-[12px] font-bold flex items-center justify-center gap-1"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      Deposit
                    </TerminalLink>
                    <TerminalLink
                      href={urls.newAccount}
                      onClick={closeMenu}
                      className="h-[32px] rounded-[4px] bg-[#9A8050]/15 dark:bg-[#C2A773]/18 text-[#856D41] dark:text-[#C2A773] text-[12px] font-bold flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      New Acc
                    </TerminalLink>
                  </div>
                  <TerminalLink
                    href={dashboardUrl}
                    onClick={closeMenu}
                    className="w-full h-[30px] px-2 rounded-[4px] hover:bg-[#ECEAE4] dark:hover:bg-[#23232A] flex items-center gap-2 text-[12px]"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
                    Personal Area
                  </TerminalLink>
                </div>
              </div>
            )}

            {openMenu.id === 'more' && (
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setScalperOpen((v) => !v);
                    closeMenu();
                  }}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
                >
                  <Zap className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773]" />
                  <span className="flex-1">Scalper</span>
                  <span className="text-[10.5px] font-mono text-[#8C8A83]">P</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    getActiveApi()?.undo();
                    closeMenu();
                  }}
                  disabled={!undoRedoState.enableUndo}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#ECEAE4] dark:hover:bg-[#23232A] disabled:opacity-40"
                >
                  <Undo2 className="w-4 h-4" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    getActiveApi()?.redo();
                    closeMenu();
                  }}
                  disabled={!undoRedoState.enableRedo}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#ECEAE4] dark:hover:bg-[#23232A] disabled:opacity-40"
                >
                  <Redo2 className="w-4 h-4" />
                  <span>Redo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    getActiveApi()?.openSettings();
                    closeMenu();
                  }}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
                >
                  <Settings className="w-4 h-4" />
                  <span>Chart settings</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleTakeScreenshot();
                    closeMenu();
                  }}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
                >
                  <Camera className="w-4 h-4" />
                  <span>Take snapshot</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void toggleFullscreen();
                    closeMenu();
                  }}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
                >
                  <Maximize2 className="w-4 h-4" />
                  <span>Fullscreen</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSoundEnabled((s) => !s);
                    closeMenu();
                  }}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
                >
                  {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  <span>{soundEnabled ? 'Mute chimes' : 'Enable chimes'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleTheme();
                    closeMenu();
                  }}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
                >
                  {resolvedTheme === 'dark' ? (
                    <Sun className="w-4 h-4 text-[#C2A773]" />
                  ) : (
                    <Moon className="w-4 h-4 text-[#9A8050]" />
                  )}
                  <span>{resolvedTheme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
                </button>
                <div className="my-1 border-t border-[#E5E3DC] dark:border-[#23232A]" />
                <TerminalLink
                  href={urls.deposit}
                  onClick={closeMenu}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-[#089981] font-semibold hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
                >
                  <Wallet className="w-4 h-4" />
                  <span>Deposit Funds</span>
                </TerminalLink>
                <TerminalLink
                  href={dashboardUrl}
                  onClick={closeMenu}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
                >
                  <LayoutDashboard className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773]" />
                  <span>Dashboard</span>
                </TerminalLink>
              </div>
            )}
          </div>
        </>
      )}

      {/* ===== FLOATING DRAGGABLE SCALPER PAD (`P`) ===== */}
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

      {/* ===== KEYBOARD SHORTCUTS MODAL (`?`) ===== */}
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* ===== TOAST NOTIFICATION (matches MFD .toast) ===== */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-[48px] left-2 right-2 md:left-auto md:right-[56px] z-[2000] md:max-w-[340px] rounded-[6px] bg-[#FFFFFF] dark:bg-[#18181E] border border-[#D8D5CD] dark:border-[#2C2C35] border-l-[3px] shadow-xl px-3 py-2.5 flex items-center gap-2 text-[12.5px] font-medium ${
            toast.kind === 'ok' ? 'border-l-[#089981]' : 'border-l-[#F23645]'
          }`}
        >
          {toast.kind === 'ok' ? (
            <TrendingUp className="w-4 h-4 text-[#089981] shrink-0" />
          ) : (
            <TrendingDown className="w-4 h-4 text-[#F23645] shrink-0" />
          )}
          <span className="flex-1 leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="text-[#8C8A83] hover:text-[#181715] dark:hover:text-[#F1F0EC]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ===== SYMBOL SEARCH MODAL ===== */}
      <Modal
        open={symbolSearchOpen}
        onClose={() => {
          setSymbolSearchOpen(false);
          setSymbolPickerPaneIdx(null);
        }}
        title="Symbol Search"
      >
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8C8A83] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={modalSearchQuery}
              onChange={(e) => setModalSearchQuery(e.target.value)}
              placeholder="Search XAUUSD, BTCUSD, EURUSD, US500..."
              className="w-full h-10 pl-9 pr-3 rounded-[6px] bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-[#D4D1C9] dark:border-[#2C2C35] text-sm outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {(['ALL', 'FAVORITES', 'FOREX', 'METALS', 'CRYPTO', 'INDICES', 'STOCKS', 'ENERGIES'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setModalSearchCat(cat)}
                  className={`px-2.5 py-1 rounded-[4px] text-[10.5px] font-bold uppercase tracking-wider shrink-0 transition-colors ${
                    modalSearchCat === cat
                      ? 'bg-[#9A8050] text-white dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                      : 'bg-[#ECEAE4] dark:bg-[#1C1C22] text-[#625F58] dark:text-[#8C8A83]'
                  }`}
                >
                  {cat === 'FAVORITES' ? 'Fav' : cat}
                </button>
              )
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-[#E5E3DC] dark:divide-[#23232A]">
            {modalFilteredQuotes.map((q) => {
              const up = q.changePct >= 0;
              return (
                <button
                  key={q.symbol}
                  type="button"
                  onClick={() => selectSymbolForPane(q.symbol, symbolPickerPaneIdx ?? activePaneIndex)}
                  className={`w-full px-2.5 py-2.5 flex items-center justify-between text-left transition-colors ${
                    q.symbol === activeSymbol
                      ? 'bg-[#9A8050]/12 dark:bg-[#C2A773]/14'
                      : 'hover:bg-[#ECEAE4]/70 dark:hover:bg-[#1C1C22]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <InstrumentIcon symbol={q.symbol} category={q.category} size="md" />
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold flex items-center gap-1.5">
                        <span>{q.symbol}</span>
                        <span className="text-[10px] font-medium text-[#8C8A83]">{q.category}</span>
                      </div>
                      <div className="text-[11px] text-[#625F58] dark:text-[#8C8A83] truncate">
                        {q.name}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0 ml-2">
                    <div className="text-[12.5px] font-bold">{q.bid.toFixed(q.digits)}</div>
                    <div
                      className={`text-[10.5px] font-semibold ${
                        up ? 'text-[#089981]' : 'text-[#F23645]'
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
            <label className="block text-xs font-semibold text-[#089981] mb-1">Take Profit</label>
            <input
              type="number"
              step="any"
              value={editTp}
              onChange={(e) => setEditTp(e.target.value)}
              placeholder="Leave blank to remove"
              className="w-full h-10 px-3 rounded-[6px] bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-[#D4D1C9] dark:border-[#2C2C35] text-sm font-mono outline-none focus:border-[#089981]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#F23645] mb-1">Stop Loss</label>
            <input
              type="number"
              step="any"
              value={editSl}
              onChange={(e) => setEditSl(e.target.value)}
              placeholder="Leave blank to remove"
              className="w-full h-10 px-3 rounded-[6px] bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-[#D4D1C9] dark:border-[#2C2C35] text-sm font-mono outline-none focus:border-[#F23645]"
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
              Trigger Price
            </label>
            <input
              type="number"
              step="any"
              required
              value={editPendingPrice}
              onChange={(e) => setEditPendingPrice(e.target.value)}
              className="w-full h-10 px-3 rounded-[6px] bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-[#D4D1C9] dark:border-[#2C2C35] text-sm font-mono outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#089981] mb-1">Take Profit</label>
            <input
              type="number"
              step="any"
              value={editPendingTp}
              onChange={(e) => setEditPendingTp(e.target.value)}
              placeholder="Leave blank to remove"
              className="w-full h-10 px-3 rounded-[6px] bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-[#D4D1C9] dark:border-[#2C2C35] text-sm font-mono outline-none focus:border-[#089981]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#F23645] mb-1">Stop Loss</label>
            <input
              type="number"
              step="any"
              value={editPendingSl}
              onChange={(e) => setEditPendingSl(e.target.value)}
              placeholder="Leave blank to remove"
              className="w-full h-10 px-3 rounded-[6px] bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-[#D4D1C9] dark:border-[#2C2C35] text-sm font-mono outline-none focus:border-[#F23645]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingPending(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingPendingEdit}>
              {savingPendingEdit ? 'Updating…' : 'Update Order'}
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
        <div className="fixed inset-0 h-[100dvh] w-full bg-[#FAF9F7] dark:bg-[#0C0C0E] flex items-center justify-center">
          <div className="flex items-center gap-2.5 text-[12px] font-medium text-[#625F58] dark:text-[#8C8A83]">
            <span className="w-5 h-5 rounded-full border-2 border-[#E5E3DC] dark:border-[#23232A] border-t-[#9A8050] dark:border-t-[#C2A773] animate-spin" />
            Loading Goltree Terminal…
          </div>
        </div>
      }
    >
      <WebTradingInner />
    </Suspense>
  );
}
