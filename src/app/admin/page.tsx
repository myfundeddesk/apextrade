'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './admin-console.css';
import {
  Accessibility,
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Award,
  BarChart3,
  Bell,
  Calendar,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Command,
  CreditCard,
  Database,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Gift,
  Globe,
  HeartPulse,
  History,
  KeyRound,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Mail,
  Menu,
  Moon,
  Power,
  QrCode,
  Radio,
  RefreshCw,
  Rows3,
  Scale,
  Search,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import { getAppUrls } from '@/lib/urls';
import type {
  AdminAnalyticsPayload,
  AdminOverviewData,
  AdminPaymentMethod,
  AdminPosition,
  AdminSection,
  AdminStaffMe,
  AdminUser,
} from './_components/types';
import { User360Drawer } from './_components/User360Drawer';
import { AnalyticsDealingDeskWorkspace } from './_components/BrokerageAnalytics';
import {
  CommsAndPopupsWorkspace,
  OffersAndPromosWorkspace,
  SystemTelemetryWorkspace,
} from './_components/CommsOffersSystem';
import {
  InstrumentsWorkspace,
  LiveTradingWorkspace,
  TerminalControlsWorkspace,
} from './_components/TradingAndInstruments';
import {
  KycWorkspace,
  PaymentSettingsWorkspace,
  TreasuryWorkspace,
} from './_components/TreasuryAndKyc';
import {
  PartnersWorkspace,
  SupportWorkspace,
  SystemWorkspace,
} from './_components/SupportAndSystem';
import {
  AccessibilityWorkspace,
  WebsiteCmsWorkspace,
} from './_components/WebsiteAndA11y';
import {
  AddTradeModal,
  CloseTradeCustomModal,
  CreateUserModal,
  EditTradeModal,
  ManualTransactionModal,
  PaymentRailEditorModal,
  exportCsv,
  type EditableTrade,
} from './_components/FullControlModals';
import {
  DailyReportWorkspace,
  DateRangeReportWorkspace,
  EmailTemplatesWorkspace,
  ExportsCenterWorkspace,
  LiveActivityWorkspace,
  MobileFleetWorkspace,
  NewsletterSubscribersWorkspace,
  StaffAndRolesWorkspace,
  TradingAccountsWorkspace,
} from './_components/MfdReportsAndData';

interface NavItemDef {
  id: AdminSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeTone?: 'hot' | 'bad' | 'ok' | 'neutral';
}

interface NavGroupDef {
  group: string;
  items: NavItemDef[];
}

const NAV_GROUPS: NavGroupDef[] = [
  {
    group: 'Overview',
    items: [
      { id: 'overview', label: 'Today', icon: LayoutDashboard },
      { id: 'daily-report', label: 'Daily report', icon: Calendar },
      { id: 'range-report', label: 'Date range report', icon: CalendarRange },
      { id: 'live-activity', label: 'Live activity', icon: Radio },
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    group: 'People',
    items: [
      { id: 'users', label: 'Traders', icon: Users },
      { id: 'kyc', label: 'KYC review', icon: FileCheck2, badgeTone: 'hot' },
      { id: 'referrals', label: 'Affiliates', icon: Award, badgeTone: 'ok' },
      { id: 'staff', label: 'Staff & roles', icon: KeyRound },
    ],
  },
  {
    group: 'Trading',
    items: [
      { id: 'accounts', label: 'Accounts', icon: Layers },
      { id: 'positions', label: 'Live positions & risk', icon: Activity, badgeTone: 'neutral' },
      { id: 'instruments', label: 'Instruments & spreads', icon: SlidersHorizontal },
      { id: 'rules', label: 'Margin & trading rules', icon: Power },
    ],
  },
  {
    group: 'Money',
    items: [
      { id: 'transactions', label: 'Payments', icon: CreditCard, badgeTone: 'hot' },
      { id: 'payouts', label: 'Payouts / Withdrawals', icon: Wallet, badgeTone: 'hot' },
      { id: 'payment-settings', label: 'Payment & UPI QR', icon: QrCode },
      { id: 'treasury', label: 'Treasury & Wallets', icon: Scale },
      { id: 'promos', label: 'Coupons & Promos', icon: Gift, badgeTone: 'ok' },
    ],
  },
  {
    group: 'Support & marketing',
    items: [
      { id: 'tickets', label: 'Support tickets', icon: LifeBuoy, badgeTone: 'hot' },
      { id: 'comms', label: 'Broadcasts & Banners', icon: Sparkles },
      { id: 'newsletter', label: 'Newsletter', icon: Mail },
      { id: 'email-templates', label: 'Email templates', icon: FileText },
    ],
  },
  {
    group: 'Content',
    items: [
      { id: 'cms', label: 'Plans & website', icon: Globe },
      { id: 'a11y', label: 'Accessibility', icon: Accessibility },
      { id: 'mobile', label: 'Mobile Apps', icon: Smartphone },
    ],
  },
  {
    group: 'Data',
    items: [
      { id: 'exports', label: 'Exports', icon: Database },
      { id: 'audit', label: 'Audit log', icon: History },
    ],
  },
  {
    group: 'System',
    items: [
      { id: 'system', label: 'Settings', icon: Settings },
      { id: 'health', label: 'System health', icon: HeartPulse },
    ],
  },
];

const LS_SIDEBAR_KEY = 'gt_admin_sidebar_collapsed';
const LS_DENSITY_KEY = 'gt_admin_density';
const LS_BELL_SEEN_KEY = 'gt_admin_bell_seen_sig';

function getAdminLoginUrl(): string {
  if (typeof window === 'undefined') return '/admin/login';
  return window.location.hostname === 'admin.goltree.com' ? '/login' : '/admin/login';
}

function isoDateUtc(offsetDays = 0): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function formatTodayHeading(): string {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function DeltaPill({
  now,
  before,
  money = false,
}: {
  now: number;
  before: number | null;
  money?: boolean;
}) {
  if (before === null) return null;
  const diff = now - before;
  if (diff === 0) return <span className="ac-delta zero">same</span>;
  const abs = Math.abs(diff);
  const label = money ? formatUsdCents(abs) : abs.toLocaleString('en-US');
  return (
    <span
      className={`ac-delta ${diff > 0 ? 'pos' : 'neg'}`}
      title="vs. yesterday"
    >
      {diff > 0 ? '▲ ' : '▼ '}
      {label}
    </span>
  );
}

interface PaletteEntry {
  key: string;
  label: string;
  sub: string;
  kind: 'Workspace' | 'Action' | 'User 360';
  run: () => void;
}

interface GlobalSearchEntry {
  key: string;
  group: 'Users' | 'Trading Accounts' | 'Support Tickets' | 'Transactions';
  title: string;
  subtitle: string;
  meta: string;
  metaTone?: string;
  run: () => void;
}

interface LiveFeedEvent {
  id: string;
  ts: number;
  timeStr: string;
  kind: 'signup' | 'payment' | 'trade' | 'admin' | 'support';
  badgeLabel: string;
  badgeTone: '' | 'ok' | 'bad' | 'warn' | 'info' | 'vio';
  title: string;
  detail: string;
  userId?: string;
  userLabel: string;
}

export default function AdminConsolePage() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [urls, setUrls] = useState(() => getAppUrls(''));
  const [staffMe, setStaffMe] = useState<AdminStaffMe | null>(null);
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [analyticsPayload, setAnalyticsPayload] = useState<AdminAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: 'ok' | 'err' } | null>(null);

  // Shell state
  const [section, setSection] = useState<AdminSection>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navFilter, setNavFilter] = useState('');
  const [compact, setCompact] = useState(false);
  const [utcTime, setUtcTime] = useState('');

  // Top bar utilities
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchCursor, setSearchCursor] = useState(0);
  const [bellOpen, setBellOpen] = useState(false);
  const [bellSeenSig, setBellSeenSig] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [paletteCursor, setPaletteCursor] = useState(0);

  const searchRef = useRef<HTMLInputElement | null>(null);
  const bellRef = useRef<HTMLDivElement | null>(null);
  const paletteListRef = useRef<HTMLDivElement | null>(null);

  // Users directory filters
  const [userSearch, setUserSearch] = useState('');
  const [userKycFilter, setUserKycFilter] = useState('ALL');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');

  // User 360 Drawer & Full-Control Modals
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [addTradeModal, setAddTradeModal] = useState<{
    open: boolean;
    accountId?: string | null;
  }>({ open: false, accountId: null });
  const [editTradeTarget, setEditTradeTarget] = useState<EditableTrade | null>(null);
  const [closeCustomTarget, setCloseCustomTarget] = useState<AdminPosition | null>(null);
  const [manualTxModal, setManualTxModal] = useState<{
    open: boolean;
    userId?: string | null;
  }>({ open: false, userId: null });
  const [editRailTarget, setEditRailTarget] = useState<AdminPaymentMethod | null>(null);

  const flash = useCallback((msg: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ msg, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 4200);
  }, []);

  const redirectToAdminLogin = useCallback(() => {
    if (typeof window === 'undefined') return;
    window.location.replace(getAdminLoginUrl());
  }, []);

  const handleSignOut = useCallback(async () => {
    setSigningOut(true);
    try {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Proceed to login redirect even if logout fails
    } finally {
      redirectToAdminLogin();
    }
  }, [redirectToAdminLogin]);

  // Restore persisted shell preferences
  useEffect(() => {
    setUrls(getAppUrls());
    try {
      if (localStorage.getItem(LS_SIDEBAR_KEY) === '1') setSidebarCollapsed(true);
      if (localStorage.getItem(LS_DENSITY_KEY) === 'compact') setCompact(true);
      setBellSeenSig(localStorage.getItem(LS_BELL_SEEN_KEY) || '');
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(LS_SIDEBAR_KEY, next ? '1' : '0');
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const toggleDensity = useCallback(() => {
    setCompact((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(LS_DENSITY_KEY, next ? 'compact' : 'comfortable');
      } catch {
        // Ignore
      }
      flash(next ? 'Compact layout enabled' : 'Comfortable layout enabled', 'ok');
      return next;
    });
  }, [flash]);

  // Isolated Admin Auth check (/api/admin/auth/me)
  const loadMe = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch('/api/admin/auth/me', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (res.status === 401 || res.status === 403) {
        redirectToAdminLogin();
        return false;
      }
      if (res.ok) {
        const json = (await res.json().catch(() => ({}))) as { user?: AdminStaffMe };
        if (json.user) setStaffMe(json.user);
      }
      return true;
    } catch {
      return true;
    }
  }, [redirectToAdminLogin]);

  // Load live overview & analytics
  const load = useCallback(
    async (manual = false) => {
      if (manual) setSyncing(true);
      try {
        const overviewRes = await fetch('/api/admin/overview', {
          credentials: 'include',
          headers: { Accept: 'application/json' },
        });
        if (overviewRes.status === 401 || overviewRes.status === 403) {
          redirectToAdminLogin();
          return;
        }
        const overviewJson = await overviewRes.json().catch(() => ({}));
        if (!overviewRes.ok) {
          throw new Error(overviewJson?.error || `Request failed (${overviewRes.status})`);
        }
        setData(overviewJson as AdminOverviewData);
        if (overviewJson?.admin) {
          setStaffMe((prev) => prev || (overviewJson.admin as AdminStaffMe));
        }

        const analyticsRes = await apiFetch<AdminAnalyticsPayload>('/api/admin/analytics').catch(
          () => null
        );
        if (analyticsRes) setAnalyticsPayload(analyticsRes);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Admin access required.');
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    [redirectToAdminLogin]
  );

  // Refresh every 30 seconds (exact MFD Today cadence)
  useEffect(() => {
    let active = true;
    void loadMe().then((okAuth) => {
      if (active && okAuth) {
        void load(false);
      }
    });
    const timer = setInterval(() => {
      if (!document.hidden) void load(false);
    }, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [load, loadMe]);

  // Live UTC clock
  useEffect(() => {
    const tick = () => setUtcTime(new Date().toISOString().slice(11, 19) + ' UTC');
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  // Outside click for bell
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Keyboard shortcuts: Ctrl/Cmd+K, /, Esc
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((p) => !p);
        setPaletteQuery('');
        setPaletteCursor(0);
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setSearchFocused(false);
        setBellOpen(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectedUser: AdminUser | null = useMemo(() => {
    if (!data || !selectedUserId) return null;
    return data.users.find((u) => u.id === selectedUserId) ?? null;
  }, [data, selectedUserId]);

  const badgeCount = useCallback(
    (id: AdminSection): number => {
      if (!data) return 0;
      if (id === 'kyc') return data.stats.pendingKycCount;
      if (id === 'transactions') return data.stats.pendingDepositsCount;
      if (id === 'payouts') return data.stats.pendingWithdrawalsCount;
      if (id === 'positions') return data.stats.openPositionsCount;
      if (id === 'tickets') return data.stats.openTicketsCount;
      if (id === 'referrals')
        return (data.commissions ?? []).filter((c) => !c.paidOut).length;
      if (id === 'promos') {
        const list = data.settings['offers.campaigns'];
        return Array.isArray(list)
          ? list.filter((o) => Boolean(o && (o as { active?: boolean }).active)).length
          : 0;
      }
      return 0;
    },
    [data]
  );

  // Today / Yesterday computed telemetry (exact MFD Today view metrics)
  const todayStats = useMemo(() => {
    if (!data) return null;
    const todayKey = isoDateUtc(0);
    const yesterdayKey = isoDateUtc(-1);
    const nowMs = Date.now();
    const cutoff24h = nowMs - 24 * 3600 * 1000;

    const signupsToday = data.users.filter((u) => u.createdAt.slice(0, 10) === todayKey).length;
    const signupsYesterday = data.users.filter(
      (u) => u.createdAt.slice(0, 10) === yesterdayKey
    ).length;

    const depositsTodayCents = data.recentTx
      .filter(
        (t) =>
          t.type === 'DEPOSIT' &&
          t.status === 'COMPLETED' &&
          t.createdAt.slice(0, 10) === todayKey
      )
      .reduce((s, t) => s + t.amountCents, 0);
    const depositsYesterdayCents = data.recentTx
      .filter(
        (t) =>
          t.type === 'DEPOSIT' &&
          t.status === 'COMPLETED' &&
          t.createdAt.slice(0, 10) === yesterdayKey
      )
      .reduce((s, t) => s + t.amountCents, 0);

    const withdrawalsTodayCents = data.recentTx
      .filter(
        (t) =>
          t.type === 'WITHDRAWAL' &&
          t.status === 'COMPLETED' &&
          t.createdAt.slice(0, 10) === todayKey
      )
      .reduce((s, t) => s + t.amountCents, 0);

    const dep24h = data.recentTx
      .filter(
        (t) =>
          t.type === 'DEPOSIT' &&
          t.status === 'COMPLETED' &&
          new Date(t.createdAt).getTime() >= cutoff24h
      )
      .reduce((s, t) => s + t.amountCents, 0);
    const wdr24h = data.recentTx
      .filter(
        (t) =>
          t.type === 'WITHDRAWAL' &&
          t.status === 'COMPLETED' &&
          new Date(t.createdAt).getTime() >= cutoff24h
      )
      .reduce((s, t) => s + t.amountCents, 0);
    const netFlow24hCents = dep24h - wdr24h;

    const closed = data.closedPositions ?? [];
    const closedToday = closed.filter(
      (p) => (p.closedAt || p.openedAt).slice(0, 10) === todayKey
    );
    const closedYesterday = closed.filter(
      (p) => (p.closedAt || p.openedAt).slice(0, 10) === yesterdayKey
    );

    const realizedTodayCents = closedToday.reduce((s, p) => s + p.profitCents, 0);
    const realizedYesterdayCents = closedYesterday.reduce((s, p) => s + p.profitCents, 0);
    const floatingPnlCents =
      data.stats.totalFloatingPnlCents ??
      data.openPositions.reduce((s, p) => s + p.profitCents, 0);

    const realAccountsCount = data.accounts.filter((a) => a.mode === 'REAL').length;
    const demoAccountsCount = data.accounts.filter((a) => a.mode === 'DEMO').length;
    const flaggedCount =
      data.accounts.filter((a) => a.status !== 'ACTIVE').length +
      data.users.filter((u) => u.status !== 'ACTIVE').length;

    const pendingTotalUsdCents = data.pendingTx.reduce((s, t) => s + t.amountCents, 0);

    // Activity by hour (00..23 UTC)
    const hours = Array.from({ length: 24 }, (_, hr) => ({
      hour: hr,
      label: String(hr).padStart(2, '0'),
      trades: 0,
      payments: 0,
      events: 0,
    }));

    const bumpHour = (iso: string | null | undefined, bucket: 'trades' | 'payments' | 'events') => {
      if (!iso) return;
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return;
      const h = d.getUTCHours();
      if (hours[h]) hours[h][bucket] += 1;
    };

    for (const p of data.openPositions) bumpHour(p.openedAt, 'trades');
    for (const p of closed) bumpHour(p.closedAt || p.openedAt, 'trades');
    for (const t of data.recentTx) bumpHour(t.createdAt, 'payments');
    for (const l of data.auditLogs) bumpHour(l.createdAt, 'events');
    for (const u of data.users) {
      if (u.createdAt.slice(0, 10) === todayKey) bumpHour(u.createdAt, 'events');
    }

    const maxHourTotal = Math.max(
      1,
      ...hours.map((h) => h.trades + h.payments + h.events)
    );

    // Best and worst traders (from analytics leaderboard or live/closed positions)
    const traderMap = new Map<
      string,
      {
        userId: string;
        name: string;
        email: string;
        trades: number;
        wins: number;
        pnlCents: number;
      }
    >();

    if (analyticsPayload?.topProfitableTraders?.length) {
      for (const row of analyticsPayload.topProfitableTraders) {
        traderMap.set(row.userId, {
          userId: row.userId,
          name: row.name,
          email: row.email,
          trades: row.trades + row.openCount,
          wins: row.wins,
          pnlCents: row.realizedPnlCents + row.floatingPnlCents,
        });
      }
    }

    for (const p of data.openPositions) {
      if (!p.userId) continue;
      const existing = traderMap.get(p.userId);
      if (!existing) {
        traderMap.set(p.userId, {
          userId: p.userId,
          name: p.userName,
          email: p.userEmail,
          trades: 1,
          wins: p.profitCents > 0 ? 1 : 0,
          pnlCents: p.profitCents,
        });
      }
    }

    for (const p of closed) {
      if (!p.userId) continue;
      if (!traderMap.has(p.userId)) {
        traderMap.set(p.userId, {
          userId: p.userId,
          name: p.userName,
          email: p.userEmail,
          trades: 1,
          wins: p.profitCents > 0 ? 1 : 0,
          pnlCents: p.profitCents,
        });
      }
    }

    const allTraders = Array.from(traderMap.values());
    const topGainers = allTraders
      .filter((t) => t.pnlCents > 0)
      .sort((a, b) => b.pnlCents - a.pnlCents)
      .slice(0, 5);
    const topLosers = allTraders
      .filter((t) => t.pnlCents < 0)
      .sort((a, b) => a.pnlCents - b.pnlCents)
      .slice(0, 5);

    // Live Feed (merged transactions, signups, trades, audit logs)
    const feed: LiveFeedEvent[] = [];
    for (const t of data.recentTx.slice(0, 15)) {
      const ts = new Date(t.createdAt).getTime();
      feed.push({
        id: `tx-${t.id}`,
        ts,
        timeStr: formatDateTime(t.createdAt).slice(-8),
        kind: 'payment',
        badgeLabel: t.type === 'WITHDRAWAL' ? 'Payout' : 'Payment',
        badgeTone: t.status === 'COMPLETED' ? 'ok' : t.status === 'PENDING' ? 'warn' : 'bad',
        title: `${t.type} ${formatUsdCents(t.amountCents)} (${t.status})`,
        detail: `${t.reference} · ${t.method}${t.externalRef ? ` · Ref ${t.externalRef}` : ''}`,
        userId: t.user.id,
        userLabel: `${t.user.firstName} ${t.user.lastName}`,
      });
    }
    for (const u of data.users.slice(0, 10)) {
      const ts = new Date(u.createdAt).getTime();
      feed.push({
        id: `usr-${u.id}`,
        ts,
        timeStr: formatDateTime(u.createdAt).slice(-8),
        kind: 'signup',
        badgeLabel: 'Sign-up',
        badgeTone: 'info',
        title: `New trader registered`,
        detail: `${u.email}${u.country ? ` · ${u.country}` : ''}`,
        userId: u.id,
        userLabel: `${u.firstName} ${u.lastName}`,
      });
    }
    for (const l of data.auditLogs.slice(0, 20)) {
      const ts = new Date(l.createdAt).getTime();
      feed.push({
        id: `aud-${l.id}`,
        ts,
        timeStr: formatDateTime(l.createdAt).slice(-8),
        kind: 'admin',
        badgeLabel: 'Admin',
        badgeTone: l.action.includes('DELETE') || l.action.includes('REJECT') ? 'bad' : '',
        title: l.action.replace(/_/g, ' '),
        detail: l.details,
        userLabel: l.user?.email || 'System',
      });
    }
    feed.sort((a, b) => b.ts - a.ts);

    return {
      signupsToday,
      signupsYesterday,
      depositsTodayCents,
      depositsYesterdayCents,
      withdrawalsTodayCents,
      netFlow24hCents,
      closedTodayCount: closedToday.length,
      closedYesterdayCount: closedYesterday.length,
      realizedTodayCents,
      realizedYesterdayCents,
      floatingPnlCents,
      realAccountsCount,
      demoAccountsCount,
      flaggedCount,
      pendingTotalUsdCents,
      hours,
      maxHourTotal,
      topGainers,
      topLosers,
      feed: feed.slice(0, 30),
    };
  }, [data, analyticsPayload]);

  // Critical Audit Events for Notifications Bell
  const criticalAuditEvents = useMemo(() => {
    if (!data) return [];
    return data.auditLogs
      .filter((l) => {
        const a = l.action.toUpperCase();
        return (
          a.includes('DELETE') ||
          a.includes('IMPERSONATE') ||
          a.includes('FORCE_CLOSE') ||
          a.includes('GLOBAL_CLOSE') ||
          a.includes('REVOKE') ||
          a.includes('ADMIN_UPDATE_USER') ||
          a.includes('SETTINGS')
        );
      })
      .slice(0, 5);
  }, [data]);

  const urgentNotificationCount = useMemo(() => {
    if (!data) return 0;
    return (
      data.stats.pendingWithdrawalsCount +
      data.stats.pendingDepositsCount +
      data.stats.pendingKycCount +
      data.stats.openTicketsCount
    );
  }, [data]);

  const bellCurrentSig = useMemo(() => {
    if (!data) return '';
    return `${data.stats.pendingWithdrawalsCount}:${data.stats.pendingDepositsCount}:${data.stats.pendingKycCount}:${data.stats.openTicketsCount}:${criticalAuditEvents[0]?.id || ''}`;
  }, [data, criticalAuditEvents]);

  const showBellUnread = urgentNotificationCount > 0 && bellSeenSig !== bellCurrentSig;

  const markBellRead = () => {
    setBellSeenSig(bellCurrentSig);
    try {
      localStorage.setItem(LS_BELL_SEEN_KEY, bellCurrentSig);
    } catch {
      // Ignore
    }
  };

  // Global Search Results
  const globalEntries = useMemo<GlobalSearchEntry[]>(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!data || !q) return [];
    const out: GlobalSearchEntry[] = [];

    data.users
      .filter(
        (u) =>
          u.email.toLowerCase().includes(q) ||
          `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) ||
          u.id.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .forEach((u) => {
        out.push({
          key: `u-${u.id}`,
          group: 'Users',
          title: `${u.firstName} ${u.lastName}`,
          subtitle: `${u.email} · ${u.kycStatus}`,
          meta: formatUsdCents(u.walletBalanceCents),
          metaTone: 'ac-up',
          run: () => {
            setSelectedUserId(u.id);
            setGlobalQuery('');
            setSearchFocused(false);
          },
        });
      });

    data.accounts
      .filter(
        (a) =>
          String(a.number).includes(q) ||
          a.type.toLowerCase().includes(q) ||
          (a.nickname || '').toLowerCase().includes(q) ||
          a.user.email.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .forEach((a) => {
        out.push({
          key: `acc-${a.id}`,
          group: 'Trading Accounts',
          title: `#${a.number} · ${a.mode} ${a.type}`,
          subtitle: `${a.user.firstName} ${a.user.lastName} (${a.user.email})`,
          meta: formatUsdCents(a.balanceCents),
          metaTone: 'text-[#947840] dark:text-[#D8BE86]',
          run: () => {
            setSelectedUserId(a.user.id);
            setGlobalQuery('');
            setSearchFocused(false);
          },
        });
      });

    data.tickets
      .filter(
        (t) =>
          t.subject.toLowerCase().includes(q) ||
          String(t.number).includes(q) ||
          t.user.email.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .forEach((t) => {
        out.push({
          key: `tk-${t.id}`,
          group: 'Support Tickets',
          title: `#${t.number} · ${t.subject}`,
          subtitle: `${t.user.email} · ${t.priority}`,
          meta: t.status,
          metaTone: t.status === 'OPEN' ? 'ac-down' : 'ac-warn-t',
          run: () => {
            setSection('tickets');
            setGlobalQuery('');
            setSearchFocused(false);
          },
        });
      });

    data.recentTx
      .filter(
        (t) =>
          t.reference.toLowerCase().includes(q) ||
          (t.externalRef || '').toLowerCase().includes(q) ||
          t.user.email.toLowerCase().includes(q) ||
          t.method.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .forEach((t) => {
        out.push({
          key: `tx-${t.id}`,
          group: 'Transactions',
          title: `${t.reference} · ${t.type}`,
          subtitle: `${t.user.email} · ${t.status}`,
          meta: formatUsdCents(t.amountCents),
          metaTone: t.type === 'DEPOSIT' ? 'ac-up' : 'text-[#947840] dark:text-[#D8BE86]',
          run: () => {
            setSection(t.type === 'WITHDRAWAL' ? 'payouts' : 'transactions');
            setGlobalQuery('');
            setSearchFocused(false);
          },
        });
      });

    return out;
  }, [data, globalQuery]);

  useEffect(() => {
    setSearchCursor(0);
  }, [globalQuery]);

  const groupedSearch = useMemo(() => {
    const groups: {
      name: GlobalSearchEntry['group'];
      items: { entry: GlobalSearchEntry; flatIdx: number }[];
    }[] = [];
    const map = new Map<
      GlobalSearchEntry['group'],
      { entry: GlobalSearchEntry; flatIdx: number }[]
    >();
    globalEntries.forEach((entry, flatIdx) => {
      const list = map.get(entry.group) || [];
      list.push({ entry, flatIdx });
      map.set(entry.group, list);
    });
    for (const name of ['Users', 'Trading Accounts', 'Support Tickets', 'Transactions'] as const) {
      const items = map.get(name);
      if (items && items.length > 0) groups.push({ name, items });
    }
    return groups;
  }, [globalEntries]);

  // Command Palette entries
  const paletteEntries = useMemo<PaletteEntry[]>(() => {
    if (!data) return [];
    const q = paletteQuery.trim().toLowerCase();
    const entries: PaletteEntry[] = [];

    for (const grp of NAV_GROUPS) {
      for (const item of grp.items) {
        if (
          !q ||
          item.label.toLowerCase().includes(q) ||
          grp.group.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q)
        ) {
          entries.push({
            key: `ws-${item.id}`,
            label: item.label,
            sub: grp.group,
            kind: 'Workspace',
            run: () => setSection(item.id),
          });
        }
      }
    }

    const quickActions: { label: string; sub: string; run: () => void }[] = [
      { label: 'Refresh Data', sub: 'Reload live overview & analytics', run: () => void load(true) },
      { label: 'Configure UPI & QR Code', sub: 'Edit UPI ID, INR rate, QR image', run: () => setSection('payment-settings') },
      {
        label: 'Export Traders CSV',
        sub: `${data.users.length} registered traders`,
        run: () => {
          exportCsv(
            `goltree-traders-${new Date().toISOString().slice(0, 10)}.csv`,
            ['ID', 'First Name', 'Last Name', 'Email', 'Role', 'Status', 'KYC', 'Wallet USD', 'Accounts', 'Joined'],
            data.users.map((u) => [
              u.id,
              u.firstName,
              u.lastName,
              u.email,
              u.role,
              u.status,
              u.kycStatus,
              (u.walletBalanceCents / 100).toFixed(2),
              u.accountsCount,
              u.createdAt,
            ])
          );
          flash(`Exported ${data.users.length} traders to CSV.`, 'ok');
        },
      },
      {
        label: `Switch to ${resolvedTheme === 'dark' ? 'Light' : 'Dark'} mode`,
        sub: 'Matte Obsidian & Champagne-Gold toggle',
        run: toggleTheme,
      },
      {
        label: `Switch to ${compact ? 'Comfortable' : 'Compact'} density`,
        sub: 'Table & card spacing',
        run: toggleDensity,
      },
      {
        label: `${sidebarCollapsed ? 'Expand' : 'Collapse'} sidebar rail`,
        sub: 'Toggle mini navigation',
        run: toggleSidebarCollapsed,
      },
      { label: 'Create New Trader', sub: 'Provision user, wallet & account', run: () => setCreateUserOpen(true) },
      {
        label: 'Add Manual Trade',
        sub: 'Insert open or closed position',
        run: () => setAddTradeModal({ open: true, accountId: null }),
      },
      {
        label: 'Manual Transaction / Adjustment',
        sub: 'Credit or debit wallet/account',
        run: () => setManualTxModal({ open: true, userId: null }),
      },
      { label: 'Sign Out', sub: 'End isolated admin session', run: () => void handleSignOut() },
    ];

    for (const act of quickActions) {
      if (!q || act.label.toLowerCase().includes(q) || act.sub.toLowerCase().includes(q)) {
        entries.push({
          key: `act-${act.label}`,
          label: act.label,
          sub: act.sub,
          kind: 'Action',
          run: act.run,
        });
      }
    }

    if (q) {
      data.users
        .filter(
          (u) =>
            u.email.toLowerCase().includes(q) ||
            `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) ||
            u.id.toLowerCase().includes(q) ||
            u.accounts.some((a) => String(a.number).includes(q))
        )
        .slice(0, 6)
        .forEach((u) => {
          entries.push({
            key: `pal-u-${u.id}`,
            label: `${u.firstName} ${u.lastName} (${u.email})`,
            sub: `${formatUsdCents(u.walletBalanceCents)} · ${u.accountsCount} acct(s) · KYC ${u.kycStatus}`,
            kind: 'User 360',
            run: () => setSelectedUserId(u.id),
          });
        });
    }

    return entries;
  }, [
    data,
    paletteQuery,
    load,
    flash,
    resolvedTheme,
    toggleTheme,
    compact,
    toggleDensity,
    sidebarCollapsed,
    toggleSidebarCollapsed,
    handleSignOut,
  ]);

  useEffect(() => {
    setPaletteCursor((prev) => Math.min(prev, Math.max(0, paletteEntries.length - 1)));
  }, [paletteEntries.length]);

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = userSearch.trim().toLowerCase();
    return data.users.filter((u) => {
      if (userKycFilter !== 'ALL' && u.kycStatus !== userKycFilter) return false;
      if (userRoleFilter !== 'ALL' && u.role !== userRoleFilter) return false;
      if (userStatusFilter !== 'ALL' && u.status !== userStatusFilter) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q) ||
        u.accounts.some((a) => String(a.number).includes(q))
      );
    });
  }, [data, userSearch, userKycFilter, userRoleFilter, userStatusFilter]);

  if (loading) {
    return (
      <div className="ac-root flex flex-col items-center justify-center gap-3 min-h-screen">
        <div className="h-8 w-8 rounded-full border-2 border-[#E2DDD2] dark:border-[#24242C] border-t-[#947840] dark:border-t-[#C8AC70] animate-spin" />
        <span className="ac-small ac-muted">Loading Goltree Admin Console…</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="ac-root flex items-center justify-center min-h-screen p-4">
        <div className="ac-card max-w-md w-full p-8 text-center space-y-4">
          <div className="h-12 w-12 rounded-2xl bg-[#E11D48]/12 text-[#E11D48] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold">Admin Access Required</h1>
          <p className="ac-small ac-muted">
            {error || 'Sign in with a Goltree staff administrator account to open the console.'}
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <a href={getAdminLoginUrl()} className="ac-btn primary">
              Staff Sign In
            </a>
            <button type="button" onClick={() => void load(true)} className="ac-btn">
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeStaff = staffMe || data.admin || null;
  const staffInitials = activeStaff
    ? `${activeStaff.firstName?.[0] || ''}${activeStaff.lastName?.[0] || ''}`.toUpperCase() || 'GA'
    : 'GA';
  const staffFullName = activeStaff
    ? `${activeStaff.firstName} ${activeStaff.lastName}`.trim()
    : 'Administrator';
  const terminalOrdersEnabled = Boolean(data.settings['terminal.ordersEnabled'] ?? true);

  const renderSidebarContent = (isMobile = false) => {
    const mini = sidebarCollapsed && !isMobile;
    return (
      <>
        <div className="ac-brand">
          <img
            src="/images/goltree-logo.png"
            alt="Goltree"
            className="w-8 h-8 rounded-full object-contain shrink-0"
          />
          <span className="ac-brand-text min-w-0">
            Goltree
            <small>Admin console</small>
          </span>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="ac-icon-btn ac-side-x"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="ac-side-tools">
          <input
            type="search"
            value={navFilter}
            onChange={(e) => setNavFilter(e.target.value)}
            placeholder="Filter menu…"
            aria-label="Filter menu"
            className="ac-nav-filter"
          />
          {!isMobile && (
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              title={mini ? 'Expand menu' : 'Collapse menu'}
              aria-label={mini ? 'Expand menu' : 'Collapse menu'}
              aria-pressed={mini}
              className="ac-icon-btn"
            >
              {mini ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          )}
        </div>

        <nav className="ac-nav" aria-label="Sections">
          {NAV_GROUPS.map((grp) => {
            const q = navFilter.trim().toLowerCase();
            const items = grp.items.filter(
              (i) =>
                !q ||
                i.label.toLowerCase().includes(q) ||
                grp.group.toLowerCase().includes(q) ||
                i.id.toLowerCase().includes(q)
            );
            if (!items.length) return null;
            return (
              <div key={grp.group} className="ac-nav-group">
                <div className="t">{grp.group}</div>
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  const count = badgeCount(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setMobileNavOpen(false);
                      }}
                      title={mini ? `${grp.group} · ${item.label}` : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={`ac-nav-item ${active ? 'on' : ''}`}
                    >
                      <Icon />
                      <span className="lbl">{item.label}</span>
                      {count > 0 && (
                        <span
                          className={`ac-nav-cnt ${
                            item.badgeTone === 'hot'
                              ? 'hot'
                              : item.badgeTone === 'bad'
                              ? 'bad'
                              : item.badgeTone === 'ok'
                              ? 'ok'
                              : ''
                          }`}
                        >
                          {count > 999 ? '999+' : count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="ac-side-foot">
          <span className="ac-avatar" title={`${staffFullName} (${activeStaff?.email || 'Admin'})`}>
            {staffInitials}
          </span>
          <span className="who">
            <b>{staffFullName}</b>
            <span className="ac-subtle">{activeStaff?.email || 'admin@goltree.com'}</span>
          </span>
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            title="Sign out"
            aria-label="Sign out"
            className="ac-icon-btn"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </>
    );
  };

  return (
    <div
      className="ac-root"
      data-density={compact ? 'compact' : 'comfortable'}
      data-side={sidebarCollapsed ? 'mini' : 'full'}
    >
      <div className="ac-app">
        {/* Desktop Sidebar */}
        <aside className="ac-side ac-side-desktop" aria-label="Admin navigation">
          {renderSidebarContent(false)}
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-[#050507]/70 backdrop-blur-[2px]"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="ac-side relative z-10 w-[280px] max-w-[86vw] h-[100dvh] shadow-2xl">
              {renderSidebarContent(true)}
            </aside>
          </div>
        )}

        {/* Main Column */}
        <div className="ac-main">
          {/* Top Bar (Exact MFD layout) */}
          <header className="ac-top">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="ac-icon-btn ac-menu-btn"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            {/* Global Search (/) */}
            <div className="ac-search">
              <Search className="ac-search-ic" />
              <input
                ref={searchRef}
                type="search"
                value={globalQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setGlobalQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (!globalEntries.length) return;
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSearchCursor((c) => Math.min(globalEntries.length - 1, c + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSearchCursor((c) => Math.max(0, c - 1));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    const hit = globalEntries[searchCursor] || globalEntries[0];
                    if (hit) hit.run();
                    searchRef.current?.blur();
                  } else if (e.key === 'Escape') {
                    setSearchFocused(false);
                    searchRef.current?.blur();
                  }
                }}
                placeholder="Search traders, e-mails, #accounts, UTRs, tickets…"
                aria-label="Global search"
              />
              <kbd>/</kbd>

              {searchFocused && globalQuery.trim().length > 0 && (
                <div className="ac-search-results">
                  {groupedSearch.length === 0 ? (
                    <div className="ac-empty">
                      No matches for &ldquo;{globalQuery}&rdquo;.
                    </div>
                  ) : (
                    groupedSearch.map((grp) => (
                      <div key={grp.name}>
                        <div className="grp">{grp.name}</div>
                        {grp.items.map(({ entry, flatIdx }) => (
                          <button
                            key={entry.key}
                            type="button"
                            onMouseDown={() => entry.run()}
                            onMouseEnter={() => setSearchCursor(flatIdx)}
                            className={`res ${searchCursor === flatIdx ? 'sel' : ''}`}
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-[13px] truncate">
                                {entry.title}
                              </div>
                              <small className="truncate">{entry.subtitle}</small>
                            </div>
                            <span
                              className={`ac-num ac-xs font-bold shrink-0 ${entry.metaTone || ''}`}
                            >
                              {entry.meta}
                            </span>
                          </button>
                        ))}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Top-right tools */}
            <div className="ac-top-right">
              {!terminalOrdersEnabled && (
                <button
                  type="button"
                  onClick={() => setSection('rules')}
                  className="ac-btn sm danger hidden xl:inline-flex"
                >
                  <Power className="w-3.5 h-3.5" /> Orders PAUSED
                </button>
              )}

              <span className="ac-clock">
                <span className="ac-live-dot" title="Live sync" />
                {utcTime || '—'}
              </span>

              {/* Notifications Bell */}
              <div className="ac-bell-wrap" ref={bellRef}>
                <button
                  type="button"
                  onClick={() => setBellOpen((o) => !o)}
                  title="Notifications"
                  aria-label="Notifications"
                  aria-expanded={bellOpen}
                  className="ac-icon-btn relative"
                >
                  <Bell className="w-4 h-4" />
                  {showBellUnread && (
                    <span className="ac-bell-n">
                      {urgentNotificationCount > 99 ? '99+' : urgentNotificationCount}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="ac-bell-panel" role="dialog" aria-label="Notifications">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-[#E2DDD2] dark:border-[#24242C] bg-[#F3F1EC] dark:bg-[#0E0E12]">
                      <b className="text-[13px]">Notifications</b>
                      <button
                        type="button"
                        onClick={markBellRead}
                        className="ac-btn sm ghost"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div>
                      {[
                        {
                          label: 'Payments to verify',
                          count: data.stats.pendingDepositsCount,
                          target: 'transactions' as AdminSection,
                        },
                        {
                          label: 'Withdrawal requests',
                          count: data.stats.pendingWithdrawalsCount,
                          target: 'payouts' as AdminSection,
                        },
                        {
                          label: 'KYC to review',
                          count: data.stats.pendingKycCount,
                          target: 'kyc' as AdminSection,
                        },
                        {
                          label: 'Open support tickets',
                          count: data.stats.openTicketsCount,
                          target: 'tickets' as AdminSection,
                        },
                      ].map((row) => (
                        <button
                          key={row.label}
                          type="button"
                          onClick={() => {
                            setSection(row.target);
                            setBellOpen(false);
                          }}
                          className="ac-queue"
                        >
                          <span>{row.label}</span>
                          <span className={`n ${row.count > 0 ? 'hot' : 'ac-subtle'}`}>
                            {row.count}
                          </span>
                        </button>
                      ))}
                    </div>
                    {criticalAuditEvents.length > 0 && (
                      <div className="border-t border-[#E2DDD2] dark:border-[#24242C]">
                        <div className="px-4 py-2 text-[10.5px] font-bold uppercase tracking-wider text-[#7C776D] bg-[#F3F1EC] dark:bg-[#0E0E12] flex items-center justify-between">
                          <span className="inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 text-[#B45309]" />
                            Critical audit
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSection('audit');
                              setBellOpen(false);
                            }}
                            className="text-[#947840] dark:text-[#D8BE86] hover:underline normal-case"
                          >
                            View all
                          </button>
                        </div>
                        <div className="max-h-44 overflow-y-auto divide-y divide-[#E2DDD2] dark:divide-[#24242C]">
                          {criticalAuditEvents.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => {
                                setSection('audit');
                                setBellOpen(false);
                              }}
                              className="w-full text-left px-4 py-2 hover:bg-[#EAE6DC] dark:hover:bg-[#1D1D24]"
                            >
                              <div className="flex justify-between gap-2 text-[11px]">
                                <span className="ac-num font-bold text-[#947840] dark:text-[#D8BE86] truncate">
                                  {ev.action}
                                </span>
                                <span className="ac-num ac-subtle shrink-0">
                                  {formatDateTime(ev.createdAt).slice(-8)}
                                </span>
                              </div>
                              <div className="ac-xs ac-muted truncate mt-0.5">
                                {ev.user?.email || 'System'} · {ev.details}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setPaletteOpen(true);
                  setPaletteQuery('');
                  setPaletteCursor(0);
                }}
                title="Go to… (Ctrl+K)"
                aria-label="Open command palette"
                className="ac-icon-btn"
              >
                <Command className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={toggleDensity}
                title={compact ? 'Switch to comfortable layout' : 'Switch to compact layout'}
                aria-label="Switch density"
                aria-pressed={compact}
                className="ac-icon-btn hidden sm:inline-grid"
              >
                <Rows3 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => void load(true)}
                title="Refresh now"
                aria-label="Refresh now"
                className="ac-icon-btn"
              >
                <RefreshCw
                  className={`w-4 h-4 ${syncing ? 'animate-spin text-[#947840] dark:text-[#D8BE86]' : ''}`}
                />
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                title={resolvedTheme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode'}
                aria-label="Toggle theme"
                className="ac-icon-btn"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="w-4 h-4 text-[#D8BE86]" />
                ) : (
                  <Moon className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                )}
              </button>

              <a
                href={urls.dashboard}
                target="_blank"
                rel="noopener noreferrer"
                className="ac-btn sm hidden md:inline-flex"
              >
                PA <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={urls.terminal}
                target="_blank"
                rel="noopener noreferrer"
                className="ac-btn sm hidden md:inline-flex"
              >
                Terminal <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </header>

          {/* Main Workspace View */}
          <main className="ac-content" tabIndex={-1}>
            {/* ==================== GROUP 1: OVERVIEW (EXACT MFD TODAY) ==================== */}
            {section === 'overview' && todayStats && (
              <div>
                {/* Page Header: Today + pulsing champagne-gold dot + date + Report for another date */}
                <div className="ac-ph">
                  <div>
                    <h1>
                      Today <span className="ac-live-dot" title="Live" />
                    </h1>
                    <p>{formatTodayHeading()} · refreshes every 30 seconds</p>
                  </div>
                  <div className="ac-actions">
                    <button
                      type="button"
                      onClick={() => setSection('daily-report')}
                      className="ac-btn"
                    >
                      <Calendar className="w-4 h-4" /> Report for another date
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('payment-settings')}
                      className="ac-btn"
                    >
                      <QrCode className="w-4 h-4" /> UPI &amp; QR Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreateUserOpen(true)}
                      className="ac-btn primary"
                    >
                      <UserPlus className="w-4 h-4" /> Create Trader
                    </button>
                  </div>
                </div>

                {/* Top 2:1 Grid: Waiting for you + Right now */}
                <div className="ac-grid ac-g-21 mb-4">
                  <div className="ac-card">
                    <div className="ac-card-h">
                      <h2>Waiting for you</h2>
                    </div>
                    <div>
                      {[
                        {
                          label: 'Payments to verify',
                          count: data.stats.pendingDepositsCount,
                          target: 'transactions' as AdminSection,
                        },
                        {
                          label: 'Withdrawal requests',
                          count: data.stats.pendingWithdrawalsCount,
                          target: 'payouts' as AdminSection,
                        },
                        {
                          label: 'KYC to review',
                          count: data.stats.pendingKycCount,
                          target: 'kyc' as AdminSection,
                        },
                        {
                          label: 'Open support tickets',
                          count: data.stats.openTicketsCount,
                          target: 'tickets' as AdminSection,
                        },
                        {
                          label: 'Flagged / Frozen accounts',
                          count: todayStats.flaggedCount,
                          target: 'accounts' as AdminSection,
                        },
                      ].map((q) => (
                        <button
                          key={q.label}
                          type="button"
                          onClick={() => setSection(q.target)}
                          className="ac-queue"
                        >
                          <span>{q.label}</span>
                          <span className={`n ${q.count > 0 ? 'hot' : 'ac-subtle'}`}>
                            {q.count.toLocaleString('en-US')}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="ac-card">
                    <div className="ac-card-h">
                      <h2>Right now</h2>
                    </div>
                    <div className="ac-card-b">
                      <dl className="ac-kv">
                        <dt>Online / Active Sessions</dt>
                        <dd>
                          <b className="ac-num">
                            {(data.activeSessions?.length ?? 0).toLocaleString('en-US')}
                          </b>{' '}
                          <button
                            type="button"
                            onClick={() => setSection('live-activity')}
                            className="ac-xs text-[#947840] dark:text-[#D8BE86] hover:underline font-medium"
                          >
                            see who
                          </button>
                        </dd>
                        <dt>Open Positions</dt>
                        <dd>
                          <b className="ac-num">
                            {data.stats.openPositionsCount.toLocaleString('en-US')}
                          </b>{' '}
                          <button
                            type="button"
                            onClick={() => setSection('positions')}
                            className="ac-xs text-[#947840] dark:text-[#D8BE86] hover:underline font-medium"
                          >
                            view
                          </button>
                        </dd>
                        <dt>Live Real Accounts</dt>
                        <dd>
                          <b className="ac-num">
                            {todayStats.realAccountsCount.toLocaleString('en-US')}
                          </b>
                        </dd>
                        <dt>Demo Accounts</dt>
                        <dd>
                          <b className="ac-num">
                            {todayStats.demoAccountsCount.toLocaleString('en-US')}
                          </b>
                        </dd>
                        <dt>24h Net Flow</dt>
                        <dd>
                          <b
                            className={`ac-num ${
                              todayStats.netFlow24hCents >= 0 ? 'ac-up' : 'ac-down'
                            }`}
                          >
                            {formatUsdCents(todayStats.netFlow24hCents, { sign: true })}
                          </b>
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>

                {/* Exact MFD .ac-kpis Strip with vs yesterday delta pills */}
                <div className="ac-kpis">
                  <button
                    type="button"
                    onClick={() => setSection('users')}
                    className="ac-kpi"
                  >
                    <div className="k">
                      <span>New sign-ups</span>
                      <DeltaPill
                        now={todayStats.signupsToday}
                        before={todayStats.signupsYesterday}
                      />
                    </div>
                    <div className="v">{todayStats.signupsToday.toLocaleString('en-US')}</div>
                    <div className="s">
                      {todayStats.signupsYesterday} yesterday · {data.stats.totalUsers} total
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('users')}
                    className="ac-kpi"
                  >
                    <div className="k">
                      <span>Total traders</span>
                    </div>
                    <div className="v">{data.stats.totalUsers.toLocaleString('en-US')}</div>
                    <div className="s">
                      {data.stats.verifiedUsers} KYC verified · {data.accounts.length} accounts
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('transactions')}
                    className="ac-kpi"
                  >
                    <div className="k">
                      <span>Approved deposits</span>
                      <DeltaPill
                        now={todayStats.depositsTodayCents}
                        before={todayStats.depositsYesterdayCents}
                        money
                      />
                    </div>
                    <div className="v ac-up">
                      {formatUsdCents(data.stats.completedDepositsCents)}
                    </div>
                    <div className="s">
                      Today {formatUsdCents(todayStats.depositsTodayCents)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('transactions')}
                    className="ac-kpi"
                  >
                    <div className="k">
                      <span>Payments waiting</span>
                    </div>
                    <div
                      className={`v ${
                        data.stats.pendingDepositsCount + data.stats.pendingWithdrawalsCount > 0
                          ? 'ac-warn-t'
                          : ''
                      }`}
                    >
                      {(
                        data.stats.pendingDepositsCount + data.stats.pendingWithdrawalsCount
                      ).toLocaleString('en-US')}
                    </div>
                    <div className="s">
                      {formatUsdCents(todayStats.pendingTotalUsdCents)} in queue
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('positions')}
                    className="ac-kpi"
                  >
                    <div className="k">
                      <span>Open positions</span>
                    </div>
                    <div className="v">
                      {data.stats.openPositionsCount.toLocaleString('en-US')}
                    </div>
                    <div className="s">
                      Floating{' '}
                      <span
                        className={
                          todayStats.floatingPnlCents >= 0 ? 'ac-up font-semibold' : 'ac-down font-semibold'
                        }
                      >
                        {formatUsdCents(todayStats.floatingPnlCents, { sign: true })}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('positions')}
                    className="ac-kpi"
                  >
                    <div className="k">
                      <span>Closed trades</span>
                      <DeltaPill
                        now={todayStats.closedTodayCount}
                        before={todayStats.closedYesterdayCount}
                      />
                    </div>
                    <div className="v">{todayStats.closedTodayCount.toLocaleString('en-US')}</div>
                    <div className="s">
                      {(analyticsPayload?.summary.closedPositionsCount ??
                        data.closedPositions?.length ??
                        0)}{' '}
                      settled · {(analyticsPayload?.summary.totalVolumeLots ?? 0).toFixed(2)} lots
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('analytics')}
                    className="ac-kpi"
                  >
                    <div className="k">
                      <span>Traders P&amp;L</span>
                      <DeltaPill
                        now={todayStats.realizedTodayCents}
                        before={todayStats.realizedYesterdayCents}
                        money
                      />
                    </div>
                    <div
                      className={`v ${
                        todayStats.realizedTodayCents + todayStats.floatingPnlCents >= 0
                          ? 'ac-up'
                          : 'ac-down'
                      }`}
                    >
                      {formatUsdCents(
                        todayStats.realizedTodayCents + todayStats.floatingPnlCents,
                        { sign: true }
                      )}
                    </div>
                    <div className="s">
                      Realized today {formatUsdCents(todayStats.realizedTodayCents, { sign: true })}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('payouts')}
                    className="ac-kpi"
                  >
                    <div className="k">
                      <span>Withdrawals paid</span>
                    </div>
                    <div className="v">
                      {formatUsdCents(data.stats.completedWithdrawalsCents)}
                    </div>
                    <div className="s">
                      {data.stats.pendingWithdrawalsCount} pending · today{' '}
                      {formatUsdCents(todayStats.withdrawalsTodayCents)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('kyc')}
                    className="ac-kpi"
                  >
                    <div className="k">
                      <span>KYC verified</span>
                    </div>
                    <div className="v ac-up">{data.stats.verifiedUsers.toLocaleString('en-US')}</div>
                    <div className="s">{data.stats.pendingKycCount} waiting review</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('tickets')}
                    className="ac-kpi"
                  >
                    <div className="k">
                      <span>Support open</span>
                    </div>
                    <div className={`v ${data.stats.openTicketsCount > 0 ? 'ac-warn-t' : ''}`}>
                      {data.stats.openTicketsCount.toLocaleString('en-US')}
                    </div>
                    <div className="s">{data.tickets.length} total tickets</div>
                  </button>
                </div>

                {/* 2-Column Row: Activity by Hour + Best and Worst Traders Today */}
                <div className="ac-grid ac-g2">
                  {/* Activity by Hour Crisp Bar Chart */}
                  <div className="ac-card">
                    <div className="ac-card-h">
                      <h2>Activity by hour</h2>
                      <div className="flex items-center gap-3 text-[11px] text-[#7C776D]">
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2.5 w-2.5 rounded-xs bg-[#947840] dark:bg-[#C8AC70]" /> Events
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2.5 w-2.5 rounded-xs bg-[#089981]" /> Trades
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2.5 w-2.5 rounded-xs bg-[#D97706]" /> Payments
                        </span>
                        <span className="ac-num">UTC</span>
                      </div>
                    </div>
                    <div className="ac-card-b">
                      <div className="h-[224px] flex items-end gap-1 pt-4 pb-1">
                        {todayStats.hours.map((h) => {
                          const total = h.trades + h.payments + h.events;
                          const pct = Math.max(total > 0 ? 6 : 2, (total / todayStats.maxHourTotal) * 100);
                          const evPct = total > 0 ? (h.events / total) * 100 : 0;
                          const trPct = total > 0 ? (h.trades / total) * 100 : 0;
                          const pyPct = total > 0 ? (h.payments / total) * 100 : 0;
                          return (
                            <div
                              key={h.hour}
                              className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group min-w-0"
                              title={`${h.label}:00 UTC — ${h.trades} trades, ${h.payments} payments, ${h.events} events`}
                            >
                              <div className="w-full flex-1 flex items-end">
                                <div
                                  style={{ height: `${pct}%` }}
                                  className={`w-full rounded-t-[4px] overflow-hidden flex flex-col justify-end transition-opacity ${
                                    total === 0
                                      ? 'bg-[#E6E2D7] dark:bg-[#24242C]'
                                      : 'group-hover:opacity-85'
                                  }`}
                                >
                                  {pyPct > 0 && (
                                    <div
                                      style={{ height: `${pyPct}%` }}
                                      className="w-full bg-[#D97706]"
                                    />
                                  )}
                                  {trPct > 0 && (
                                    <div
                                      style={{ height: `${trPct}%` }}
                                      className="w-full bg-[#089981]"
                                    />
                                  )}
                                  {evPct > 0 && (
                                    <div
                                      style={{ height: `${evPct}%` }}
                                      className="w-full bg-[#947840] dark:bg-[#C8AC70]"
                                    />
                                  )}
                                </div>
                              </div>
                              <span className="ac-num text-[9.5px] text-[#7C776D]">
                                {h.hour % 3 === 0 ? h.label : ''}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Best and Worst Traders Today */}
                  <div className="ac-card">
                    <div className="ac-card-h">
                      <h2>Best and worst traders today</h2>
                      <button
                        type="button"
                        onClick={() => setSection('analytics')}
                        className="ac-btn sm ghost"
                      >
                        Leaderboard
                      </button>
                    </div>
                    <div className="ac-card-b flush">
                      <div className="px-4 pt-2.5 pb-1 ac-xs ac-subtle font-semibold uppercase tracking-wider">
                        Most profit
                      </div>
                      {todayStats.topGainers.length === 0 ? (
                        <div className="px-4 py-4 ac-small ac-subtle">
                          No profitable trades recorded yet today.
                        </div>
                      ) : (
                        <div className="ac-tw">
                          <table className="ac-t">
                            <tbody>
                              {todayStats.topGainers.map((tr) => (
                                <tr key={`g-${tr.userId}`}>
                                  <td>
                                    <div className="two">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedUserId(tr.userId)}
                                        className="ac-who-link"
                                      >
                                        {tr.name}
                                      </button>
                                      <small>{tr.email}</small>
                                    </div>
                                  </td>
                                  <td className="r ac-nowrap">
                                    <span className="ac-num">{tr.trades}</span>{' '}
                                    <span className="ac-xs ac-subtle">{tr.wins} won</span>
                                  </td>
                                  <td className="r ac-nowrap">
                                    <span className="ac-num ac-b ac-up">
                                      {formatUsdCents(tr.pnlCents, { sign: true })}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      <div className="px-4 pt-3 pb-1 ac-xs ac-subtle font-semibold uppercase tracking-wider border-t border-[#E2DDD2] dark:border-[#24242C]">
                        Most loss
                      </div>
                      {todayStats.topLosers.length === 0 ? (
                        <div className="px-4 py-4 ac-small ac-subtle">
                          No losing trades recorded yet today.
                        </div>
                      ) : (
                        <div className="ac-tw">
                          <table className="ac-t">
                            <tbody>
                              {todayStats.topLosers.map((tr) => (
                                <tr key={`l-${tr.userId}`}>
                                  <td>
                                    <div className="two">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedUserId(tr.userId)}
                                        className="ac-who-link"
                                      >
                                        {tr.name}
                                      </button>
                                      <small>{tr.email}</small>
                                    </div>
                                  </td>
                                  <td className="r ac-nowrap">
                                    <span className="ac-num">{tr.trades}</span>{' '}
                                    <span className="ac-xs ac-subtle">{tr.wins} won</span>
                                  </td>
                                  <td className="r ac-nowrap">
                                    <span className="ac-num ac-b ac-down">
                                      {formatUsdCents(tr.pnlCents, { sign: true })}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom Card: Live Feed Timeline */}
                <div className="ac-card mt-4">
                  <div className="ac-card-h">
                    <h2>Live feed</h2>
                    <button
                      type="button"
                      onClick={() => setSection('daily-report')}
                      className="ac-btn sm"
                    >
                      Full day
                    </button>
                  </div>
                  {todayStats.feed.length === 0 ? (
                    <div className="ac-empty">
                      <b>Nothing recorded yet</b>
                      Events appear here as traders sign up, deposit, and place trades.
                    </div>
                  ) : (
                    <ul className="ac-tl">
                      {todayStats.feed.map((ev) => (
                        <li key={ev.id}>
                          <span className="when">{ev.timeStr}</span>
                          <span className="ic">
                            {ev.kind === 'payment' ? (
                              <ArrowDownLeft className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" />
                            ) : ev.kind === 'signup' ? (
                              <Users className="w-3.5 h-3.5 text-[#089981]" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5 text-[#7C776D]" />
                            )}
                          </span>
                          <div>
                            <div className="what">{ev.title}</div>
                            {ev.detail && <div className="det">{ev.detail}</div>}
                            <div className="meta">
                              {ev.userId ? (
                                <button
                                  type="button"
                                  onClick={() => setSelectedUserId(ev.userId!)}
                                  className="ac-who-link text-[11.5px]"
                                >
                                  {ev.userLabel}
                                </button>
                              ) : (
                                <span>{ev.userLabel}</span>
                              )}
                              <span>·</span>
                              <span className={`ac-badge ${ev.badgeTone}`}>{ev.badgeLabel}</span>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {section === 'daily-report' && (
              <DailyReportWorkspace
                data={data}
                analytics={analyticsPayload}
                compact={compact}
                onRefresh={() => load(true)}
                onFlash={flash}
                onOpenUser360={(uid) => setSelectedUserId(uid)}
              />
            )}

            {section === 'range-report' && (
              <DateRangeReportWorkspace
                data={data}
                analytics={analyticsPayload}
                compact={compact}
                onFlash={flash}
              />
            )}

            {section === 'live-activity' && (
              <LiveActivityWorkspace
                data={data}
                compact={compact}
                onRefresh={() => load(true)}
                onOpenUser360={(uid) => setSelectedUserId(uid)}
                onNavigate={(next) => setSection(next)}
              />
            )}

            {section === 'analytics' && (
              <AnalyticsDealingDeskWorkspace
                analytics={analyticsPayload}
                syncing={syncing}
                compact={compact}
                onRefresh={() => void load(true)}
                onInspectUser={(uid) => setSelectedUserId(uid)}
              />
            )}

            {/* ==================== GROUP 2: PEOPLE ==================== */}
            {section === 'users' && (
              <div className="space-y-5">
                <div className="ac-ph">
                  <div>
                    <h1>Traders</h1>
                    <p>
                      Click any trader to open User 360 — impersonate, adjust wallets, manage accounts/trades, sessions, or delete.
                    </p>
                  </div>
                  <div className="ac-actions">
                    <button
                      type="button"
                      onClick={() =>
                        exportCsv(
                          `goltree-traders-${new Date().toISOString().slice(0, 10)}.csv`,
                          [
                            'ID',
                            'First Name',
                            'Last Name',
                            'Email',
                            'Role',
                            'Status',
                            'KYC',
                            'Wallet USD',
                            'Accounts',
                            'Joined',
                          ],
                          filteredUsers.map((u) => [
                            u.id,
                            u.firstName,
                            u.lastName,
                            u.email,
                            u.role,
                            u.status,
                            u.kycStatus,
                            (u.walletBalanceCents / 100).toFixed(2),
                            u.accountsCount,
                            u.createdAt,
                          ])
                        )
                      }
                      className="ac-btn"
                    >
                      <Download className="w-3.5 h-3.5" /> CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreateUserOpen(true)}
                      className="ac-btn primary"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Create Trader
                    </button>
                  </div>
                </div>

                <div className="ac-bar">
                  <div className="relative flex-1 min-w-[220px] max-w-sm">
                    <Search className="w-3.5 h-3.5 text-[#7C776D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search name, email, ID, or #account…"
                      className="ac-inp w-full !pl-9"
                    />
                  </div>
                  <select
                    value={userKycFilter}
                    onChange={(e) => setUserKycFilter(e.target.value)}
                    className="ac-sel"
                  >
                    <option value="ALL">All KYC</option>
                    <option value="APPROVED">KYC Approved</option>
                    <option value="PENDING">KYC Pending</option>
                    <option value="REJECTED">KYC Rejected</option>
                    <option value="NONE">Unverified</option>
                  </select>
                  <select
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value)}
                    className="ac-sel"
                  >
                    <option value="ALL">All Roles</option>
                    <option value="USER">USER</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                  <select
                    value={userStatusFilter}
                    onChange={(e) => setUserStatusFilter(e.target.value)}
                    className="ac-sel"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                  </select>
                </div>

                <div className="ac-card">
                  <div className="ac-tw">
                    <table className="ac-t">
                      <thead>
                        <tr>
                          <th>Trader</th>
                          <th>Role / Status</th>
                          <th>KYC</th>
                          <th className="r">Funding Wallet</th>
                          <th className="r">Accounts</th>
                          <th>Joined</th>
                          <th className="r">Control</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUsers.map((u) => (
                          <tr
                            key={u.id}
                            onClick={() => setSelectedUserId(u.id)}
                            className="cursor-pointer"
                          >
                            <td>
                              <div className="two">
                                <span className="ac-b">
                                  {u.firstName} {u.lastName}
                                </span>
                                <small>{u.email}</small>
                              </div>
                            </td>
                            <td>
                              <div className="flex items-center gap-1.5">
                                <span className={`ac-badge ${u.role === 'ADMIN' ? 'info' : ''}`}>
                                  {u.role}
                                </span>
                                <span
                                  className={`ac-badge ${u.status === 'ACTIVE' ? 'ok' : 'bad'}`}
                                >
                                  {u.status}
                                </span>
                              </div>
                            </td>
                            <td>
                              <span
                                className={`ac-badge ${
                                  u.kycStatus === 'APPROVED'
                                    ? 'ok'
                                    : u.kycStatus === 'PENDING'
                                    ? 'warn'
                                    : u.kycStatus === 'REJECTED'
                                    ? 'bad'
                                    : ''
                                }`}
                              >
                                {u.kycStatus}
                              </span>
                            </td>
                            <td className="r ac-num ac-b ac-up">
                              {formatUsdCents(u.walletBalanceCents)}
                            </td>
                            <td className="r ac-num">{u.accountsCount}</td>
                            <td className="ac-num ac-xs ac-muted ac-nowrap">
                              {formatDateTime(u.createdAt)}
                            </td>
                            <td className="r">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedUserId(u.id);
                                }}
                                className="ac-btn sm"
                              >
                                User 360
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {section === 'kyc' && (
              <KycWorkspace
                pendingKyc={data.pendingKyc}
                allKyc={data.allKyc}
                compact={compact}
                onRefresh={() => load(true)}
                onFlash={flash}
                onOpenUser360={(uid) => setSelectedUserId(uid)}
              />
            )}

            {section === 'referrals' && (
              <PartnersWorkspace
                commissions={data.commissions ?? []}
                apiKeys={data.apiKeys ?? []}
                compact={compact}
                onRefresh={() => load(true)}
                onFlash={flash}
                onOpenUser360={(uid) => setSelectedUserId(uid)}
              />
            )}

            {section === 'staff' && (
              <StaffAndRolesWorkspace
                users={data.users}
                activeSessions={data.activeSessions ?? []}
                apiKeys={data.apiKeys ?? []}
                security={data.security}
                currentAdmin={activeStaff}
                compact={compact}
                onRefresh={() => load(true)}
                onFlash={flash}
                onOpenUser360={(uid) => setSelectedUserId(uid)}
              />
            )}

            {/* ==================== GROUP 3: TRADING ==================== */}
            {section === 'accounts' && (
              <TradingAccountsWorkspace
                accounts={data.accounts}
                users={data.users}
                openPositions={data.openPositions}
                compact={compact}
                onRefresh={() => load(true)}
                onFlash={flash}
                onOpenUser360={(uid) => setSelectedUserId(uid)}
                onOpenAddTrade={(accountId) => setAddTradeModal({ open: true, accountId })}
              />
            )}

            {section === 'positions' && (
              <LiveTradingWorkspace
                positions={data.openPositions}
                closedPositions={data.closedPositions ?? []}
                pendingOrders={data.pendingOrders ?? []}
                riskAccounts={data.riskAccounts ?? []}
                accounts={data.accounts}
                settings={data.settings}
                compact={compact}
                onRefresh={() => load(true)}
                onFlash={flash}
                onOpenCloseCustom={(p) => setCloseCustomTarget(p)}
                onOpenEditTrade={(t) => setEditTradeTarget(t)}
                onOpenAddTrade={(accountId) => setAddTradeModal({ open: true, accountId })}
                onOpenUser360={(uid) => setSelectedUserId(uid)}
              />
            )}

            {section === 'instruments' && (
              <InstrumentsWorkspace
                instruments={data.instruments}
                compact={compact}
                onRefresh={() => load(true)}
                onFlash={flash}
              />
            )}

            {section === 'rules' && (
              <TerminalControlsWorkspace
                settings={data.settings}
                onRefresh={() => load(true)}
                onFlash={flash}
              />
            )}

            {/* ==================== GROUP 4: MONEY ==================== */}
            {section === 'transactions' && (
              <TreasuryWorkspace
                key="payments-queue"
                initialTab="TO_VERIFY"
                headingTitle="Payments"
                headingSubtitle="Check the UTR, crypto hash, and screenshot, then approve to credit the trader's balance or reject with a reason."
                pendingTx={data.pendingTx}
                recentTx={data.recentTx}
                paymentMethods={data.paymentMethods}
                compact={compact}
                onRefresh={() => load(true)}
                onFlash={flash}
                onOpenManualTx={(uid) => setManualTxModal({ open: true, userId: uid })}
                onOpenEditRail={(pm) => setEditRailTarget(pm)}
                onOpenUser360={(uid) => setSelectedUserId(uid)}
              />
            )}

            {section === 'payouts' && (
              <TreasuryWorkspace
                key="payouts-queue"
                initialTab="WITHDRAWALS"
                headingTitle="Payouts / Withdrawals"
                headingSubtitle="Review client withdrawal requests, verify KYC & wallet coverage, then approve or reject with automatic refund."
                pendingTx={data.pendingTx}
                recentTx={data.recentTx}
                paymentMethods={data.paymentMethods}
                compact={compact}
                onRefresh={() => load(true)}
                onFlash={flash}
                onOpenManualTx={(uid) => setManualTxModal({ open: true, userId: uid })}
                onOpenEditRail={(pm) => setEditRailTarget(pm)}
                onOpenUser360={(uid) => setSelectedUserId(uid)}
              />
            )}

            {section === 'payment-settings' && (
              <PaymentSettingsWorkspace
                paymentMethods={data.paymentMethods}
                onRefresh={() => load(true)}
                onFlash={flash}
              />
            )}

            {section === 'treasury' && (
              <div className="space-y-5">
                <div className="ac-kpis">
                  <div className="ac-kpi">
                    <div className="k"><span>Client Wallet Custody</span></div>
                    <div className="v text-[#947840] dark:text-[#D8BE86]">
                      {formatUsdCents(data.stats.totalWalletCustodyCents)}
                    </div>
                    <div className="s">Segregated funding wallets</div>
                  </div>
                  <div className="ac-kpi">
                    <div className="k"><span>Real Trading Equity</span></div>
                    <div className="v ac-up">
                      {formatUsdCents(data.stats.totalRealAccountBalanceCents)}
                    </div>
                    <div className="s">Active real account balances</div>
                  </div>
                  <div className="ac-kpi">
                    <div className="k"><span>Completed Deposits</span></div>
                    <div className="v ac-up">
                      {formatUsdCents(data.stats.completedDepositsCents)}
                    </div>
                    <div className="s">{data.stats.pendingDepositsCount} pending approval</div>
                  </div>
                  <div className="ac-kpi">
                    <div className="k"><span>Completed Withdrawals</span></div>
                    <div className="v ac-down">
                      {formatUsdCents(data.stats.completedWithdrawalsCents)}
                    </div>
                    <div className="s">{data.stats.pendingWithdrawalsCount} pending payout</div>
                  </div>
                </div>
                <TreasuryWorkspace
                  key="treasury-rails"
                  initialTab="RAILS"
                  headingTitle="Treasury & Wallets"
                  headingSubtitle="Inspect global custody balances, transaction ledger, and toggle live payment rails."
                  pendingTx={data.pendingTx}
                  recentTx={data.recentTx}
                  paymentMethods={data.paymentMethods}
                  compact={compact}
                  onRefresh={() => load(true)}
                  onFlash={flash}
                  onOpenManualTx={(uid) => setManualTxModal({ open: true, userId: uid })}
                  onOpenEditRail={(pm) => setEditRailTarget(pm)}
                  onOpenUser360={(uid) => setSelectedUserId(uid)}
                />
              </div>
            )}

            {section === 'promos' && (
              <OffersAndPromosWorkspace
                settings={data.settings}
                onRefresh={() => load(true)}
                onFlash={flash}
              />
            )}

            {/* ==================== GROUP 5: SUPPORT & MARKETING ==================== */}
            {section === 'tickets' && (
              <SupportWorkspace
                tickets={data.tickets}
                users={data.users}
                onRefresh={() => load(true)}
                onFlash={flash}
              />
            )}

            {section === 'comms' && (
              <CommsAndPopupsWorkspace
                users={data.users}
                settings={data.settings}
                resendConfigured={
                  analyticsPayload?.systemHealth.resendConfigured ??
                  data.security?.emailDeliveryConfigured ??
                  false
                }
                onRefresh={() => load(true)}
                onFlash={flash}
              />
            )}

            {section === 'newsletter' && (
              <NewsletterSubscribersWorkspace compact={compact} onFlash={flash} />
            )}

            {section === 'email-templates' && (
              <EmailTemplatesWorkspace
                resendConfigured={
                  analyticsPayload?.systemHealth.resendConfigured ??
                  data.security?.emailDeliveryConfigured ??
                  false
                }
                adminEmail={activeStaff?.email}
                onFlash={flash}
              />
            )}

            {/* ==================== GROUP 6: CONTENT ==================== */}
            {section === 'cms' && (
              <WebsiteCmsWorkspace
                paymentMethods={data.paymentMethods}
                onRefresh={() => load(true)}
                onFlash={flash}
              />
            )}

            {section === 'a11y' && (
              <AccessibilityWorkspace onRefresh={() => load(true)} onFlash={flash} />
            )}

            {section === 'mobile' && (
              <MobileFleetWorkspace compact={compact} onFlash={flash} />
            )}

            {/* ==================== GROUP 7: DATA ==================== */}
            {section === 'exports' && (
              <ExportsCenterWorkspace data={data} onFlash={flash} />
            )}

            {section === 'audit' && (
              <SystemWorkspace
                settings={data.settings}
                auditLogs={data.auditLogs}
                security={data.security}
                users={data.users}
                accounts={data.accounts}
                closedPositions={data.closedPositions ?? []}
                recentTx={data.recentTx}
                compact={compact}
                onRefresh={() => load(true)}
                onFlash={flash}
              />
            )}

            {/* ==================== GROUP 8: SYSTEM ==================== */}
            {section === 'system' && (
              <SystemWorkspace
                settings={data.settings}
                auditLogs={data.auditLogs}
                security={data.security}
                users={data.users}
                accounts={data.accounts}
                closedPositions={data.closedPositions ?? []}
                recentTx={data.recentTx}
                compact={compact}
                onRefresh={() => load(true)}
                onFlash={flash}
              />
            )}

            {section === 'health' && (
              <SystemTelemetryWorkspace
                analytics={analyticsPayload}
                security={data.security}
                adminEmail={activeStaff?.email}
                syncing={syncing}
                onRefresh={() => load(true)}
                onFlash={flash}
              />
            )}
          </main>
        </div>
      </div>

      {/* Live Toast */}
      {toast && (
        <div role="status" className={`ac-toast ${toast.tone === 'err' ? 'bad' : ''}`}>
          <span className="flex-1">{toast.msg}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* User 360 Control Drawer */}
      <User360Drawer
        user={selectedUser}
        positions={data.openPositions}
        closedPositions={data.closedPositions ?? []}
        transactions={data.recentTx}
        kycDocs={data.allKyc}
        activeSessions={data.activeSessions ?? []}
        onClose={() => setSelectedUserId(null)}
        onRefresh={() => load(true)}
        onFlash={flash}
        onOpenCloseCustom={(p) => setCloseCustomTarget(p)}
        onOpenEditTrade={(t) => setEditTradeTarget(t)}
        onOpenAddTrade={(accountId) => setAddTradeModal({ open: true, accountId })}
        onOpenManualTx={(uid) => setManualTxModal({ open: true, userId: uid })}
      />

      {/* Full Control Modals */}
      <CreateUserModal
        open={createUserOpen}
        onClose={() => setCreateUserOpen(false)}
        onRefresh={() => load(true)}
        onFlash={flash}
      />
      <AddTradeModal
        open={addTradeModal.open}
        accounts={data.accounts}
        instruments={data.instruments}
        defaultAccountId={addTradeModal.accountId}
        onClose={() => setAddTradeModal({ open: false, accountId: null })}
        onRefresh={() => load(true)}
        onFlash={flash}
      />
      <EditTradeModal
        trade={editTradeTarget}
        instruments={data.instruments}
        onClose={() => setEditTradeTarget(null)}
        onRefresh={() => load(true)}
        onFlash={flash}
      />
      <CloseTradeCustomModal
        position={closeCustomTarget}
        onClose={() => setCloseCustomTarget(null)}
        onRefresh={() => load(true)}
        onFlash={flash}
      />
      <ManualTransactionModal
        open={manualTxModal.open}
        users={data.users}
        defaultUserId={manualTxModal.userId}
        onClose={() => setManualTxModal({ open: false, userId: null })}
        onRefresh={() => load(true)}
        onFlash={flash}
      />
      <PaymentRailEditorModal
        method={editRailTarget}
        onClose={() => setEditRailTarget(null)}
        onRefresh={() => load(true)}
        onFlash={flash}
      />

      {/* Command Palette (Ctrl+K) */}
      {paletteOpen && (
        <>
          <div
            className="fixed inset-0 z-[70] bg-[#050507]/72 backdrop-blur-[2px]"
            onClick={() => setPaletteOpen(false)}
          />
          <div className="ac-palette" role="dialog" aria-modal="true" aria-label="Go to">
            <input
              type="text"
              autoFocus
              value={paletteQuery}
              onChange={(e) => {
                setPaletteQuery(e.target.value);
                setPaletteCursor(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setPaletteCursor((c) => {
                    const next = Math.min(Math.max(0, paletteEntries.length - 1), c + 1);
                    const el = paletteListRef.current?.querySelector(`[data-pal-idx="${next}"]`);
                    el?.scrollIntoView({ block: 'nearest' });
                    return next;
                  });
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setPaletteCursor((c) => {
                    const next = Math.max(0, c - 1);
                    const el = paletteListRef.current?.querySelector(`[data-pal-idx="${next}"]`);
                    el?.scrollIntoView({ block: 'nearest' });
                    return next;
                  });
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  const hit = paletteEntries[paletteCursor] || paletteEntries[0];
                  if (hit) {
                    hit.run();
                    setPaletteOpen(false);
                  }
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setPaletteOpen(false);
                }
              }}
              placeholder="Go to a page, run an action, or lookup a trader…"
            />
            <div ref={paletteListRef} className="pl" role="listbox">
              {paletteEntries.length === 0 ? (
                <div className="ac-empty">Nothing matches &ldquo;{paletteQuery}&rdquo;.</div>
              ) : (
                paletteEntries.map((entry, idx) => {
                  const selected = idx === paletteCursor;
                  return (
                    <button
                      key={entry.key}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      data-pal-idx={idx}
                      onMouseEnter={() => setPaletteCursor(idx)}
                      onClick={() => {
                        entry.run();
                        setPaletteOpen(false);
                      }}
                      className={selected ? 'sel' : ''}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold truncate">{entry.label}</div>
                        <div className="ac-xs ac-subtle truncate">{entry.sub}</div>
                      </div>
                      <span
                        className={`ac-badge ${
                          entry.kind === 'Action'
                            ? 'info'
                            : entry.kind === 'User 360'
                            ? 'ok'
                            : ''
                        }`}
                      >
                        {entry.kind}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
            <div className="pf">
              <span>↑ ↓ move</span>
              <span>Enter open</span>
              <span>Esc close</span>
              <span className="ml-auto">Ctrl K anywhere</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
