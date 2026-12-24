'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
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
  Home,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  List,
  Lock,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  MoreHorizontal,
  Plus,
  PlusCircle,
  Redo2,
  Rewind,
  RotateCcw,
  Rows2,
  Save,
  Search,
  Settings,
  SlidersHorizontal,
  Square,
  Star,
  Sun,
  Ticket,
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
import { GoltreeLoader } from '@/components/ui/GoltreeLoader';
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
import {
  ActiveLayoutIcon,
  DEFAULT_SYNC_OPTIONS,
  LayoutPickerPopover,
  PANE_AREA_NAMES,
  getLayoutDef,
  getLayoutGridStyle,
  type LayoutSyncOptions,
} from './_components/LayoutPickerMenu';
import {
  BUILTIN_INDICATOR_PRESETS,
  BarReplayControls,
  IndicatorTemplatesPopover,
  SaveLayoutPopover,
  type CustomIndicatorTemplate,
  type SavedChartLayout,
} from './_components/TemplatesAndSaveMenus';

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
type PhoneTabId = 'chart' | 'watchlist' | 'order' | 'positions';
type HeaderMenuId =
  | 'interval'
  | 'chartType'
  | 'templates'
  | 'layout'
  | 'save'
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
      { value: '60', short: '1H', name: '1 hour' },
      { value: '120', short: '2H', name: '2 hours' },
      { value: '240', short: '4H', name: '4 hours' },
    ],
  },
  {
    label: 'Higher',
    items: [
      { value: '1D', short: '1D', name: '1 day' },
      { value: '1W', short: '1W', name: '1 week' },
      { value: '1M', short: '1M', name: '1 month' },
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
  { id: 'pane-0', symbol: 'XAUUSD', interval: '1', chartType: 1 },
  { id: 'pane-1', symbol: 'BTCUSD', interval: '15', chartType: 1 },
  { id: 'pane-2', symbol: 'EURUSD', interval: '15', chartType: 1 },
  { id: 'pane-3', symbol: 'US500', interval: '15', chartType: 1 },
  { id: 'pane-4', symbol: 'GBPUSD', interval: '15', chartType: 1 },
  { id: 'pane-5', symbol: 'ETHUSD', interval: '15', chartType: 1 },
  { id: 'pane-6', symbol: 'USDJPY', interval: '60', chartType: 1 },
  { id: 'pane-7', symbol: 'USTEC', interval: '15', chartType: 1 },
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
const LAYOUT_STORAGE_KEY = 'goltree_tv_layout_v4';
const SAVED_LAYOUTS_STORAGE_KEY = 'goltree_tv_saved_layouts_v1';
const INDICATOR_TPLS_STORAGE_KEY = 'goltree_tv_indicator_tpls_v1';
const BID_ASK_HINT_STORAGE_KEY = 'goltree_tv_bidask_hint_dismissed_v1';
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

function triggerLiveNotificationsSync() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('goltree:notify-now'));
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
  const initialAccountId = searchParams.get('account') || searchParams.get('accountId');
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

  // Multi-Chart Workspace Layout State (1..8 layouts + sync toggles + saved layouts)
  const [layoutMode, setLayoutMode] = useState<string>('1');
  const [layoutSync, setLayoutSync] = useState<LayoutSyncOptions>(DEFAULT_SYNC_OPTIONS);
  const [activeLayoutName, setActiveLayoutName] = useState<string>('Default Workspace');
  const [autosaveLayout, setAutosaveLayout] = useState<boolean>(true);
  const [savedLayouts, setSavedLayouts] = useState<SavedChartLayout[]>([]);
  const [customTemplates, setCustomTemplates] = useState<CustomIndicatorTemplate[]>([]);
  const [priceType, setPriceType] = useState<'bid' | 'ask'>('bid');
  const [showBidAskHint, setShowBidAskHint] = useState(false);
  const [syncedCrosshairTime, setSyncedCrosshairTime] = useState<number | null>(null);

  // Bar Replay State (native TradingView CL v34.0.0 IBarReplayApi)
  const [replayOpen, setReplayOpen] = useState(false);
  const [replayActive, setReplayActive] = useState(false);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replaySelecting, setReplaySelecting] = useState(false);
  const [replaySpeedMs, setReplaySpeedMs] = useState(1000);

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
  const [phoneMoreRect, setPhoneMoreRect] = useState<DOMRect | null>(null);
  const [phoneAccountListOpen, setPhoneAccountListOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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
          layoutMode?: string;
          layoutSync?: Partial<LayoutSyncOptions>;
          activeLayoutName?: string;
          autosaveLayout?: boolean;
          priceType?: 'bid' | 'ask';
          panes?: Partial<TerminalPane>[];
          activePaneIndex?: number;
        };
        if (typeof parsed.layoutMode === 'string' && parsed.layoutMode.trim()) {
          setLayoutMode(getLayoutDef(parsed.layoutMode).id);
        }
        if (parsed.layoutSync && typeof parsed.layoutSync === 'object') {
          setLayoutSync({ ...DEFAULT_SYNC_OPTIONS, ...parsed.layoutSync });
        }
        if (typeof parsed.activeLayoutName === 'string' && parsed.activeLayoutName.trim()) {
          setActiveLayoutName(parsed.activeLayoutName.trim());
        }
        if (typeof parsed.autosaveLayout === 'boolean') {
          setAutosaveLayout(parsed.autosaveLayout);
        }
        if (parsed.priceType === 'bid' || parsed.priceType === 'ask') {
          setPriceType(parsed.priceType);
        }
        if (Array.isArray(parsed.panes) && parsed.panes.length >= 1) {
          const validPanes: TerminalPane[] = DEFAULT_PANES.map((def, idx) => {
            const p = parsed.panes?.[idx];
            return {
              id: `pane-${idx}`,
              symbol:
                typeof p?.symbol === 'string' && p.symbol.trim()
                  ? p.symbol.trim().toUpperCase()
                  : def.symbol,
              interval: (VALID_INTERVALS.has(String(p?.interval))
                ? String(p?.interval)
                : def.interval) as TerminalInterval,
              chartType: typeof p?.chartType === 'number' ? p.chartType : def.chartType,
            };
          });
          if (urlSymbol) {
            validPanes[0] = { ...validPanes[0], symbol: urlSymbol };
            setActivePaneIndex(0);
          } else if (
            typeof parsed.activePaneIndex === 'number' &&
            parsed.activePaneIndex >= 0 &&
            parsed.activePaneIndex < 8
          ) {
            setActivePaneIndex(parsed.activePaneIndex);
          }
          setPanes(validPanes);
        }
      } else if (urlSymbol) {
        setPanes((prev) => [{ ...prev[0], symbol: urlSymbol }, ...prev.slice(1)]);
      }

      const rawSaved = localStorage.getItem(SAVED_LAYOUTS_STORAGE_KEY);
      if (rawSaved) {
        const parsedSaved = JSON.parse(rawSaved);
        if (Array.isArray(parsedSaved)) setSavedLayouts(parsedSaved);
      }

      const rawTpls = localStorage.getItem(INDICATOR_TPLS_STORAGE_KEY);
      if (rawTpls) {
        const parsedTpls = JSON.parse(rawTpls);
        if (Array.isArray(parsedTpls)) setCustomTemplates(parsedTpls);
      }

      const bidAskDismissed = localStorage.getItem(BID_ASK_HINT_STORAGE_KEY);
      if (!bidAskDismissed && typeof window !== 'undefined' && window.innerWidth >= 1024) {
        setShowBidAskHint(true);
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
    if (!storageHydrated || !autosaveLayout) return;
    try {
      localStorage.setItem(
        LAYOUT_STORAGE_KEY,
        JSON.stringify({
          layoutMode,
          layoutSync,
          activeLayoutName,
          autosaveLayout,
          priceType,
          panes,
          activePaneIndex,
        })
      );
    } catch {}
  }, [layoutMode, layoutSync, activeLayoutName, autosaveLayout, priceType, panes, activePaneIndex, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      localStorage.setItem(SAVED_LAYOUTS_STORAGE_KEY, JSON.stringify(savedLayouts));
    } catch {}
  }, [savedLayouts, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      localStorage.setItem(INDICATOR_TPLS_STORAGE_KEY, JSON.stringify(customTemplates));
    } catch {}
  }, [customTemplates, storageHydrated]);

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

        const matchedInitial = initialAccountId
          ? activeAccs.find(
              (a) => a.id === initialAccountId || String(a.number) === initialAccountId
            )
          : null;

        const targetId =
          accId ||
          (matchedInitial ? matchedInitial.id : activeAccs[0]?.id || '');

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
      if (!document.fullscreenElement) {
        // Exness Fullscreen: collapse right drawer & bottom account manager automatically so chart fills edge-to-edge
        setSideView(null);
        setAccountMgrOpen(false);
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {}
  }, []);

  const layoutDef = useMemo(() => getLayoutDef(layoutMode), [layoutMode]);

  const changeLayoutMode = useCallback(
    (next: string) => {
      const def = getLayoutDef(next);
      setLayoutMode(def.id);
      setActivePaneIndex((prev) => (prev >= def.count ? 0 : prev));
      appendLog('SYSTEM', 'info', `Layout switched to ${def.count} chart${def.count > 1 ? 's' : ''} (${def.label})`);
    },
    [appendLog]
  );

  const toggleLayoutSync = useCallback((key: keyof LayoutSyncOptions) => {
    setLayoutSync((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleSaveCurrentLayout = useCallback(async () => {
    const activeApi = chartApisRef.current[activePaneIndex];
    const chartState = activeApi ? await activeApi.saveState().catch(() => null) : null;
    try {
      localStorage.setItem(
        LAYOUT_STORAGE_KEY,
        JSON.stringify({
          layoutMode,
          layoutSync,
          activeLayoutName,
          autosaveLayout,
          priceType,
          panes,
          activePaneIndex,
        })
      );
    } catch {}
    setSavedLayouts((prev) => {
      const idx = prev.findIndex((l) => l.name === activeLayoutName);
      const entry: SavedChartLayout = {
        id: idx >= 0 ? prev[idx].id : `lay-${Date.now()}`,
        name: activeLayoutName,
        layoutId: layoutMode,
        updatedAt: Date.now(),
        panes: panes.map((p) => ({ symbol: p.symbol, interval: p.interval, chartType: p.chartType })),
        chartState,
      };
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = entry;
        return copy;
      }
      return [entry, ...prev].slice(0, 20);
    });
    notifyUser('ok', `Saved layout "${activeLayoutName}"`, 'ok', 'SYSTEM');
  }, [activePaneIndex, layoutMode, layoutSync, activeLayoutName, autosaveLayout, priceType, panes, notifyUser]);

  const handleLoadSavedLayout = useCallback(
    async (lay: SavedChartLayout) => {
      setActiveLayoutName(lay.name);
      setLayoutMode(getLayoutDef(lay.layoutId).id);
      if (Array.isArray(lay.panes) && lay.panes.length) {
        setPanes(
          DEFAULT_PANES.map((def, idx) => {
            const p = lay.panes[idx];
            return {
              id: `pane-${idx}`,
              symbol: p?.symbol || def.symbol,
              interval: (VALID_INTERVALS.has(String(p?.interval)) ? p?.interval : def.interval) as TerminalInterval,
              chartType: typeof p?.chartType === 'number' ? p.chartType : def.chartType,
            };
          })
        );
      }
      if (lay.chartState) {
        setTimeout(() => {
          void chartApisRef.current[0]?.loadState(lay.chartState!);
        }, 450);
      }
      notifyUser('ok', `Loaded layout "${lay.name}"`, 'ok', 'SYSTEM');
    },
    [notifyUser]
  );

  const handleTogglePriceType = useCallback(() => {
    setPriceType((prev) => {
      const next = prev === 'bid' ? 'ask' : 'bid';
      notifyUser('ok', `Chart switched to ${next.toUpperCase()} price feed`, 'ok', 'SYSTEM');
      return next;
    });
    setShowBidAskHint(false);
    try {
      localStorage.setItem(BID_ASK_HINT_STORAGE_KEY, '1');
    } catch {}
  }, [notifyUser]);

  const handleDismissBidAskHint = useCallback(() => {
    setShowBidAskHint(false);
    try {
      localStorage.setItem(BID_ASK_HINT_STORAGE_KEY, '1');
    } catch {}
  }, []);

  const handleStartReplay = useCallback(async () => {
    setReplayOpen(true);
    setReplaySelecting(true);
    try {
      await chartApisRef.current[activePaneIndex]?.selectReplayBar();
    } finally {
      setReplaySelecting(false);
    }
  }, [activePaneIndex]);

  const handleExitReplay = useCallback(() => {
    chartApisRef.current[activePaneIndex]?.stopReplay();
    setReplayOpen(false);
    setReplayActive(false);
    setReplayPlaying(false);
    setReplaySelecting(false);
  }, [activePaneIndex]);

  const toggleMenu = (id: HeaderMenuId, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setOpenMenu((prev) => (prev.id === id ? { id: null, rect: null } : { id, rect }));
  };

  const closeMenu = useCallback(() => setOpenMenu({ id: null, rect: null }), []);

  // Keyboard shortcuts (`P`, `Shift+F`, `Ctrl+S`, `1-4`, `B`, `S`, `?`, `Esc`)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        void handleSaveCurrentLayout();
        return;
      }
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
  }, [closeMenu, toggleFullscreen, changeLayoutMode, handleSaveCurrentLayout]);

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
      if (layoutSync.symbol) {
        setPanes((prev) => prev.map((p) => ({ ...p, symbol: upper })));
      } else {
        setPanes((prev) => prev.map((p, i) => (i === idx ? { ...p, symbol: upper } : p)));
      }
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
    [activePaneIndex, isMobile, layoutSync.symbol]
  );

  const setActiveInterval = useCallback(
    (next: TerminalInterval) => {
      if (layoutSync.interval) {
        setPanes((prev) => prev.map((p) => ({ ...p, interval: next })));
        Object.values(chartApisRef.current).forEach((api) => api?.setResolution(next));
      } else {
        setPanes((prev) => prev.map((p, i) => (i === activePaneIndex ? { ...p, interval: next } : p)));
        getActiveApi()?.setResolution(next);
      }
    },
    [activePaneIndex, getActiveApi, layoutSync.interval]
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
        triggerLiveNotificationsSync();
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
        triggerLiveNotificationsSync();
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
        triggerLiveNotificationsSync();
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
        triggerLiveNotificationsSync();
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
    triggerLiveNotificationsSync();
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
        triggerLiveNotificationsSync();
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
        triggerLiveNotificationsSync();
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
      triggerLiveNotificationsSync();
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

  const cycleLotPreset = () => {
    const allowed = LOT_PRESETS.filter((p) => Number(p) <= maxAllowedLots);
    const list = allowed.length > 0 ? allowed : ['0.01'];
    const curVal = Number(volume) || 0.01;
    const next = list.find((p) => Number(p) > curVal + 0.0001) ?? list[0];
    setVolume(next);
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

  // Visible panes (supports all 42 layouts: 1 to 8 charts!)
  const visiblePaneEntries = useMemo(() => {
    if (layoutDef.count === 1) {
      return [{ pane: panes[activePaneIndex] || panes[0], idx: activePaneIndex, area: 'a' }];
    }
    return panes.slice(0, layoutDef.count).map((pane, idx) => ({
      pane,
      idx,
      area: PANE_AREA_NAMES[idx] || 'a',
    }));
  }, [layoutDef, panes, activePaneIndex]);

  const isMulti = layoutDef.count > 1;
  const gridStyle = useMemo(
    () => (isMulti && !isMobile ? getLayoutGridStyle(layoutDef) : undefined),
    [isMulti, isMobile, layoutDef]
  );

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

  const handleLogout = useCallback(async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {
      /* proceed to login redirect */
    } finally {
      setPhoneMoreOpen(false);
      setLoggingOut(false);
      window.location.href = loginHref;
    }
  }, [loggingOut, loginHref]);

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
      className="fixed inset-0 h-[100dvh] w-full max-w-full flex flex-col md:grid md:grid-cols-[minmax(0,1fr)] md:grid-rows-[42px_minmax(0,1fr)_auto] gap-0 md:gap-[1px] bg-[#F3F1EC] dark:bg-[#0A0A0C] md:bg-[#E2DDD2] dark:md:bg-[#24242C] text-[#171614] dark:text-[#F4F2EC] overflow-hidden select-none pt-[env(safe-area-inset-top,0px)]"
      style={{ '--gt-side-w': `${sideWidth}px` } as React.CSSProperties}
    >
      {/* ===== ROW 1: SINGLE SLEEK 44px MOBILE / 42px DESKTOP TOP TOOLBAR ===== */}
      <header
        role="toolbar"
        aria-label="Chart toolbar"
        className="h-[44px] md:h-[42px] shrink-0 flex items-center bg-[#FCFBFA] dark:bg-[#131317] px-1.5 md:px-2 gap-1 md:gap-[2px] min-w-0 overflow-hidden border-b border-[#E2DDD2] dark:border-[#24242C] md:border-b-0 z-30"
      >
        {/* Brand Mark */}
        <TerminalLink
          href={dashboardUrl}
          title="Goltree Personal Area"
          className="h-[32px] md:h-[34px] px-1 md:px-1.5 rounded-md inline-flex items-center gap-1.5 shrink-0 hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] transition-colors"
        >
          <img
            src="/images/goltree-logo.png"
            alt="Goltree"
            className="w-[22px] h-[22px] object-contain shrink-0"
          />
          <span className="hidden xl:inline text-[14px] font-display font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
            Gol<span className="text-[#947840] dark:text-[#C8AC70]">tree</span>
          </span>
        </TerminalLink>

        <span className="hidden sm:block w-px h-[20px] bg-[#E2DDD2] dark:bg-[#24242C] mx-1 shrink-0" />

        {/* Search + Symbol Pill */}
        <button
          type="button"
          onClick={() => {
            closeMenu();
            setPhoneMoreOpen(false);
            setSymbolPickerPaneIdx(activePaneIndex);
            setModalSearchQuery('');
            setSymbolSearchOpen(true);
          }}
          title="Symbol search"
          className="h-[30px] md:h-[34px] px-2 rounded-full md:rounded-md inline-flex items-center gap-1 sm:gap-1.5 min-w-0 shrink bg-[#EFECE4]/80 md:bg-transparent dark:bg-[#1A1A20]/90 dark:md:bg-transparent border border-[#E2DDD2]/80 md:border-transparent dark:border-white/[0.08] dark:md:border-transparent hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] font-bold text-[12px] sm:text-[13px] transition-colors"
        >
          <Search className="w-3.5 h-3.5 md:hidden text-[#5F5B52] dark:text-[#9E9A90] shrink-0" />
          <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="xs" />
          <span className="truncate max-w-[24vw] sm:max-w-none">{activeSymbol}</span>
          <ChevronDown className="hidden sm:block w-3 h-3 text-[#5F5B52] dark:text-[#9E9A90] shrink-0" />
        </button>

        {/* Compare (+) Button */}
        <button
          type="button"
          onClick={() => {
            closeMenu();
            getActiveApi()?.openCompare();
          }}
          title="Compare or add symbol"
          aria-label="Compare or add symbol"
          className="hidden md:grid w-[30px] h-[34px] rounded-md place-items-center shrink-0 text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#947840] dark:hover:text-[#D8BE86] transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
        </button>

        <span className="hidden sm:block w-px h-[20px] bg-[#E2DDD2] dark:bg-[#24242C] mx-0.5 shrink-0" />

        {/* Timeframe Selector (1m..1M) */}
        <button
          type="button"
          onClick={(e) => {
            setPhoneMoreOpen(false);
            toggleMenu('interval', e);
          }}
          aria-haspopup="menu"
          title="Timeframe"
          className={`h-[30px] md:h-[34px] min-w-[34px] px-1.5 sm:px-2 rounded-lg md:rounded-md inline-flex items-center justify-center gap-1 text-[12px] sm:text-[12.5px] font-mono font-semibold shrink-0 hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] transition-colors ${
            openMenu.id === 'interval'
              ? 'bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14] text-[#947840] dark:text-[#D8BE86]'
              : ''
          }`}
        >
          <span className="tabular-nums">{getIntervalShort(activePane.interval)}</span>
          <ChevronDown className="hidden sm:block w-3 h-3 text-[#5F5B52] dark:text-[#9E9A90]" />
        </button>

        <span className="hidden md:block w-px h-[20px] bg-[#E2DDD2] dark:bg-[#24242C] mx-0.5 shrink-0" />

        {/* Chart Type Selector (mobile + desktop/tablet) */}
        <button
          type="button"
          onClick={(e) => {
            setPhoneMoreOpen(false);
            toggleMenu('chartType', e);
          }}
          aria-haspopup="menu"
          title="Chart type"
          aria-label="Chart type"
          className={`inline-flex h-[30px] md:h-[34px] w-[32px] md:w-auto min-w-[32px] md:min-w-[34px] md:px-1.5 rounded-lg md:rounded-md items-center justify-center gap-1 shrink-0 hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] transition-colors ${
            openMenu.id === 'chartType'
              ? 'bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14] text-[#947840] dark:text-[#D8BE86]'
              : 'text-[#171614] dark:text-[#F4F2EC]'
          }`}
        >
          <ChartTypeIcon typeId={activePane.chartType} className="w-[17px] h-[17px]" />
          <ChevronDown className="hidden md:block w-3 h-3 text-[#5F5B52] dark:text-[#9E9A90]" />
        </button>

        <span className="hidden sm:block w-px h-[20px] bg-[#E2DDD2] dark:bg-[#24242C] mx-0.5 shrink-0" />

        {/* fx Indicators */}
        <button
          type="button"
          onClick={() => {
            closeMenu();
            setPhoneMoreOpen(false);
            getActiveApi()?.openIndicators();
          }}
          title="Indicators, metrics & strategies"
          className="h-[30px] md:h-[34px] min-w-[32px] md:min-w-[34px] px-1.5 sm:px-2 rounded-lg md:rounded-md inline-flex items-center justify-center gap-1 text-[12.5px] font-semibold shrink-0 hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] transition-colors"
        >
          <span className="font-serif italic font-bold text-[15px] leading-none text-[#947840] dark:text-[#C8AC70]">
            fx
          </span>
          <span className="hidden xl:inline text-[#171614] dark:text-[#F4F2EC]">Indicators</span>
        </button>

        {/* 4-Squares Indicator Templates (Exness parity) */}
        <button
          type="button"
          onClick={(e) => toggleMenu('templates', e)}
          aria-haspopup="menu"
          title="Indicator templates"
          aria-label="Indicator templates"
          className={`hidden md:grid w-[30px] h-[34px] rounded-md place-items-center shrink-0 hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] transition-colors ${
            openMenu.id === 'templates'
              ? 'text-[#947840] dark:text-[#D8BE86] bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14]'
              : 'text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
          }`}
        >
          <LayoutGrid className="w-[16px] h-[16px]" />
        </button>

        {/* << Bar Replay (native TradingView CL v34.0.0) */}
        <button
          type="button"
          onClick={() => {
            closeMenu();
            if (replayOpen) {
              handleExitReplay();
            } else {
              void handleStartReplay();
            }
          }}
          title="Bar Replay"
          aria-label="Bar Replay"
          aria-pressed={replayOpen}
          className={`hidden md:grid w-[30px] h-[34px] rounded-md place-items-center shrink-0 hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] transition-colors ${
            replayOpen || replayActive
              ? 'text-[#947840] dark:text-[#D8BE86] bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14]'
              : 'text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
          }`}
        >
          <Rewind className="w-[16px] h-[16px]" />
        </button>

        {/* Undo / Redo / Reset View (lg+) */}
        <span className="hidden lg:block w-px h-[20px] bg-[#E2DDD2] dark:bg-[#24242C] mx-0.5 shrink-0" />
        <button
          type="button"
          disabled={!undoRedoState.enableUndo}
          onClick={() => getActiveApi()?.undo()}
          title="Undo"
          aria-label="Undo"
          className="hidden lg:grid w-[28px] h-[34px] rounded-md place-items-center shrink-0 text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#171614] dark:hover:text-[#F4F2EC] disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-default"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={!undoRedoState.enableRedo}
          onClick={() => getActiveApi()?.redo()}
          title="Redo"
          aria-label="Redo"
          className="hidden lg:grid w-[28px] h-[34px] rounded-md place-items-center shrink-0 text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#171614] dark:hover:text-[#F4F2EC] disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-default"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        {/* Center Flexible Spacer */}
        <span className="flex-1 min-w-[4px]" />

        {/* Exness Right Cluster: 1-8 Multi-Chart Layout Picker */}
        <button
          type="button"
          onClick={(e) => toggleMenu('layout', e)}
          aria-haspopup="menu"
          title={`Select chart layout (${layoutDef.count} chart${layoutDef.count > 1 ? 's' : ''})`}
          className={`hidden sm:inline-flex h-[32px] px-2 rounded-md items-center gap-1.5 shrink-0 hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] transition-colors ${
            openMenu.id === 'layout' || isMulti
              ? 'text-[#947840] dark:text-[#D8BE86] bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14]'
              : ''
          }`}
        >
          <ActiveLayoutIcon layoutId={layoutMode} />
        </button>

        {/* Save v Layout Menu (Exness parity) */}
        <button
          type="button"
          onClick={(e) => toggleMenu('save', e)}
          aria-haspopup="menu"
          title={`Save or manage layout (${activeLayoutName})`}
          className={`hidden lg:inline-flex h-[32px] px-2 rounded-md items-center gap-1 text-[12px] font-semibold shrink-0 hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] transition-colors ${
            openMenu.id === 'save'
              ? 'text-[#947840] dark:text-[#D8BE86] bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14]'
              : 'text-[#171614] dark:text-[#F4F2EC]'
          }`}
        >
          <span>Save</span>
          <ChevronDown className="w-3 h-3 text-[#5F5B52] dark:text-[#9E9A90]" />
        </button>

        {/* Scalper Lightning Toggle (P) */}
        <button
          type="button"
          onClick={() => setScalperOpen((v) => !v)}
          title="Quick Execution Scalper (P)"
          aria-label="Scalper"
          aria-pressed={scalperOpen}
          className={`hidden md:grid w-[32px] h-[32px] rounded-md place-items-center shrink-0 transition-colors ${
            scalperOpen
              ? 'bg-[#947840]/14 dark:bg-[#C8AC70]/[0.18] text-[#947840] dark:text-[#D8BE86] ring-1 ring-[#947840]/35 dark:ring-[#C8AC70]/45'
              : 'text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#947840] dark:hover:text-[#D8BE86]'
          }`}
        >
          <Zap className={`w-4 h-4 ${scalperOpen ? 'fill-current' : ''}`} />
        </button>

        <span className="hidden lg:block w-px h-[20px] bg-[#E2DDD2] dark:bg-[#24242C] mx-0.5 shrink-0" />

        {/* Account Switcher Pill / Open Account CTA (Exness right cluster) */}
        {authRequired ? (
          <TerminalLink
            href={loginHref}
            className="hidden sm:inline-flex h-[30px] px-2.5 rounded-md bg-[#947840] hover:bg-[#806633] dark:bg-[#C8AC70] dark:hover:bg-[#D8BE86] text-[#FCFBFA] dark:text-[#0B0B0E] text-[12px] font-bold items-center whitespace-nowrap shrink-0 transition-colors"
          >
            Sign in
          </TerminalLink>
        ) : !accountsLoaded ? (
          <span className="hidden sm:block h-[28px] w-[88px] rounded-md bg-[#EFECE4] dark:bg-[#1A1A20] animate-pulse shrink-0" />
        ) : accounts.length === 0 ? (
          <TerminalLink
            href={urls.newAccount}
            className="hidden sm:inline-flex h-[30px] px-2.5 rounded-md bg-[#947840] hover:bg-[#806633] dark:bg-[#C8AC70] dark:hover:bg-[#D8BE86] text-[#FCFBFA] dark:text-[#0B0B0E] text-[11.5px] font-bold items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Open Account</span>
          </TerminalLink>
        ) : (
          <button
            type="button"
            onClick={(e) => toggleMenu('account', e)}
            aria-haspopup="menu"
            className={`hidden md:inline-flex h-[30px] px-2.5 rounded-md bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-[#2E2E38] items-center gap-1.5 text-[11.5px] shrink-0 whitespace-nowrap hover:border-[#947840]/60 dark:hover:border-[#C8AC70]/60 transition-colors ${
              openMenu.id === 'account' ? 'border-[#947840] dark:border-[#C8AC70]' : ''
            }`}
          >
            <span className="font-mono font-bold tabular-nums text-[#171614] dark:text-[#F4F2EC]">
              {selectedAccount
                ? `${formatUsdCents(equityCents, { hide: hideBalance }).replace('$', '')} USD`
                : '0.00 USD'}
            </span>
            {selectedAccount && (
              <span
                className={`px-1.5 py-[2px] rounded text-[9px] font-bold uppercase tracking-wider leading-none ${
                  selectedAccount.mode === 'REAL'
                    ? 'bg-[#089981]/15 text-[#089981]'
                    : 'bg-[#947840]/[0.14] text-[#745B2B] dark:bg-[#C8AC70]/22 dark:text-[#D8BE86]'
                }`}
              >
                {selectedAccount.mode}
              </span>
            )}
            <ChevronDown className="w-3 h-3 text-[#5F5B52] dark:text-[#9E9A90] shrink-0" />
          </button>
        )}

        {/* 1-Tap Chart Snapshot (Exness order: Account -> Camera -> Fullscreen -> Sell/Buy -> Bid/Ask) */}
        <button
          type="button"
          onClick={() => void handleTakeScreenshot()}
          title="Take chart snapshot"
          aria-label="Take chart snapshot"
          className="hidden md:grid w-[30px] h-[32px] rounded-md place-items-center shrink-0 text-[#947840] dark:text-[#D8BE86] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] active:scale-95 transition-all"
        >
          <Camera className="w-4 h-4" />
        </button>

        {/* Fullscreen (Shift+F — expands chart edge-to-edge matching Exness fullscreen!) */}
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          title={isFullscreen ? 'Exit fullscreen (Shift+F)' : 'Fullscreen (Shift+F)'}
          aria-label="Fullscreen"
          className="hidden md:grid w-[30px] h-[32px] rounded-md place-items-center shrink-0 text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#171614] dark:hover:text-[#F4F2EC]"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        {/* Top-Right Instant Execution Pill: Sell | Spread | Buy (exact Exness placement) */}
        {activeQuote && (
          <div className="hidden lg:inline-flex items-stretch h-[28px] rounded-[5px] overflow-hidden shrink-0 border border-[#E2DDD2] dark:border-[#24242C] ml-0.5">
            <button
              type="button"
              disabled={isSideDisabled('SELL')}
              onClick={() => handleQuickPillTrade('SELL')}
              className="px-2.5 bg-[#E11D48] hover:bg-[#BE123C] dark:bg-[#F23645] dark:hover:bg-[#D62839] text-white inline-flex items-center gap-1 text-[11px] font-mono font-bold tabular-nums disabled:opacity-45 transition-colors"
              title={oneClick ? `1-Click Sell ${parsedVol.toFixed(2)} ${activeSymbol}` : `Sell ${activeSymbol}`}
            >
              <span className="font-sans text-[10px] font-semibold opacity-90">Sell</span>
              <span>{activeQuote.bid.toFixed(activeQuote.digits)}</span>
            </button>
            <span className="px-1.5 bg-[#EFECE4] dark:bg-[#0A0A0C] text-[#5F5B52] dark:text-[#9E9A90] text-[10px] font-mono font-semibold flex items-center tabular-nums">
              {activeQuote.category === 'METALS' || activeQuote.category === 'CRYPTO' || activeQuote.category === 'STOCKS' || activeQuote.category === 'INDICES'
                ? (activeQuote.ask - activeQuote.bid).toFixed(Math.min(activeQuote.digits, 2))
                : spreadPips.toFixed(1)}
            </span>
            <button
              type="button"
              disabled={isSideDisabled('BUY')}
              onClick={() => handleQuickPillTrade('BUY')}
              className="px-2.5 bg-[#089981] hover:bg-[#067A66] text-white inline-flex items-center gap-1 text-[11px] font-mono font-bold tabular-nums disabled:opacity-45 transition-colors"
              title={oneClick ? `1-Click Buy ${parsedVol.toFixed(2)} ${activeSymbol}` : `Buy ${activeSymbol}`}
            >
              <span className="font-sans text-[10px] font-semibold opacity-90">Buy</span>
              <span>{activeQuote.ask.toFixed(activeQuote.digits)}</span>
            </button>
          </div>
        )}

        {/* Bid / Ask Chart Basis Toggle (exact Exness top-right button) */}
        <div className="relative hidden md:block shrink-0 ml-0.5">
          <button
            type="button"
            onClick={handleTogglePriceType}
            title="Switch between bid and ask charts to see your exact buy or sell price"
            aria-label={`Chart price basis: ${priceType.toUpperCase()}. Click to toggle.`}
            className={`h-[28px] px-2.5 rounded-[5px] text-[11.5px] font-bold border transition-colors ${
              priceType === 'ask'
                ? 'border-[#089981] bg-[#089981]/14 text-[#089981]'
                : 'border-[#947840] dark:border-[#C8AC70] bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14] text-[#947840] dark:text-[#D8BE86]'
            }`}
          >
            {priceType === 'bid' ? 'Bid' : 'Ask'}
          </button>
          {showBidAskHint && (
            <div className="absolute right-0 top-[36px] z-[1050] w-[248px] rounded-xl bg-[#131317] text-[#F4F2EC] border border-[#C8AC70]/45 shadow-2xl p-3 text-left">
              <p className="text-[12px] leading-snug text-[#EAE6DC]">
                Switch between <strong className="text-[#D8BE86]">bid</strong> and{' '}
                <strong className="text-[#D8BE86]">ask</strong> charts to see your exact buy or sell price.
              </p>
              <div className="mt-2.5 flex justify-end">
                <button
                  type="button"
                  onClick={handleDismissBidAskHint}
                  className="h-[26px] px-3 rounded-md bg-[#C8AC70] text-[#0A0A0C] text-[11.5px] font-bold hover:bg-[#D8BE86] transition-colors"
                >
                  Got it
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Chart Settings (xl+) */}
        <button
          type="button"
          onClick={() => getActiveApi()?.openSettings()}
          title="Chart settings"
          aria-label="Chart settings"
          className="hidden xl:grid w-[28px] h-[32px] rounded-md place-items-center shrink-0 text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#171614] dark:hover:text-[#F4F2EC]"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Theme Toggle (desktop/tablet) */}
        <button
          type="button"
          onClick={toggleTheme}
          title={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label="Toggle theme"
          className="hidden md:grid w-[28px] h-[32px] rounded-md place-items-center shrink-0 text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#171614] dark:hover:text-[#F4F2EC]"
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="w-4 h-4 text-[#D8BE86]" />
          ) : (
            <Moon className="w-4 h-4 text-[#947840]" />
          )}
        </button>

        {/* Mobile ⋯ Overflow Popover Button (< md) */}
        <button
          type="button"
          onClick={(e) => {
            closeMenu();
            setPhoneMoreRect(e.currentTarget.getBoundingClientRect());
            setPhoneAccountListOpen(false);
            setPhoneMoreOpen((v) => !v);
          }}
          title="More tools & account"
          aria-label="More options"
          aria-haspopup="menu"
          aria-expanded={phoneMoreOpen}
          className={`relative md:hidden grid w-[34px] h-[32px] rounded-lg place-items-center shrink-0 transition-colors ${
            phoneMoreOpen
              ? 'bg-[#947840]/[0.14] text-[#947840] dark:bg-[#C8AC70]/[0.16] dark:text-[#D8BE86]'
              : 'text-[#171614] dark:text-[#F4F2EC] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]'
          }`}
        >
          <MoreHorizontal className="w-[18px] h-[18px]" />
          {liveOpenPositions.length > 0 && (
            <span className="pointer-events-none absolute top-[1px] right-[1px] min-w-[14px] h-[14px] px-[3px] rounded-full bg-[#089981] text-white text-[8.5px] font-mono font-bold grid place-items-center tabular-nums leading-none shadow-sm">
              {liveOpenPositions.length}
            </span>
          )}
        </button>

        {/* Compact Desktop/Tablet Overflow Menu (md to xl) */}
        <button
          type="button"
          onClick={(e) => toggleMenu('more', e)}
          aria-haspopup="menu"
          title="More"
          aria-label="More options"
          className="hidden md:grid xl:hidden w-[30px] h-[34px] rounded-md place-items-center shrink-0 text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </header>

      {/* ===== MIDDLE WORKSPACE (Mobile flex-1 stack; Desktop md:contents promotes Row 2 & Row 3 to root grid) ===== */}
      <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden md:contents">
        {/* ===== ROW 2: MAIN GRID (Charts + Collapsible Right Drawer + 46px Right Icon Strip) ===== */}
        <div
          className={`relative flex-1 min-h-0 min-w-0 grid grid-rows-[minmax(0,1fr)] gap-0 md:gap-[1px] ${
            drawerOpen
              ? 'grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_46px] lg:grid-cols-[minmax(0,1fr)_var(--gt-side-w)_46px]'
              : 'grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_46px]'
          }`}
        >
          {/* Charts Container */}
          <main
            aria-label="Charts"
            className="relative min-w-0 min-h-0 h-full w-full bg-[#F3F1EC] dark:bg-[#0A0A0C] md:bg-[#E2DDD2] dark:md:bg-[#24242C] overflow-hidden"
          >
          {/* Admin Trading Pause Banner */}
          {!terminalControls.ordersEnabled && (
            <div
              role="alert"
              className="absolute top-0 left-0 right-0 z-20 px-3 py-1 bg-amber-500/95 text-[#171614] flex items-center justify-center gap-2 text-[11px] font-semibold"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {terminalControls.ordersOffMessage || 'Trading temporarily paused (close-only)'}
              </span>
            </div>
          )}

          {/* Full-Height Chart Grid filling the unobstructed workspace (supports all 42 layouts: 1..8 charts!) */}
          <div
            style={gridStyle}
            className={`absolute inset-x-0 bottom-0 grid gap-[1px] ${
              !terminalControls.ordersEnabled ? 'top-[26px]' : 'top-0'
            } ${!gridStyle ? 'grid-cols-1 grid-rows-1' : ''}`}
          >
            {visiblePaneEntries.map(({ pane, idx, area }) => {
              const isFocused = idx === activePaneIndex;
              const pQuote = quoteMap.get(pane.symbol);
              const pFlash = tickFlashes[pane.symbol];
              return (
                <div
                  key={pane.id}
                  style={gridStyle ? { gridArea: area } : undefined}
                  onPointerDown={() => {
                    if (idx !== activePaneIndex) setActivePaneIndex(idx);
                  }}
                  className={`${
                    !isFocused && isMulti ? 'hidden md:flex' : 'flex'
                  } relative flex-col min-w-0 min-h-0 bg-[#FCFBFA] dark:bg-[#0A0A0C] overflow-hidden`}
                >
                  {/* Slim 28px Pane Strip ONLY in Multi-Chart Mode */}
                  {isMulti && (
                    <div className="h-[28px] px-2 flex items-center justify-between gap-1.5 border-b border-[#E2DDD2] dark:border-[#24242C] bg-[#EFECE4] dark:bg-[#131317] shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActivePaneIndex(idx);
                          setSymbolPickerPaneIdx(idx);
                          setModalSearchQuery('');
                          setSymbolSearchOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[#E6E1D6] dark:hover:bg-[#1A1A20] min-w-0"
                      >
                        <InstrumentIcon symbol={pane.symbol} category={pQuote?.category} size="xs" />
                        <span className="text-[11px] font-bold truncate">{pane.symbol}</span>
                        <span className="text-[10px] font-mono tabular-nums text-[#5F5B52] dark:text-[#9E9A90]">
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
                                  : 'text-[#5F5B52] dark:text-[#9E9A90]'
                              }
                            >
                              {pQuote.bid.toFixed(pQuote.digits)}
                            </span>
                            <span className="text-[#9E9A90]">/</span>
                            <span
                              className={
                                pFlash === 'up'
                                  ? 'text-[#089981] font-bold'
                                  : 'text-[#5F5B52] dark:text-[#9E9A90]'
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
                          className="w-[20px] h-[20px] rounded grid place-items-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#E6E1D6] dark:hover:bg-[#1A1A20] hover:text-[#947840] dark:hover:text-[#D8BE86]"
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
                      priceType={priceType}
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
                        if (layoutSync.symbol) {
                          setPanes((prev) => prev.map((p) => ({ ...p, symbol: nextSym })));
                        } else {
                          setPanes((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, symbol: nextSym } : p))
                          );
                        }
                      }}
                      onIntervalChange={(nextRes) => {
                        if (VALID_INTERVALS.has(nextRes)) {
                          const typedRes = nextRes as TerminalInterval;
                          if (layoutSync.interval) {
                            setPanes((prev) => prev.map((p) => ({ ...p, interval: typedRes })));
                          } else {
                            setPanes((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, interval: typedRes } : p))
                            );
                          }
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
                      onVisibleRangeChange={(range) => {
                        if (!isMulti || idx !== activePaneIndexRef.current) return;
                        if (layoutSync.dateRange || layoutSync.time) {
                          Object.entries(chartApisRef.current).forEach(([paneKey, api]) => {
                            if (Number(paneKey) !== idx && api) {
                              api.setVisibleRange(range);
                            }
                          });
                        }
                      }}
                      onCrosshairMove={(timeSec) => {
                        if (layoutSync.crosshair && isMulti && idx === activePaneIndexRef.current) {
                          setSyncedCrosshairTime(timeSec);
                        }
                      }}
                      onReplayStateChange={(st) => {
                        if (idx === activePaneIndexRef.current) {
                          setReplayActive(st.active);
                          setReplayPlaying(st.playing);
                        }
                      }}
                      positions={liveOpenPositions}
                      pendingOrders={pendingOrders}
                      onClosePosition={handleClosePosition}
                      onCancelOrder={handleCancelPending}
                    />
                    {isMulti && layoutSync.crosshair && syncedCrosshairTime !== null && !isFocused && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1.5 left-1.5 z-[6] px-1.5 py-0.5 rounded bg-[#131317]/85 border border-[#C8AC70]/35 text-[9.5px] font-mono text-[#D8BE86] tabular-nums"
                      >
                        Sync {new Date(syncedCrosshairTime * 1000).toISOString().slice(11, 19)} UTC
                      </div>
                    )}
                  </div>

                  {/* Crisp 2px Brushed Champagne-Gold focus ring ONLY in multi-chart mode */}
                  {isMulti && isFocused && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 border-2 border-[#947840] dark:border-[#C8AC70] z-[5]"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </main>

        {/* Collapsible Right Slide Drawer (Docked lg+, Overlay md, In-flow middle panel phone) */}
        {drawerOpen && sideView && (
          <aside
            aria-label={SIDE_TITLES[sideView]}
            className="absolute inset-0 z-[650] md:left-auto md:right-[47px] md:top-0 md:bottom-0 md:w-[min(340px,calc(100vw-60px))] md:shadow-2xl lg:relative lg:inset-auto lg:z-auto lg:w-[var(--gt-side-w)] lg:shadow-none flex flex-col min-h-0 bg-[#FCFBFA] dark:bg-[#131317] overflow-hidden"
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
                  ? 'bg-[#947840]/55 dark:bg-[#C8AC70]/55'
                  : 'hover:bg-[#947840]/30 dark:hover:bg-[#C8AC70]/30'
              }`}
            />

            {/* Drawer Header (40px) */}
            <div className="h-[42px] md:h-[40px] px-3 flex items-center gap-2 shrink-0 border-b border-[#E2DDD2] dark:border-[#24242C] bg-[#FCFBFA] dark:bg-[#131317]">
              <span className="text-[13.5px] font-display font-bold tracking-tight">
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
                  className="w-[28px] h-[28px] rounded-md grid place-items-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#947840] dark:hover:text-[#D8BE86]"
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
                className="w-[28px] h-[28px] rounded-md grid place-items-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#171614] dark:hover:text-[#F4F2EC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* VIEW 1: WATCHLIST */}
            {sideView === 'watchlist' && (
              <div className="flex-1 min-h-0 flex flex-col">
                <div className="p-2 space-y-1.5 border-b border-[#E2DDD2] dark:border-[#24242C] shrink-0 bg-[#EFECE4]/60 dark:bg-[#0A0A0C]/50">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#7C776D] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={watchlistSearch}
                      onChange={(e) => setWatchlistSearch(e.target.value)}
                      placeholder="Filter symbols..."
                      className="w-full h-[30px] pl-7 pr-7 rounded-md border border-[#CFC8B8] dark:border-[#2E2E38] bg-[#FCFBFA] dark:bg-[#131317] text-[12px] outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
                    />
                    {watchlistSearch && (
                      <button
                        type="button"
                        onClick={() => setWatchlistSearch('')}
                        aria-label="Clear filter"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7C776D] hover:text-[#171614] dark:hover:text-[#F4F2EC]"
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
                          className={`h-[22px] px-2 rounded text-[10.5px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            active
                              ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                              : 'text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#E6E1D6] dark:hover:bg-[#1A1A20]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Column Header */}
                <div className="h-[26px] px-2.5 grid grid-cols-[minmax(0,1fr)_78px_60px_22px] gap-1 items-center text-[11px] font-medium text-[#5F5B52] dark:text-[#9E9A90] border-b border-[#E2DDD2] dark:border-[#24242C] bg-[#EFECE4] dark:bg-[#0A0A0C] shrink-0">
                  <span>Symbol</span>
                  <span className="text-right">Bid</span>
                  <span className="text-right">Chg%</span>
                  <span />
                </div>

                {/* Compact Crisp Rows */}
                <div className="flex-1 min-h-0 overflow-y-auto">
                  {filteredWatchlist.length === 0 ? (
                    <div className="py-10 px-4 text-center text-[12px] text-[#5F5B52] dark:text-[#9E9A90]">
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
                          className={`group h-[38px] md:h-[34px] px-2.5 grid grid-cols-[minmax(0,1fr)_78px_60px_22px] gap-1 items-center cursor-pointer transition-colors border-b border-[#E2DDD2]/50 dark:border-[#24242C]/60 ${
                            selected
                              ? 'bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14]'
                              : flash === 'up'
                                ? 'bg-[#089981]/10'
                                : flash === 'down'
                                  ? 'bg-[#F23645]/10'
                                  : 'hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]/70'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <InstrumentIcon symbol={q.symbol} category={q.category} size="xs" />
                            <span className={`text-[12.5px] font-semibold truncate ${selected ? 'text-[#947840] dark:text-[#D8BE86]' : ''}`}>
                              {q.symbol}
                            </span>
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
                                ? 'opacity-100 text-[#947840] dark:text-[#D8BE86]'
                                : 'opacity-35 group-hover:opacity-100 text-[#7C776D]'
                            }`}
                          >
                            <Star className={`w-3 h-3 ${isFav ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Selected Symbol Detail Card */}
                {activeQuote && (
                  <div className="p-3 border-t border-[#E2DDD2] dark:border-[#24242C] shrink-0 space-y-2 bg-[#EFECE4] dark:bg-[#0A0A0C]">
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
                          <div className="text-[11px] text-[#5F5B52] dark:text-[#9E9A90] truncate">
                            {activeQuote.name}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openSideView('order')}
                        className="h-[28px] px-3 rounded-md bg-[#947840] hover:bg-[#806633] dark:bg-[#C8AC70] dark:hover:bg-[#D8BE86] text-[#FCFBFA] dark:text-[#0B0B0E] text-[11.5px] font-bold shrink-0 transition-colors"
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

                    <div className="flex items-center justify-between text-[11px] text-[#5F5B52] dark:text-[#9E9A90]">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`w-[7px] h-[7px] rounded-full ${
                            activeQuote.marketOpen ? 'bg-[#089981]' : 'bg-[#9E9A90]'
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
                        <div className="flex justify-between text-[10px] font-mono text-[#5F5B52] dark:text-[#9E9A90] tabular-nums">
                          <span>L {activeQuote.low.toFixed(activeQuote.digits)}</span>
                          <span className="font-sans">Day&apos;s Range</span>
                          <span>H {activeQuote.high.toFixed(activeQuote.digits)}</span>
                        </div>
                        <div className="relative h-[4px] rounded-full bg-[#E2DDD2] dark:bg-[#24242C]">
                          <div
                            className="absolute inset-y-0 left-0 rounded-full bg-[#947840] dark:bg-[#C8AC70]"
                            style={{ width: `${dayRangePct}%` }}
                          />
                          <span
                            className="absolute top-[5px] w-0 h-0 border-l-[4px] border-r-[4px] border-b-[5px] border-l-transparent border-r-transparent border-b-[#171614] dark:border-b-[#F4F2EC] -translate-x-1/2"
                            style={{ left: `${dayRangePct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* VIEW 2: ORDER TICKET */}
            {sideView === 'order' && (
              <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="sm" />
                    <div className="min-w-0">
                      <div className="text-[14px] font-bold truncate">{activeSymbol}</div>
                      <div className="text-[11px] text-[#5F5B52] dark:text-[#9E9A90] truncate">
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
                    className={`h-[24px] px-2 rounded-md text-[10px] font-bold inline-flex items-center gap-1 border transition-colors shrink-0 ${
                      oneClick
                        ? 'bg-[#947840]/[0.12] border-[#947840]/45 text-[#745B2B] dark:bg-[#C8AC70]/[0.14] dark:border-[#C8AC70]/50 dark:text-[#D8BE86]'
                        : 'border-[#CFC8B8] dark:border-[#2E2E38] text-[#5F5B52] dark:text-[#9E9A90]'
                    }`}
                  >
                    <Zap className={`w-3 h-3 ${oneClick ? 'fill-current' : ''}`} />
                    1-Click
                  </button>
                </div>

                {/* Big SELL / BUY Price Cards */}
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
                    className={`h-[54px] rounded-lg border px-3 flex flex-col justify-center items-start text-left transition-colors disabled:opacity-45 ${
                      side === 'SELL'
                        ? 'bg-[#F23645] border-[#F23645] text-white shadow-sm'
                        : 'border-[#CFC8B8] dark:border-[#2E2E38] bg-[#EFECE4] dark:bg-[#0A0A0C] hover:border-[#F23645]'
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
                    className={`h-[54px] rounded-lg border px-3 flex flex-col justify-center items-start text-left transition-colors disabled:opacity-45 ${
                      side === 'BUY'
                        ? 'bg-[#089981] border-[#089981] text-white shadow-sm'
                        : 'border-[#CFC8B8] dark:border-[#2E2E38] bg-[#EFECE4] dark:bg-[#0A0A0C] hover:border-[#089981]'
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
                <div className="grid grid-cols-3 border-b border-[#E2DDD2] dark:border-[#24242C]">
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
                            ? 'border-[#947840] dark:border-[#C8AC70] text-[#947840] dark:text-[#D8BE86]'
                            : 'border-transparent text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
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
                      <div className="flex items-center justify-between text-[11px] text-[#5F5B52] dark:text-[#9E9A90]">
                        <span>{orderTypeTab === 'LIMIT' ? 'Limit price' : 'Stop price'}</span>
                        {activeQuote && (
                          <button
                            type="button"
                            onClick={() =>
                              setTriggerPrice(activeQuote.mid.toFixed(activeQuote.digits))
                            }
                            className="text-[10.5px] font-semibold text-[#947840] dark:text-[#D8BE86] hover:underline"
                          >
                            Use spot
                          </button>
                        )}
                      </div>
                      <div className="flex h-[34px] rounded-md border border-[#CFC8B8] dark:border-[#2E2E38] bg-[#EFECE4] dark:bg-[#0A0A0C] overflow-hidden focus-within:border-[#947840] dark:focus-within:border-[#C8AC70]">
                        <button
                          type="button"
                          onClick={() =>
                            stepPriceField(triggerPrice, setTriggerPrice, -1, activeQuote?.mid)
                          }
                          className="w-[34px] grid place-items-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#E6E1D6] dark:hover:bg-[#24242C]"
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
                          className="w-[34px] grid place-items-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#E6E1D6] dark:hover:bg-[#24242C]"
                          aria-label="Increase trigger"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Lots Stepper + Presets */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-[#5F5B52] dark:text-[#9E9A90]">
                      <span>Lots</span>
                      <span className="font-mono tabular-nums">
                        {(parsedVol * estContractSize).toLocaleString()} units
                      </span>
                    </div>
                    <div className="flex h-[34px] rounded-md border border-[#CFC8B8] dark:border-[#2E2E38] bg-[#EFECE4] dark:bg-[#0A0A0C] overflow-hidden focus-within:border-[#947840] dark:focus-within:border-[#C8AC70]">
                      <button
                        type="button"
                        onClick={() => stepVolume(-0.01)}
                        className="w-[34px] grid place-items-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#E6E1D6] dark:hover:bg-[#24242C]"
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
                        className="w-[34px] grid place-items-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#E6E1D6] dark:hover:bg-[#24242C]"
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
                          className={`h-[24px] rounded font-mono text-[10.5px] font-semibold tabular-nums transition-colors disabled:opacity-35 ${
                            volume === p
                              ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                              : 'bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#9E9A90] border border-[#E2DDD2] dark:border-[#24242C] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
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
                        className="w-full h-[32px] px-2 rounded-md border border-[#CFC8B8] dark:border-[#2E2E38] bg-[#EFECE4] dark:bg-[#0A0A0C] font-mono text-[12px] tabular-nums outline-none focus:border-[#F23645]"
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
                        className="w-full h-[32px] px-2 rounded-md border border-[#CFC8B8] dark:border-[#2E2E38] bg-[#EFECE4] dark:bg-[#0A0A0C] font-mono text-[12px] tabular-nums outline-none focus:border-[#089981]"
                      />
                    </div>
                  </div>

                  {/* Expandable Risk % Auto-Lot Calc */}
                  <div className="rounded-lg border border-[#E2DDD2] dark:border-[#24242C] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setTicketCalcOpen((v) => !v)}
                      className="w-full h-[30px] px-2.5 flex items-center justify-between text-[11px] font-semibold text-[#947840] dark:text-[#D8BE86] bg-[#EFECE4] dark:bg-[#0A0A0C]"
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
                      <div className="p-2 border-t border-[#E2DDD2] dark:border-[#24242C]">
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

                  {/* Summary KV */}
                  <div className="pt-2.5 border-t border-[#E2DDD2] dark:border-[#24242C] grid grid-cols-[1fr_auto] gap-y-1.5 text-[11.5px]">
                    <span className="text-[#5F5B52] dark:text-[#9E9A90]">Required margin</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatUsdCents(estMarginCents)}
                    </span>
                    <span className="text-[#5F5B52] dark:text-[#9E9A90]">Free margin</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {selectedAccount ? formatUsdCents(freeMarginCents, { hide: hideBalance }) : '—'}
                    </span>
                    <span className="text-[#5F5B52] dark:text-[#9E9A90]">Pip value</span>
                    <span className="font-mono font-semibold tabular-nums">
                      ${estPipValueUsd.toFixed(2)}
                    </span>
                    {tpSlProjections.slUsd !== null && (
                      <>
                        <span className="text-[#5F5B52] dark:text-[#9E9A90]">Est. risk / R:R</span>
                        <span className="font-mono font-semibold tabular-nums text-[#F23645]">
                          -${Math.abs(tpSlProjections.slUsd).toFixed(2)}
                          {tpSlProjections.rr ? ` (1:${tpSlProjections.rr})` : ''}
                        </span>
                      </>
                    )}
                    {estCommissionCents > 0 && (
                      <>
                        <span className="text-[#5F5B52] dark:text-[#9E9A90]">Est. commission</span>
                        <span className="font-mono font-semibold tabular-nums">
                          {formatUsdCents(estCommissionCents)}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Execute Button */}
                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      authRequired ||
                      !selectedAccount ||
                      isSideDisabled(side) ||
                      (orderTypeTab !== 'MARKET' && !terminalControls.pendingOrdersEnabled)
                    }
                    className={`w-full h-[42px] rounded-lg text-[13.5px] font-bold text-white transition-colors disabled:opacity-45 disabled:cursor-not-allowed shadow-sm ${
                      side === 'BUY'
                        ? 'bg-[#089981] hover:bg-[#067A66]'
                        : 'bg-[#F23645] hover:bg-[#D62839]'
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

            {/* VIEW 3: DOM LADDER & TAPE */}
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

            {/* VIEW 4: RISK CALCULATOR */}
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

            {/* VIEW 5: SIGNALS, CALENDAR & NEWS */}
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

            {/* VIEW 6: PRICE ALERTS */}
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

        {/* 46px Right Icon Strip (desktop & tablet) */}
        <nav
          aria-label="Panels"
          className="hidden md:flex flex-col items-center py-1.5 gap-1 bg-[#FCFBFA] dark:bg-[#131317] shrink-0"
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
                className={`relative w-[36px] h-[36px] rounded-md grid place-items-center transition-colors ${
                  active
                    ? 'bg-[#947840]/[0.12] dark:bg-[#C8AC70]/[0.14] text-[#947840] dark:text-[#D8BE86]'
                    : 'text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                {item.badge > 0 && (
                  <span className="absolute top-[2px] right-[2px] min-w-[14px] h-[14px] px-[3px] rounded-full bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-[9px] font-mono font-bold grid place-items-center tabular-nums">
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
            className="w-[36px] h-[36px] rounded-md grid place-items-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#171614] dark:hover:text-[#F4F2EC]"
          >
            <HelpCircle className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            title="Account manager"
            aria-label="Account manager"
            onClick={() => setAccountMgrOpen((v) => !v)}
            className={`relative w-[36px] h-[36px] rounded-md grid place-items-center transition-colors ${
              accountMgrOpen
                ? 'bg-[#947840]/[0.12] dark:bg-[#C8AC70]/[0.14] text-[#947840] dark:text-[#D8BE86]'
                : 'text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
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
      </div>

      {/* ===== DOCKED MOBILE QUICK BUY / SELL SCALPER STRIP (chart tab only, zero chart overlap) ===== */}
      {activeQuote && phoneTab === 'chart' && !drawerOpen && (
        <div className="md:hidden shrink-0 px-2.5 pt-1.5 pb-1 bg-[#F3F1EC] dark:bg-[#0A0A0C] border-t border-[#E2DDD2]/80 dark:border-[#24242C]/80">
          <div className="mx-auto w-full max-w-[420px] h-[36px] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-1.5">
            <button
              type="button"
              disabled={submitting || isSideDisabled('SELL')}
              onClick={() => handleQuickPillTrade('SELL')}
              className={`h-full rounded-xl px-2.5 bg-gradient-to-b from-[#E11D48] to-[#BE123C] dark:from-[#F23645] dark:to-[#C81E32] active:scale-[0.98] text-white flex flex-col items-center justify-center leading-[1.05] shadow-[0_2px_8px_-2px_rgba(225,29,72,0.4)] border border-white/15 disabled:opacity-45 transition-all ${
                tickFlashes[activeSymbol] === 'down' ? 'brightness-110' : ''
              }`}
              title={oneClick ? `1-Click Sell ${parsedVol.toFixed(2)} ${activeSymbol}` : `Sell ${activeSymbol}`}
            >
              <span className="text-[8.5px] font-display font-bold uppercase tracking-[0.08em] opacity-90 flex items-center gap-0.5">
                <span>SELL</span>
                {oneClick && <Zap className="w-2.5 h-2.5 fill-current" />}
              </span>
              <span className="text-[12px] font-mono font-bold tabular-nums tracking-tight">
                {activeQuote.bid.toFixed(activeQuote.digits)}
              </span>
            </button>

            <div className="h-full rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] px-0.5 flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => stepVolume(-0.01)}
                aria-label="Decrease lot size"
                className="w-[24px] h-[28px] rounded-lg grid place-items-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] active:scale-95 transition-colors"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={cycleLotPreset}
                title="Tap to cycle quick lot presets"
                aria-label={`Lot size ${parsedVol.toFixed(2)}, spread ${spreadPips.toFixed(1)} pips. Tap to cycle lot preset`}
                className="min-w-[52px] h-[30px] px-1 rounded-lg flex flex-col items-center justify-center leading-none gap-[2px] hover:bg-[#EFECE4]/80 dark:hover:bg-[#1A1A20] active:scale-95 transition-colors"
              >
                <span className="text-[11px] font-mono font-bold tabular-nums text-[#171614] dark:text-[#F4F2EC]">
                  {parsedVol.toFixed(2)}
                </span>
                <span className="text-[8.5px] font-mono font-semibold tabular-nums text-[#947840] dark:text-[#C8AC70]">
                  {spreadPips.toFixed(1)}p
                </span>
              </button>
              <button
                type="button"
                onClick={() => stepVolume(0.01)}
                aria-label="Increase lot size"
                className="w-[24px] h-[28px] rounded-lg grid place-items-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] active:scale-95 transition-colors"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            <button
              type="button"
              disabled={submitting || isSideDisabled('BUY')}
              onClick={() => handleQuickPillTrade('BUY')}
              className={`h-full rounded-xl px-2.5 bg-gradient-to-b from-[#089981] to-[#067A66] dark:from-[#0EA58C] dark:to-[#08806B] active:scale-[0.98] text-white flex flex-col items-center justify-center leading-[1.05] shadow-[0_2px_8px_-2px_rgba(8,153,129,0.4)] border border-white/15 disabled:opacity-45 transition-all ${
                tickFlashes[activeSymbol] === 'up' ? 'brightness-110' : ''
              }`}
              title={oneClick ? `1-Click Buy ${parsedVol.toFixed(2)} ${activeSymbol}` : `Buy ${activeSymbol}`}
            >
              <span className="text-[8.5px] font-display font-bold uppercase tracking-[0.08em] opacity-90 flex items-center gap-0.5">
                <span>BUY</span>
                {oneClick && <Zap className="w-2.5 h-2.5 fill-current" />}
              </span>
              <span className="text-[12px] font-mono font-bold tabular-nums tracking-tight">
                {activeQuote.ask.toFixed(activeQuote.digits)}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* ===== DOCKED FLOATING TRANSLUCENT CAPSULE PILL NAV (mobile & native apps, zero chart overlap) ===== */}
      <div className="md:hidden shrink-0 px-2.5 pt-1 pb-[max(8px,env(safe-area-inset-bottom))] bg-[#F3F1EC] dark:bg-[#0A0A0C]">
        <nav
          aria-label="Terminal sections"
          className="w-full max-w-[400px] mx-auto h-[50px] rounded-full goltree-capsule-nav px-1.5 py-1 grid grid-cols-5 items-center gap-0.5"
        >
          {(
            [
              { id: 'chart' as const, label: 'Chart', icon: CandlestickChart, badge: 0 },
              { id: 'watchlist' as const, label: 'Watchlist', icon: List, badge: 0 },
              { id: 'order' as const, label: 'Trade', icon: Ticket, badge: 0 },
              { id: 'positions' as const, label: 'Positions', icon: Briefcase, badge: liveOpenPositions.length },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = phoneTab === tab.id && !phoneMoreOpen;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handlePhoneTab(tab.id)}
                className={`relative h-full rounded-full flex flex-col items-center justify-center gap-[2px] text-[9.5px] leading-none font-semibold transition-all ${
                  active
                    ? 'bg-[#947840]/[0.14] text-[#745B2B] dark:bg-[#C8AC70]/[0.18] dark:text-[#D8BE86] ring-1 ring-[#947840]/25 dark:ring-[#C8AC70]/35'
                    : 'text-[#5F5B52] dark:text-[#C8C4BA] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
                }`}
              >
                <Icon className="w-[16px] h-[16px]" />
                <span className="tracking-tight whitespace-nowrap">{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="absolute top-[2px] left-[calc(50%+6px)] min-w-[14px] h-[14px] px-1 rounded-full bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-[8.5px] font-mono font-bold grid place-items-center tabular-nums leading-none shadow-sm">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
          <TerminalLink
            href={dashboardUrl}
            onClick={() => setPhoneMoreOpen(false)}
            title="Goltree Dashboard"
            className="relative h-full rounded-full flex flex-col items-center justify-center gap-[2px] text-[9.5px] leading-none font-semibold text-[#5F5B52] dark:text-[#C8C4BA] hover:text-[#171614] dark:hover:text-[#F4F2EC] transition-all"
          >
            <LayoutDashboard className="w-[16px] h-[16px]" />
            <span className="tracking-tight whitespace-nowrap">Dashboard</span>
          </TerminalLink>
        </nav>
      </div>

      {/* ===== FLOATING ⋯ DROPDOWN POPOVER (exact MyFundedDesk style anchored right below ⋯) ===== */}
      {phoneMoreOpen && (
        <>
          <div
            onClick={() => setPhoneMoreOpen(false)}
            aria-hidden="true"
            className="md:hidden fixed inset-0 z-[730] bg-transparent"
          />
          <div
            role="menu"
            aria-label="Terminal actions and account"
            style={{
              top:
                phoneMoreRect && typeof window !== 'undefined'
                  ? Math.min(window.innerHeight - 160, Math.max(48, phoneMoreRect.bottom + 6))
                  : 50,
              right: 8,
            }}
            className="md:hidden fixed z-[740] w-[268px] max-w-[calc(100vw-16px)] max-h-[75dvh] overflow-y-auto rounded-2xl bg-[#FCFBFA]/92 dark:bg-[#131317]/92 backdrop-blur-xl border border-[#947840]/28 dark:border-[#C8AC70]/28 shadow-2xl py-1 text-[12.5px] text-[#171614] dark:text-[#F4F2EC]"
          >
            {/* Section 1: Chart Controls */}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setPhoneMoreOpen(false);
                getActiveApi()?.openCompare();
              }}
              className="w-full h-[38px] px-3.5 flex items-center gap-3 text-left hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
            >
              <PlusCircle className="w-[16px] h-[16px] text-[#947840] dark:text-[#C8AC70] shrink-0" />
              <span className="font-medium">Compare symbol</span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={!undoRedoState.enableUndo}
              onClick={() => {
                getActiveApi()?.undo();
                setPhoneMoreOpen(false);
              }}
              className="w-full h-[38px] px-3.5 flex items-center gap-3 text-left hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
            >
              <Undo2 className="w-[16px] h-[16px] text-[#5F5B52] dark:text-[#9E9A90] shrink-0" />
              <span className="font-medium">Undo</span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={!undoRedoState.enableRedo}
              onClick={() => {
                getActiveApi()?.redo();
                setPhoneMoreOpen(false);
              }}
              className="w-full h-[38px] px-3.5 flex items-center gap-3 text-left hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
            >
              <Redo2 className="w-[16px] h-[16px] text-[#5F5B52] dark:text-[#9E9A90] shrink-0" />
              <span className="font-medium">Redo</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setScalperOpen((v) => !v);
                setPhoneMoreOpen(false);
              }}
              className="w-full h-[38px] px-3.5 flex items-center gap-3 text-left hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
            >
              <Zap
                className={`w-[16px] h-[16px] shrink-0 ${
                  scalperOpen
                    ? 'text-[#947840] dark:text-[#C8AC70] fill-current'
                    : 'text-[#947840] dark:text-[#C8AC70]'
                }`}
              />
              <span className="flex-1 font-medium">Scalper</span>
              <span className="px-1.5 py-[1px] rounded border border-[#E2DDD2] dark:border-white/[0.14] text-[9.5px] font-mono font-bold text-[#7C776D] dark:text-[#9E9A90]">
                P
              </span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider leading-none ${
                  scalperOpen
                    ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                    : 'bg-[#EFECE4] dark:bg-white/[0.08] text-[#7C776D] dark:text-[#9E9A90]'
                }`}
              >
                {scalperOpen ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOneClick((v) => !v);
                setPhoneMoreOpen(false);
              }}
              className="w-full h-[38px] px-3.5 flex items-center gap-3 text-left hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
            >
              <Zap
                className={`w-[16px] h-[16px] shrink-0 ${
                  oneClick
                    ? 'text-[#089981] fill-current'
                    : 'text-[#5F5B52] dark:text-[#9E9A90]'
                }`}
              />
              <span className="flex-1 font-medium">1-Click Execution</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider leading-none ${
                  oneClick
                    ? 'bg-[#089981] text-white'
                    : 'bg-[#EFECE4] dark:bg-white/[0.08] text-[#7C776D] dark:text-[#9E9A90]'
                }`}
              >
                {oneClick ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setPhoneMoreOpen(false);
                handleTogglePriceType();
              }}
              className="w-full h-[38px] px-3.5 flex items-center gap-3 text-left hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
            >
              <Activity className="w-[16px] h-[16px] text-[#947840] dark:text-[#C8AC70] shrink-0" />
              <span className="flex-1 font-medium">Chart price basis</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase leading-none ${
                priceType === 'ask' ? 'bg-[#089981]/20 text-[#089981]' : 'bg-[#947840]/15 dark:bg-[#C8AC70]/20 text-[#745B2B] dark:text-[#D8BE86]'
              }`}>
                {priceType.toUpperCase()}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setPhoneMoreOpen(false);
                if (replayOpen) handleExitReplay();
                else void handleStartReplay();
              }}
              className="w-full h-[38px] px-3.5 flex items-center gap-3 text-left hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
            >
              <Rewind className="w-[16px] h-[16px] text-[#947840] dark:text-[#C8AC70] shrink-0" />
              <span className="font-medium">{replayOpen ? 'Exit Bar Replay' : 'Bar Replay'}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                getActiveApi()?.resetView();
                setPhoneMoreOpen(false);
              }}
              className="w-full h-[38px] px-3.5 flex items-center gap-3 text-left hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
            >
              <RotateCcw className="w-[16px] h-[16px] text-[#5F5B52] dark:text-[#9E9A90] shrink-0" />
              <span className="font-medium">Reset View</span>
            </button>

            <div className="my-1 border-t border-[#E2DDD2]/80 dark:border-white/[0.08]" />

            {/* Section 2: Pro Trading Tools */}
            {(
              [
                { id: 'dom' as const, label: 'DOM & Tape', icon: Layers, badge: 0 },
                { id: 'calc' as const, label: 'Risk Calculator', icon: Calculator, badge: 0 },
                { id: 'signals' as const, label: 'Signals & Calendar', icon: Gauge, badge: 0 },
                { id: 'alerts' as const, label: 'Price Alerts', icon: Bell, badge: activeAlertsCount },
              ] as const
            ).map((tool) => {
              const Icon = tool.icon;
              const isOpen = sideView === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setPhoneMoreOpen(false);
                    setPhoneTab('chart');
                    setSideView(tool.id);
                  }}
                  className={`w-full h-[38px] px-3.5 flex items-center gap-3 text-left hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors ${
                    isOpen ? 'text-[#947840] dark:text-[#D8BE86] font-semibold' : ''
                  }`}
                >
                  <Icon className="w-[16px] h-[16px] text-[#947840] dark:text-[#C8AC70] shrink-0" />
                  <span className="flex-1 font-medium">{tool.label}</span>
                  {tool.badge > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#947840]/15 dark:bg-[#C8AC70]/20 text-[#745B2B] dark:text-[#D8BE86] text-[10px] font-mono font-bold grid place-items-center tabular-nums">
                      {tool.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="my-1 border-t border-[#E2DDD2]/80 dark:border-white/[0.08]" />

            {/* Section 3: Chart Utilities */}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setPhoneMoreOpen(false);
                getActiveApi()?.openSettings();
              }}
              className="w-full h-[38px] px-3.5 flex items-center gap-3 text-left hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
            >
              <Settings className="w-[16px] h-[16px] text-[#5F5B52] dark:text-[#9E9A90] shrink-0" />
              <span className="font-medium">Chart settings</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setPhoneMoreOpen(false);
                void handleTakeScreenshot();
              }}
              className="w-full h-[38px] px-3.5 flex items-center gap-3 text-left hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
            >
              <Camera className="w-[16px] h-[16px] text-[#947840] dark:text-[#C8AC70] shrink-0" />
              <span className="font-medium">Snapshot</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setPhoneMoreOpen(false);
                void toggleFullscreen();
              }}
              className="w-full h-[38px] px-3.5 flex items-center gap-3 text-left hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
            >
              {isFullscreen ? (
                <Minimize2 className="w-[16px] h-[16px] text-[#5F5B52] dark:text-[#9E9A90] shrink-0" />
              ) : (
                <Maximize2 className="w-[16px] h-[16px] text-[#5F5B52] dark:text-[#9E9A90] shrink-0" />
              )}
              <span className="font-medium">{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                toggleTheme();
                setPhoneMoreOpen(false);
              }}
              className="w-full h-[38px] px-3.5 flex items-center gap-3 text-left hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-[16px] h-[16px] text-[#D8BE86] shrink-0" />
              ) : (
                <Moon className="w-[16px] h-[16px] text-[#947840] shrink-0" />
              )}
              <span className="font-medium">
                {resolvedTheme === 'dark' ? 'Light theme' : 'Dark theme'}
              </span>
            </button>

            <div className="my-1 border-t border-[#E2DDD2]/80 dark:border-white/[0.08]" />

            {/* Section 4: Active Account & Navigation (ZERO Admin links) */}
            {authRequired ? (
              <TerminalLink
                href={loginHref}
                onClick={() => setPhoneMoreOpen(false)}
                className="w-full h-[38px] px-3.5 flex items-center gap-3 text-[#947840] dark:text-[#D8BE86] font-bold hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
              >
                <Briefcase className="w-[16px] h-[16px] shrink-0" />
                <span>Sign in to Trade</span>
              </TerminalLink>
            ) : accounts.length === 0 ? (
              <TerminalLink
                href={urls.newAccount}
                onClick={() => setPhoneMoreOpen(false)}
                className="w-full h-[38px] px-3.5 flex items-center gap-3 text-[#947840] dark:text-[#D8BE86] font-bold hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
              >
                <Plus className="w-[16px] h-[16px] shrink-0" />
                <span>Open New Account</span>
              </TerminalLink>
            ) : (
              <div>
                <button
                  type="button"
                  role="menuitem"
                  aria-expanded={phoneAccountListOpen}
                  onClick={() => setPhoneAccountListOpen((v) => !v)}
                  className="w-full min-h-[44px] px-3.5 py-1.5 flex items-center gap-2.5 text-left hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
                >
                  <Briefcase className="w-[16px] h-[16px] text-[#947840] dark:text-[#C8AC70] shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-[12px] font-mono font-bold truncate tabular-nums">
                      #{selectedAccount?.number} ·{' '}
                      <span className="font-sans font-semibold text-[#5F5B52] dark:text-[#9E9A90]">
                        {selectedAccount ? ACCOUNT_TYPES[selectedAccount.type].name : 'Account'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      {selectedAccount && (
                        <span
                          className={`px-1 py-[1px] rounded text-[8.5px] font-bold uppercase leading-none ${
                            selectedAccount.mode === 'REAL'
                              ? 'bg-[#089981]/15 text-[#089981]'
                              : 'bg-[#947840]/[0.14] text-[#745B2B] dark:bg-[#C8AC70]/20 dark:text-[#D8BE86]'
                          }`}
                        >
                          {selectedAccount.mode}
                        </span>
                      )}
                      <span className="text-[11.5px] font-mono font-bold tabular-nums">
                        {selectedAccount
                          ? formatUsdCents(equityCents, { hide: hideBalance })
                          : '$0.00'}
                      </span>
                    </div>
                  </div>
                  {phoneAccountListOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#7C776D] dark:text-[#9E9A90] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#7C776D] dark:text-[#9E9A90] shrink-0" />
                  )}
                </button>

                {phoneAccountListOpen && (
                  <div className="mx-2 mb-1.5 p-1.5 rounded-xl bg-[#EFECE4]/70 dark:bg-[#0A0A0C]/70 border border-[#E2DDD2]/80 dark:border-white/[0.06] space-y-1">
                    <div className="flex items-center justify-between px-1.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#7C776D] dark:text-[#9E9A90]">
                      <span>Switch Account</span>
                      <button
                        type="button"
                        onClick={() => setHideBalance((h) => !h)}
                        className="inline-flex items-center gap-1 text-[#947840] dark:text-[#D8BE86] normal-case font-semibold"
                      >
                        {hideBalance ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        {hideBalance ? 'Show' : 'Hide'}
                      </button>
                    </div>
                    <div className="max-h-[156px] overflow-y-auto space-y-1">
                      {accounts.map((acc) => {
                        const active = acc.id === selectedAccountId;
                        const accEq = active
                          ? equityCents
                          : (acc.metrics?.equityCents ?? acc.balanceCents);
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => {
                              setSelectedAccountId(acc.id);
                              setPhoneAccountListOpen(false);
                              setPhoneMoreOpen(false);
                            }}
                            className={`w-full px-2 py-1.5 rounded-lg flex items-center justify-between text-left transition-colors ${
                              active
                                ? 'bg-[#947840]/12 dark:bg-[#C8AC70]/[0.16] ring-1 ring-[#947840]/30 dark:ring-[#C8AC70]/35'
                                : 'hover:bg-[#FCFBFA]/70 dark:hover:bg-white/[0.05]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`px-1 py-[1px] rounded text-[8.5px] font-bold uppercase leading-none ${
                                    acc.mode === 'REAL'
                                      ? 'bg-[#089981]/15 text-[#089981]'
                                      : 'bg-[#947840]/[0.14] text-[#745B2B] dark:bg-[#C8AC70]/20 dark:text-[#D8BE86]'
                                  }`}
                                >
                                  {acc.mode}
                                </span>
                                <span className="font-mono text-[11.5px] font-bold tabular-nums">
                                  #{acc.number}
                                </span>
                              </div>
                              <div className="text-[10px] text-[#7C776D] dark:text-[#9E9A90] truncate">
                                {ACCOUNT_TYPES[acc.type].name} · 1:{acc.leverage}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 font-mono text-[11px] font-bold tabular-nums shrink-0 ml-2">
                              <span>{formatUsdCents(accEq, { hide: hideBalance })}</span>
                              {active && (
                                <Check className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <TerminalLink
              href={urls.deposit}
              onClick={() => setPhoneMoreOpen(false)}
              className="w-full h-[38px] px-3.5 flex items-center gap-3 text-[#089981] font-semibold hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
            >
              <ArrowDownToLine className="w-[16px] h-[16px] shrink-0" />
              <span>Deposit funds</span>
            </TerminalLink>

            <TerminalLink
              href={dashboardUrl}
              onClick={() => setPhoneMoreOpen(false)}
              className="w-full h-[38px] px-3.5 flex items-center gap-3 hover:bg-[#EFECE4]/80 dark:hover:bg-white/[0.06] transition-colors"
            >
              <Home className="w-[16px] h-[16px] text-[#947840] dark:text-[#C8AC70] shrink-0" />
              <span className="font-medium">Dashboard</span>
            </TerminalLink>

            {!authRequired && (
              <button
                type="button"
                role="menuitem"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
                className="w-full h-[38px] px-3.5 flex items-center gap-3 text-left text-[#F23645] hover:bg-[#F23645]/10 disabled:opacity-50 transition-colors"
              >
                <LogOut className="w-[16px] h-[16px] shrink-0" />
                <span className="font-medium">{loggingOut ? 'Logging out…' : 'Log out'}</span>
              </button>
            )}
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
              openMenu.id === 'account' || openMenu.id === 'more' || openMenu.id === 'layout' || openMenu.id === 'save',
              openMenu.id === 'layout'
                ? 312
                : openMenu.id === 'account'
                  ? 292
                  : openMenu.id === 'templates' || openMenu.id === 'save'
                    ? 264
                    : 204
            )}
            className="fixed z-[1000] rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] shadow-[0_10px_30px_rgba(23,22,20,0.16)] dark:shadow-[0_14px_38px_rgba(0,0,0,0.65)] py-1.5 max-h-[calc(100dvh-60px)] overflow-y-auto text-[13px] text-[#171614] dark:text-[#F4F2EC]"
          >
            {openMenu.id === 'interval' &&
              INTERVAL_GROUPS.map((g) => (
                <div key={g.label}>
                  <div className="px-3 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#7C776D] dark:text-[#9E9A90]">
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
                        className={`w-full h-[32px] px-3 flex items-center justify-between text-left hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] ${
                          active
                            ? 'text-[#947840] dark:text-[#D8BE86] bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14] font-semibold'
                            : ''
                        }`}
                      >
                        <span>{it.name}</span>
                        <span className="font-mono text-[11px] tabular-nums text-[#7C776D] dark:text-[#9E9A90]">
                          {it.short}
                        </span>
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
                    className={`w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] ${
                      active
                        ? 'text-[#947840] dark:text-[#D8BE86] bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14] font-semibold'
                        : ''
                    }`}
                  >
                    <ChartTypeIcon typeId={ct.id} className="w-4 h-4 shrink-0" />
                    <span>{ct.label}</span>
                  </button>
                );
              })}

            {openMenu.id === 'templates' && (
              <IndicatorTemplatesPopover
                customTemplates={customTemplates}
                onSaveCurrent={(tplName) => {
                  const tpl = getActiveApi()?.createStudyTemplate();
                  if (!tpl) {
                    notifyUser('err', 'Chart not ready to save indicator template.');
                    return;
                  }
                  setCustomTemplates((prev) => [
                    { id: `tpl-${Date.now()}`, name: tplName, template: tpl, createdAt: Date.now() },
                    ...prev,
                  ]);
                  notifyUser('ok', `Saved template "${tplName}"`, 'ok', 'SYSTEM');
                }}
                onApplyCustom={(tpl) => {
                  getActiveApi()?.applyStudyTemplate(tpl.template);
                  notifyUser('ok', `Applied "${tpl.name}"`, 'ok', 'SYSTEM');
                }}
                onDeleteCustom={(id) => {
                  setCustomTemplates((prev) => prev.filter((t) => t.id !== id));
                }}
                onApplyPreset={(presetId) => {
                  const preset = BUILTIN_INDICATOR_PRESETS.find((p) => p.id === presetId);
                  if (!preset) return;
                  void getActiveApi()?.applyStudies(preset.studies);
                  notifyUser('ok', `Applied ${preset.name}`, 'ok', 'SYSTEM');
                }}
                onClose={closeMenu}
              />
            )}

            {openMenu.id === 'save' && (
              <SaveLayoutPopover
                activeLayoutName={activeLayoutName}
                autosave={autosaveLayout}
                savedLayouts={savedLayouts}
                onSaveNow={() => void handleSaveCurrentLayout()}
                onToggleAutosave={() => setAutosaveLayout((v) => !v)}
                onRename={(nextName) => {
                  setActiveLayoutName(nextName);
                  notifyUser('ok', `Renamed layout to "${nextName}"`, 'ok', 'SYSTEM');
                }}
                onMakeCopy={() => {
                  const copyName = `${activeLayoutName} (Copy)`;
                  setActiveLayoutName(copyName);
                  setSavedLayouts((prev) => [
                    {
                      id: `lay-${Date.now()}`,
                      name: copyName,
                      layoutId: layoutMode,
                      updatedAt: Date.now(),
                      panes: panes.map((p) => ({
                        symbol: p.symbol,
                        interval: p.interval,
                        chartType: p.chartType,
                      })),
                    },
                    ...prev,
                  ]);
                  notifyUser('ok', `Copied layout as "${copyName}"`, 'ok', 'SYSTEM');
                }}
                onNewLayout={() => {
                  setActiveLayoutName(`Layout ${savedLayouts.length + 1}`);
                  setLayoutMode('1');
                  setPanes(DEFAULT_PANES);
                  setActivePaneIndex(0);
                  notifyUser('ok', 'Created fresh chart layout', 'ok', 'SYSTEM');
                }}
                onLoadLayout={(lay) => void handleLoadSavedLayout(lay)}
                onDeleteLayout={(id) => setSavedLayouts((prev) => prev.filter((l) => l.id !== id))}
                onClose={closeMenu}
              />
            )}

            {openMenu.id === 'layout' && (
              <LayoutPickerPopover
                layoutId={layoutMode}
                sync={layoutSync}
                onSelectLayout={(id) => {
                  changeLayoutMode(id);
                  closeMenu();
                }}
                onToggleSync={toggleLayoutSync}
              />
            )}

            {openMenu.id === 'account' && (
              <div className="space-y-1">
                <div className="px-3 py-1.5 flex items-center justify-between border-b border-[#E2DDD2] dark:border-[#24242C]">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-bold truncate">
                      {[user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Trader'}
                    </div>
                    <div className="text-[11px] text-[#7C776D] dark:text-[#9E9A90] truncate">
                      {user?.email || ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHideBalance((h) => !h)}
                    title={hideBalance ? 'Show balances' : 'Hide balances'}
                    className="w-7 h-7 rounded-md grid place-items-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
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
                        className={`w-full px-2 py-2 rounded-lg flex items-center justify-between text-left hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] ${
                          active ? 'bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14]' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-1 py-0.5 rounded text-[9px] font-bold uppercase leading-none ${
                                acc.mode === 'REAL'
                                  ? 'bg-[#089981]/15 text-[#089981]'
                                  : 'bg-[#947840]/[0.12] text-[#745B2B] dark:bg-[#C8AC70]/20 dark:text-[#D8BE86]'
                              }`}
                            >
                              {acc.mode}
                            </span>
                            <span className="font-mono text-[12px] font-bold tabular-nums">#{acc.number}</span>
                          </div>
                          <div className="text-[10px] font-mono text-[#7C776D] dark:text-[#9E9A90]">
                            {ACCOUNT_TYPES[acc.type].name} · 1:{acc.leverage}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 ml-2 font-mono text-[12px] font-bold tabular-nums">
                          <span>{formatUsdCents(accEquity, { hide: hideBalance })}</span>
                          {active && <Check className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-1.5 mt-1 border-t border-[#E2DDD2] dark:border-[#24242C] px-2 space-y-1">
                  <div className="grid grid-cols-2 gap-1.5">
                    <TerminalLink
                      href={urls.deposit}
                      onClick={closeMenu}
                      className="h-[32px] rounded-md bg-[#089981] hover:bg-[#067A66] text-white text-[11.5px] font-bold flex items-center justify-center gap-1 transition-colors"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      Deposit Funds
                    </TerminalLink>
                    <TerminalLink
                      href={urls.newAccount}
                      onClick={closeMenu}
                      className="h-[32px] rounded-md bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14] border border-[#947840]/25 dark:border-[#C8AC70]/30 hover:bg-[#947840] hover:text-[#FCFBFA] dark:hover:bg-[#C8AC70] dark:hover:text-[#0B0B0E] text-[#745B2B] dark:text-[#D8BE86] text-[11.5px] font-bold flex items-center justify-center gap-1 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Open New
                    </TerminalLink>
                  </div>
                  <TerminalLink
                    href={dashboardUrl}
                    onClick={closeMenu}
                    className="w-full h-[30px] px-2 rounded-md hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] flex items-center gap-2 text-[12px] font-medium"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" />
                    Dashboard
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
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
                >
                  <Zap className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                  <span className="flex-1">Scalper</span>
                  <span className="text-[10.5px] font-mono text-[#7C776D]">P</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    getActiveApi()?.undo();
                    closeMenu();
                  }}
                  disabled={!undoRedoState.enableUndo}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] disabled:opacity-40"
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
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] disabled:opacity-40"
                >
                  <Redo2 className="w-4 h-4" />
                  <span>Redo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    getActiveApi()?.resetView();
                    closeMenu();
                  }}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset view</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    getActiveApi()?.openSettings();
                    closeMenu();
                  }}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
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
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
                >
                  <Camera className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                  <span>Take snapshot</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void toggleFullscreen();
                    closeMenu();
                  }}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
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
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
                >
                  {soundEnabled ? <Volume2 className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" /> : <VolumeX className="w-4 h-4" />}
                  <span>{soundEnabled ? 'Mute chimes' : 'Enable chimes'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleTheme();
                    closeMenu();
                  }}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-left hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
                >
                  {resolvedTheme === 'dark' ? (
                    <Sun className="w-4 h-4 text-[#D8BE86]" />
                  ) : (
                    <Moon className="w-4 h-4 text-[#947840]" />
                  )}
                  <span>{resolvedTheme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
                </button>
                <div className="my-1 border-t border-[#E2DDD2] dark:border-[#24242C]" />
                <TerminalLink
                  href={urls.deposit}
                  onClick={closeMenu}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 text-[#089981] font-semibold hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
                >
                  <Wallet className="w-4 h-4" />
                  <span>Deposit Funds</span>
                </TerminalLink>
                <TerminalLink
                  href={dashboardUrl}
                  onClick={closeMenu}
                  className="w-full h-[32px] px-3 flex items-center gap-2.5 hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
                >
                  <LayoutDashboard className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                  <span>Dashboard</span>
                </TerminalLink>
              </div>
            )}
          </div>
        </>
      )}

      {/* ===== BAR REPLAY FLOATING CONTROLLER (CL v34.0.0) ===== */}
      <BarReplayControls
        open={replayOpen}
        active={replayActive}
        playing={replayPlaying}
        speedMs={replaySpeedMs}
        selecting={replaySelecting}
        onSelectBar={() => void handleStartReplay()}
        onTogglePlay={() => {
          if (replayPlaying) getActiveApi()?.pauseReplay();
          else getActiveApi()?.playReplay();
        }}
        onStep={() => void getActiveApi()?.stepReplay()}
        onSpeedChange={(ms) => {
          setReplaySpeedMs(ms);
          getActiveApi()?.setReplaySpeed(ms);
        }}
        onClose={handleExitReplay}
      />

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
        estMarginCents={estMarginCents}
        estPipValueUsd={estPipValueUsd}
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

      {/* ===== TOAST NOTIFICATION ===== */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-[calc(48px+env(safe-area-inset-top,0px))] left-2 right-2 md:left-auto md:right-[56px] z-[2000] md:max-w-[340px] rounded-lg bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] border-l-[3px] shadow-xl px-3 py-2.5 flex items-center gap-2 text-[12.5px] font-medium ${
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
            className="text-[#7C776D] hover:text-[#171614] dark:hover:text-[#F4F2EC]"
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
            <Search className="w-4 h-4 text-[#7C776D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={modalSearchQuery}
              onChange={(e) => setModalSearchQuery(e.target.value)}
              placeholder="Search XAUUSD, BTCUSD, EURUSD, US500..."
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#CFC8B8] dark:border-[#2E2E38] text-sm outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {(['ALL', 'FAVORITES', 'FOREX', 'METALS', 'CRYPTO', 'INDICES', 'STOCKS', 'ENERGIES'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setModalSearchCat(cat)}
                  className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold uppercase tracking-wider shrink-0 transition-colors ${
                    modalSearchCat === cat
                      ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                      : 'bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#9E9A90]'
                  }`}
                >
                  {cat === 'FAVORITES' ? 'Fav' : cat}
                </button>
              )
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-[#E2DDD2] dark:divide-[#24242C]">
            {modalFilteredQuotes.map((q) => {
              const up = q.changePct >= 0;
              return (
                <button
                  key={q.symbol}
                  type="button"
                  onClick={() => selectSymbolForPane(q.symbol, symbolPickerPaneIdx ?? activePaneIndex)}
                  className={`w-full px-2.5 py-2.5 flex items-center justify-between text-left transition-colors ${
                    q.symbol === activeSymbol
                      ? 'bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14]'
                      : 'hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <InstrumentIcon symbol={q.symbol} category={q.category} size="md" />
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold flex items-center gap-1.5">
                        <span>{q.symbol}</span>
                        <span className="text-[10px] font-medium text-[#7C776D] dark:text-[#9E9A90]">{q.category}</span>
                      </div>
                      <div className="text-[11px] text-[#5F5B52] dark:text-[#9E9A90] truncate">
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
              className="w-full h-10 px-3 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#CFC8B8] dark:border-[#2E2E38] text-sm font-mono tabular-nums outline-none focus:border-[#089981]"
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
              className="w-full h-10 px-3 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#CFC8B8] dark:border-[#2E2E38] text-sm font-mono tabular-nums outline-none focus:border-[#F23645]"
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
            <label className="block text-xs font-semibold text-[#947840] dark:text-[#D8BE86] mb-1">
              Trigger Price
            </label>
            <input
              type="number"
              step="any"
              required
              value={editPendingPrice}
              onChange={(e) => setEditPendingPrice(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#CFC8B8] dark:border-[#2E2E38] text-sm font-mono tabular-nums outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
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
              className="w-full h-10 px-3 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#CFC8B8] dark:border-[#2E2E38] text-sm font-mono tabular-nums outline-none focus:border-[#089981]"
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
              className="w-full h-10 px-3 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#CFC8B8] dark:border-[#2E2E38] text-sm font-mono tabular-nums outline-none focus:border-[#F23645]"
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
        <div className="fixed inset-0 h-[100dvh] w-full bg-[#F3F1EC] dark:bg-[#0A0A0C] flex items-center justify-center">
          <GoltreeLoader size="lg" showCrest label="Loading Goltree Terminal…" />
        </div>
      }
    >
      <WebTradingInner />
    </Suspense>
  );
}
