'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Accessibility,
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  Bell,
  Calendar,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Command,
  Cpu,
  Crown,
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
  Megaphone,
  Menu,
  Moon,
  Power,
  Radio,
  RefreshCw,
  Scale,
  Search,
  Send,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  TrendingUp,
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
import {
  AnalyticsDealingDeskWorkspace,
  OverviewExecutiveCharts,
} from './_components/BrokerageAnalytics';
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
import { KycWorkspace, TreasuryWorkspace } from './_components/TreasuryAndKyc';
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
  iconColor: string;
  badgeTone?: 'gold' | 'crimson' | 'emerald';
}

interface NavGroupDef {
  group: string;
  items: NavItemDef[];
}

const NAV_GROUPS: NavGroupDef[] = [
  {
    group: 'Overview',
    items: [
      { id: 'overview', label: 'Dashboard', icon: LayoutDashboard, iconColor: 'text-[#C2A773]' },
      { id: 'daily-report', label: 'Daily Report', icon: Calendar, iconColor: 'text-[#C2A773]' },
      { id: 'range-report', label: 'Date Range Report', icon: CalendarRange, iconColor: 'text-[#C2A773]' },
      { id: 'live-activity', label: 'Live Activity', icon: Radio, iconColor: 'text-[#089981]' },
      { id: 'analytics', label: 'Analytics', icon: BarChart3, iconColor: 'text-[#C2A773]' },
    ],
  },
  {
    group: 'People',
    items: [
      { id: 'users', label: 'Users', icon: Users, iconColor: 'text-[#C2A773]' },
      { id: 'kyc', label: 'KYC & Verification', icon: FileCheck2, iconColor: 'text-[#F23645]', badgeTone: 'crimson' },
      { id: 'referrals', label: 'Affiliates & Referrals', icon: Award, iconColor: 'text-[#089981]', badgeTone: 'emerald' },
      { id: 'staff', label: 'Staff & Roles', icon: KeyRound, iconColor: 'text-[#C2A773]' },
    ],
  },
  {
    group: 'Trading',
    items: [
      { id: 'accounts', label: 'Trading Accounts', icon: Layers, iconColor: 'text-[#C2A773]' },
      { id: 'positions', label: 'Live Positions & Risk', icon: Activity, iconColor: 'text-[#089981]', badgeTone: 'emerald' },
      { id: 'instruments', label: 'Instruments & Spreads', icon: SlidersHorizontal, iconColor: 'text-[#9A8050] dark:text-[#C2A773]' },
      { id: 'rules', label: 'Margin & Trading Rules', icon: Power, iconColor: 'text-[#F23645]' },
    ],
  },
  {
    group: 'Money',
    items: [
      { id: 'transactions', label: 'Deposits & Withdrawals', icon: Wallet, iconColor: 'text-[#C2A773]', badgeTone: 'gold' },
      { id: 'treasury', label: 'Treasury & Wallets', icon: Scale, iconColor: 'text-[#089981]' },
      { id: 'promos', label: 'Coupons & Promos', icon: Gift, iconColor: 'text-[#C2A773]', badgeTone: 'emerald' },
    ],
  },
  {
    group: 'Support & Marketing',
    items: [
      { id: 'tickets', label: 'Support Tickets', icon: LifeBuoy, iconColor: 'text-[#C2A773]', badgeTone: 'gold' },
      { id: 'comms', label: 'Broadcasts & Banners', icon: Sparkles, iconColor: 'text-[#C2A773]' },
      { id: 'newsletter', label: 'Newsletter Subscribers', icon: Mail, iconColor: 'text-[#089981]' },
      { id: 'email-templates', label: 'Email Templates', icon: FileText, iconColor: 'text-[#C2A773]' },
    ],
  },
  {
    group: 'Content',
    items: [
      { id: 'cms', label: 'Website & Landing CMS', icon: Globe, iconColor: 'text-[#C2A773]' },
      { id: 'a11y', label: 'Accessibility Controls', icon: Accessibility, iconColor: 'text-[#089981]' },
      { id: 'mobile', label: 'Mobile Apps Fleet', icon: Smartphone, iconColor: 'text-[#C2A773]' },
    ],
  },
  {
    group: 'Data',
    items: [
      { id: 'exports', label: 'Exports Center', icon: Database, iconColor: 'text-[#C2A773]' },
      { id: 'audit', label: 'Audit Log', icon: History, iconColor: 'text-[#9A8050] dark:text-[#C2A773]' },
    ],
  },
  {
    group: 'System',
    items: [
      { id: 'system', label: 'Platform Settings', icon: Settings, iconColor: 'text-[#C2A773]' },
      { id: 'health', label: 'System Health & Services', icon: HeartPulse, iconColor: 'text-[#089981]' },
    ],
  },
];

const SECTION_META = new Map<AdminSection, { group: string; item: NavItemDef }>();
for (const g of NAV_GROUPS) {
  for (const item of g.items) {
    SECTION_META.set(item.id, { group: g.group, item });
  }
}

const LS_SIDEBAR_KEY = 'gt_admin_sidebar_collapsed';
const LS_DENSITY_KEY = 'gt_admin_density';
const LS_BELL_SEEN_KEY = 'gt_admin_bell_seen_sig';

function getAdminLoginUrl(): string {
  if (typeof window === 'undefined') return '/admin/login';
  return window.location.hostname === 'admin.goltree.com' ? '/login' : '/admin/login';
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

  // Shell state (persisted in localStorage)
  const [section, setSection] = useState<AdminSection>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navFilter, setNavFilter] = useState('');
  const [compact, setCompact] = useState(false);
  const [utcTime, setUtcTime] = useState('');

  // Top Bar: Global Search, Bell Popover & Command Palette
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

  // Selected User 360 Drawer & Full-Control Modals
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

  // Quick Broadcast on Overview
  const [quickBcTitle, setQuickBcTitle] = useState('');
  const [quickBcBody, setQuickBcBody] = useState('');
  const [sendingQuickBc, setSendingQuickBc] = useState(false);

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
      // Proceed to login redirect even if logout request fails
    } finally {
      redirectToAdminLogin();
    }
  }, [redirectToAdminLogin]);

  // Restore persisted UI preferences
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
      flash(next ? 'Compact density enabled.' : 'Comfortable density enabled.', 'ok');
      return next;
    });
  }, [flash]);

  // Fetch isolated admin identity (/api/admin/auth/me)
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

  // Fetch live overview + analytics with clean 401/403 redirect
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

  useEffect(() => {
    let active = true;
    void loadMe().then((okAuth) => {
      if (active && okAuth) {
        void load(false);
      }
    });
    const timer = setInterval(() => {
      if (!document.hidden) void load(false);
    }, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [load, loadMe]);

  // Live UTC Clock (HH:MM:SS UTC)
  useEffect(() => {
    const tick = () => setUtcTime(new Date().toISOString().slice(11, 19) + ' UTC');
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  // Close bell popover on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Global keyboard shortcuts: Ctrl/Cmd+K, /, Esc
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
      if (id === 'transactions')
        return data.stats.pendingDepositsCount + data.stats.pendingWithdrawalsCount;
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
      if (id === 'accounts') return data.accounts.length;
      return 0;
    },
    [data]
  );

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

  // Global Search Results (Users, Trading Accounts, Tickets, Transactions)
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
          metaTone: 'text-[#089981]',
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
          metaTone: 'text-[#C2A773]',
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
          t.id.toLowerCase().includes(q) ||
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
          metaTone: t.status === 'OPEN' ? 'text-[#F23645]' : 'text-[#C2A773]',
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
          t.user.email.toLowerCase().includes(q) ||
          t.method.toLowerCase().includes(q) ||
          t.id.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .forEach((t) => {
        out.push({
          key: `tx-${t.id}`,
          group: 'Transactions',
          title: `${t.reference} · ${t.type}`,
          subtitle: `${t.user.email} · ${t.status}`,
          meta: formatUsdCents(t.amountCents),
          metaTone: t.type === 'DEPOSIT' ? 'text-[#089981]' : 'text-[#C2A773]',
          run: () => {
            setSection('transactions');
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

  // Group global search entries for dropdown display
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

  // Command Palette unified entries with full ArrowUp/ArrowDown/Enter keyboard nav
  const paletteEntries = useMemo<PaletteEntry[]>(() => {
    if (!data) return [];
    const q = paletteQuery.trim().toLowerCase();
    const entries: PaletteEntry[] = [];

    // 1. All 27 workspaces across 8 groups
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

    // 2. Quick Actions
    const quickActions: { label: string; sub: string; run: () => void }[] = [
      { label: 'Refresh Data', sub: 'Reload live overview & analytics', run: () => void load(true) },
      {
        label: 'Export Users CSV',
        sub: `${data.users.length} registered users`,
        run: () => {
          exportCsv(
            `goltree-users-${new Date().toISOString().slice(0, 10)}.csv`,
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
          flash(`Exported ${data.users.length} users to CSV.`, 'ok');
        },
      },
      {
        label: `Toggle Theme (${resolvedTheme === 'dark' ? 'Switch to Light' : 'Switch to Dark'})`,
        sub: 'Synced across .goltree.com',
        run: toggleTheme,
      },
      {
        label: `Toggle Density (${compact ? 'Switch to Comfortable' : 'Switch to Compact'})`,
        sub: 'Persisted layout preference',
        run: toggleDensity,
      },
      {
        label: `${sidebarCollapsed ? 'Expand' : 'Collapse'} Sidebar Rail`,
        sub: 'Toggle mini navigation rail',
        run: toggleSidebarCollapsed,
      },
      { label: 'Create New User', sub: 'Provision user, wallet & account', run: () => setCreateUserOpen(true) },
      {
        label: 'Add Manual Trade',
        sub: 'Insert open or closed position',
        run: () => setAddTradeModal({ open: true, accountId: null }),
      },
      {
        label: 'Post Manual Transaction / Adjustment',
        sub: 'Credit/debit wallet or ledger entry',
        run: () => setManualTxModal({ open: true, userId: null }),
      },
      {
        label: 'Sign Out of Admin Console',
        sub: 'End isolated gt_admin_session',
        run: () => void handleSignOut(),
      },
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

    // 3. Instant User Lookup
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

  // Filtered Users Directory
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

  const handleQuickBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickBcTitle.trim() || !quickBcBody.trim()) return;
    setSendingQuickBc(true);
    try {
      const res = await apiFetch<{ sentCount: number }>('/api/admin/controls', {
        method: 'POST',
        body: JSON.stringify({
          action: 'BROADCAST_NOTIFICATION',
          targetUserId: 'ALL',
          title: quickBcTitle.trim(),
          body: quickBcBody.trim(),
        }),
      });
      flash(`Broadcast pushed to ${res.sentCount} trader(s).`, 'ok');
      setQuickBcTitle('');
      setQuickBcBody('');
      await load(false);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Broadcast failed.', 'err');
    } finally {
      setSendingQuickBc(false);
    }
  };

  const cellPy = compact ? 'py-2' : 'py-3';

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F2F1EE] dark:bg-[#0C0C0E] flex flex-col items-center justify-center gap-3 text-zinc-500 dark:text-zinc-400">
        <div className="h-8 w-8 rounded-full border-2 border-zinc-700 border-t-[#C2A773] animate-spin" />
        <span className="text-xs font-medium">Booting Goltree Admin Console…</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#F2F1EE] dark:bg-[#0C0C0E] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] p-8 text-center space-y-4 shadow-xl">
          <div className="h-12 w-12 rounded-2xl bg-[#F23645]/15 text-[#F23645] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold">Admin Access Required</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {error || 'Sign in with a Goltree staff administrator account to access the console.'}
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <a
              href={getAdminLoginUrl()}
              className="goltree-gold-btn h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center transition-all duration-150 active:scale-[0.985]"
            >
              Staff Sign In
            </a>
            <button
              type="button"
              onClick={() => void load(true)}
              className="h-9 px-4 rounded-xl border border-stone-300/70 dark:border-white/[0.1] hover:border-[#C2A773]/60 text-xs font-semibold inline-flex items-center transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeStaff = staffMe || data.admin || null;
  const staffInitials = activeStaff
    ? `${activeStaff.firstName?.[0] || ''}${activeStaff.lastName?.[0] || ''}`.toUpperCase() || 'AD'
    : 'AD';
  const staffFullName = activeStaff
    ? `${activeStaff.firstName} ${activeStaff.lastName}`.trim()
    : 'Administrator';

  const floatingPnlCents =
    data.stats.totalFloatingPnlCents ??
    data.openPositions.reduce((s, p) => s + p.profitCents, 0);
  const terminalOrdersEnabled = Boolean(data.settings['terminal.ordersEnabled'] ?? true);
  const brokerNetPnlCents = analyticsPayload?.summary.brokerNetPnlCents ?? 0;
  const totalVolumeLots = analyticsPayload?.summary.totalVolumeLots ?? 0;
  const totalCommissionsCents = analyticsPayload?.summary.totalCommissionsCents ?? 0;

  const activeMeta = SECTION_META.get(section);
  const activeCount = badgeCount(section);

  const renderSidebar = (isMobile = false) => {
    const mini = sidebarCollapsed && !isMobile;
    return (
      <div className="flex flex-col h-full bg-[#FAF9F7] dark:bg-[#0C0C0E] border-r border-stone-300/70 dark:border-white/[0.08]">
        {/* Brand Header */}
        <div
          className={`h-[60px] px-4 border-b border-stone-300/70 dark:border-white/[0.08] flex items-center gap-3 shrink-0 ${
            mini ? 'justify-center px-0' : ''
          }`}
        >
          <img
            src="/images/goltree-logo.png"
            alt="Goltree"
            className="h-8 w-8 object-contain shrink-0"
          />
          {!mini && (
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold tracking-tight leading-tight truncate">
                <span className="text-zinc-900 dark:text-white">Gol</span>
                <span className="text-[#C2A773]">tree</span>
              </div>
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Admin Console
              </div>
            </div>
          )}
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Side Tools: Filter menu… + Collapse Toggle */}
        <div className={`px-3 pt-3 pb-1.5 flex items-center gap-1.5 ${mini ? 'justify-center' : ''}`}>
          {!mini && (
            <div className="relative flex-1 min-w-0">
              <input
                type="search"
                value={navFilter}
                onChange={(e) => setNavFilter(e.target.value)}
                placeholder="Filter menu…"
                aria-label="Filter menu"
                className="w-full h-8 px-2.5 pr-6 rounded-lg bg-[#F2F1EE] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] text-xs outline-none focus:border-[#C2A773]"
              />
              {navFilter && (
                <button
                  type="button"
                  onClick={() => setNavFilter('')}
                  aria-label="Clear menu filter"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
          {!isMobile && (
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              title={mini ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={mini ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-pressed={mini}
              className="h-8 w-8 shrink-0 rounded-lg bg-[#F2F1EE] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:border-[#C2A773]/50 transition-colors"
            >
              {mini ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Exact 8 Grouped Navigation Sections */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4 no-scrollbar" aria-label="Admin sections">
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
              <div
                key={grp.group}
                className={
                  mini
                    ? 'pt-2 border-t border-stone-300/70 dark:border-white/[0.06] first:border-0 first:pt-0'
                    : ''
                }
              >
                {!mini && (
                  <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    {grp.group}
                  </div>
                )}
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = section === item.id;
                    const count = badgeCount(item.id);
                    const badgeClass =
                      item.badgeTone === 'crimson'
                        ? 'bg-[#F23645]/15 text-[#F23645]'
                        : item.badgeTone === 'emerald'
                        ? 'bg-[#089981]/15 text-[#089981]'
                        : 'bg-[#C2A773]/18 text-[#9A8050] dark:text-[#C2A773]';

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
                        className={`relative w-full flex items-center gap-2.5 ${
                          isMobile ? 'min-h-[42px] py-2' : 'h-8.5'
                        } px-2.5 rounded-xl text-[12.5px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/50 ${
                          active
                            ? 'bg-[#C2A773]/15 text-zinc-900 dark:text-white font-semibold'
                            : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.05] active:scale-[0.99]'
                        } ${mini ? 'justify-center px-0' : ''}`}
                      >
                        {active && (
                          <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#C2A773]" />
                        )}
                        <Icon className={`w-4 h-4 shrink-0 ${item.iconColor}`} />
                        {!mini && (
                          <>
                            <span className="flex-1 text-left truncate">{item.label}</span>
                            {count > 0 && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono tabular-nums ${badgeClass}`}
                              >
                                {count > 999 ? '999+' : count}
                              </span>
                            )}
                          </>
                        )}
                        {mini && count > 0 && (
                          <span
                            className={`absolute top-1 right-1.5 h-2 w-2 rounded-full ${
                              item.badgeTone === 'crimson' ? 'bg-[#F23645]' : 'bg-[#C2A773]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Staff Admin Footer + Isolated Sign Out */}
        <div
          className={`p-3 border-t border-stone-300/70 dark:border-white/[0.08] bg-[#F2F1EE]/60 dark:bg-[#141418]/70 ${
            isMobile ? 'pb-[max(0.75rem,env(safe-area-inset-bottom))]' : ''
          }`}
        >
          <div className={`flex items-center gap-2.5 ${mini ? 'flex-col' : ''}`}>
            <span
              title={`${staffFullName} (${activeStaff?.email || 'Super Admin'})`}
              className="h-8 w-8 rounded-full bg-gradient-to-br from-[#C2A773] to-[#9A8050] text-[#0C0C0E] font-bold text-xs flex items-center justify-center shrink-0 shadow-xs"
            >
              {staffInitials}
            </span>
            {!mini && (
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold truncate">{staffFullName}</span>
                  <span className="px-1.5 py-0.2 rounded bg-[#C2A773]/20 text-[#9A8050] dark:text-[#C2A773] text-[9px] font-bold uppercase shrink-0">
                    Super Admin
                  </span>
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                  {activeStaff?.email || 'admin@goltree.com'}
                </div>
              </div>
            )}
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              title="Sign out of Admin Console"
              aria-label="Sign out of Admin Console"
              className="h-8 w-8 shrink-0 rounded-lg border border-stone-300/70 dark:border-white/[0.1] bg-[#FAF9F7] dark:bg-[#0C0C0E] hover:border-[#F23645]/60 hover:text-[#F23645] text-zinc-500 flex items-center justify-center transition-colors disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F2F1EE] dark:bg-[#0C0C0E] text-zinc-900 dark:text-white overflow-x-clip">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          sidebarCollapsed ? 'w-[68px]' : 'w-[264px]'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-[284px] max-w-[86vw] h-[100dvh] shadow-2xl overflow-hidden">
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Command Bar */}
        <header className="sticky top-0 z-30 h-[60px] px-3 sm:px-4 lg:px-6 bg-[#F2F1EE]/92 dark:bg-[#0C0C0E]/92 backdrop-blur-md border-b border-stone-300/70 dark:border-white/[0.08] flex items-center gap-2 sm:gap-3">
          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="lg:hidden h-9 w-9 rounded-xl border border-stone-300/70 dark:border-white/[0.08] bg-[#FAF9F7] dark:bg-[#141418] hover:border-[#C2A773]/60 active:scale-[0.96] flex items-center justify-center shrink-0 transition-all"
            aria-label="Open menu"
          >
            <Menu className="w-4 h-4" />
          </button>

          {/* Active Workspace Breadcrumb + Live Count */}
          {activeMeta && (
            <div className="hidden md:flex items-center gap-2 shrink-0 max-w-[230px]">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 leading-none truncate">
                  {activeMeta.group}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-xs font-bold truncate">{activeMeta.item.label}</span>
                  {activeCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-[#C2A773]/18 text-[#9A8050] dark:text-[#C2A773] font-mono text-[10px] font-bold tabular-nums shrink-0">
                      {activeCount}
                    </span>
                  )}
                </div>
              </div>
              <span className="h-5 w-px bg-stone-300/70 dark:bg-white/[0.08] ml-1" />
            </div>
          )}

          {/* Global Search Input (/ shortcut) */}
          <div className="relative flex-1 min-w-0 max-w-md">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
              placeholder="Search users, #accounts, tickets, TX refs…"
              aria-label="Global search"
              className="w-full h-9 pl-9 pr-8 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] text-xs outline-none focus:border-[#C2A773] shadow-xs"
            />
            <kbd className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.08] font-mono text-[10px] text-zinc-400">
              /
            </kbd>

            {/* Live Search Popover */}
            {searchFocused && globalQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-[calc(100%+6px)] rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-[#C2A773]/30 shadow-2xl max-h-96 overflow-y-auto z-40 py-1.5">
                {groupedSearch.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-zinc-500">
                    No matches for “{globalQuery}”
                  </div>
                ) : (
                  groupedSearch.map((grp) => (
                    <div key={grp.name} className="pb-1 last:pb-0">
                      <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        {grp.name}
                      </div>
                      {grp.items.map(({ entry, flatIdx }) => (
                        <button
                          key={entry.key}
                          type="button"
                          onMouseDown={() => entry.run()}
                          onMouseEnter={() => setSearchCursor(flatIdx)}
                          className={`w-full text-left px-3.5 py-2 flex items-center justify-between gap-2 text-xs transition-colors ${
                            searchCursor === flatIdx
                              ? 'bg-[#C2A773]/15'
                              : 'hover:bg-zinc-100 dark:hover:bg-white/[0.05]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{entry.title}</div>
                            <div className="text-[11px] text-zinc-500 truncate">{entry.subtitle}</div>
                          </div>
                          <span
                            className={`font-mono text-[11px] font-bold shrink-0 ${
                              entry.metaTone || 'text-zinc-400'
                            }`}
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

          {/* Right Command Utilities */}
          <div className="ml-auto flex items-center gap-1.5 shrink-0">
            {!terminalOrdersEnabled && (
              <button
                type="button"
                onClick={() => setSection('rules')}
                className="hidden xl:inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#F23645]/15 border border-[#F23645]/40 text-[#F23645] text-[11px] font-bold"
              >
                <Power className="w-3 h-3" /> Orders PAUSED
              </button>
            )}

            {/* Live UTC Clock */}
            <div className="hidden xl:flex items-center gap-2 px-2.5 h-8 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              <span className="h-2 w-2 rounded-full bg-[#089981] animate-pulse" title="Live 5s sync" />
              <span className="tabular-nums">{utcTime || '—'}</span>
            </div>

            {/* Admin Notifications Bell Popover */}
            <div className="relative" ref={bellRef}>
              <button
                type="button"
                onClick={() => setBellOpen((o) => !o)}
                title="Admin Notifications & Priority Queues"
                aria-label="Admin notifications"
                aria-expanded={bellOpen}
                className="relative h-8 w-8 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] flex items-center justify-center hover:border-[#C2A773]/60 active:scale-[0.96] transition-all"
              >
                <Bell className="w-3.5 h-3.5 text-[#C2A773]" />
                {showBellUnread && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#F23645] text-white text-[9px] font-mono font-bold flex items-center justify-center">
                    {urgentNotificationCount > 99 ? '99+' : urgentNotificationCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div
                  role="dialog"
                  aria-label="Admin notifications"
                  className="absolute right-0 top-[calc(100%+8px)] w-[340px] max-w-[92vw] rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-[#C2A773]/30 shadow-2xl overflow-hidden z-50"
                >
                  <div className="px-4 py-3 border-b border-stone-300/70 dark:border-white/[0.08] flex items-center justify-between bg-[#F2F1EE]/70 dark:bg-[#0C0C0E]/80">
                    <div className="flex items-center gap-2">
                      <Bell className="w-3.5 h-3.5 text-[#C2A773]" />
                      <span className="text-xs font-bold">Operations Alerts</span>
                    </div>
                    <button
                      type="button"
                      onClick={markBellRead}
                      className="text-[11px] font-bold text-[#9A8050] dark:text-[#C2A773] hover:underline"
                    >
                      Mark read
                    </button>
                  </div>

                  {/* Actionable Priority Queues */}
                  <div className="divide-y divide-stone-200/80 dark:divide-white/[0.06]">
                    {[
                      {
                        label: 'Pending Withdrawals',
                        count: data.stats.pendingWithdrawalsCount,
                        tone: 'text-[#F23645] bg-[#F23645]/15',
                        target: 'transactions' as AdminSection,
                      },
                      {
                        label: 'Pending Deposits',
                        count: data.stats.pendingDepositsCount,
                        tone: 'text-[#C2A773] bg-[#C2A773]/18',
                        target: 'transactions' as AdminSection,
                      },
                      {
                        label: 'Pending KYC Verifications',
                        count: data.stats.pendingKycCount,
                        tone: 'text-[#F23645] bg-[#F23645]/15',
                        target: 'kyc' as AdminSection,
                      },
                      {
                        label: 'Open Support Tickets',
                        count: data.stats.openTicketsCount,
                        tone: 'text-[#C2A773] bg-[#C2A773]/18',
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
                        className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-[#F2F1EE]/70 dark:hover:bg-white/[0.04] text-xs transition-colors"
                      >
                        <span className="font-semibold">{row.label}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                            row.count > 0 ? row.tone : 'bg-zinc-200 dark:bg-white/[0.06] text-zinc-400'
                          }`}
                        >
                          {row.count}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Recent Critical Audit Events */}
                  <div className="border-t border-stone-300/70 dark:border-white/[0.08]">
                    <div className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center justify-between bg-[#F2F1EE]/50 dark:bg-[#0C0C0E]/50">
                      <span className="inline-flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 text-[#C2A773]" />
                        Recent Critical Audit Events
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSection('live-activity');
                          setBellOpen(false);
                        }}
                        className="text-[#C2A773] hover:underline normal-case font-semibold"
                      >
                        Live Feed →
                      </button>
                    </div>
                    <div className="divide-y divide-stone-200/80 dark:divide-white/[0.06] max-h-48 overflow-y-auto">
                      {criticalAuditEvents.length === 0 ? (
                        <div className="px-4 py-4 text-center text-[11px] text-zinc-500">
                          No critical admin audit events recorded.
                        </div>
                      ) : (
                        criticalAuditEvents.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => {
                              setSection('audit');
                              setBellOpen(false);
                            }}
                            className="w-full text-left px-4 py-2 hover:bg-[#F2F1EE]/70 dark:hover:bg-white/[0.04] transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] font-bold text-[#9A8050] dark:text-[#C2A773] truncate">
                                {ev.action}
                              </span>
                              <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                                {formatDateTime(ev.createdAt)}
                              </span>
                            </div>
                            <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                              {ev.user?.email || 'SYSTEM'} · {ev.details}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Command Palette Button */}
            <button
              type="button"
              onClick={() => {
                setPaletteOpen(true);
                setPaletteQuery('');
                setPaletteCursor(0);
              }}
              title="Command Palette (Ctrl+K)"
              className="hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] text-[11px] font-semibold hover:border-[#C2A773]/60 active:scale-[0.98] transition-all"
            >
              <Command className="w-3 h-3 text-[#C2A773]" />
              <span>K</span>
            </button>

            {/* Density Toggle */}
            <button
              type="button"
              onClick={toggleDensity}
              title="Switch Compact / Comfortable Density"
              className="hidden md:inline-flex items-center h-8 px-2.5 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] text-[11px] font-semibold hover:border-[#C2A773]/60 active:scale-[0.98] transition-all"
            >
              {compact ? 'Compact' : 'Comfortable'}
            </button>

            {/* Manual Refresh */}
            <button
              type="button"
              onClick={() => void load(true)}
              title="Refresh live data"
              aria-label="Refresh live data"
              className="h-8 w-8 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] flex items-center justify-center hover:border-[#C2A773]/60 active:scale-[0.96] transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-[#C2A773]' : ''}`} />
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={resolvedTheme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
              title={resolvedTheme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
              className="h-8 w-8 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] flex items-center justify-center hover:border-[#C2A773]/60 active:scale-[0.96] transition-all"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-[#C2A773]" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[#9A8050]" />
              )}
            </button>

            {/* Quick Surface Links */}
            <a
              href={urls.dashboard}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-[#9A8050]/15 border border-[#C2A773]/25 text-[#9A8050] dark:text-[#C2A773] text-[11px] font-bold hover:bg-[#9A8050]/25 transition-all"
            >
              <span>PA</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={urls.terminal}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-[#089981]/15 border border-[#089981]/25 text-[#089981] text-[11px] font-bold hover:bg-[#089981]/25 transition-all"
            >
              <span>Terminal</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 p-3 sm:p-4 lg:p-7 max-w-[1560px] w-full mx-auto space-y-6 pb-16 min-w-0">
          {/* Live Toast Banner */}
          {toast && (
            <div
              role="status"
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 border ${
                toast.tone === 'ok'
                  ? 'bg-[#089981]/12 border-[#089981]/35 text-[#089981]'
                  : 'bg-[#F23645]/12 border-[#F23645]/35 text-[#F23645]'
              }`}
            >
              <span>{toast.msg}</span>
              <button type="button" onClick={() => setToast(null)} aria-label="Dismiss message">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* ==================== GROUP 1: OVERVIEW ==================== */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight">Command Center</h1>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    Institutional brokerage telemetry, 14-day treasury flows, B-Book exposure, urgent queues, and live activity feed.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSection('daily-report')}
                    className="h-9 px-3.5 rounded-xl border border-stone-300/70 dark:border-white/[0.1] bg-[#FAF9F7] dark:bg-[#141418] hover:border-[#C2A773]/60 font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#C2A773]" /> Daily Report
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('analytics')}
                    className="h-9 px-3.5 rounded-xl border border-stone-300/70 dark:border-white/[0.1] bg-[#FAF9F7] dark:bg-[#141418] hover:border-[#C2A773]/60 font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <BarChart3 className="w-3.5 h-3.5 text-[#C2A773]" /> Analytics
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateUserOpen(true)}
                    className="goltree-gold-btn h-9 px-4 rounded-xl font-bold inline-flex items-center gap-1.5 transition-all duration-150 active:scale-[0.985]"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Create User
                  </button>
                </div>
              </div>

              <OverviewExecutiveCharts
                analytics={analyticsPayload}
                liveQuotesCount={data.stats.liveQuotesCount}
                totalInstrumentsCount={data.instruments.length}
                syncing={syncing}
                onRefresh={() => void load(true)}
                onNavigate={(next) => setSection(next)}
                kpiSlot={
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                    {[
                      {
                        label: 'Total Users',
                        value: String(data.stats.totalUsers),
                        sub: `${data.stats.verifiedUsers} KYC approved · ${data.accounts.length} accounts`,
                        icon: Users,
                        accent: 'text-[#C2A773] bg-[#C2A773]/15',
                        borderHover: 'hover:border-[#C2A773]/50',
                        target: 'users' as AdminSection,
                      },
                      {
                        label: 'Total Real Equity',
                        value: formatUsdCents(data.stats.totalRealAccountBalanceCents),
                        sub: 'Active REAL trading accounts',
                        icon: TrendingUp,
                        accent: 'text-[#089981] bg-[#089981]/15',
                        borderHover: 'hover:border-[#089981]/50',
                        target: 'accounts' as AdminSection,
                      },
                      {
                        label: 'Funding Wallets',
                        value: formatUsdCents(data.stats.totalWalletCustodyCents),
                        sub: `Dep ${formatUsdCents(data.stats.completedDepositsCents)} · Wdr ${formatUsdCents(data.stats.completedWithdrawalsCents)}`,
                        icon: Wallet,
                        accent: 'text-[#C2A773] bg-[#C2A773]/15',
                        borderHover: 'hover:border-[#C2A773]/50',
                        target: 'transactions' as AdminSection,
                      },
                      {
                        label: 'Open Positions & PnL',
                        value: `${data.stats.openPositionsCount} open`,
                        sub: `Floating: ${floatingPnlCents >= 0 ? '+' : ''}${formatUsdCents(floatingPnlCents)} · ${data.pendingOrders?.length ?? 0} pending`,
                        icon: Activity,
                        accent:
                          floatingPnlCents >= 0
                            ? 'text-[#089981] bg-[#089981]/15'
                            : 'text-[#F23645] bg-[#F23645]/15',
                        borderHover: 'hover:border-[#089981]/50',
                        target: 'positions' as AdminSection,
                      },
                      {
                        label: 'Broker Net B-Book P&L',
                        value: formatUsdCents(brokerNetPnlCents, { sign: true }),
                        sub: `Comms earned: ${formatUsdCents(totalCommissionsCents)}`,
                        icon: Crown,
                        accent:
                          brokerNetPnlCents >= 0
                            ? 'text-[#C2A773] bg-[#C2A773]/18'
                            : 'text-[#F23645] bg-[#F23645]/15',
                        borderHover: 'hover:border-[#C2A773]/60',
                        target: 'analytics' as AdminSection,
                      },
                      {
                        label: 'Gross Traded Volume',
                        value: `${totalVolumeLots.toFixed(2)} lots`,
                        sub: `${analyticsPayload?.summary.closedPositionsCount ?? data.closedPositions?.length ?? 0} closed · ${data.stats.liveQuotesCount} live feeds`,
                        icon: Scale,
                        accent: 'text-[#089981] bg-[#089981]/15',
                        borderHover: 'hover:border-[#089981]/50',
                        target: 'analytics' as AdminSection,
                      },
                      {
                        label: 'Pending Treasury',
                        value: String(
                          data.stats.pendingDepositsCount + data.stats.pendingWithdrawalsCount
                        ),
                        sub: `${data.stats.pendingDepositsCount} deposits · ${data.stats.pendingWithdrawalsCount} withdrawals`,
                        icon: BarChart3,
                        accent: 'text-[#C2A773] bg-[#C2A773]/15',
                        borderHover: 'hover:border-[#C2A773]/50',
                        target: 'transactions' as AdminSection,
                      },
                      {
                        label: 'Compliance & Support',
                        value: `${data.stats.pendingKycCount} KYC · ${data.stats.openTicketsCount} Tickets`,
                        sub: 'Awaiting administrator review',
                        icon: FileCheck2,
                        accent: 'text-[#F23645] bg-[#F23645]/15',
                        borderHover: 'hover:border-[#F23645]/50',
                        target: 'kyc' as AdminSection,
                      },
                    ].map((kpi) => {
                      const Icon = kpi.icon;
                      return (
                        <button
                          key={kpi.label}
                          type="button"
                          onClick={() => setSection(kpi.target)}
                          className={`text-left rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] ${kpi.borderHover} p-4 transition-all shadow-sm hover:-translate-y-0.5 min-w-0`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 truncate">
                              {kpi.label}
                            </span>
                            <span
                              className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${kpi.accent}`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                          </div>
                          <div className="text-xl font-bold font-mono tracking-tight mt-2 tabular-nums truncate">
                            {kpi.value}
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 truncate">
                            {kpi.sub}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                }
              />

              {/* Urgent Priority Queues + Live Activity Feed + Quick Broadcast */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] overflow-hidden shadow-sm">
                  <div className="px-5 py-3.5 border-b border-stone-300/70 dark:border-white/[0.08] flex items-center justify-between">
                    <h2 className="text-sm font-bold">Urgent Priority Queues</h2>
                    <span className="text-[11px] text-zinc-500">Click to open</span>
                  </div>
                  <div className="divide-y divide-stone-200/80 dark:divide-white/[0.06]">
                    {[
                      {
                        label: 'Pending Deposits & Withdrawals',
                        desc: 'Approve or reject client funding requests',
                        count:
                          data.stats.pendingDepositsCount + data.stats.pendingWithdrawalsCount,
                        tone: 'text-[#C2A773]',
                        target: 'transactions' as AdminSection,
                      },
                      {
                        label: 'KYC Document Verification',
                        desc: 'Review uploaded ID & proof of address files',
                        count: data.stats.pendingKycCount,
                        tone: 'text-[#F23645]',
                        target: 'kyc' as AdminSection,
                      },
                      {
                        label: 'Open Support Tickets',
                        desc: 'Reply to clients and update ticket status',
                        count: data.stats.openTicketsCount,
                        tone: 'text-[#C2A773]',
                        target: 'tickets' as AdminSection,
                      },
                      {
                        label: 'Live Open Positions & Risk Monitor',
                        desc: 'Monitor mark-to-market risk, edit/close trades',
                        count: data.stats.openPositionsCount,
                        tone: 'text-[#089981]',
                        target: 'positions' as AdminSection,
                      },
                      {
                        label: 'Unpaid Partner IB Commissions',
                        desc: 'Settle introducing broker volume rebates',
                        count: (data.commissions ?? []).filter((c) => !c.paidOut).length,
                        tone: 'text-[#089981]',
                        target: 'referrals' as AdminSection,
                      },
                    ].map((q) => (
                      <button
                        key={q.label}
                        type="button"
                        onClick={() => setSection(q.target)}
                        className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F2F1EE]/70 dark:hover:bg-white/[0.04] transition-colors text-left"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{q.label}</div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            {q.desc}
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span
                            className={`font-mono font-bold text-base ${
                              q.count > 0 ? q.tone : 'text-zinc-400'
                            }`}
                          >
                            {q.count}
                          </span>
                          <ArrowRight className="w-4 h-4 text-zinc-400" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Activity Preview */}
                <div className="lg:col-span-4 rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] overflow-hidden shadow-sm flex flex-col">
                  <div className="px-5 py-3.5 border-b border-stone-300/70 dark:border-white/[0.08] flex items-center justify-between">
                    <h2 className="text-sm font-bold flex items-center gap-2">
                      <Radio className="w-4 h-4 text-[#089981]" />
                      Live Activity Feed
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('live-activity')}
                      className="text-[11px] font-bold text-[#9A8050] dark:text-[#C2A773] hover:underline"
                    >
                      Open Stream →
                    </button>
                  </div>
                  <div className="divide-y divide-stone-200/80 dark:divide-white/[0.06] flex-1 overflow-y-auto max-h-[340px]">
                    {data.auditLogs.length === 0 ? (
                      <div className="py-12 text-center text-xs text-zinc-500">
                        No recent platform activity recorded.
                      </div>
                    ) : (
                      data.auditLogs.slice(0, 8).map((log) => (
                        <div key={log.id} className="px-4 py-2.5 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2 py-0.5 rounded bg-[#C2A773]/15 text-[#9A8050] dark:text-[#C2A773] font-mono text-[10px] font-bold truncate">
                              {log.action}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                              {formatDateTime(log.createdAt)}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-600 dark:text-zinc-300 truncate">
                            {log.user?.email || 'SYSTEM'} ·{' '}
                            <span className="font-mono text-zinc-500">{log.details}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Quick Broadcast + Desk Switches */}
                <div className="lg:col-span-3 space-y-5">
                  <form
                    onSubmit={handleQuickBroadcast}
                    className="rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] p-5 space-y-3 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Megaphone className="w-4 h-4 text-[#C2A773]" />
                        <h2 className="text-sm font-bold">Quick Broadcast</h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('comms')}
                        className="text-[10px] font-bold text-[#C2A773] hover:underline"
                      >
                        Full Suite →
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={quickBcTitle}
                      onChange={(e) => setQuickBcTitle(e.target.value)}
                      placeholder="Announcement title…"
                      className="w-full h-9 px-3 rounded-xl bg-[#F2F1EE] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.08] text-xs outline-none focus:border-[#C2A773]"
                    />
                    <textarea
                      rows={2}
                      required
                      value={quickBcBody}
                      onChange={(e) => setQuickBcBody(e.target.value)}
                      placeholder="Message pushed to all traders' bell…"
                      className="w-full p-2.5 rounded-xl bg-[#F2F1EE] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.08] text-xs outline-none focus:border-[#C2A773]"
                    />
                    <button
                      type="submit"
                      disabled={sendingQuickBc}
                      className="goltree-gold-btn w-full h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {sendingQuickBc
                        ? 'Broadcasting…'
                        : `Send to All (${data.stats.totalUsers})`}
                    </button>
                  </form>

                  <div className="rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] p-4 space-y-2.5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#089981]" />
                        <h2 className="text-xs font-bold">Desk Switches</h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('rules')}
                        className="text-[10px] font-bold text-[#C2A773] hover:underline"
                      >
                        Rules →
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-[#F2F1EE] dark:bg-[#0C0C0E]">
                        <div className="text-[10px] text-zinc-500">Order Engine</div>
                        <div
                          className={`font-bold ${
                            terminalOrdersEnabled ? 'text-[#089981]' : 'text-[#F23645]'
                          }`}
                        >
                          {terminalOrdersEnabled ? 'ONLINE' : 'PAUSED'}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#F2F1EE] dark:bg-[#0C0C0E]">
                        <div className="text-[10px] text-zinc-500">Instruments</div>
                        <div className="font-mono font-bold text-[#089981]">
                          {data.instruments.filter((i) => i.enabled).length}/{data.instruments.length}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#F2F1EE] dark:bg-[#0C0C0E]">
                        <div className="text-[10px] text-zinc-500">Payment Rails</div>
                        <div className="font-mono font-bold text-[#C2A773]">
                          {data.paymentMethods.filter((p) => p.depositEnabled).length}/
                          {data.paymentMethods.length}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#F2F1EE] dark:bg-[#0C0C0E]">
                        <div className="text-[10px] text-zinc-500">Maintenance</div>
                        <div
                          className={`font-bold ${
                            data.settings['platform.maintenanceMode']
                              ? 'text-[#F23645]'
                              : 'text-[#089981]'
                          }`}
                        >
                          {data.settings['platform.maintenanceMode'] ? 'ON' : 'Normal'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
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
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight">Users &amp; Full Control</h1>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    Create users directly or click any trader to open User 360 — impersonate, adjust wallets, manage accounts/trades, sessions, or delete.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      exportCsv(
                        `goltree-users-${new Date().toISOString().slice(0, 10)}.csv`,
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
                    className="h-9 px-3.5 rounded-xl border border-stone-300/70 dark:border-white/[0.1] bg-[#FAF9F7] dark:bg-[#141418] hover:border-[#C2A773]/60 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-[#C2A773]" /> Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateUserOpen(true)}
                    className="goltree-gold-btn h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> + Create User
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, ID, or account #…"
                    className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] text-xs outline-none focus:border-[#C2A773]"
                  />
                </div>
                <select
                  value={userKycFilter}
                  onChange={(e) => setUserKycFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] text-xs font-semibold"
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
                  className="h-9 px-3 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] text-xs font-semibold"
                >
                  <option value="ALL">All Roles</option>
                  <option value="USER">USER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
                <select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] text-xs font-semibold"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                </select>
              </div>

              <div className="rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F2F1EE] dark:bg-[#0C0C0E] text-zinc-500 dark:text-zinc-400 border-b border-stone-300/70 dark:border-white/[0.08]">
                      <tr>
                        <th className="text-left px-4 py-2.5 font-semibold">Trader</th>
                        <th className="text-left px-4 py-2.5 font-semibold">Role / Status</th>
                        <th className="text-left px-4 py-2.5 font-semibold">KYC</th>
                        <th className="text-right px-4 py-2.5 font-semibold">Funding Wallet</th>
                        <th className="text-right px-4 py-2.5 font-semibold">Accounts</th>
                        <th className="text-left px-4 py-2.5 font-semibold">Joined</th>
                        <th className="text-right px-4 py-2.5 font-semibold">Control</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200/80 dark:divide-white/[0.06]">
                      {filteredUsers.map((u) => (
                        <tr
                          key={u.id}
                          onClick={() => setSelectedUserId(u.id)}
                          className="cursor-pointer hover:bg-[#F2F1EE]/70 dark:hover:bg-white/[0.04] transition-colors"
                        >
                          <td className={`px-4 ${cellPy}`}>
                            <div className="font-bold">
                              {u.firstName} {u.lastName}
                            </div>
                            <div className="text-[11px] text-zinc-500">{u.email}</div>
                          </td>
                          <td className={`px-4 ${cellPy}`}>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  u.role === 'ADMIN'
                                    ? 'bg-[#C2A773]/20 text-[#9A8050] dark:text-[#C2A773]'
                                    : 'bg-zinc-200 dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-300'
                                }`}
                              >
                                {u.role}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  u.status === 'ACTIVE'
                                    ? 'bg-[#089981]/15 text-[#089981]'
                                    : 'bg-[#F23645]/15 text-[#F23645]'
                                }`}
                              >
                                {u.status}
                              </span>
                            </div>
                          </td>
                          <td className={`px-4 ${cellPy}`}>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                u.kycStatus === 'APPROVED'
                                  ? 'bg-[#089981]/15 text-[#089981]'
                                  : u.kycStatus === 'PENDING'
                                  ? 'bg-[#C2A773]/15 text-[#9A8050] dark:text-[#C2A773]'
                                  : u.kycStatus === 'REJECTED'
                                  ? 'bg-[#F23645]/15 text-[#F23645]'
                                  : 'bg-zinc-200 dark:bg-white/[0.08] text-zinc-500'
                              }`}
                            >
                              {u.kycStatus}
                            </span>
                          </td>
                          <td
                            className={`px-4 ${cellPy} text-right font-mono font-bold text-[#089981]`}
                          >
                            {formatUsdCents(u.walletBalanceCents)}
                          </td>
                          <td className={`px-4 ${cellPy} text-right font-mono`}>
                            {u.accountsCount}
                          </td>
                          <td className={`px-4 ${cellPy} text-zinc-500 whitespace-nowrap`}>
                            {formatDateTime(u.createdAt)}
                          </td>
                          <td className={`px-4 ${cellPy} text-right`}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedUserId(u.id);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#C2A773]/15 text-[#9A8050] dark:text-[#C2A773] hover:bg-[#C2A773] hover:text-[#0C0C0E] text-[11px] font-bold transition-colors"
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
              key="tx-workspace"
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

          {section === 'treasury' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] p-4 shadow-sm">
                  <div className="text-[11px] font-semibold text-zinc-500">Client Wallet Custody</div>
                  <div className="text-xl font-mono font-bold text-[#C2A773] mt-1 tabular-nums">
                    {formatUsdCents(data.stats.totalWalletCustodyCents)}
                  </div>
                  <div className="text-[10px] text-zinc-500 mt-0.5">Segregated funding wallets</div>
                </div>
                <div className="rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] p-4 shadow-sm">
                  <div className="text-[11px] font-semibold text-zinc-500">Real Trading Equity</div>
                  <div className="text-xl font-mono font-bold text-[#089981] mt-1 tabular-nums">
                    {formatUsdCents(data.stats.totalRealAccountBalanceCents)}
                  </div>
                  <div className="text-[10px] text-zinc-500 mt-0.5">Active real account balances</div>
                </div>
                <div className="rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] p-4 shadow-sm">
                  <div className="text-[11px] font-semibold text-zinc-500">Completed Deposits</div>
                  <div className="text-xl font-mono font-bold text-[#089981] mt-1 tabular-nums">
                    {formatUsdCents(data.stats.completedDepositsCents)}
                  </div>
                  <div className="text-[10px] text-zinc-500 mt-0.5">
                    {data.stats.pendingDepositsCount} pending approval
                  </div>
                </div>
                <div className="rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] p-4 shadow-sm">
                  <div className="text-[11px] font-semibold text-zinc-500">Completed Withdrawals</div>
                  <div className="text-xl font-mono font-bold text-[#F23645] mt-1 tabular-nums">
                    {formatUsdCents(data.stats.completedWithdrawalsCents)}
                  </div>
                  <div className="text-[10px] text-zinc-500 mt-0.5">
                    {data.stats.pendingWithdrawalsCount} pending payout
                  </div>
                </div>
              </div>
              <TreasuryWorkspace
                key="treasury-rails-workspace"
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
            <WebsiteCmsWorkspace onRefresh={() => load(true)} onFlash={flash} />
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

      {/* Ctrl+K / Cmd+K Command Palette Modal with Full Keyboard Navigation */}
      {paletteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => setPaletteOpen(false)}
          />
          <div className="relative z-10 w-full max-w-xl rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-[#C2A773]/35 shadow-2xl overflow-hidden">
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-stone-300/70 dark:border-white/[0.08]">
              <Command className="w-4 h-4 text-[#C2A773] shrink-0" />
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
                placeholder="Jump to workspace, run quick action, or lookup user…"
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.08] font-mono text-[10px] text-zinc-400">
                ESC
              </kbd>
            </div>

            <div ref={paletteListRef} className="max-h-80 overflow-y-auto p-2 space-y-0.5" role="listbox">
              {paletteEntries.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500">
                  Nothing matches “{paletteQuery}”.
                </div>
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
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-xs transition-colors ${
                        selected
                          ? 'bg-[#C2A773]/18 text-zinc-900 dark:text-white'
                          : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="min-w-0 text-left">
                        <div className="font-semibold truncate">{entry.label}</div>
                        <div className="text-[10px] text-zinc-500 truncate">{entry.sub}</div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                          entry.kind === 'Action'
                            ? 'bg-[#C2A773]/15 text-[#9A8050] dark:text-[#C2A773]'
                            : entry.kind === 'User 360'
                            ? 'bg-[#089981]/15 text-[#089981]'
                            : 'bg-zinc-200/80 dark:bg-white/[0.06] text-zinc-500'
                        }`}
                      >
                        {entry.kind}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2 border-t border-stone-300/70 dark:border-white/[0.08] bg-[#F2F1EE]/60 dark:bg-[#0C0C0E]/60 flex items-center gap-4 text-[10px] text-zinc-500 font-mono">
              <span>↑↓ Navigate</span>
              <span>↵ Open</span>
              <span>ESC Close</span>
              <span className="ml-auto">Ctrl+K anywhere</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
