'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertCircle,
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  CalendarDays,
  CandlestickChart,
  Check,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  Filter,
  Globe,
  History,
  LayoutGrid,
  List,
  Mail,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatPrice } from '@/lib/money';
import { getAppUrls } from '@/lib/urls';
import { InstrumentIcon } from '@/components/InstrumentIcon';
import { Button } from '@/components/ui/AppleUI';
import {
  DashboardCharts,
  type AssetExposureItem,
  type DailyCalendarDay,
  type DashboardKpis,
  type EquityCurvePoint,
} from './_components/DashboardCharts';
import {
  AccountSettingsDrawer,
  AccountTimelineModal,
  DailyResultsModal,
  ModifySlTpModal,
  type AccountDailyResultItem,
  type AccountTimelineItem,
  type LiveOpenPositionItem,
} from './_components/AccountDetailModals';

interface PositionView {
  id: string;
  ticket: number;
  symbol: string;
  side: 'BUY' | 'SELL';
  volume: number;
  openPrice: number;
  currentPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  profitCents: number;
  digits: number;
}

interface AccountRow {
  id: string;
  number: number;
  nickname?: string | null;
  mode: 'REAL' | 'DEMO';
  type: string;
  currency?: string;
  leverage: number;
  status: string;
  metrics: {
    balanceCents: number;
    equityCents: number;
    floatingCents: number;
    usedMarginCents: number;
    freeMarginCents: number;
    marginLevel: number | null;
    positions: PositionView[];
  };
}

interface QuoteRow {
  symbol: string;
  name: string;
  category: string;
  bid: number;
  ask: number;
  digits: number;
  changePct: number;
}

interface AccountStatEntry {
  accountId: string;
  number: number;
  balanceCents: number;
  equityCents: number;
  marginCents: number;
  freeMarginCents: number;
  marginLevel: number | null;
  floatingPnlCents: number;
  realizedPnlCents: number;
  todayPnlCents: number;
  openCount: number;
  closedCount: number;
  dailyResults: AccountDailyResultItem[];
  timeline: AccountTimelineItem[];
}

interface SentimentEntry {
  symbol: string;
  longPct: number;
  shortPct: number;
}

interface DashboardAnalyticsPayload {
  kpis: DashboardKpis;
  equityCurve: EquityCurvePoint[];
  dailyCalendar: DailyCalendarDay[];
  assetExposure: AssetExposureItem[];
  liveOpenPositions: LiveOpenPositionItem[];
  accountStats: AccountStatEntry[];
  marketSentiment: SentimentEntry[];
}

interface AuthMePayload {
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    kycStatus: string;
    emailVerified?: boolean;
    totpEnabled?: boolean;
  } | null;
  wallet?: {
    balanceCents: number;
    currency: string;
  };
}

interface CalendarEvent {
  title: string;
  country: string;
  date: string;
  impact: string;
  forecast: string;
  previous: string;
}

const EMPTY_KPIS: DashboardKpis = {
  totalBalanceCents: 0,
  totalEquityCents: 0,
  totalFloatingPnlCents: 0,
  totalRealizedCents: 0,
  todayPnlCents: 0,
  winRate: 0,
  profitFactor: 0,
  avgWinCents: 0,
  avgLossCents: 0,
  expectancyCents: 0,
  bestTradeCents: 0,
  worstTradeCents: 0,
  totalTrades: 0,
  wins: 0,
  losses: 0,
  totalClosedLots: 0,
  totalOpenVolumeLots: 0,
  avgHoldMinutes: 0,
  maxDrawdownPct: 0,
  openPositionsCount: 0,
};

const SURFACE =
  'bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] rounded-2xl shadow-[0_1px_2px_rgba(23,22,20,0.05)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.35)]';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#947840]/50';

function TerminalLink({
  href,
  className,
  children,
  title,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
  title?: string;
}) {
  if (/^https?:\/\//i.test(href)) {
    return (
      <a href={href} className={className} title={title}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} title={title}>
      {children}
    </Link>
  );
}

function computeMarketSessions(now: Date) {
  const day = now.getUTCDay();
  const hour = now.getUTCHours();
  const isForexWeekend = day === 6 || (day === 5 && hour >= 22) || (day === 0 && hour < 22);

  const sydneyOpen = !isForexWeekend && (hour >= 22 || hour < 7);
  const tokyoOpen = !isForexWeekend && hour >= 0 && hour < 9;
  const londonOpen = !isForexWeekend && hour >= 8 && hour < 17;
  const nyOpen = !isForexWeekend && hour >= 13 && hour < 22;

  let overlapLabel = 'Standard Session Liquidity';
  let isPeak = false;
  if (isForexWeekend) {
    overlapLabel = 'FX Markets Closed Â· 24/7 Crypto Liquidity Live';
  } else if (londonOpen && nyOpen) {
    overlapLabel = 'Londonâ€“New York Peak Liquidity Overlap';
    isPeak = true;
  } else if (tokyoOpen && londonOpen) {
    overlapLabel = 'Tokyoâ€“London Session Overlap';
    isPeak = true;
  } else if (sydneyOpen && tokyoOpen) {
    overlapLabel = 'Sydneyâ€“Tokyo Asia-Pacific Overlap';
  } else if (nyOpen) {
    overlapLabel = 'New York Session Active';
  } else if (londonOpen) {
    overlapLabel = 'London Session Active';
  } else if (sydneyOpen) {
    overlapLabel = 'Sydney Session Open';
  }

  return {
    sessions: [
      { id: 'sydney', name: 'Sydney', hours: '22:00â€“07:00', open: sydneyOpen },
      { id: 'tokyo', name: 'Tokyo', hours: '00:00â€“09:00', open: tokyoOpen },
      { id: 'london', name: 'London', hours: '08:00â€“17:00', open: londonOpen },
      { id: 'newyork', name: 'New York', hours: '13:00â€“22:00', open: nyOpen },
    ],
    overlapLabel,
    isPeak,
  };
}

function getGreeting(now: Date): string {
  const h = now.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

function formatQuotePrice(price: number, digits?: number): string {
  const d =
    typeof digits === 'number' && Number.isFinite(digits) ? Math.min(Math.max(digits, 2), 5) : 2;
  return (Number.isFinite(price) ? price : 0).toLocaleString('en-US', {
    minimumFractionDigits: Math.min(d, 2),
    maximumFractionDigits: d,
  });
}

function computeSpreadPoints(q: QuoteRow): string {
  const diff = Math.max(0, q.ask - q.bid);
  const mult = Math.pow(10, Math.min(Math.max(q.digits || 2, 0), 5));
  const pts = diff * mult;
  if (!Number.isFinite(pts)) return '0.0';
  return pts >= 100 ? pts.toFixed(0) : pts.toFixed(1);
}

function fallbackSentiment(q: QuoteRow): { longPct: number; shortPct: number } {
  const hash = q.symbol.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const bias = Math.max(22, Math.min(82, Math.round(50 + (q.changePct || 0) * 9 + ((hash % 17) - 8))));
  return { longPct: bias, shortPct: 100 - bias };
}

function formatCalendarTime(iso: string): { day: string; time: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { day: 'â€”', time: 'â€”' };
  return {
    day: new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(d),
    time: new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }).format(d),
  };
}

export default function AccountsDashboardPage() {
  const [urls, setUrls] = useState(() => getAppUrls(''));
  const [now, setNow] = useState<Date | null>(null);

  // User & Wallet
  const [firstName, setFirstName] = useState<string>('Trader');
  const [kycStatus, setKycStatus] = useState<string>('NONE');
  const [emailVerified, setEmailVerified] = useState<boolean>(true);
  const [totpEnabled, setTotpEnabled] = useState<boolean>(false);
  const [profileLoaded, setProfileLoaded] = useState<boolean>(false);
  const [profileStripDismissed, setProfileStripDismissed] = useState<boolean>(false);
  const [walletCents, setWalletCents] = useState<number>(0);

  // Core Data
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [analytics, setAnalytics] = useState<DashboardAnalyticsPayload | null>(null);
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sseLive, setSseLive] = useState(false);

  // UI Controls
  const [hideBalance, setHideBalance] = useState(false);
  const [scopeAccountId, setScopeAccountId] = useState<string>('ALL');
  const [accountTab, setAccountTab] = useState<'ALL' | 'REAL' | 'DEMO' | 'ARCHIVED'>('ALL');
  const [accountSearch, setAccountSearch] = useState('');
  const [accountView, setAccountView] = useState<'cards' | 'table'>('cards');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Markets Pulse Controls
  const [marketTab, setMarketTab] = useState<'watchlist' | 'gainers' | 'losers' | 'calendar'>('watchlist');
  const [watchlistCat, setWatchlistCat] = useState<string>('Popular');
  const [calendarImpact, setCalendarImpact] = useState<'ALL' | 'High' | 'Medium'>('ALL');

  // Modals & Drawer State
  const [dailyModalAccountId, setDailyModalAccountId] = useState<string | null>(null);
  const [timelineModalAccountId, setTimelineModalAccountId] = useState<string | null>(null);
  const [settingsAccountId, setSettingsAccountId] = useState<string | null>(null);
  const [modifyPos, setModifyPos] = useState<LiveOpenPositionItem | null>(null);

  // Actions Feedback
  const [closingPosId, setClosingPosId] = useState<string | null>(null);
  const [resettingDemoId, setResettingDemoId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const scopeRef = useRef(scopeAccountId);
  scopeRef.current = scopeAccountId;

  useEffect(() => {
    setUrls(getAppUrls());
    setNow(new Date());
    try {
      if (sessionStorage.getItem('goltree_hide_profile_strip') === '1') {
        setProfileStripDismissed(true);
      }
    } catch {
      /* ignore storage errors */
    }
    const clock = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(clock);
  }, []);

  const loadCore = useCallback(async (overrideScope?: string) => {
    const scope = overrideScope ?? scopeRef.current;
    const analyticsUrl =
      scope && scope !== 'ALL'
        ? `/api/pa/dashboard-analytics?accountId=${encodeURIComponent(scope)}`
        : '/api/pa/dashboard-analytics';

    try {
      const [accRes, anaRes] = await Promise.all([
        apiFetch<{ accounts: AccountRow[] }>('/api/accounts'),
        apiFetch<DashboardAnalyticsPayload>(analyticsUrl),
      ]);
      setAccounts(accRes.accounts || []);
      setAnalytics(anaRes);
    } catch {
      /* tolerate transient polling failure */
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load + 2s live polling for accounts & analytics
  useEffect(() => {
    void loadCore();
    apiFetch<AuthMePayload>('/api/auth/me')
      .then((res) => {
        if (res.user) {
          if (res.user.firstName) setFirstName(res.user.firstName);
          if (res.user.kycStatus) setKycStatus(res.user.kycStatus);
          setEmailVerified(Boolean(res.user.emailVerified));
          setTotpEnabled(Boolean(res.user.totpEnabled));
          setProfileLoaded(true);
        }
        if (typeof res.wallet?.balanceCents === 'number') setWalletCents(res.wallet.balanceCents);
      })
      .catch(() => {});

    apiFetch<{ quotes: QuoteRow[] }>('/api/market/quotes?accountType=STANDARD')
      .then((res) => {
        if (res.quotes?.length) setQuotes(res.quotes);
      })
      .catch(() => {});

    const poll = setInterval(() => {
      void loadCore();
    }, 2000);
    return () => clearInterval(poll);
  }, [loadCore]);

  // Re-fetch immediately when scope changes
  useEffect(() => {
    void loadCore(scopeAccountId);
  }, [scopeAccountId, loadCore]);

  // Live SSE Quotes Stream (1s ticks) with fallback
  useEffect(() => {
    let es: EventSource | null = null;
    let fallbackTimer: ReturnType<typeof setInterval> | null = null;
    try {
      es = new EventSource('/api/market/stream?accountType=STANDARD');
      es.onopen = () => setSseLive(true);
      es.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data) as { quotes?: QuoteRow[] };
          if (parsed.quotes?.length) {
            setQuotes(parsed.quotes);
            setSseLive(true);
          }
        } catch {
          /* ignore malformed frame */
        }
      };
      es.onerror = () => {
        setSseLive(false);
        es?.close();
        if (!fallbackTimer) {
          fallbackTimer = setInterval(() => {
            apiFetch<{ quotes: QuoteRow[] }>('/api/market/quotes?accountType=STANDARD')
              .then((r) => {
                if (r.quotes?.length) setQuotes(r.quotes);
              })
              .catch(() => {});
          }, 3000);
        }
      };
    } catch {
      fallbackTimer = setInterval(() => {
        apiFetch<{ quotes: QuoteRow[] }>('/api/market/quotes?accountType=STANDARD')
          .then((r) => {
            if (r.quotes?.length) setQuotes(r.quotes);
          })
          .catch(() => {});
      }, 3000);
    }
    return () => {
      es?.close();
      if (fallbackTimer) clearInterval(fallbackTimer);
    };
  }, []);

  // Load Economic Calendar when tab selected
  useEffect(() => {
    if (marketTab !== 'calendar' || calendarEvents.length > 0) return;
    setCalendarLoading(true);
    apiFetch<{ events: CalendarEvent[] }>('/api/market/calendar')
      .then((res) => setCalendarEvents(res.events || []))
      .catch(() => {})
      .finally(() => setCalendarLoading(false));
  }, [marketTab, calendarEvents.length]);

  // Auto-dismiss notifications
  useEffect(() => {
    if (!actionNotice) return;
    const t = setTimeout(() => setActionNotice(null), 4500);
    return () => clearTimeout(t);
  }, [actionNotice]);

  // Derived maps & live calculations
  const quoteMap = useMemo(() => {
    const m = new Map<string, QuoteRow>();
    for (const q of quotes) m.set(q.symbol, q);
    return m;
  }, [quotes]);

  const statMap = useMemo(() => {
    const m = new Map<string, AccountStatEntry>();
    for (const s of analytics?.accountStats || []) m.set(s.accountId, s);
    return m;
  }, [analytics]);

  const sentimentMap = useMemo(() => {
    const m = new Map<string, SentimentEntry>();
    for (const s of analytics?.marketSentiment || []) m.set(s.symbol, s);
    return m;
  }, [analytics]);

  const sessionInfo = useMemo(
    () => (now ? computeMarketSessions(now) : computeMarketSessions(new Date(Date.UTC(2026, 0, 5, 14, 0, 0)))),
    [now]
  );
  const utcClock = useMemo(() => {
    return now ? now.toISOString().slice(11, 19) : '--:--:--';
  }, [now]);
  const utcDateStr = useMemo(() => {
    if (!now) return '';
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(now);
  }, [now]);

  // Account counts & Real vs Demo split
  const accountSummary = useMemo(() => {
    const activeAccounts = accounts.filter((a) => a.status === 'ACTIVE');
    const archivedAccounts = accounts.filter((a) => a.status === 'ARCHIVED');
    const realAccounts = activeAccounts.filter((a) => a.mode === 'REAL');
    const demoAccounts = activeAccounts.filter((a) => a.mode === 'DEMO');

    const scoped =
      scopeAccountId !== 'ALL'
        ? accounts.filter((a) => a.id === scopeAccountId)
        : activeAccounts.length > 0
        ? activeAccounts
        : accounts;

    const realBalanceCents = realAccounts.reduce((s, a) => s + (a.metrics?.balanceCents ?? 0), 0);
    const demoBalanceCents = demoAccounts.reduce((s, a) => s + (a.metrics?.balanceCents ?? 0), 0);
    const totalBalanceCents = scoped.reduce((s, a) => s + (a.metrics?.balanceCents ?? 0), 0);
    const totalEquityCents = scoped.reduce((s, a) => s + (a.metrics?.equityCents ?? 0), 0);
    const totalFloatingCents = scoped.reduce((s, a) => s + (a.metrics?.floatingCents ?? 0), 0);
    const totalUsedMarginCents = scoped.reduce((s, a) => s + (a.metrics?.usedMarginCents ?? 0), 0);
    const totalFreeMarginCents = scoped.reduce((s, a) => s + (a.metrics?.freeMarginCents ?? 0), 0);
    const aggregateMarginLevel =
      totalUsedMarginCents > 0 ? (totalEquityCents / totalUsedMarginCents) * 100 : null;

    return {
      activeCount: activeAccounts.length,
      archivedCount: archivedAccounts.length,
      realCount: realAccounts.length,
      demoCount: demoAccounts.length,
      realBalanceCents,
      demoBalanceCents,
      totalBalanceCents,
      totalEquityCents,
      totalFloatingCents,
      totalUsedMarginCents,
      totalFreeMarginCents,
      aggregateMarginLevel,
    };
  }, [accounts, scopeAccountId]);

  const kpis = analytics?.kpis ?? EMPTY_KPIS;
  const liveBalanceCents =
    accounts.length > 0 ? accountSummary.totalBalanceCents : kpis.totalBalanceCents;
  const liveEquityCents =
    accounts.length > 0 ? accountSummary.totalEquityCents : kpis.totalEquityCents;
  const liveFloatingCents =
    accounts.length > 0 ? accountSummary.totalFloatingCents : kpis.totalFloatingPnlCents;

  // Live Open Positions enhanced with 1s SSE mark price
  const livePositions = useMemo(() => {
    const raw = analytics?.liveOpenPositions || [];
    return raw.map((pos) => {
      const q = quoteMap.get(pos.symbol);
      const liveMark = q ? (pos.side === 'BUY' ? q.bid : q.ask) : pos.currentPrice;
      return {
        ...pos,
        currentPrice: liveMark,
      };
    });
  }, [analytics, quoteMap]);

  // Filtered Multi-Account Grid
  const filteredAccounts = useMemo(() => {
    const query = accountSearch.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (accountTab === 'ARCHIVED') {
        if (acc.status !== 'ARCHIVED') return false;
      } else {
        if (acc.status === 'ARCHIVED') return false;
        if (accountTab === 'REAL' && acc.mode !== 'REAL') return false;
        if (accountTab === 'DEMO' && acc.mode !== 'DEMO') return false;
      }
      if (query) {
        const numMatch = String(acc.number).includes(query);
        const nickMatch = (acc.nickname || '').toLowerCase().includes(query);
        const typeMatch = acc.type.toLowerCase().includes(query);
        return numMatch || nickMatch || typeMatch;
      }
      return true;
    });
  }, [accounts, accountTab, accountSearch]);

  // Preferred account for Watchlist/Market "Trade" CTA
  const preferredAccountId = useMemo(() => {
    if (scopeAccountId !== 'ALL') return scopeAccountId;
    const real = accounts.find((a) => a.status === 'ACTIVE' && a.mode === 'REAL');
    const active = accounts.find((a) => a.status === 'ACTIVE');
    return real?.id ?? active?.id ?? accounts[0]?.id;
  }, [accounts, scopeAccountId]);

  // Market Pulse rows
  const marketRows = useMemo(() => {
    if (marketTab === 'gainers') {
      return [...quotes].sort((a, b) => (b.changePct ?? 0) - (a.changePct ?? 0)).slice(0, 8);
    }
    if (marketTab === 'losers') {
      return [...quotes].sort((a, b) => (a.changePct ?? 0) - (b.changePct ?? 0)).slice(0, 8);
    }
    if (watchlistCat === 'Popular') {
      const preferred = ['XAUUSD', 'EURUSD', 'BTCUSD', 'GBPUSD', 'US500', 'USDJPY', 'ETHUSD', 'USOIL'];
      const picked = preferred
        .map((sym) => quotes.find((q) => q.symbol === sym))
        .filter((q): q is QuoteRow => Boolean(q));
      return picked.length >= 6 ? picked : quotes.slice(0, 8);
    }
    return quotes.filter((q) => q.category === watchlistCat.toUpperCase()).slice(0, 8);
  }, [quotes, marketTab, watchlistCat]);

  // Market Mood / Breadth across all live quotes
  const marketBreadth = useMemo(() => {
    let rising = 0;
    let falling = 0;
    let sumPct = 0;
    for (const q of quotes) {
      const chg = Number.isFinite(q.changePct) ? q.changePct : 0;
      if (chg > 0) rising += 1;
      else if (chg < 0) falling += 1;
      sumPct += chg;
    }
    const total = quotes.length;
    const directional = rising + falling;
    const flat = Math.max(0, total - directional);
    const risingPct = directional > 0 ? Math.round((rising / directional) * 100) : 50;
    const fallingPct = directional > 0 ? 100 - risingPct : 50;
    const avgMovePct = total > 0 ? sumPct / total : 0;
    const moodLabel =
      total === 0
        ? 'Syncing'
        : rising > falling
        ? 'Bullish Breadth'
        : falling > rising
        ? 'Bearish Breadth'
        : 'Balanced Breadth';
    return { rising, falling, flat, total, risingPct, fallingPct, avgMovePct, moodLabel };
  }, [quotes]);

  const filteredCalendar = useMemo(() => {
    return calendarEvents
      .filter((ev) => {
        if (calendarImpact === 'ALL') return true;
        return ev.impact?.toLowerCase() === calendarImpact.toLowerCase();
      })
      .slice(0, 14);
  }, [calendarEvents, calendarImpact]);

  // Handlers
  const handleCopyAccount = async (accId: string, num: number) => {
    try {
      await navigator.clipboard.writeText(String(num));
      setCopiedId(accId);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      /* ignore clipboard denial */
    }
  };

  const handleClosePosition = async (posId: string, symbol: string) => {
    setClosingPosId(posId);
    setActionError(null);
    try {
      await apiFetch(`/api/trading/positions/${posId}`, { method: 'DELETE' });
      await loadCore();
      setActionNotice(`Closed ${symbol} position at market price.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to close position.');
    } finally {
      setClosingPosId(null);
    }
  };

  const handleResetDemo = async (accId: string, accNumber: number) => {
    setResettingDemoId(accId);
    setActionError(null);
    try {
      await apiFetch(`/api/accounts/${accId}`, {
        method: 'PATCH',
        body: JSON.stringify({ topUpDemoUsd: 10000 }),
      });
      await loadCore();
      setActionNotice(`Topped up Demo #${accNumber} with $10,000 virtual funds.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to reset demo account.');
    } finally {
      setResettingDemoId(null);
    }
  };

  // Modal targets
  const dailyModalAcc = accounts.find((a) => a.id === dailyModalAccountId) || null;
  const dailyModalStats = dailyModalAccountId ? statMap.get(dailyModalAccountId) : null;

  const timelineModalAcc = accounts.find((a) => a.id === timelineModalAccountId) || null;
  const timelineModalStats = timelineModalAccountId ? statMap.get(timelineModalAccountId) : null;

  const settingsModalAcc = accounts.find((a) => a.id === settingsAccountId) || null;

  const landingBase = urls.isMultiSubdomain ? 'https://goltree.com' : '';
  const downloadUrl = `${landingBase}/download`;
  const statusUrl = `${landingBase}/status`;

  const showProfileStrip =
    profileLoaded && !profileStripDismissed && (!emailVerified || kycStatus !== 'APPROVED');
  const kycApproved = kycStatus === 'APPROVED';
  const profileCompletedCount = (emailVerified ? 1 : 0) + (kycApproved ? 1 : 0);
  const profileProgressPct = Math.round((profileCompletedCount / 2) * 100);

  const dismissProfileStrip = () => {
    setProfileStripDismissed(true);
    try {
      sessionStorage.setItem('goltree_hide_profile_strip', '1');
    } catch {
      /* ignore storage errors */
    }
  };

  // KPI ratios
  const equityBalanceRatio =
    liveBalanceCents > 0 ? Math.min(140, Math.max(0, (liveEquityCents / liveBalanceCents) * 100)) : 100;
  const floatingPctOfBal =
    liveBalanceCents > 0 ? (liveFloatingCents / liveBalanceCents) * 100 : 0;
  const marginHealthTone =
    accountSummary.aggregateMarginLevel === null
      ? 'text-[#067663] dark:text-[#10B981]'
      : accountSummary.aggregateMarginLevel >= 300
      ? 'text-[#067663] dark:text-[#10B981]'
      : accountSummary.aggregateMarginLevel >= 120
      ? 'text-[#745B2B] dark:text-[#D8BE86]'
      : 'text-[#BE123C] dark:text-[#FB7185]';

  return (
    <div className="w-full max-w-[1440px] mx-auto space-y-6 overflow-x-clip">
      {/* =====================================================================
          1. PERSONALIZED EXECUTIVE HERO & LIVE GLOBAL MARKET SESSIONS STRIP
         ===================================================================== */}
      <section className={`${SURFACE} overflow-hidden`}>
        <div className="p-4 sm:p-6 space-y-4">
          {/* Top Row: Greeting + Clock + Action Pills */}
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider bg-[#947840]/10 dark:bg-[#C8AC70]/15 text-[#745B2B] dark:text-[#D8BE86] border border-[#947840]/20">
                  <Sparkles className="w-3 h-3" />
                  <span>Goltree Trader Cockpit</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#F3F1EC] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#CFC8B8] border border-[#E2DDD2] dark:border-white/[0.075] font-mono tabular-nums">
                  <Clock className="w-3 h-3 text-[#947840] dark:text-[#D8BE86]" />
                  <span>{utcClock} UTC</span>
                  <span className="hidden sm:inline text-[#6F6B61]">
                    Â· {utcDateStr}
                  </span>
                </span>
                {kycStatus === 'APPROVED' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#089981]/12 text-[#067663] dark:text-[#10B981] border border-[#089981]/25">
                    <ShieldCheck className="w-3 h-3" />
                    <span>Verified</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-display text-xl sm:text-2xl lg:text-[26px] font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
                  {now ? getGreeting(now) : 'Welcome back'}, {firstName}
                </h1>
                <button
                  type="button"
                  onClick={() => setHideBalance((h) => !h)}
                  title={hideBalance ? 'Show balances' : 'Mask balances'}
                  aria-label={hideBalance ? 'Show balances' : 'Mask balances'}
                  className={`h-8 w-8 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC] hover:border-[#947840]/45 inline-flex items-center justify-center transition-colors cursor-pointer ${FOCUS_RING}`}
                >
                  {hideBalance ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Quick Executive Action Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <TerminalLink
                href={urls.terminal}
                className={`min-h-[40px] px-4 rounded-xl goltree-gold-btn inline-flex items-center justify-center gap-1.5 text-xs font-semibold shadow-[0_1px_2px_rgba(200,172,112,0.25)] transition-all active:scale-[0.985] ${FOCUS_RING}`}
              >
                <CandlestickChart className="w-3.5 h-3.5" />
                <span>Open Terminal</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </TerminalLink>

              <Link
                href="/pa/payments/deposit"
                className={`min-h-[40px] px-3.5 rounded-xl bg-[#089981]/12 hover:bg-[#089981]/20 text-[#067663] dark:text-[#10B981] border border-[#089981]/25 inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-all active:scale-[0.985] ${FOCUS_RING}`}
              >
                <ArrowDownCircle className="w-3.5 h-3.5" />
                <span>Deposit</span>
              </Link>

              <Link
                href="/pa/payments/withdrawal"
                className={`min-h-[40px] px-3.5 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] hover:bg-[#E6E1D5] dark:hover:bg-[#22222A] text-[#171614] dark:text-[#F4F2EC] border border-[#E2DDD2] dark:border-white/[0.075] inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-all active:scale-[0.985] ${FOCUS_RING}`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>Withdraw</span>
              </Link>

              <Link
                href="/pa/payments/transfer"
                className={`min-h-[40px] px-3.5 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] hover:bg-[#E6E1D5] dark:hover:bg-[#22222A] text-[#171614] dark:text-[#F4F2EC] border border-[#E2DDD2] dark:border-white/[0.075] inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-all active:scale-[0.985] ${FOCUS_RING}`}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Transfer</span>
              </Link>

              <Link
                href="/pa/new-account"
                className={`min-h-[40px] px-3.5 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] hover:bg-[#947840]/[0.06] text-[#745B2B] dark:text-[#D8BE86] border border-[#947840]/40 inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-all active:scale-[0.985] ${FOCUS_RING}`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Open New Account</span>
              </Link>
            </div>
          </div>

          {/* Global Market Sessions Strip */}
          <div className="pt-3.5 border-t border-[#E2DDD2] dark:border-white/[0.075] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1">
              {sessionInfo.sessions.map((s) => (
                <div
                  key={s.id}
                  className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 min-w-0 transition-colors ${
                    s.open
                      ? 'bg-[#089981]/[0.07] border-[#089981]/25 dark:bg-[#10B981]/[0.09]'
                      : 'bg-[#F3F1EC] dark:bg-[#1A1A20] border-[#E2DDD2] dark:border-white/[0.075]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#171614] dark:text-[#F4F2EC] truncate">
                      {s.name}
                    </div>
                    <div className="text-[10px] text-[#6F6B61] dark:text-[#9E9A90] font-mono tabular-nums truncate">
                      {s.hours} UTC
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wide shrink-0 ${
                      s.open
                        ? 'bg-[#089981]/15 text-[#067663] dark:text-[#10B981]'
                        : 'bg-[#FCFBFA] dark:bg-[#131317] text-[#6F6B61] border border-[#E2DDD2] dark:border-white/[0.075]'
                    }`}
                  >
                    {s.open && (
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#089981] opacity-75" />
                        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#089981]" />
                      </span>
                    )}
                    <span>{s.open ? 'OPEN' : 'CLOSED'}</span>
                  </span>
                </div>
              ))}
            </div>

            {/* Active Overlap Liquidity Callout */}
            <div
              className={`rounded-xl px-3.5 py-2 border flex items-center gap-2 shrink-0 ${
                sessionInfo.isPeak
                  ? 'bg-[#947840]/10 dark:bg-[#C8AC70]/15 border-[#947840]/30 text-[#745B2B] dark:text-[#D8BE86]'
                  : 'bg-[#F3F1EC] dark:bg-[#1A1A20] border-[#E2DDD2] dark:border-white/[0.075] text-[#5F5B52] dark:text-[#CFC8B8]'
              }`}
            >
              <Globe className="w-3.5 h-3.5 shrink-0 text-[#947840] dark:text-[#D8BE86]" />
              <span className="text-[11px] font-bold leading-tight">{sessionInfo.overlapLabel}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Profile Completion Strip */}
      {showProfileStrip && (
        <section
          aria-label="Finish your profile"
          className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#947840]/35 shadow-[0_1px_2px_rgba(23,22,20,0.05)] overflow-hidden"
        >
          <div className="p-4 sm:px-5 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <span className="h-10 w-10 rounded-xl bg-[#947840]/10 dark:bg-[#C8AC70]/15 border border-[#947840]/25 text-[#947840] dark:text-[#D8BE86] flex items-center justify-center shrink-0 mt-0.5">
                <AlertCircle className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-sm font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
                    Finish your profile
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono tabular-nums bg-[#947840]/10 text-[#745B2B] dark:text-[#D8BE86] border border-[#947840]/20">
                    {profileCompletedCount}/2 complete
                  </span>
                  {totpEnabled && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#089981]/12 text-[#067663] dark:text-[#10B981] border border-[#089981]/25">
                      <ShieldCheck className="w-3 h-3" />
                      <span>2FA active</span>
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#5F5B52] dark:text-[#9E9A90] leading-relaxed">
                  Verify your email and complete identity verification (KYC) to unlock full real-account funding and faster withdrawals.
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <Link
                    href="/pa/settings/security"
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${FOCUS_RING} ${
                      emailVerified
                        ? 'bg-[#089981]/10 border-[#089981]/25 text-[#067663] dark:text-[#10B981]'
                        : 'bg-[#F3F1EC] dark:bg-[#1A1A20] border-[#E2DDD2] dark:border-white/[0.075] text-[#171614] dark:text-[#F4F2EC] hover:border-[#947840]/55'
                    }`}
                  >
                    {emailVerified ? <Check className="w-3 h-3" /> : <Mail className="w-3 h-3 text-[#947840] dark:text-[#D8BE86]" />}
                    <span>{emailVerified ? 'Email verified' : 'Verify email'}</span>
                  </Link>
                  <Link
                    href="/pa/settings/verification"
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${FOCUS_RING} ${
                      kycApproved
                        ? 'bg-[#089981]/10 border-[#089981]/25 text-[#067663] dark:text-[#10B981]'
                        : 'bg-[#F3F1EC] dark:bg-[#1A1A20] border-[#E2DDD2] dark:border-white/[0.075] text-[#171614] dark:text-[#F4F2EC] hover:border-[#947840]/55'
                    }`}
                  >
                    {kycApproved ? <Check className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3 text-[#947840] dark:text-[#D8BE86]" />}
                    <span>
                      {kycApproved
                        ? 'KYC approved'
                        : kycStatus === 'PENDING'
                        ? 'KYC under review'
                        : kycStatus === 'REJECTED'
                        ? 'Resubmit KYC'
                        : 'Complete KYC'}
                    </span>
                  </Link>
                  <div className="hidden sm:flex items-center gap-2 ml-1">
                    <div className="w-24 h-1.5 rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#947840] dark:bg-[#C8AC70] transition-all duration-300"
                        style={{ width: `${Math.max(12, profileProgressPct)}%` }}
                      />
                    </div>
                    <span className="text-[10.5px] font-mono font-semibold tabular-nums text-[#6F6B61] dark:text-[#9E9A90]">
                      {profileProgressPct}%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-start lg:self-center">
              <Link
                href={!kycApproved ? '/pa/settings/verification' : '/pa/settings/security'}
                className={`min-h-[38px] px-4 rounded-xl goltree-gold-btn inline-flex items-center gap-1.5 text-xs font-semibold transition-all active:scale-[0.985] ${FOCUS_RING}`}
              >
                <span>{!kycApproved ? 'Verify Identity' : 'Security & Email'}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={dismissProfileStrip}
                aria-label="Dismiss profile completion notice"
                title="Dismiss for this session"
                className={`h-9 w-9 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] text-[#6F6B61] hover:text-[#171614] dark:hover:text-[#F4F2EC] inline-flex items-center justify-center transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Inline Feedback Banners */}
      {actionError && (
        <div className="rounded-xl border border-[#E11D48]/30 bg-[#E11D48]/10 px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium text-[#BE123C] dark:text-[#FB7185]">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="p-1 hover:opacity-75 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {actionNotice && (
        <div className="rounded-xl border border-[#089981]/30 bg-[#089981]/10 px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium text-[#067663] dark:text-[#10B981]">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="p-1 hover:opacity-75 cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* =====================================================================
          2. 4-CARD LIVE KPI COMMAND STRIP
         ===================================================================== */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Total Equity & Balance */}
        <div className={`${SURFACE} p-4 sm:p-5 flex flex-col justify-between min-w-0`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
              Total Equity
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-[#947840]/10 dark:bg-[#C8AC70]/15 text-[#745B2B] dark:text-[#D8BE86] border border-[#947840]/20 tabular-nums">
              {accountSummary.activeCount} Active
            </span>
          </div>

          <div className="mt-2.5 text-2xl sm:text-[26px] font-bold font-mono tracking-tight tabular-nums text-[#171614] dark:text-[#F4F2EC] truncate">
            {loading && accounts.length === 0
              ? 'â€”'
              : formatUsdCents(liveEquityCents, { hide: hideBalance })}
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#E2DDD2] dark:border-white/[0.075] space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6F6B61] dark:text-[#9E9A90]">Total Balance</span>
              <span className="font-semibold font-mono tabular-nums text-[#171614] dark:text-[#CFC8B8] truncate">
                {formatUsdCents(liveBalanceCents, { hide: hideBalance })}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6F6B61] dark:text-[#9E9A90]">Real / Demo</span>
              <span className="font-semibold font-mono tabular-nums text-[#5F5B52] dark:text-[#9E9A90] truncate">
                {formatUsdCents(accountSummary.realBalanceCents, { hide: hideBalance })} /{' '}
                {formatUsdCents(accountSummary.demoBalanceCents, { hide: hideBalance })}
              </span>
            </div>
          </div>
        </div>

        {/* KPI 2: Funding Wallet */}
        <div className={`${SURFACE} p-4 sm:p-5 flex flex-col justify-between min-w-0`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
              Funding Wallet
            </span>
            <Link
              href="/pa/payments/funding-wallet"
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#745B2B] dark:text-[#D8BE86] hover:underline"
            >
              <Wallet className="w-3 h-3" />
              <span>Manage</span>
            </Link>
          </div>

          <div className="mt-2.5 text-2xl sm:text-[26px] font-bold font-mono tracking-tight tabular-nums text-[#947840] dark:text-[#D8BE86] truncate">
            {formatUsdCents(walletCents, { hide: hideBalance })}
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#E2DDD2] dark:border-white/[0.075] space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6F6B61] dark:text-[#9E9A90]">Today P&amp;L</span>
              <span
                className={`font-bold font-mono tabular-nums ${
                  kpis.todayPnlCents >= 0
                    ? 'text-[#067663] dark:text-[#10B981]'
                    : 'text-[#BE123C] dark:text-[#FB7185]'
                }`}
              >
                {formatUsdCents(kpis.todayPnlCents, { hide: hideBalance, sign: true })}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6F6B61] dark:text-[#9E9A90]">Realized Total</span>
              <span
                className={`font-bold font-mono tabular-nums ${
                  kpis.totalRealizedCents >= 0
                    ? 'text-[#067663] dark:text-[#10B981]'
                    : 'text-[#BE123C] dark:text-[#FB7185]'
                }`}
              >
                {formatUsdCents(kpis.totalRealizedCents, { hide: hideBalance, sign: true })}
              </span>
            </div>
          </div>
        </div>

        {/* KPI 3: Floating P&L & Win Rate */}
        <div className={`${SURFACE} p-4 sm:p-5 flex flex-col justify-between min-w-0`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
              Floating P&amp;L
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#067663] dark:text-[#10B981]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${sseLive ? 'bg-[#089981] animate-pulse' : 'bg-[#947840]'}`}
              />
              <span>{sseLive ? 'Live' : 'Sync'}</span>
            </span>
          </div>

          <div className="mt-2.5 flex items-baseline justify-between gap-2 min-w-0">
            <div
              className={`text-2xl sm:text-[26px] font-bold font-mono tracking-tight tabular-nums truncate ${
                liveFloatingCents >= 0
                  ? 'text-[#067663] dark:text-[#10B981]'
                  : 'text-[#BE123C] dark:text-[#FB7185]'
              }`}
            >
              {formatUsdCents(liveFloatingCents, { hide: hideBalance, sign: true })}
            </div>
            <span className="text-[11px] font-mono font-semibold tabular-nums text-[#6F6B61] dark:text-[#9E9A90] shrink-0">
              {floatingPctOfBal >= 0 ? '+' : ''}
              {floatingPctOfBal.toFixed(2)}%
            </span>
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#E2DDD2] dark:border-white/[0.075] space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#6F6B61] dark:text-[#9E9A90] font-mono tabular-nums">
                Win Rate <strong className="text-[#171614] dark:text-[#F4F2EC]">{kpis.winRate.toFixed(1)}%</strong>
              </span>
              <span className="text-[#6F6B61] dark:text-[#9E9A90] font-mono tabular-nums">
                PF <strong className="text-[#745B2B] dark:text-[#D8BE86]">{kpis.profitFactor.toFixed(2)}</strong> Â· Eq{' '}
                <strong className="text-[#171614] dark:text-[#F4F2EC]">{equityBalanceRatio.toFixed(0)}%</strong>
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] overflow-hidden flex">
              <div
                className="h-full bg-[#089981]"
                style={{ width: `${kpis.totalTrades > 0 ? kpis.winRate : 50}%` }}
              />
              <div
                className="h-full bg-[#E11D48]"
                style={{ width: `${kpis.totalTrades > 0 ? Math.max(0, 100 - kpis.winRate) : 50}%` }}
              />
            </div>
          </div>
        </div>

        {/* KPI 4: Open Positions & Margin Health */}
        <div className={`${SURFACE} p-4 sm:p-5 flex flex-col justify-between min-w-0`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
              Open Positions
            </span>
            <span className={`text-[10.5px] font-mono font-bold tabular-nums ${marginHealthTone}`}>
              ML {accountSummary.aggregateMarginLevel !== null ? `${accountSummary.aggregateMarginLevel.toFixed(0)}%` : 'âˆž Safe'}
            </span>
          </div>

          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <div className="text-2xl sm:text-[26px] font-bold font-mono tracking-tight tabular-nums text-[#171614] dark:text-[#F4F2EC]">
              {livePositions.length}
            </div>
            <span className="text-[11px] font-mono font-semibold text-[#6F6B61] dark:text-[#9E9A90] tabular-nums">
              {kpis.totalOpenVolumeLots.toFixed(2)} lots Â· DD {kpis.maxDrawdownPct.toFixed(1)}%
            </span>
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#E2DDD2] dark:border-white/[0.075] space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6F6B61] dark:text-[#9E9A90]">Used / Free Margin</span>
              <span className="font-semibold font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC] truncate">
                {formatUsdCents(accountSummary.totalUsedMarginCents, { hide: hideBalance })} /{' '}
                {formatUsdCents(accountSummary.totalFreeMarginCents, { hide: hideBalance })}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  kpis.maxDrawdownPct >= 15
                    ? 'bg-[#E11D48]'
                    : kpis.maxDrawdownPct >= 7
                    ? 'bg-[#947840]'
                    : 'bg-[#089981]'
                }`}
                style={{ width: `${Math.min(100, Math.max(4, kpis.maxDrawdownPct * 3))}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. TRADING ACCOUNTS COCKPIT (Promoted Front-and-Center)
         ===================================================================== */}
      <section className="space-y-4 min-w-0">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
              Trading Accounts
            </h2>

            {/* Segmented Mode Switcher: All | Real Accounts | Demo Accounts | Archived */}
            <div className="inline-flex items-center p-1 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] overflow-x-auto max-w-full">
              {(
                [
                  { id: 'ALL', label: 'All', count: accountSummary.activeCount },
                  { id: 'REAL', label: 'Real Accounts', count: accountSummary.realCount },
                  { id: 'DEMO', label: 'Demo Accounts', count: accountSummary.demoCount },
                  { id: 'ARCHIVED', label: 'Archived', count: accountSummary.archivedCount },
                ] as const
              ).map((tab) => {
                const active = accountTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAccountTab(tab.id)}
                    className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${FOCUS_RING} ${
                      active
                        ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] shadow-sm'
                        : 'text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-full leading-none ${
                        active
                          ? 'bg-white/20 dark:bg-black/15 text-[#FCFBFA] dark:text-[#0B0B0E]'
                          : 'bg-[#FCFBFA] dark:bg-[#131317] text-[#5F5B52] dark:text-[#9E9A90] border border-[#E2DDD2] dark:border-white/[0.075]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search, View Toggle & Open New Account */}
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-56 min-w-[160px]">
              <Search className="w-3.5 h-3.5 text-[#6F6B61] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={accountSearch}
                onChange={(e) => setAccountSearch(e.target.value)}
                placeholder="Search #number or tierâ€¦"
                className={`w-full h-9 pl-8 pr-3 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] text-xs text-[#171614] dark:text-[#F4F2EC] placeholder:text-[#9E9A90] ${FOCUS_RING}`}
              />
            </div>

            <div className="inline-flex items-center p-0.5 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] shrink-0">
              <button
                type="button"
                onClick={() => setAccountView('cards')}
                aria-label="Cards view"
                title="Cards view"
                className={`h-8 px-2.5 rounded-lg inline-flex items-center gap-1 text-xs font-semibold transition-all cursor-pointer ${FOCUS_RING} ${
                  accountView === 'cards'
                    ? 'bg-[#FCFBFA] dark:bg-[#131317] text-[#171614] dark:text-[#F4F2EC] shadow-sm'
                    : 'text-[#6F6B61] dark:text-[#9E9A90]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setAccountView('table')}
                aria-label="Compact table view"
                title="Compact table view"
                className={`h-8 px-2.5 rounded-lg inline-flex items-center gap-1 text-xs font-semibold transition-all cursor-pointer ${FOCUS_RING} ${
                  accountView === 'table'
                    ? 'bg-[#FCFBFA] dark:bg-[#131317] text-[#171614] dark:text-[#F4F2EC] shadow-sm'
                    : 'text-[#6F6B61] dark:text-[#9E9A90]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Table</span>
              </button>
            </div>
          </div>
        </div>

        {loading && accounts.length === 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="h-56 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] animate-pulse" />
            <div className="h-56 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] animate-pulse" />
          </div>
        ) : filteredAccounts.length === 0 ? (
          <div className={`${SURFACE} p-8 text-center`}>
            <p className="text-sm font-semibold text-[#171614] dark:text-[#F4F2EC]">
              No trading accounts match this filter.
            </p>
            <p className="text-xs text-[#6F6B61] dark:text-[#9E9A90] mt-1 mb-4">
              {accountTab === 'ARCHIVED'
                ? 'Archived accounts appear here once moved out of active status.'
                : 'Open a new Standard, Raw Spread, Pro, or Zero account in seconds.'}
            </p>
            {accountTab !== 'ARCHIVED' && (
              <Link href="/pa/new-account">
                <Button size="sm" variant="primary">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Open New Account</span>
                </Button>
              </Link>
            )}
          </div>
        ) : accountView === 'cards' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredAccounts.map((acc) => {
              const stat = statMap.get(acc.id);
              const balCents = acc.metrics?.balanceCents ?? stat?.balanceCents ?? 0;
              const eqCents = acc.metrics?.equityCents ?? stat?.equityCents ?? 0;
              const freeMarginCents = acc.metrics?.freeMarginCents ?? stat?.freeMarginCents ?? balCents;
              const fltCents = acc.metrics?.floatingCents ?? stat?.floatingPnlCents ?? 0;
              const usedMarginCents = acc.metrics?.usedMarginCents ?? stat?.marginCents ?? 0;
              const marginLvl = acc.metrics?.marginLevel ?? stat?.marginLevel ?? null;
              const openPosCount = acc.metrics?.positions?.length ?? stat?.openCount ?? 0;
              const todayPnl = stat?.todayPnlCents ?? fltCents;
              const tierLabel = acc.type.replace(/_/g, ' ');
              const serverLabel = acc.mode === 'REAL' ? 'Goltree-Real1' : 'Goltree-Demo1';
              const marginUtilPct =
                eqCents > 0 ? Math.min(100, Math.max(0, (usedMarginCents / eqCents) * 100)) : 0;
              const fltRatioPct =
                balCents > 0 ? Math.min(100, Math.abs(fltCents / balCents) * 100 * 4) : 0;

              return (
                <div
                  key={acc.id}
                  className={`${SURFACE} p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-[#947840]/45 dark:hover:border-[#C8AC70]/50 transition-colors min-w-0`}
                >
                  {/* Card Top Identity Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopyAccount(acc.id, acc.number)}
                          title="Copy account login ID"
                          className={`inline-flex items-center gap-1.5 font-mono text-sm sm:text-base font-bold text-[#171614] dark:text-[#F4F2EC] hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors cursor-pointer rounded ${FOCUS_RING}`}
                        >
                          <span>#{acc.number}</span>
                          {copiedId === acc.id ? (
                            <Check className="w-3.5 h-3.5 text-[#089981]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 opacity-55" />
                          )}
                        </button>

                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ${
                            acc.mode === 'REAL'
                              ? 'bg-[#947840]/10 dark:bg-[#C8AC70]/15 text-[#745B2B] dark:text-[#D8BE86] border border-[#947840]/25'
                              : 'bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#C8C3B7] border border-[#D6D0C4] dark:border-white/[0.12]'
                          }`}
                        >
                          {acc.mode}
                        </span>

                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#CFC8B8] border border-[#E2DDD2] dark:border-white/[0.075]">
                          {tierLabel}
                        </span>

                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold font-mono tabular-nums bg-[#F3F1EC] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#9E9A90] border border-[#E2DDD2] dark:border-white/[0.075]">
                          1:{acc.leverage}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6F6B61] dark:text-[#9E9A90]">
                        {acc.nickname && (
                          <span className="font-semibold text-[#171614] dark:text-[#CFC8B8] truncate max-w-[180px]">
                            {acc.nickname}
                          </span>
                        )}
                        {acc.nickname && <span>Â·</span>}
                        <span className="font-mono text-[10.5px]">{serverLabel}</span>
                        <span>Â·</span>
                        <span className="font-mono text-[10.5px] tabular-nums">
                          {openPosCount} {openPosCount === 1 ? 'open position' : 'open positions'}
                        </span>
                        {acc.status === 'ARCHIVED' && (
                          <span className="px-1.5 py-0.5 rounded bg-[#E11D48]/12 text-[#BE123C] dark:text-[#FB7185] text-[10px] font-bold">
                            ARCHIVED
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Settings Gear */}
                    <button
                      type="button"
                      onClick={() => setSettingsAccountId(acc.id)}
                      aria-label={`Settings for account #${acc.number}`}
                      title="Account specs & settings"
                      className={`h-8 w-8 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] hover:bg-[#E6E1D5] dark:hover:bg-[#22222A] border border-[#E2DDD2] dark:border-white/[0.075] text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${FOCUS_RING}`}
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 4-Column Figures Grid: Balance, Equity, Free Margin, Today P&L */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20]/75 border border-[#E2DDD2] dark:border-white/[0.075] p-3">
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                        Balance
                      </div>
                      <div className="text-xs sm:text-sm font-bold font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC] truncate mt-0.5">
                        {formatUsdCents(balCents, { hide: hideBalance })}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                        Equity
                      </div>
                      <div className="text-xs sm:text-sm font-bold font-mono tabular-nums text-[#745B2B] dark:text-[#D8BE86] truncate mt-0.5">
                        {formatUsdCents(eqCents, { hide: hideBalance })}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                        Free Margin
                      </div>
                      <div className="text-xs sm:text-sm font-bold font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC] truncate mt-0.5">
                        {formatUsdCents(freeMarginCents, { hide: hideBalance })}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                        Today P&amp;L
                      </div>
                      <div
                        className={`text-xs sm:text-sm font-bold font-mono tabular-nums truncate mt-0.5 ${
                          todayPnl > 0
                            ? 'text-[#067663] dark:text-[#10B981]'
                            : todayPnl < 0
                            ? 'text-[#BE123C] dark:text-[#FB7185]'
                            : 'text-[#5F5B52] dark:text-[#CFC8B8]'
                        }`}
                      >
                        {formatUsdCents(todayPnl, { hide: hideBalance, sign: true })}
                      </div>
                    </div>
                  </div>

                  {/* Dual Telemetry Bars: Margin Utilization + Floating P&L */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[10.5px]">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[#6F6B61] dark:text-[#9E9A90] font-medium">
                          Margin Level / Util
                        </span>
                        <span className="font-mono font-bold tabular-nums text-[#171614] dark:text-[#CFC8B8]">
                          {marginLvl !== null ? `${marginLvl.toFixed(0)}%` : 'âˆž'} Â· {marginUtilPct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            marginUtilPct >= 70
                              ? 'bg-[#E11D48]'
                              : marginUtilPct >= 35
                              ? 'bg-[#947840]'
                              : 'bg-[#089981]'
                          }`}
                          style={{ width: `${Math.max(marginUtilPct > 0 ? 4 : 0, marginUtilPct)}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[#6F6B61] dark:text-[#9E9A90] font-medium">
                          Floating P&amp;L
                        </span>
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            fltCents > 0
                              ? 'text-[#067663] dark:text-[#10B981]'
                              : fltCents < 0
                              ? 'text-[#BE123C] dark:text-[#FB7185]'
                              : 'text-[#6F6B61] dark:text-[#9E9A90]'
                          }`}
                        >
                          {formatUsdCents(fltCents, { hide: hideBalance, sign: true })}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            fltCents >= 0 ? 'bg-[#089981]' : 'bg-[#E11D48]'
                          }`}
                          style={{ width: `${fltCents !== 0 ? Math.max(6, fltRatioPct) : 0}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Crisp One-Click Account Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-[#E2DDD2] dark:border-white/[0.075]">
                    <TerminalLink
                      href={urls.terminalWith({ accountId: acc.id })}
                      className={`min-h-[34px] px-3 rounded-xl goltree-gold-btn inline-flex items-center gap-1.5 text-[11px] font-semibold transition-all active:scale-[0.985] ${FOCUS_RING}`}
                    >
                      <CandlestickChart className="w-3.5 h-3.5" />
                      <span>Trade</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </TerminalLink>

                    {acc.mode === 'REAL' ? (
                      <>
                        <Link
                          href="/pa/payments/deposit"
                          className={`min-h-[34px] px-2.5 rounded-xl bg-[#089981]/10 hover:bg-[#089981]/18 text-[#067663] dark:text-[#10B981] border border-[#089981]/25 inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${FOCUS_RING}`}
                        >
                          <ArrowDownCircle className="w-3.5 h-3.5" />
                          <span>Deposit</span>
                        </Link>
                        <Link
                          href="/pa/payments/withdrawal"
                          className={`min-h-[34px] px-2.5 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] hover:bg-[#E6E1D5] dark:hover:bg-[#22222A] text-[#171614] dark:text-[#F4F2EC] border border-[#E2DDD2] dark:border-white/[0.075] inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${FOCUS_RING}`}
                        >
                          <span>Withdraw</span>
                        </Link>
                        <Link
                          href="/pa/payments/transfer"
                          className={`min-h-[34px] px-2.5 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] hover:bg-[#E6E1D5] dark:hover:bg-[#22222A] text-[#171614] dark:text-[#F4F2EC] border border-[#E2DDD2] dark:border-white/[0.075] inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${FOCUS_RING}`}
                        >
                          <ArrowLeftRight className="w-3 h-3 text-[#947840] dark:text-[#D8BE86]" />
                          <span>Transfer</span>
                        </Link>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={resettingDemoId === acc.id}
                        onClick={() => void handleResetDemo(acc.id, acc.number)}
                        className={`min-h-[34px] px-2.5 rounded-xl bg-[#EFECE4] hover:bg-[#E6E1D5] dark:bg-[#1A1A20] dark:hover:bg-[#23232B] text-[#5F5B52] dark:text-[#C8C3B7] border border-[#D6D0C4] dark:border-white/[0.12] inline-flex items-center gap-1 text-[11px] font-semibold transition-colors disabled:opacity-50 cursor-pointer ${FOCUS_RING}`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{resettingDemoId === acc.id ? 'Addingâ€¦' : 'Reset Demo (+$10k)'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDailyModalAccountId(acc.id)}
                      className={`min-h-[34px] px-2.5 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] hover:bg-[#EFECE4] dark:hover:bg-[#22222A] text-[#5F5B52] dark:text-[#CFC8B8] border border-[#E2DDD2] dark:border-white/[0.075] inline-flex items-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${FOCUS_RING}`}
                    >
                      <CalendarDays className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" />
                      <span>Daily</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTimelineModalAccountId(acc.id)}
                      className={`min-h-[34px] px-2.5 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] hover:bg-[#EFECE4] dark:hover:bg-[#22222A] text-[#5F5B52] dark:text-[#CFC8B8] border border-[#E2DDD2] dark:border-white/[0.075] inline-flex items-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${FOCUS_RING}`}
                    >
                      <History className="w-3.5 h-3.5 text-[#745B2B] dark:text-[#C8AC70]" />
                      <span>Timeline</span>
                    </button>

                    <a
                      href={`/api/pa/dashboard-analytics?exportCsv=${encodeURIComponent(acc.id)}`}
                      download
                      className={`min-h-[34px] px-2.5 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] hover:bg-[#EFECE4] dark:hover:bg-[#22222A] text-[#5F5B52] dark:text-[#CFC8B8] border border-[#E2DDD2] dark:border-white/[0.075] inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${FOCUS_RING}`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>CSV</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Compact Table View */
          <div className={`${SURFACE} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[780px]">
                <thead>
                  <tr className="bg-[#F7F5F0] dark:bg-[#1A1A20]/70 border-b border-[#E2DDD2] dark:border-white/[0.075] text-[#6F6B61] dark:text-[#9E9A90] text-left">
                    <th className="px-4 py-3 font-semibold">Account</th>
                    <th className="px-4 py-3 font-semibold">Tier / Lev</th>
                    <th className="px-4 py-3 font-semibold">Balance</th>
                    <th className="px-4 py-3 font-semibold">Equity</th>
                    <th className="px-4 py-3 font-semibold">Free Margin</th>
                    <th className="px-4 py-3 font-semibold">Open</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DDD2] dark:divide-white/[0.075]">
                  {filteredAccounts.map((acc) => {
                    const stat = statMap.get(acc.id);
                    const balCents = acc.metrics?.balanceCents ?? 0;
                    const eqCents = acc.metrics?.equityCents ?? 0;
                    const freeMarginCents = acc.metrics?.freeMarginCents ?? balCents;
                    const openPosCount = acc.metrics?.positions?.length ?? stat?.openCount ?? 0;
                    return (
                      <tr
                        key={acc.id}
                        className="hover:bg-[#F3F1EC]/75 dark:hover:bg-[#1A1A20]/50 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleCopyAccount(acc.id, acc.number)}
                              className="font-mono font-bold text-[#171614] dark:text-[#F4F2EC] hover:text-[#806633] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <span>#{acc.number}</span>
                              {copiedId === acc.id ? (
                                <Check className="w-3 h-3 text-[#089981]" />
                              ) : (
                                <Copy className="w-3 h-3 opacity-50" />
                              )}
                            </button>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase ${
                                acc.mode === 'REAL'
                                  ? 'bg-[#947840]/10 text-[#745B2B] dark:text-[#D8BE86]'
                                  : 'bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#C8C3B7] border border-[#D6D0C4] dark:border-white/[0.10]'
                              }`}
                            >
                              {acc.mode}
                            </span>
                          </div>
                          {acc.nickname && (
                            <div className="text-[10.5px] text-[#6F6B61] dark:text-[#9E9A90]">
                              {acc.nickname}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#171614] dark:text-[#F4F2EC]">
                            {acc.type.replace(/_/g, ' ')}
                          </div>
                          <div className="text-[10.5px] font-mono text-[#6F6B61] dark:text-[#9E9A90] tabular-nums">
                            1:{acc.leverage}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono font-bold tabular-nums text-[#171614] dark:text-[#F4F2EC]">
                          {formatUsdCents(balCents, { hide: hideBalance })}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold tabular-nums text-[#745B2B] dark:text-[#D8BE86]">
                          {formatUsdCents(eqCents, { hide: hideBalance })}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold tabular-nums text-[#5F5B52] dark:text-[#CFC8B8]">
                          {formatUsdCents(freeMarginCents, { hide: hideBalance })}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold tabular-nums text-[#5F5B52] dark:text-[#CFC8B8]">
                          {openPosCount}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <TerminalLink
                              href={urls.terminalWith({ accountId: acc.id })}
                              className="px-2.5 py-1 rounded-lg goltree-gold-btn text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <span>Trade</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </TerminalLink>
                            {acc.mode === 'REAL' ? (
                              <Link
                                href="/pa/payments/deposit"
                                title="Deposit"
                                className="h-7 w-7 rounded-lg bg-[#089981]/12 text-[#067663] dark:text-[#10B981] inline-flex items-center justify-center hover:bg-[#089981]/22"
                              >
                                <ArrowDownCircle className="w-3.5 h-3.5" />
                              </Link>
                            ) : (
                              <button
                                type="button"
                                title="Reset Demo (+$10k)"
                                disabled={resettingDemoId === acc.id}
                                onClick={() => void handleResetDemo(acc.id, acc.number)}
                                className="h-7 w-7 rounded-lg bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#C8C3B7] border border-[#D6D0C4] dark:border-white/[0.10] inline-flex items-center justify-center hover:bg-[#E6E1D5] dark:hover:bg-[#23232B] cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Daily Results"
                              onClick={() => setDailyModalAccountId(acc.id)}
                              className="h-7 w-7 rounded-lg bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#CFC8B8] inline-flex items-center justify-center hover:bg-[#E6E1D5] dark:hover:bg-[#22222A] cursor-pointer"
                            >
                              <CalendarDays className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Timeline"
                              onClick={() => setTimelineModalAccountId(acc.id)}
                              className="h-7 w-7 rounded-lg bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#CFC8B8] inline-flex items-center justify-center hover:bg-[#E6E1D5] dark:hover:bg-[#22222A] cursor-pointer"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                            <a
                              href={`/api/pa/dashboard-analytics?exportCsv=${encodeURIComponent(acc.id)}`}
                              download
                              title="Export CSV"
                              className="h-7 w-7 rounded-lg bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#CFC8B8] inline-flex items-center justify-center hover:bg-[#E6E1D5] dark:hover:bg-[#22222A]"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              title="Account Settings"
                              onClick={() => setSettingsAccountId(acc.id)}
                              className="h-7 w-7 rounded-lg bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#CFC8B8] inline-flex items-center justify-center hover:bg-[#E6E1D5] dark:hover:bg-[#22222A] cursor-pointer"
                            >
                              <Settings className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          4. ANALYTICS COMMAND GRID (Equity Curve, Calendar Heatmap, Donut & Scorecard)
         ===================================================================== */}
      <section className="space-y-3.5 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
              Portfolio Analytics
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#947840]/10 dark:bg-[#C8AC70]/15 text-[#745B2B] dark:text-[#D8BE86] border border-[#947840]/20">
              Institutional Telemetry
            </span>
          </div>

          {/* Account Scope Filter Dropdown */}
          <div className="flex items-center gap-2 shrink-0">
            <Filter className="w-3.5 h-3.5 text-[#6F6B61] shrink-0" />
            <select
              value={scopeAccountId}
              onChange={(e) => setScopeAccountId(e.target.value)}
              aria-label="Filter analytics by account"
              className={`h-9 px-3 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] text-xs font-semibold text-[#171614] dark:text-[#F4F2EC] max-w-full ${FOCUS_RING}`}
            >
              <option value="ALL">All Accounts ({accounts.length})</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  #{acc.number} Â· {acc.mode}
                  {acc.nickname ? ` Â· ${acc.nickname}` : ` Â· ${acc.type.replace(/_/g, ' ')}`}
                </option>
              ))}
            </select>
          </div>
        </div>

        <DashboardCharts
          equityCurve={analytics?.equityCurve ?? []}
          dailyCalendar={analytics?.dailyCalendar ?? []}
          assetExposure={analytics?.assetExposure ?? []}
          kpis={kpis}
          hideBalance={hideBalance}
          loading={loading}
        />
      </section>

      {/* =====================================================================
          5. LIVE OPEN POSITIONS BLOTTER (Directly Actionable!)
         ===================================================================== */}
      <section className="space-y-3.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
              Live Open Positions Blotter
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#CFC8B8] border border-[#E2DDD2] dark:border-white/[0.075] tabular-nums">
              {livePositions.length} {livePositions.length === 1 ? 'Position' : 'Positions'}
            </span>
            {livePositions.length > 0 && (
              <span className="text-xs font-mono text-[#6F6B61] dark:text-[#9E9A90] tabular-nums">
                {kpis.totalOpenVolumeLots.toFixed(2)} lots exposed
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span
              className={`font-mono font-bold tabular-nums ${
                liveFloatingCents >= 0
                  ? 'text-[#067663] dark:text-[#10B981]'
                  : 'text-[#BE123C] dark:text-[#FB7185]'
              }`}
            >
              Net Floating: {formatUsdCents(liveFloatingCents, { hide: hideBalance, sign: true })}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#6F6B61] dark:text-[#9E9A90]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#089981] animate-pulse" />
              <span>Real-time</span>
            </span>
          </div>
        </div>

        <div className={`${SURFACE} overflow-hidden`}>
          {livePositions.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <Activity className="w-7 h-7 text-[#9E9A90] mx-auto mb-2" />
              <p className="text-xs font-semibold text-[#171614] dark:text-[#F4F2EC]">
                No open positions in the active scope.
              </p>
              <p className="text-[11px] text-[#6F6B61] dark:text-[#9E9A90] mt-1 mb-4">
                Launch the Goltree Web Terminal to execute instant market or limit orders.
              </p>
              <TerminalLink
                href={urls.terminalWith({ accountId: preferredAccountId })}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl goltree-gold-btn text-xs font-semibold transition-colors ${FOCUS_RING}`}
              >
                <CandlestickChart className="w-3.5 h-3.5" />
                <span>Launch Web Terminal</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </TerminalLink>
            </div>
          ) : (
            <>
              {/* Desktop Institutional Blotter Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-xs min-w-[820px]">
                  <thead>
                    <tr className="bg-[#F7F5F0] dark:bg-[#1A1A20]/70 border-b border-[#E2DDD2] dark:border-white/[0.075] text-[#6F6B61] dark:text-[#9E9A90] text-left">
                      <th className="px-4 py-3 font-semibold">Instrument</th>
                      <th className="px-4 py-3 font-semibold">Side / Lots</th>
                      <th className="px-4 py-3 font-semibold">Entry â†’ Live</th>
                      <th className="px-4 py-3 font-semibold">SL / TP</th>
                      <th className="px-4 py-3 font-semibold">Floating P&amp;L</th>
                      <th className="px-4 py-3 text-right font-semibold">Direct Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2DDD2] dark:divide-white/[0.075]">
                    {livePositions.map((pos) => {
                      const pnl = pos.profitCents ?? 0;
                      const digits = pos.digits ?? 5;
                      return (
                        <tr
                          key={pos.id}
                          className="hover:bg-[#F3F1EC]/75 dark:hover:bg-[#1A1A20]/50 transition-colors"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <InstrumentIcon symbol={pos.symbol} category={pos.category} size="md" />
                              <div className="min-w-0">
                                <div className="font-bold text-[#171614] dark:text-[#F4F2EC]">
                                  {pos.symbol}
                                </div>
                                <div className="text-[10.5px] text-[#6F6B61] dark:text-[#9E9A90] font-mono">
                                  #{pos.accountNumber} Â· {pos.accountMode}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  pos.side === 'BUY'
                                    ? 'bg-[#089981]/12 text-[#067663] dark:text-[#10B981]'
                                    : 'bg-[#E11D48]/12 text-[#BE123C] dark:text-[#FB7185]'
                                }`}
                              >
                                {pos.side}
                              </span>
                              <span className="font-mono font-bold tabular-nums text-[#171614] dark:text-[#F4F2EC]">
                                {pos.volume.toFixed(2)}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums">
                            <span className="text-[#6F6B61] dark:text-[#9E9A90]">
                              {formatPrice(pos.openPrice, digits)}
                            </span>
                            <span className="mx-1.5 text-[#9E9A90]">â†’</span>
                            <span className="font-bold text-[#171614] dark:text-[#F4F2EC]">
                              {formatPrice(pos.currentPrice, digits)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] tabular-nums">
                              <span
                                className={`px-1.5 py-0.5 rounded border ${
                                  pos.stopLoss
                                    ? 'bg-[#E11D48]/10 text-[#BE123C] dark:text-[#FB7185] border-[#E11D48]/25'
                                    : 'bg-[#F3F1EC] dark:bg-[#1A1A20] text-[#9E9A90] border-transparent'
                                }`}
                              >
                                SL {pos.stopLoss ? formatPrice(pos.stopLoss, digits) : 'â€”'}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded border ${
                                  pos.takeProfit
                                    ? 'bg-[#089981]/10 text-[#067663] dark:text-[#10B981] border-[#089981]/25'
                                    : 'bg-[#F3F1EC] dark:bg-[#1A1A20] text-[#9E9A90] border-transparent'
                                }`}
                              >
                                TP {pos.takeProfit ? formatPrice(pos.takeProfit, digits) : 'â€”'}
                              </span>
                            </div>
                          </td>
                          <td
                            className={`px-4 py-3 font-mono font-bold tabular-nums ${
                              pnl >= 0
                                ? 'text-[#067663] dark:text-[#10B981]'
                                : 'text-[#BE123C] dark:text-[#FB7185]'
                            }`}
                          >
                            {formatUsdCents(pnl, { hide: hideBalance, sign: true })}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setModifyPos(pos)}
                                className={`px-2.5 py-1.5 rounded-lg bg-[#EFECE4] dark:bg-[#1A1A20] hover:bg-[#E6E1D5] dark:hover:bg-[#22222A] text-[#171614] dark:text-[#F4F2EC] border border-[#E2DDD2] dark:border-white/[0.075] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${FOCUS_RING}`}
                              >
                                <Sliders className="w-3 h-3 text-[#947840] dark:text-[#D8BE86]" />
                                <span>SL/TP</span>
                              </button>

                              <TerminalLink
                                href={urls.terminalWith({ accountId: pos.accountId, symbol: pos.symbol })}
                                className={`px-2.5 py-1.5 rounded-lg bg-[#947840]/10 hover:bg-[#947840]/18 text-[#745B2B] dark:text-[#D8BE86] border border-[#947840]/25 font-semibold inline-flex items-center gap-1 transition-colors ${FOCUS_RING}`}
                              >
                                <span>Chart</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </TerminalLink>

                              <button
                                type="button"
                                disabled={closingPosId === pos.id}
                                onClick={() => void handleClosePosition(pos.id, pos.symbol)}
                                className={`px-2.5 py-1.5 rounded-lg bg-[#E11D48]/10 hover:bg-[#E11D48]/20 text-[#BE123C] dark:text-[#FB7185] border border-[#E11D48]/25 font-bold transition-colors disabled:opacity-50 cursor-pointer ${FOCUS_RING}`}
                              >
                                {closingPosId === pos.id ? 'Closingâ€¦' : 'Close'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Blotter Cards */}
              <div className="md:hidden divide-y divide-[#E2DDD2] dark:divide-white/[0.075]">
                {livePositions.map((pos) => {
                  const pnl = pos.profitCents ?? 0;
                  const digits = pos.digits ?? 5;
                  return (
                    <div key={pos.id} className="p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <InstrumentIcon symbol={pos.symbol} category={pos.category} size="md" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-[#171614] dark:text-[#F4F2EC]">
                                {pos.symbol}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase ${
                                  pos.side === 'BUY'
                                    ? 'bg-[#089981]/12 text-[#067663] dark:text-[#10B981]'
                                    : 'bg-[#E11D48]/12 text-[#BE123C] dark:text-[#FB7185]'
                                }`}
                              >
                                {pos.side} {pos.volume.toFixed(2)}
                              </span>
                            </div>
                            <div className="text-[10px] text-[#6F6B61] dark:text-[#9E9A90] font-mono">
                              #{pos.accountNumber} Â· {formatPrice(pos.openPrice, digits)} â†’{' '}
                              <span className="text-[#171614] dark:text-[#F4F2EC] font-bold">
                                {formatPrice(pos.currentPrice, digits)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div
                          className={`text-sm font-mono font-bold tabular-nums shrink-0 ${
                            pnl >= 0
                              ? 'text-[#067663] dark:text-[#10B981]'
                              : 'text-[#BE123C] dark:text-[#FB7185]'
                          }`}
                        >
                          {formatUsdCents(pnl, { hide: hideBalance, sign: true })}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono tabular-nums">
                        <span className="px-1.5 py-0.5 rounded bg-[#F3F1EC] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#CFC8B8]">
                          SL: {pos.stopLoss ? formatPrice(pos.stopLoss, digits) : 'â€”'}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-[#F3F1EC] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#CFC8B8]">
                          TP: {pos.takeProfit ? formatPrice(pos.takeProfit, digits) : 'â€”'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setModifyPos(pos)}
                          className={`min-h-[34px] rounded-lg bg-[#EFECE4] dark:bg-[#1A1A20] text-[#171614] dark:text-[#F4F2EC] border border-[#E2DDD2] dark:border-white/[0.075] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${FOCUS_RING}`}
                        >
                          <Sliders className="w-3 h-3 text-[#947840] dark:text-[#D8BE86]" />
                          <span>SL/TP</span>
                        </button>
                        <TerminalLink
                          href={urls.terminalWith({ accountId: pos.accountId, symbol: pos.symbol })}
                          className={`min-h-[34px] rounded-lg bg-[#947840]/10 text-[#745B2B] dark:text-[#D8BE86] border border-[#947840]/25 text-[11px] font-semibold inline-flex items-center justify-center gap-1 ${FOCUS_RING}`}
                        >
                          <span>Chart</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </TerminalLink>
                        <button
                          type="button"
                          disabled={closingPosId === pos.id}
                          onClick={() => void handleClosePosition(pos.id, pos.symbol)}
                          className={`min-h-[34px] rounded-lg bg-[#E11D48]/12 text-[#BE123C] dark:text-[#FB7185] border border-[#E11D48]/25 text-[11px] font-bold disabled:opacity-50 cursor-pointer ${FOCUS_RING}`}
                        >
                          {closingPosId === pos.id ? '...' : 'Close'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>

      {/* =====================================================================
          6. LIVE MARKETS PULSE + SENTIMENT + ECONOMIC CALENDAR SECTION
         ===================================================================== */}
      <section className="space-y-3.5 min-w-0">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
              Live Markets Pulse
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#089981]/12 text-[#067663] dark:text-[#10B981] border border-[#089981]/25">
              <span className="h-1.5 w-1.5 rounded-full bg-[#089981] animate-pulse" />
              <span>{quotes.length} Instruments</span>
            </span>
          </div>

          {/* 4 Market Tabs */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] overflow-x-auto max-w-full">
            {(
              [
                { id: 'watchlist', label: 'Watchlist' },
                { id: 'gainers', label: 'Top Gainers' },
                { id: 'losers', label: 'Top Losers' },
                { id: 'calendar', label: 'Economic Calendar' },
              ] as const
            ).map((t) => {
              const active = marketTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMarketTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${FOCUS_RING} ${
                    active
                      ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] shadow-sm'
                      : 'text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className={`${SURFACE} overflow-hidden`}>
          {/* Live Market Mood / Breadth Bar */}
          <div className="px-4 py-3 border-b border-[#E2DDD2] dark:border-white/[0.075] bg-[#F7F5F0] dark:bg-[#1A1A20]/50">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                  Market Mood
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    marketBreadth.total === 0
                      ? 'bg-[#EFECE4] dark:bg-[#1A1A20] border-[#E2DDD2] dark:border-white/[0.075] text-[#6F6B61]'
                      : marketBreadth.rising > marketBreadth.falling
                      ? 'bg-[#089981]/12 border-[#089981]/25 text-[#067663] dark:text-[#10B981]'
                      : marketBreadth.falling > marketBreadth.rising
                      ? 'bg-[#E11D48]/12 border-[#E11D48]/25 text-[#BE123C] dark:text-[#FB7185]'
                      : 'bg-[#947840]/10 border-[#947840]/25 text-[#745B2B] dark:text-[#D8BE86]'
                  }`}
                >
                  {marketBreadth.moodLabel}
                </span>
                <span className="text-[11px] font-mono font-semibold tabular-nums text-[#6F6B61] dark:text-[#9E9A90]">
                  {marketBreadth.total} tracked
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono font-bold tabular-nums">
                <span className="inline-flex items-center gap-1 text-[#067663] dark:text-[#10B981]">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{marketBreadth.rising} Rising</span>
                  <span className="font-semibold opacity-75">({marketBreadth.risingPct}%)</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[#BE123C] dark:text-[#FB7185]">
                  <TrendingDown className="w-3.5 h-3.5" />
                  <span>{marketBreadth.falling} Falling</span>
                  <span className="font-semibold opacity-75">({marketBreadth.fallingPct}%)</span>
                </span>
                {marketBreadth.flat > 0 && (
                  <span className="text-[#6F6B61] font-semibold">
                    {marketBreadth.flat} Flat
                  </span>
                )}
                <span
                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold ${
                    marketBreadth.avgMovePct >= 0
                      ? 'bg-[#089981]/12 text-[#067663] dark:text-[#10B981]'
                      : 'bg-[#E11D48]/12 text-[#BE123C] dark:text-[#FB7185]'
                  }`}
                >
                  Avg {marketBreadth.avgMovePct >= 0 ? '+' : ''}
                  {marketBreadth.avgMovePct.toFixed(2)}%
                </span>
              </div>
            </div>

            <div
              className="h-2 w-full rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] overflow-hidden flex"
              role="img"
              aria-label={`Market breadth: ${marketBreadth.rising} rising, ${marketBreadth.falling} falling`}
            >
              <div
                className="h-full bg-[#089981] transition-all duration-500"
                style={{ width: `${marketBreadth.risingPct}%` }}
              />
              <div
                className="h-full bg-[#E11D48] transition-all duration-500"
                style={{ width: `${marketBreadth.fallingPct}%` }}
              />
            </div>
          </div>

          {/* Category sub-pills for Watchlist */}
          {marketTab === 'watchlist' && (
            <div className="px-4 py-3 border-b border-[#E2DDD2] dark:border-white/[0.075] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {['Popular', 'Forex', 'Metals', 'Crypto', 'Indices', 'Energies', 'Stocks'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setWatchlistCat(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap border transition-colors cursor-pointer ${FOCUS_RING} ${
                    watchlistCat === cat
                      ? 'bg-[#947840]/10 dark:bg-[#C8AC70]/15 border-[#947840]/30 text-[#745B2B] dark:text-[#D8BE86]'
                      : 'bg-[#F3F1EC] dark:bg-[#1A1A20] border-[#E2DDD2] dark:border-white/[0.075] text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {/* Economic Calendar View */}
          {marketTab === 'calendar' ? (
            <div>
              <div className="px-4 py-3 border-b border-[#E2DDD2] dark:border-white/[0.075] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs text-[#6F6B61] dark:text-[#9E9A90]">
                  <Calendar className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" />
                  <span>This Week&apos;s Macro Releases</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {(['ALL', 'High', 'Medium'] as const).map((imp) => (
                    <button
                      key={imp}
                      type="button"
                      onClick={() => setCalendarImpact(imp)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${FOCUS_RING} ${
                        calendarImpact === imp
                          ? 'bg-[#947840]/10 dark:bg-[#C8AC70]/15 border-[#947840]/30 text-[#745B2B] dark:text-[#D8BE86]'
                          : 'bg-[#F3F1EC] dark:bg-[#1A1A20] border-[#E2DDD2] dark:border-white/[0.075] text-[#5F5B52] dark:text-[#9E9A90]'
                      }`}
                    >
                      {imp === 'ALL' ? 'All Impact' : `${imp} Impact`}
                    </button>
                  ))}
                </div>
              </div>

              {calendarLoading ? (
                <div className="p-6 space-y-2.5">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-11 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] animate-pulse" />
                  ))}
                </div>
              ) : filteredCalendar.length === 0 ? (
                <div className="py-12 px-4 text-center text-xs text-[#6F6B61] dark:text-[#9E9A90]">
                  No scheduled economic events match this impact filter right now.
                </div>
              ) : (
                <div className="divide-y divide-[#E2DDD2] dark:divide-white/[0.075]">
                  {filteredCalendar.map((ev, idx) => {
                    const dt = formatCalendarTime(ev.date);
                    const imp = (ev.impact || '').toLowerCase();
                    const impStyle =
                      imp === 'high'
                        ? 'bg-[#E11D48]/12 text-[#BE123C] dark:text-[#FB7185] border-[#E11D48]/25'
                        : imp === 'medium'
                        ? 'bg-[#947840]/10 text-[#745B2B] dark:text-[#D8BE86] border-[#947840]/25'
                        : 'bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#9E9A90] border-[#E2DDD2] dark:border-white/[0.075]';
                    return (
                      <div
                        key={`${ev.title}-${ev.date}-${idx}`}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-[#F3F1EC]/75 dark:hover:bg-[#1A1A20]/50 transition-colors"
                      >
                        <div className="flex items-start sm:items-center gap-3 min-w-0">
                          <div className="w-[74px] shrink-0 text-[10.5px] font-mono tabular-nums">
                            <div className="font-bold text-[#171614] dark:text-[#F4F2EC]">{dt.time}</div>
                            <div className="text-[#6F6B61] dark:text-[#9E9A90] truncate">{dt.day}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded-md bg-[#EFECE4] dark:bg-[#1A1A20] text-[10.5px] font-bold text-[#171614] dark:text-[#F4F2EC] shrink-0">
                            {ev.country || 'GLB'}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#171614] dark:text-[#F4F2EC] break-words">
                              {ev.title}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0 text-[11px] font-mono tabular-nums">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border font-sans ${impStyle}`}>
                            {ev.impact || 'Low'}
                          </span>
                          <span className="text-[#6F6B61] dark:text-[#9E9A90]">
                            Fcst:{' '}
                            <strong className="text-[#171614] dark:text-[#F4F2EC]">
                              {ev.forecast || 'â€”'}
                            </strong>
                          </span>
                          <span className="text-[#6F6B61] dark:text-[#9E9A90]">
                            Prev:{' '}
                            <strong className="text-[#5F5B52] dark:text-[#CFC8B8]">
                              {ev.previous || 'â€”'}
                            </strong>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Markets Table / Cards (Watchlist | Top Gainers | Top Losers) */
            <div>
              {marketRows.length === 0 ? (
                <div className="py-12 px-4 text-center text-xs text-[#6F6B61] dark:text-[#9E9A90]">
                  Loading live market quotesâ€¦
                </div>
              ) : (
                <>
                  {/* Desktop Market Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-xs min-w-[780px]">
                      <thead>
                        <tr className="bg-[#F7F5F0] dark:bg-[#1A1A20]/70 border-b border-[#E2DDD2] dark:border-white/[0.075] text-[#6F6B61] dark:text-[#9E9A90] text-left">
                          <th className="px-4 py-3 font-semibold">Instrument</th>
                          <th className="px-4 py-3 font-semibold">Bid / Ask</th>
                          <th className="px-4 py-3 font-semibold">Spread</th>
                          <th className="px-4 py-3 font-semibold">24h Change</th>
                          <th className="px-4 py-3 font-semibold">Trader Sentiment (L / S)</th>
                          <th className="px-4 py-3 text-right font-semibold">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2DDD2] dark:divide-white/[0.075]">
                        {marketRows.map((q) => {
                          const chg = Number.isFinite(q.changePct) ? q.changePct : 0;
                          const up = chg >= 0;
                          const sent = sentimentMap.get(q.symbol) || fallbackSentiment(q);
                          return (
                            <tr
                              key={q.symbol}
                              className="hover:bg-[#F3F1EC]/75 dark:hover:bg-[#1A1A20]/50 transition-colors"
                            >
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2.5">
                                  <InstrumentIcon symbol={q.symbol} category={q.category} size="md" />
                                  <div className="min-w-0">
                                    <div className="font-bold text-[#171614] dark:text-[#F4F2EC]">
                                      {q.symbol}
                                    </div>
                                    <div className="text-[10.5px] text-[#6F6B61] dark:text-[#9E9A90] truncate max-w-[160px]">
                                      {q.name}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono tabular-nums">
                                <span className="font-bold text-[#171614] dark:text-[#F4F2EC]">
                                  {formatQuotePrice(q.bid, q.digits)}
                                </span>
                                <span className="mx-1.5 text-[#9E9A90]">/</span>
                                <span className="text-[#5F5B52] dark:text-[#CFC8B8]">
                                  {formatQuotePrice(q.ask, q.digits)}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-mono tabular-nums text-[#5F5B52] dark:text-[#CFC8B8]">
                                {computeSpreadPoints(q)} pts
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-bold tabular-nums ${
                                    up
                                      ? 'bg-[#089981]/12 text-[#067663] dark:text-[#10B981]'
                                      : 'bg-[#E11D48]/12 text-[#BE123C] dark:text-[#FB7185]'
                                  }`}
                                >
                                  {up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                  <span>
                                    {up ? '+' : ''}
                                    {chg.toFixed(2)}%
                                  </span>
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <div className="w-40 space-y-1">
                                  <div className="flex items-center justify-between text-[10px] font-mono font-bold tabular-nums">
                                    <span className="text-[#067663] dark:text-[#10B981]">{sent.longPct}% L</span>
                                    <span className="text-[#BE123C] dark:text-[#FB7185]">{sent.shortPct}% S</span>
                                  </div>
                                  <div className="h-1.5 w-full rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] overflow-hidden flex">
                                    <div className="h-full bg-[#089981]" style={{ width: `${sent.longPct}%` }} />
                                    <div className="h-full bg-[#E11D48]" style={{ width: `${sent.shortPct}%` }} />
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <TerminalLink
                                  href={urls.terminalWith({ accountId: preferredAccountId, symbol: q.symbol })}
                                  className={`px-3 py-1.5 rounded-lg goltree-gold-btn text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${FOCUS_RING}`}
                                >
                                  <span>Trade</span>
                                  <ArrowUpRight className="w-3 h-3" />
                                </TerminalLink>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Stacked Market Cards */}
                  <div className="md:hidden divide-y divide-[#E2DDD2] dark:divide-white/[0.075]">
                    {marketRows.map((q) => {
                      const chg = Number.isFinite(q.changePct) ? q.changePct : 0;
                      const up = chg >= 0;
                      const sent = sentimentMap.get(q.symbol) || fallbackSentiment(q);
                      return (
                        <div key={q.symbol} className="p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <InstrumentIcon symbol={q.symbol} category={q.category} size="md" />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#171614] dark:text-[#F4F2EC] truncate">
                                  {q.symbol}
                                </div>
                                <div className="text-[10.5px] text-[#6F6B61] dark:text-[#9E9A90] truncate">
                                  {q.name}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold tabular-nums shrink-0 ${
                                up
                                  ? 'bg-[#089981]/12 text-[#067663] dark:text-[#10B981]'
                                  : 'bg-[#E11D48]/12 text-[#BE123C] dark:text-[#FB7185]'
                              }`}
                            >
                              {up ? '+' : ''}
                              {chg.toFixed(2)}%
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                            <span className="text-[#171614] dark:text-[#CFC8B8]">
                              Bid <strong>{formatQuotePrice(q.bid, q.digits)}</strong> Â· Ask{' '}
                              <strong>{formatQuotePrice(q.ask, q.digits)}</strong>
                            </span>
                            <span className="text-[#6F6B61] dark:text-[#9E9A90]">
                              Spr {computeSpreadPoints(q)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-3">
                            <div className="flex-1 space-y-1">
                              <div className="flex items-center justify-between text-[9.5px] font-mono font-bold tabular-nums">
                                <span className="text-[#067663] dark:text-[#10B981]">{sent.longPct}% Long</span>
                                <span className="text-[#BE123C] dark:text-[#FB7185]">{sent.shortPct}% Short</span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] overflow-hidden flex">
                                <div className="h-full bg-[#089981]" style={{ width: `${sent.longPct}%` }} />
                                <div className="h-full bg-[#E11D48]" style={{ width: `${sent.shortPct}%` }} />
                              </div>
                            </div>
                            <TerminalLink
                              href={urls.terminalWith({ accountId: preferredAccountId, symbol: q.symbol })}
                              className={`px-3 py-1.5 rounded-lg goltree-gold-btn text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 ${FOCUS_RING}`}
                            >
                              <span>Trade</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </TerminalLink>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          7. UNIFIED ECOSYSTEM FOOTER STRIP
         ===================================================================== */}
      <footer className={`${SURFACE} px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs`}>
        <div className="flex flex-wrap items-center gap-2 text-[#5F5B52] dark:text-[#9E9A90]">
          <span className="font-display font-bold text-[#171614] dark:text-[#F4F2EC]">Goltree Ecosystem</span>
          <span className="hidden sm:inline text-[#CFC8B8] dark:text-white/[0.15]">Â·</span>
          <span>Same account, synced theme &amp; real-time execution across web and mobile.</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <TerminalLink
            href={downloadUrl}
            className={`px-3 py-1.5 rounded-xl bg-[#947840]/10 hover:bg-[#947840]/18 border border-[#947840]/25 text-[#745B2B] dark:text-[#D8BE86] font-semibold inline-flex items-center gap-1.5 transition-colors ${FOCUS_RING}`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Get Goltree App v2.2.0</span>
          </TerminalLink>
          <TerminalLink
            href={statusUrl}
            className={`px-3 py-1.5 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] hover:bg-[#E6E1D5] dark:hover:bg-[#22222A] border border-[#E2DDD2] dark:border-white/[0.075] text-[#171614] dark:text-[#F4F2EC] font-semibold inline-flex items-center gap-1.5 transition-colors ${FOCUS_RING}`}
          >
            <Radio className="w-3.5 h-3.5 text-[#089981]" />
            <span>System Status</span>
          </TerminalLink>
        </div>
      </footer>

      {/* =====================================================================
          8. MODALS & ACCOUNT SETTINGS DRAWER
         ===================================================================== */}
      <DailyResultsModal
        open={Boolean(dailyModalAcc)}
        onClose={() => setDailyModalAccountId(null)}
        accountNumber={dailyModalAcc?.number ?? 0}
        accountMode={dailyModalAcc?.mode ?? 'REAL'}
        accountType={dailyModalAcc?.type ?? 'STANDARD'}
        dailyResults={dailyModalStats?.dailyResults ?? []}
        hideBalance={hideBalance}
      />

      <AccountTimelineModal
        open={Boolean(timelineModalAcc)}
        onClose={() => setTimelineModalAccountId(null)}
        accountNumber={timelineModalAcc?.number ?? 0}
        accountMode={timelineModalAcc?.mode ?? 'REAL'}
        timeline={timelineModalStats?.timeline ?? []}
        hideBalance={hideBalance}
      />

      <ModifySlTpModal
        open={Boolean(modifyPos)}
        onClose={() => setModifyPos(null)}
        position={modifyPos}
        onSaved={async () => {
          await loadCore();
          setActionNotice(`Protection levels updated for ${modifyPos?.symbol ?? 'position'}.`);
        }}
      />

      <AccountSettingsDrawer
        open={Boolean(settingsModalAcc)}
        onClose={() => setSettingsAccountId(null)}
        account={settingsModalAcc}
        terminalHref={urls.terminalWith({ accountId: settingsModalAcc?.id })}
        onUpdated={() => loadCore()}
        onNotice={(msg) => setActionNotice(msg)}
        onError={(msg) => setActionError(msg)}
      />
    </div>
  );
}
