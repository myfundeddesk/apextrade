'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Accessibility,
  Activity,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Command,
  Download,
  ExternalLink,
  FileCheck2,
  Globe,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  Menu,
  Moon,
  Power,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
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
import { InstrumentIcon } from '@/components/InstrumentIcon';
import type {
  AdminAnalytics,
  AdminOverviewData,
  AdminPaymentMethod,
  AdminPosition,
  AdminSection,
  AdminUser,
} from './_components/types';
import { User360Drawer } from './_components/User360Drawer';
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

const NAV_GROUPS: {
  group: string;
  items: {
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
    badgeTone?: 'gold' | 'crimson' | 'emerald';
  }[];
}[] = [
  {
    group: 'Command',
    items: [
      {
        id: 'overview',
        label: 'Overview',
        icon: LayoutDashboard,
        iconColor: 'text-[#C2A773]',
      },
    ],
  },
  {
    group: 'Users & Control',
    items: [
      {
        id: 'users',
        label: 'Users & Full Control',
        icon: Users,
        iconColor: 'text-[#C2A773]',
      },
    ],
  },
  {
    group: 'Trading Desk',
    items: [
      {
        id: 'trading',
        label: 'Trading Desk & Risk',
        icon: Activity,
        iconColor: 'text-[#4DA37E]',
        badgeTone: 'emerald',
      },
      {
        id: 'terminal_controls',
        label: 'Terminal Controls',
        icon: Power,
        iconColor: 'text-[#C2A773]',
      },
      {
        id: 'instruments',
        label: 'Instruments & Spreads',
        icon: SlidersHorizontal,
        iconColor: 'text-[#9A8050] dark:text-[#C2A773]',
      },
    ],
  },
  {
    group: 'Treasury & Partners',
    items: [
      {
        id: 'treasury',
        label: 'Treasury & Payments',
        icon: Wallet,
        iconColor: 'text-[#C2A773]',
        badgeTone: 'gold',
      },
      {
        id: 'partners',
        label: 'Partners & API Keys',
        icon: Award,
        iconColor: 'text-[#4DA37E]',
      },
    ],
  },
  {
    group: 'Compliance & Support',
    items: [
      {
        id: 'kyc',
        label: 'KYC Verification Queue',
        icon: FileCheck2,
        iconColor: 'text-[#C9626A]',
        badgeTone: 'crimson',
      },
      {
        id: 'support',
        label: 'Support & Broadcasts',
        icon: LifeBuoy,
        iconColor: 'text-[#C2A773]',
        badgeTone: 'gold',
      },
    ],
  },
  {
    group: 'WEBSITE & CONTENT',
    items: [
      {
        id: 'website',
        label: 'Website & Landing CMS',
        icon: Globe,
        iconColor: 'text-[#C2A773]',
      },
      {
        id: 'accessibility',
        label: 'Accessibility & Languages',
        icon: Accessibility,
        iconColor: 'text-[#4DA37E]',
      },
    ],
  },
  {
    group: 'System',
    items: [
      {
        id: 'system',
        label: 'System, Security & Exports',
        icon: Settings,
        iconColor: 'text-[#9A8050] dark:text-[#C2A773]',
      },
    ],
  },
];

export default function AdminConsolePage() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [urls, setUrls] = useState(() => getAppUrls(''));
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: 'ok' | 'err' } | null>(null);

  // Shell state
  const [section, setSection] = useState<AdminSection>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navFilter, setNavFilter] = useState('');
  const [compact, setCompact] = useState(false);
  const [utcTime, setUtcTime] = useState('');

  // Search & Command Palette
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const searchRef = useRef<HTMLInputElement | null>(null);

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

  const load = useCallback(async (manual = false) => {
    if (manual) setSyncing(true);
    try {
      const res = await apiFetch<AdminOverviewData>('/api/admin/overview');
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin access required.');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    setUrls(getAppUrls());
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(false), 5000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const tick = () => setUtcTime(new Date().toISOString().slice(11, 19) + ' UTC');
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((p) => !p);
        setPaletteQuery('');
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
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectedUser: AdminUser | null = useMemo(() => {
    if (!data || !selectedUserId) return null;
    return data.users.find((u) => u.id === selectedUserId) ?? null;
  }, [data, selectedUserId]);

  // 7-day Visual Analytics (uses backend analytics if provided, otherwise derives cleanly from overview data)
  const analytics: AdminAnalytics = useMemo(() => {
    if (!data) return { daily: [], topSymbols: [] };
    if (data.analytics && data.analytics.daily.length > 0) return data.analytics;

    const days: string[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
      days.push(d.toISOString().slice(0, 10));
    }
    const dayMap = new Map(
      days.map((date) => [
        date,
        { date, depositsCents: 0, withdrawalsCents: 0, signups: 0, realizedPnlCents: 0 },
      ])
    );

    for (const tx of data.recentTx) {
      if (tx.status !== 'COMPLETED') continue;
      const day = tx.createdAt.slice(0, 10);
      const bucket = dayMap.get(day);
      if (!bucket) continue;
      if (tx.type === 'DEPOSIT') bucket.depositsCents += tx.amountCents;
      if (tx.type === 'WITHDRAWAL') bucket.withdrawalsCents += tx.amountCents;
    }
    for (const u of data.users) {
      const bucket = dayMap.get(u.createdAt.slice(0, 10));
      if (bucket) bucket.signups += 1;
    }
    for (const cp of data.closedPositions ?? []) {
      const day = (cp.closedAt || cp.openedAt).slice(0, 10);
      const bucket = dayMap.get(day);
      if (bucket) bucket.realizedPnlCents += cp.profitCents;
    }

    const symMap = new Map<string, { symbol: string; trades: number; volume: number }>();
    for (const p of [...data.openPositions, ...(data.closedPositions ?? [])]) {
      const curr = symMap.get(p.symbol) || { symbol: p.symbol, trades: 0, volume: 0 };
      curr.trades += 1;
      curr.volume += p.volume;
      symMap.set(p.symbol, curr);
    }
    const topSymbols = Array.from(symMap.values())
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 6);

    return { daily: Array.from(dayMap.values()), topSymbols };
  }, [data]);

  const badgeCount = (id: AdminSection) => {
    if (!data) return 0;
    if (id === 'kyc') return data.stats.pendingKycCount;
    if (id === 'treasury')
      return data.stats.pendingDepositsCount + data.stats.pendingWithdrawalsCount;
    if (id === 'trading') return data.stats.openPositionsCount;
    if (id === 'support') return data.stats.openTicketsCount;
    if (id === 'partners')
      return (data.commissions ?? []).filter((c) => !c.paidOut).length;
    return 0;
  };

  // Global search dropdown matches
  const globalMatches = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!data || !q) return null;
    const users = data.users
      .filter(
        (u) =>
          u.email.toLowerCase().includes(q) ||
          `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) ||
          u.accounts.some((a) => String(a.number).includes(q))
      )
      .slice(0, 5);
    const transactions = data.recentTx
      .filter(
        (t) =>
          t.reference.toLowerCase().includes(q) ||
          t.user.email.toLowerCase().includes(q)
      )
      .slice(0, 4);
    const instruments = data.instruments
      .filter(
        (i) => i.symbol.toLowerCase().includes(q) || i.name.toLowerCase().includes(q)
      )
      .slice(0, 4);
    return { users, transactions, instruments };
  }, [data, globalQuery]);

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
      <div className="min-h-screen bg-[#F7F7F9] dark:bg-[#0C0C0E] flex flex-col items-center justify-center gap-3 text-zinc-500 dark:text-zinc-400">
        <div className="h-8 w-8 rounded-full border-2 border-zinc-700 border-t-[#C2A773] animate-spin" />
        <span className="text-xs font-medium">Booting Goltree Admin Console…</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#F7F7F9] dark:bg-[#0C0C0E] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-8 text-center space-y-4 shadow-xl">
          <div className="h-12 w-12 rounded-2xl bg-[#C9626A]/15 text-[#C9626A] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold">Admin Access Required</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {error || 'Sign in with an administrator account to access the command console.'}
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <a
              href={urls.isMultiSubdomain ? `${urls.login}?next=${encodeURIComponent(urls.admin)}` : '/login?next=/admin'}
              className="goltree-gold-btn h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center transition-all duration-150 active:scale-[0.985]"
            >
              Sign in
            </a>
            <a
              href={urls.dashboard}
              className="h-9 px-4 rounded-xl border border-zinc-200 dark:border-white/[0.1] hover:border-[#C2A773]/60 text-xs font-semibold inline-flex items-center transition-colors"
            >
              Personal Area
            </a>
          </div>
        </div>
      </div>
    );
  }

  const floatingPnlCents =
    data.stats.totalFloatingPnlCents ??
    data.openPositions.reduce((s, p) => s + p.profitCents, 0);
  const terminalOrdersEnabled = Boolean(data.settings['terminal.ordersEnabled'] ?? true);

  // Analytics chart scaling
  const maxDailyCashCents = Math.max(
    100,
    ...analytics.daily.map((d) => Math.max(d.depositsCents, d.withdrawalsCents))
  );
  const total7dDeposits = analytics.daily.reduce((s, d) => s + d.depositsCents, 0);
  const total7dWithdrawals = analytics.daily.reduce((s, d) => s + d.withdrawalsCents, 0);
  const total7dSignups = analytics.daily.reduce((s, d) => s + d.signups, 0);
  const total7dRealized = analytics.daily.reduce((s, d) => s + d.realizedPnlCents, 0);
  const maxSymVol = Math.max(0.01, ...analytics.topSymbols.map((s) => s.volume));

  const renderSidebar = (isMobile = false) => {
    const mini = sidebarCollapsed && !isMobile;
    return (
      <div className="flex flex-col h-full bg-white dark:bg-[#0C0C0E] border-r border-zinc-200 dark:border-white/[0.08]">
        {/* Brand Header */}
        <div
          className={`h-[60px] px-4 border-b border-zinc-200 dark:border-white/[0.08] flex items-center gap-3 shrink-0 ${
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
              className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Side Tools: Menu Filter + Collapse */}
        <div className={`px-3 pt-3 pb-1 flex items-center gap-1.5 ${mini ? 'justify-center' : ''}`}>
          {!mini && (
            <input
              type="search"
              value={navFilter}
              onChange={(e) => setNavFilter(e.target.value)}
              placeholder="Filter menu…"
              className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-xs outline-none focus:border-[#C2A773]"
            />
          )}
          {!isMobile && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              title={mini ? 'Expand sidebar' : 'Collapse sidebar'}
              className="h-8 w-8 shrink-0 rounded-lg bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
            >
              {mini ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4 no-scrollbar">
          {NAV_GROUPS.map((grp) => {
            const items = grp.items.filter(
              (i) =>
                !navFilter.trim() ||
                i.label.toLowerCase().includes(navFilter.trim().toLowerCase()) ||
                grp.group.toLowerCase().includes(navFilter.trim().toLowerCase())
            );
            if (!items.length) return null;
            return (
              <div
                key={grp.group}
                className={
                  mini
                    ? 'pt-2 border-t border-zinc-200 dark:border-white/[0.06] first:border-0 first:pt-0'
                    : ''
                }
              >
                {!mini && (
                  <div className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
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
                        ? 'bg-[#C9626A]/15 text-[#C9626A]'
                        : item.badgeTone === 'emerald'
                        ? 'bg-[#4DA37E]/15 text-[#4DA37E]'
                        : 'bg-[#C2A773]/18 text-[#9A8050] dark:text-[#C2A773]';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSection(item.id);
                          setMobileNavOpen(false);
                        }}
                        title={mini ? item.label : undefined}
                        className={`relative w-full flex items-center gap-2.5 ${
                          isMobile ? 'min-h-[42px] py-2' : 'h-9'
                        } px-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/50 ${
                          active
                            ? 'bg-[#C2A773]/14 text-zinc-900 dark:text-white font-semibold'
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
                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${badgeClass}`}
                              >
                                {count}
                              </span>
                            )}
                          </>
                        )}
                        {mini && count > 0 && (
                          <span className="absolute top-1 right-1.5 h-2 w-2 rounded-full bg-[#C2A773]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Mobile Quick Links */}
        {isMobile && (
          <div className="px-3 py-2.5 border-t border-zinc-200 dark:border-white/[0.08] grid grid-cols-2 gap-2">
            <a
              href={urls.dashboard}
              className="h-9 rounded-xl bg-[#C2A773]/15 text-[#9A8050] dark:text-[#C2A773] border border-[#C2A773]/25 text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
            >
              <span>PA</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href={urls.terminal}
              className="h-9 rounded-xl bg-[#4DA37E]/15 text-[#4DA37E] border border-[#4DA37E]/25 text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
            >
              <span>Terminal</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {/* Admin Footer */}
        <div
          className={`p-3 border-t border-zinc-200 dark:border-white/[0.08] flex items-center gap-2.5 ${
            isMobile ? 'pb-[max(0.75rem,env(safe-area-inset-bottom))]' : ''
          } ${mini ? 'justify-center' : ''}`}
        >
          <span className="h-8 w-8 rounded-full bg-gradient-to-br from-[#C2A773] to-[#9A8050] text-[#0C0C0E] font-bold text-xs flex items-center justify-center shrink-0">
            {data.admin ? `${data.admin.firstName[0]}${data.admin.lastName[0]}` : 'AD'}
          </span>
          {!mini && (
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold truncate">
                {data.admin ? `${data.admin.firstName} ${data.admin.lastName}` : 'Administrator'}
              </div>
              <div className="text-[11px] text-zinc-500 truncate">
                {data.admin?.email || 'Super Admin'}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F7F7F9] dark:bg-[#0C0C0E] text-zinc-900 dark:text-white overflow-x-clip">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          sidebarCollapsed ? 'w-[68px]' : 'w-[258px]'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-[280px] max-w-[86vw] h-[100dvh] shadow-2xl overflow-hidden">
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Command Bar */}
        <header className="sticky top-0 z-30 h-[60px] px-3 sm:px-4 lg:px-7 bg-[#F7F7F9]/90 dark:bg-[#0C0C0E]/90 backdrop-blur-md border-b border-zinc-200 dark:border-white/[0.08] flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="lg:hidden h-10 w-10 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#141418] hover:border-[#C2A773]/60 active:scale-[0.96] flex items-center justify-center shrink-0 transition-all"
            aria-label="Open menu"
          >
            <Menu className="w-4 h-4" />
          </button>

          {/* Global / Search */}
          <div className="relative flex-1 min-w-0 max-w-lg">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchRef}
              type="search"
              value={globalQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Search users, #accounts, TX refs, symbols…"
              className="w-full h-9 pl-9 pr-8 sm:pr-10 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-xs outline-none focus:border-[#C2A773] shadow-xs"
            />
            <kbd className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08] font-mono text-[10px] text-zinc-400">
              /
            </kbd>

            {/* Live Search Dropdown */}
            {searchFocused && globalMatches && (
              <div className="absolute left-0 right-0 top-[calc(100%+6px)] rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.1] shadow-2xl max-h-96 overflow-y-auto z-40 py-2">
                {globalMatches.users.length === 0 &&
                globalMatches.transactions.length === 0 &&
                globalMatches.instruments.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-zinc-500">
                    No matches for “{globalQuery}”
                  </div>
                ) : (
                  <>
                    {globalMatches.users.length > 0 && (
                      <div>
                        <div className="px-3.5 py-1 text-[10px] font-bold uppercase text-zinc-400">
                          Traders
                        </div>
                        {globalMatches.users.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onMouseDown={() => {
                              setSelectedUserId(u.id);
                              setGlobalQuery('');
                            }}
                            className="w-full text-left px-3.5 py-2 hover:bg-zinc-100 dark:hover:bg-white/[0.05] flex items-center justify-between text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold truncate">
                                {u.firstName} {u.lastName}
                              </div>
                              <div className="text-[11px] text-zinc-500 truncate">{u.email}</div>
                            </div>
                            <span className="font-mono text-[11px] text-[#4DA37E] font-bold shrink-0 ml-2">
                              {formatUsdCents(u.walletBalanceCents)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {globalMatches.transactions.length > 0 && (
                      <div>
                        <div className="px-3.5 py-1 text-[10px] font-bold uppercase text-zinc-400">
                          Transactions
                        </div>
                        {globalMatches.transactions.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onMouseDown={() => {
                              setSection('treasury');
                              setGlobalQuery('');
                            }}
                            className="w-full text-left px-3.5 py-2 hover:bg-zinc-100 dark:hover:bg-white/[0.05] flex items-center justify-between text-xs"
                          >
                            <span className="font-mono font-semibold truncate">
                              {t.reference} · {t.type}
                            </span>
                            <span className="font-mono font-bold shrink-0 ml-2">
                              {formatUsdCents(t.amountCents)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {globalMatches.instruments.length > 0 && (
                      <div>
                        <div className="px-3.5 py-1 text-[10px] font-bold uppercase text-zinc-400">
                          Instruments
                        </div>
                        {globalMatches.instruments.map((i) => (
                          <button
                            key={i.symbol}
                            type="button"
                            onMouseDown={() => {
                              setSection('instruments');
                              setGlobalQuery('');
                            }}
                            className="w-full text-left px-3.5 py-2 hover:bg-zinc-100 dark:hover:bg-white/[0.05] flex items-center justify-between text-xs"
                          >
                            <span className="font-bold inline-flex items-center gap-2">
                              <InstrumentIcon symbol={i.symbol} category={i.category} size="xs" />
                              <span>{i.symbol}</span>
                            </span>
                            <span className="text-[11px] text-zinc-500 truncate ml-2">{i.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Utilities */}
          <div className="ml-auto flex items-center gap-1.5 shrink-0">
            {!terminalOrdersEnabled && (
              <button
                type="button"
                onClick={() => setSection('terminal_controls')}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#C9626A]/15 border border-[#C9626A]/40 text-[#C9626A] text-[11px] font-bold"
              >
                <Power className="w-3 h-3" /> Orders PAUSED
              </button>
            )}

            <div className="hidden xl:flex items-center gap-2 px-2.5 h-8 rounded-lg bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              <span className="h-2 w-2 rounded-full bg-[#4DA37E] animate-pulse" title="Live 5s sync" />
              <span className="tabular-nums">{utcTime}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setPaletteOpen(true);
                setPaletteQuery('');
              }}
              title="Command Palette (Ctrl+K)"
              className="hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-[11px] font-semibold hover:border-[#C2A773]/60 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/50"
            >
              <Command className="w-3 h-3 text-[#C2A773]" />
              <span>K</span>
            </button>

            <button
              type="button"
              onClick={() => setCompact((c) => !c)}
              title="Toggle density"
              className="hidden md:inline-flex items-center h-8 px-2.5 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-[11px] font-semibold hover:border-[#C2A773]/60 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/50"
            >
              {compact ? 'Compact' : 'Comfortable'}
            </button>

            <button
              type="button"
              onClick={() => void load(true)}
              title="Refresh now"
              className="h-8 w-8 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center hover:border-[#C2A773]/60 active:scale-[0.96] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-[#C2A773]' : ''}`} />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title="Switch light / dark theme"
              className="h-8 w-8 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center hover:border-[#C2A773]/60 active:scale-[0.96] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/50"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-[#C2A773]" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[#9A8050]" />
              )}
            </button>

            <a
              href={urls.dashboard}
              className="hidden sm:inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-[#9A8050]/15 border border-[#C2A773]/25 text-[#9A8050] dark:text-[#C2A773] text-[11px] font-bold hover:bg-[#9A8050]/25 hover:border-[#C2A773]/50 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/50"
            >
              <span>PA</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={urls.terminal}
              className="hidden sm:inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-[#4DA37E]/15 border border-[#4DA37E]/25 text-[#4DA37E] text-[11px] font-bold hover:bg-[#4DA37E]/25 hover:border-[#4DA37E]/50 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4DA37E]/50"
            >
              <span>Terminal</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 p-3 sm:p-4 lg:p-7 max-w-[1560px] w-full mx-auto space-y-6 pb-16 min-w-0">
          {/* Live Toast Banner */}
          {toast && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 border ${
                toast.tone === 'ok'
                  ? 'bg-[#4DA37E]/12 border-[#4DA37E]/35 text-[#4DA37E]'
                  : 'bg-[#C9626A]/12 border-[#C9626A]/35 text-[#C9626A]'
              }`}
            >
              <span>{toast.msg}</span>
              <button type="button" onClick={() => setToast(null)}>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* ================================================================
           * 1. OVERVIEW (COMMAND CENTER + 7-DAY VISUAL ANALYTICS)
           * ================================================================ */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight">Command Center</h1>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    Real-time brokerage custody, 7-day flow analytics, live market exposure, compliance queues, and instant trader controls.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setCreateUserOpen(true)}
                    className="goltree-gold-btn h-9 px-4 rounded-xl font-bold inline-flex items-center gap-1.5 transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/60"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Create User
                  </button>
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#4DA37E]/12 text-[#4DA37E] font-bold">
                    <span className="h-2 w-2 rounded-full bg-[#4DA37E] animate-pulse" />
                    {data.stats.liveQuotesCount} Live Feeds
                  </span>
                </div>
              </div>

              {/* 6 Luxury Obsidian-Gold KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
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
                    accent: 'text-[#4DA37E] bg-[#4DA37E]/15',
                    borderHover: 'hover:border-[#4DA37E]/50',
                    target: 'trading' as AdminSection,
                  },
                  {
                    label: 'Funding Wallets',
                    value: formatUsdCents(data.stats.totalWalletCustodyCents),
                    sub: `Deposits ${formatUsdCents(data.stats.completedDepositsCents)} · Wdr ${formatUsdCents(data.stats.completedWithdrawalsCents)}`,
                    icon: Wallet,
                    accent: 'text-[#C2A773] bg-[#C2A773]/15',
                    borderHover: 'hover:border-[#C2A773]/50',
                    target: 'treasury' as AdminSection,
                  },
                  {
                    label: 'Open Positions & PnL',
                    value: `${data.stats.openPositionsCount} open`,
                    sub: `Floating PnL: ${floatingPnlCents >= 0 ? '+' : ''}${formatUsdCents(floatingPnlCents)} · ${data.pendingOrders?.length ?? 0} pending`,
                    icon: Activity,
                    accent:
                      floatingPnlCents >= 0
                        ? 'text-[#4DA37E] bg-[#4DA37E]/15'
                        : 'text-[#C9626A] bg-[#C9626A]/15',
                    borderHover: 'hover:border-[#4DA37E]/50',
                    target: 'trading' as AdminSection,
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
                    target: 'treasury' as AdminSection,
                  },
                  {
                    label: 'Compliance & Support',
                    value: `${data.stats.pendingKycCount} KYC · ${data.stats.openTicketsCount} Tickets`,
                    sub: 'Awaiting administrator review',
                    icon: FileCheck2,
                    accent: 'text-[#C9626A] bg-[#C9626A]/15',
                    borderHover: 'hover:border-[#C9626A]/50',
                    target: 'kyc' as AdminSection,
                  },
                ].map((kpi) => {
                  const Icon = kpi.icon;
                  return (
                    <button
                      key={kpi.label}
                      type="button"
                      onClick={() => setSection(kpi.target)}
                      className={`text-left rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] ${kpi.borderHover} p-5 transition-all shadow-sm hover:-translate-y-0.5`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                          {kpi.label}
                        </span>
                        <span
                          className={`h-8 w-8 rounded-xl flex items-center justify-center ${kpi.accent}`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                      </div>
                      <div className="text-2xl font-bold font-mono tracking-tight mt-2">
                        {kpi.value}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 truncate">
                        {kpi.sub}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 7-Day Visual Analytics Panel */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-[#C2A773]" />
                        7-Day Cashflow &amp; Activity Analytics
                      </h2>
                      <p className="text-[11px] text-zinc-500">
                        Daily settled deposits vs withdrawals, trader signups &amp; realized PnL
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-1.5 text-[#4DA37E]">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[#4DA37E]" /> Deposits
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[#C9626A]">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[#C9626A]" /> Withdrawals
                      </span>
                    </div>
                  </div>

                  {/* 4 Metric Pills */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.06]">
                      <div className="text-[10px] uppercase font-bold text-zinc-500">7d Deposits</div>
                      <div className="text-sm font-mono font-bold text-[#4DA37E] mt-0.5">
                        {formatUsdCents(total7dDeposits)}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.06]">
                      <div className="text-[10px] uppercase font-bold text-zinc-500">
                        7d Withdrawals
                      </div>
                      <div className="text-sm font-mono font-bold text-[#C9626A] mt-0.5">
                        {formatUsdCents(total7dWithdrawals)}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.06]">
                      <div className="text-[10px] uppercase font-bold text-zinc-500">7d Signups</div>
                      <div className="text-sm font-mono font-bold text-[#C2A773] mt-0.5">
                        +{total7dSignups}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.06]">
                      <div className="text-[10px] uppercase font-bold text-zinc-500">
                        7d Realized PnL
                      </div>
                      <div
                        className={`text-sm font-mono font-bold mt-0.5 ${
                          total7dRealized >= 0 ? 'text-[#4DA37E]' : 'text-[#C9626A]'
                        }`}
                      >
                        {formatUsdCents(total7dRealized, { sign: true })}
                      </div>
                    </div>
                  </div>

                  {/* Pure Responsive Bar Chart */}
                  <div className="grid grid-cols-7 gap-2 pt-2 items-end h-40">
                    {analytics.daily.map((d) => {
                      const depH = Math.max(
                        4,
                        Math.round((d.depositsCents / maxDailyCashCents) * 100)
                      );
                      const wdrH = Math.max(
                        4,
                        Math.round((d.withdrawalsCents / maxDailyCashCents) * 100)
                      );
                      const label = d.date.slice(5); // MM-DD
                      return (
                        <div
                          key={d.date}
                          className="flex flex-col items-center justify-end h-full gap-1.5 group"
                          title={`${d.date} | Dep: ${formatUsdCents(d.depositsCents)} | Wdr: ${formatUsdCents(d.withdrawalsCents)} | Signups: ${d.signups} | PnL: ${formatUsdCents(d.realizedPnlCents, { sign: true })}`}
                        >
                          <div className="flex-1 w-full flex items-end justify-center gap-1 px-0.5">
                            <div
                              className="w-1/2 max-w-[16px] rounded-t-md bg-[#4DA37E]/85 group-hover:bg-[#4DA37E] transition-all"
                              style={{ height: `${d.depositsCents > 0 ? depH : 4}%` }}
                            />
                            <div
                              className="w-1/2 max-w-[16px] rounded-t-md bg-[#C9626A]/85 group-hover:bg-[#C9626A] transition-all"
                              style={{ height: `${d.withdrawalsCents > 0 ? wdrH : 4}%` }}
                            />
                          </div>
                          <div className="text-[10px] font-mono text-zinc-500">{label}</div>
                          <div className="text-[9px] font-mono text-[#C2A773]">
                            {d.signups > 0 ? `+${d.signups}u` : '·'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Top Traded Symbols */}
                <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold">Top Traded Symbols</h2>
                    <span className="text-[11px] text-zinc-500">By lot volume</span>
                  </div>
                  {analytics.topSymbols.length === 0 ? (
                    <div className="py-12 text-center text-xs text-zinc-500">
                      No trading volume recorded yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {analytics.topSymbols.map((s) => {
                        const pct = Math.max(8, Math.round((s.volume / maxSymVol) * 100));
                        const tradeNum = s.trades ?? s.tradesCount ?? 0;
                        return (
                          <div key={s.symbol} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-mono font-bold inline-flex items-center gap-2">
                                <InstrumentIcon symbol={s.symbol} size="xs" />
                                <span>{s.symbol}</span>
                              </span>
                              <span className="font-mono text-[11px] text-zinc-500">
                                <b className="text-zinc-900 dark:text-white">
                                  {s.volume.toFixed(2)}
                                </b>{' '}
                                lots · {tradeNum} trade{tradeNum === 1 ? '' : 's'}
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-[#0C0C0E] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#9A8050] to-[#C2A773]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Priority Queues + Quick Broadcast & System Health */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Actionable Priority Queues */}
                <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
                  <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between">
                    <h2 className="text-sm font-bold">Actionable Priority Queues</h2>
                    <span className="text-[11px] text-zinc-500">Click to open workspace</span>
                  </div>
                  <div className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                    {[
                      {
                        label: 'Pending Deposits & Withdrawals',
                        desc: 'Approve or reject client funding requests',
                        count:
                          data.stats.pendingDepositsCount + data.stats.pendingWithdrawalsCount,
                        tone: 'text-[#C2A773]',
                        target: 'treasury' as AdminSection,
                      },
                      {
                        label: 'KYC Document Verification',
                        desc: 'Review uploaded ID & proof of address files',
                        count: data.stats.pendingKycCount,
                        tone: 'text-[#C9626A]',
                        target: 'kyc' as AdminSection,
                      },
                      {
                        label: 'Open Support Tickets',
                        desc: 'Reply to clients and update ticket status',
                        count: data.stats.openTicketsCount,
                        tone: 'text-[#C2A773]',
                        target: 'support' as AdminSection,
                      },
                      {
                        label: 'Live Open Positions & Risk Monitor',
                        desc: 'Monitor mark-to-market risk, edit/close trades or liquidate',
                        count: data.stats.openPositionsCount,
                        tone: 'text-[#4DA37E]',
                        target: 'trading' as AdminSection,
                      },
                      {
                        label: 'Unpaid Partner IB Commissions',
                        desc: 'Settle introducing broker volume rebates',
                        count: (data.commissions ?? []).filter((c) => !c.paidOut).length,
                        tone: 'text-[#4DA37E]',
                        target: 'partners' as AdminSection,
                      },
                    ].map((q) => (
                      <button
                        key={q.label}
                        type="button"
                        onClick={() => setSection(q.target)}
                        className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-white/[0.04] transition-colors text-left"
                      >
                        <div>
                          <div className="text-xs font-bold">{q.label}</div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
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

                {/* Quick Broadcast + System Health */}
                <div className="lg:col-span-5 space-y-5">
                  <form
                    onSubmit={handleQuickBroadcast}
                    className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-3 shadow-sm"
                  >
                    <div className="flex items-center gap-2">
                      <Megaphone className="w-4 h-4 text-[#C2A773]" />
                      <h2 className="text-sm font-bold">Quick Global Broadcast</h2>
                    </div>
                    <input
                      type="text"
                      required
                      value={quickBcTitle}
                      onChange={(e) => setQuickBcTitle(e.target.value)}
                      placeholder="Announcement title…"
                      className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08] text-xs outline-none focus:border-[#C2A773]"
                    />
                    <textarea
                      rows={2}
                      required
                      value={quickBcBody}
                      onChange={(e) => setQuickBcBody(e.target.value)}
                      placeholder="Message pushed to all traders' notification bell…"
                      className="w-full p-2.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08] text-xs outline-none focus:border-[#C2A773]"
                    />
                    <button
                      type="submit"
                      disabled={sendingQuickBc}
                      className="goltree-gold-btn w-full h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/60 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {sendingQuickBc
                        ? 'Broadcasting…'
                        : `Broadcast to All (${data.stats.totalUsers})`}
                    </button>
                  </form>

                  <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-2.5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#4DA37E]" />
                        <h2 className="text-sm font-bold">System Health</h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('terminal_controls')}
                        className="text-[11px] font-bold text-[#C2A773] hover:underline"
                      >
                        Controls →
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E]">
                        <div className="text-[10px] text-zinc-500">Order Engine</div>
                        <div
                          className={`font-bold ${
                            terminalOrdersEnabled ? 'text-[#4DA37E]' : 'text-[#C9626A]'
                          }`}
                        >
                          {terminalOrdersEnabled ? 'ONLINE' : 'PAUSED'}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E]">
                        <div className="text-[10px] text-zinc-500">Instruments</div>
                        <div className="font-mono font-bold text-[#4DA37E]">
                          {data.instruments.filter((i) => i.enabled).length} /{' '}
                          {data.instruments.length} Active
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E]">
                        <div className="text-[10px] text-zinc-500">Payment Rails</div>
                        <div className="font-mono font-bold text-[#C2A773]">
                          {data.paymentMethods.filter((p) => p.depositEnabled).length} /{' '}
                          {data.paymentMethods.length} Online
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E]">
                        <div className="text-[10px] text-zinc-500">Maintenance Mode</div>
                        <div
                          className={`font-bold ${
                            data.settings['platform.maintenanceMode']
                              ? 'text-[#C9626A]'
                              : 'text-[#4DA37E]'
                          }`}
                        >
                          {data.settings['platform.maintenanceMode'] ? 'ENABLED' : 'Normal'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
           * 2. USERS & FULL CONTROL DIRECTORY
           * ================================================================ */}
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
                    className="h-9 px-3.5 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#141418] hover:border-[#C2A773]/60 active:scale-[0.985] transition-all text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-[#C2A773]" /> Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateUserOpen(true)}
                    className="goltree-gold-btn h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/60"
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
                    placeholder="Search name, email, or account #…"
                    className="w-full h-9 pl-9 pr-3 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-xs outline-none focus:border-[#C2A773]"
                  />
                </div>
                <select
                  value={userKycFilter}
                  onChange={(e) => setUserKycFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-xs font-semibold"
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
                  className="h-9 px-3 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-xs font-semibold"
                >
                  <option value="ALL">All Roles</option>
                  <option value="USER">USER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
                <select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-xs font-semibold"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                </select>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-zinc-50 dark:bg-[#0C0C0E] text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-white/[0.08]">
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
                    <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                      {filteredUsers.map((u) => (
                        <tr
                          key={u.id}
                          onClick={() => setSelectedUserId(u.id)}
                          className="cursor-pointer hover:bg-zinc-50 dark:hover:bg-white/[0.04] transition-colors"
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
                                    ? 'bg-[#4DA37E]/15 text-[#4DA37E]'
                                    : 'bg-[#C9626A]/15 text-[#C9626A]'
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
                                  ? 'bg-[#4DA37E]/15 text-[#4DA37E]'
                                  : u.kycStatus === 'PENDING'
                                  ? 'bg-[#C2A773]/15 text-[#9A8050] dark:text-[#C2A773]'
                                  : u.kycStatus === 'REJECTED'
                                  ? 'bg-[#C9626A]/15 text-[#C9626A]'
                                  : 'bg-zinc-200 dark:bg-white/[0.08] text-zinc-500'
                              }`}
                            >
                              {u.kycStatus}
                            </span>
                          </td>
                          <td
                            className={`px-4 ${cellPy} text-right font-mono font-bold text-[#4DA37E]`}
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

          {/* 3. TRADING DESK & RISK MONITOR */}
          {section === 'trading' && (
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

          {/* 4. TERMINAL & PLATFORM CONTROLS */}
          {section === 'terminal_controls' && (
            <TerminalControlsWorkspace
              settings={data.settings}
              onRefresh={() => load(true)}
              onFlash={flash}
            />
          )}

          {/* 5. TREASURY & PAYMENTS */}
          {section === 'treasury' && (
            <TreasuryWorkspace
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

          {/* 6. KYC VERIFICATION QUEUE */}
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

          {/* 7. INSTRUMENTS & SPREADS */}
          {section === 'instruments' && (
            <InstrumentsWorkspace
              instruments={data.instruments}
              compact={compact}
              onRefresh={() => load(true)}
              onFlash={flash}
            />
          )}

          {/* 8. PARTNERSHIPS & API KEYS */}
          {section === 'partners' && (
            <PartnersWorkspace
              commissions={data.commissions ?? []}
              apiKeys={data.apiKeys ?? []}
              compact={compact}
              onRefresh={() => load(true)}
              onFlash={flash}
              onOpenUser360={(uid) => setSelectedUserId(uid)}
            />
          )}

          {/* 9. SUPPORT DESK & BROADCASTS */}
          {section === 'support' && (
            <SupportWorkspace
              tickets={data.tickets}
              users={data.users}
              onRefresh={() => load(true)}
              onFlash={flash}
            />
          )}

          {/* 10. WEBSITE & LANDING CMS */}
          {section === 'website' && (
            <WebsiteCmsWorkspace onRefresh={() => load(true)} onFlash={flash} />
          )}

          {/* 11. ACCESSIBILITY & LANGUAGES */}
          {section === 'accessibility' && (
            <AccessibilityWorkspace onRefresh={() => load(true)} onFlash={flash} />
          )}

          {/* 12. SYSTEM, SECURITY, RISK & EXPORTS */}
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

      {/* Ctrl+K Command Palette Modal */}
      {paletteOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] p-4">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => setPaletteOpen(false)}
          />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-[#C2A773]/30 shadow-2xl overflow-hidden">
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-zinc-200 dark:border-white/[0.08]">
              <Command className="w-4 h-4 text-[#C2A773]" />
              <input
                type="text"
                autoFocus
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
                placeholder="Jump to workspace, search user, or trigger action…"
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08] font-mono text-[10px] text-zinc-400">
                ESC
              </kbd>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {/* Workspaces */}
              {NAV_GROUPS.flatMap((g) => g.items)
                .filter(
                  (i) =>
                    !paletteQuery.trim() ||
                    i.label.toLowerCase().includes(paletteQuery.trim().toLowerCase())
                )
                .map((i) => {
                  const Icon = i.icon;
                  return (
                    <button
                      key={i.id}
                      type="button"
                      onClick={() => {
                        setSection(i.id);
                        setPaletteOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-white/[0.05] text-xs font-semibold"
                    >
                      <Icon className={`w-4 h-4 ${i.iconColor}`} />
                      <span className="flex-1 text-left">Go to {i.label}</span>
                      <span className="text-[10px] text-zinc-400">Workspace</span>
                    </button>
                  );
                })}

              {/* Quick Actions */}
              {[
                { label: 'Create New User', fn: () => setCreateUserOpen(true) },
                {
                  label: 'Add Manual Trade',
                  fn: () => setAddTradeModal({ open: true, accountId: null }),
                },
                {
                  label: 'Post Manual Transaction / Adjustment',
                  fn: () => setManualTxModal({ open: true, userId: null }),
                },
                {
                  label: 'Open Live Website',
                  fn: () => window.open(urls.landing, '_blank', 'noopener,noreferrer'),
                },
                { label: 'Refresh All Live Data', fn: () => void load(true) },
                {
                  label: `Switch to ${resolvedTheme === 'dark' ? 'Light' : 'Dark'} Theme`,
                  fn: toggleTheme,
                },
                {
                  label: `Switch to ${compact ? 'Comfortable' : 'Compact'} Density`,
                  fn: () => setCompact((c) => !c),
                },
              ]
                .filter(
                  (a) =>
                    !paletteQuery.trim() ||
                    a.label.toLowerCase().includes(paletteQuery.trim().toLowerCase())
                )
                .map((a) => (
                  <button
                    key={a.label}
                    type="button"
                    onClick={() => {
                      a.fn();
                      setPaletteOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-white/[0.05] text-xs font-semibold text-[#9A8050] dark:text-[#C2A773]"
                  >
                    <span>{a.label}</span>
                    <span className="text-[10px] text-zinc-400">Action</span>
                  </button>
                ))}

              {/* Matching Users */}
              {paletteQuery.trim() &&
                data.users
                  .filter(
                    (u) =>
                      u.email.toLowerCase().includes(paletteQuery.trim().toLowerCase()) ||
                      `${u.firstName} ${u.lastName}`
                        .toLowerCase()
                        .includes(paletteQuery.trim().toLowerCase())
                  )
                  .slice(0, 5)
                  .map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setSelectedUserId(u.id);
                        setPaletteOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-white/[0.05] text-xs"
                    >
                      <span className="font-semibold truncate">
                        User 360: {u.firstName} {u.lastName} ({u.email})
                      </span>
                      <span className="font-mono text-[#4DA37E] font-bold shrink-0 ml-2">
                        {formatUsdCents(u.walletBalanceCents)}
                      </span>
                    </button>
                  ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
