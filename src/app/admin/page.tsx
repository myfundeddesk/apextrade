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
  Cpu,
  Crown,
  Download,
  ExternalLink,
  FileCheck2,
  Gift,
  Globe,
  History,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  Menu,
  Moon,
  Power,
  RefreshCw,
  Scale,
  Search,
  Send,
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
import { InstrumentIcon } from '@/components/InstrumentIcon';
import type {
  AdminAnalyticsPayload,
  AdminOverviewData,
  AdminPaymentMethod,
  AdminPosition,
  AdminSection,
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
    group: 'COMMAND',
    items: [
      {
        id: 'overview',
        label: 'Overview',
        icon: LayoutDashboard,
        iconColor: 'text-[#C2A773]',
      },
      {
        id: 'analytics',
        label: 'Analytics & Dealing Desk',
        icon: BarChart3,
        iconColor: 'text-[#C2A773]',
      },
    ],
  },
  {
    group: 'CLIENTS & RISK',
    items: [
      {
        id: 'users',
        label: 'Users CRM',
        icon: Users,
        iconColor: 'text-[#C2A773]',
      },
      {
        id: 'kyc',
        label: 'KYC Verification',
        icon: FileCheck2,
        iconColor: 'text-[#F23645]',
        badgeTone: 'crimson',
      },
    ],
  },
  {
    group: 'DEALING DESK',
    items: [
      {
        id: 'trading',
        label: 'Trades, Orders & Risk',
        icon: Activity,
        iconColor: 'text-[#089981]',
        badgeTone: 'emerald',
      },
      {
        id: 'instruments',
        label: 'Instruments (32)',
        icon: SlidersHorizontal,
        iconColor: 'text-[#9A8050] dark:text-[#C2A773]',
      },
      {
        id: 'terminal_controls',
        label: 'Terminal Kill-Switches',
        icon: Power,
        iconColor: 'text-[#F23645]',
      },
    ],
  },
  {
    group: 'TREASURY & GROWTH',
    items: [
      {
        id: 'treasury',
        label: 'Treasury & Rails',
        icon: Wallet,
        iconColor: 'text-[#C2A773]',
        badgeTone: 'gold',
      },
      {
        id: 'offers',
        label: 'Offers & Promos',
        icon: Gift,
        iconColor: 'text-[#C2A773]',
        badgeTone: 'emerald',
      },
      {
        id: 'partners',
        label: 'Partners / IB',
        icon: Award,
        iconColor: 'text-[#089981]',
      },
    ],
  },
  {
    group: 'ENGAGEMENT & CMS',
    items: [
      {
        id: 'support',
        label: 'Support Desk',
        icon: LifeBuoy,
        iconColor: 'text-[#C2A773]',
        badgeTone: 'gold',
      },
      {
        id: 'comms',
        label: 'Comms & Popups',
        icon: Sparkles,
        iconColor: 'text-[#C2A773]',
      },
      {
        id: 'website',
        label: 'Website & Landing',
        icon: Globe,
        iconColor: 'text-[#C2A773]',
      },
      {
        id: 'accessibility',
        label: 'Accessibility',
        icon: Accessibility,
        iconColor: 'text-[#089981]',
      },
    ],
  },
  {
    group: 'PLATFORM',
    items: [
      {
        id: 'audit',
        label: 'Audit & Exports',
        icon: History,
        iconColor: 'text-[#9A8050] dark:text-[#C2A773]',
      },
      {
        id: 'system',
        label: 'System & Telemetry',
        icon: Cpu,
        iconColor: 'text-[#089981]',
      },
    ],
  },
];

export default function AdminConsolePage() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [urls, setUrls] = useState(() => getAppUrls(''));
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [analyticsPayload, setAnalyticsPayload] = useState<AdminAnalyticsPayload | null>(null);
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
      const [overviewRes, analyticsRes] = await Promise.all([
        apiFetch<AdminOverviewData>('/api/admin/overview'),
        apiFetch<AdminAnalyticsPayload>('/api/admin/analytics').catch(() => null),
      ]);
      setData(overviewRes);
      if (analyticsRes) setAnalyticsPayload(analyticsRes);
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

  const badgeCount = (id: AdminSection) => {
    if (!data) return 0;
    if (id === 'kyc') return data.stats.pendingKycCount;
    if (id === 'treasury')
      return data.stats.pendingDepositsCount + data.stats.pendingWithdrawalsCount;
    if (id === 'trading') return data.stats.openPositionsCount;
    if (id === 'support') return data.stats.openTicketsCount;
    if (id === 'partners')
      return (data.commissions ?? []).filter((c) => !c.paidOut).length;
    if (id === 'offers') {
      const list = data.settings['offers.campaigns'];
      return Array.isArray(list)
        ? list.filter((o) => Boolean(o && (o as { active?: boolean }).active)).length
        : 0;
    }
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
              className="h-9 px-4 rounded-xl border border-stone-300/70 dark:border-white/[0.1] hover:border-[#C2A773]/60 text-xs font-semibold inline-flex items-center transition-colors"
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
  const brokerNetPnlCents = analyticsPayload?.summary.brokerNetPnlCents ?? 0;
  const totalVolumeLots = analyticsPayload?.summary.totalVolumeLots ?? 0;
  const totalCommissionsCents = analyticsPayload?.summary.totalCommissionsCents ?? 0;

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
              className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-[#F2F1EE] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] text-xs outline-none focus:border-[#C2A773]"
            />
          )}
          {!isMobile && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              title={mini ? 'Expand sidebar' : 'Collapse sidebar'}
              className="h-8 w-8 shrink-0 rounded-lg bg-[#F2F1EE] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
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
                    ? 'pt-2 border-t border-stone-300/70 dark:border-white/[0.06] first:border-0 first:pt-0'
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

        {/* Quick-Launch Links (Website, App Center, System Status) */}
        <div
          className={`px-2.5 py-2 border-t border-stone-300/70 dark:border-white/[0.08] ${
            mini ? 'flex flex-col items-center gap-1' : 'space-y-1'
          }`}
        >
          {!mini && (
            <div className="px-2 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Quick Launch
            </div>
          )}
          {isMobile && (
            <div className="grid grid-cols-2 gap-1.5 pb-1">
              <a
                href={urls.dashboard}
                className="h-9 rounded-xl bg-[#C2A773]/15 text-[#9A8050] dark:text-[#C2A773] border border-[#C2A773]/25 text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
              >
                <span>PA</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href={urls.terminal}
                className="h-9 rounded-xl bg-[#089981]/15 text-[#089981] border border-[#089981]/25 text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
              >
                <span>Terminal</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
          {[
            {
              label: 'Live Website',
              href: urls.landing,
              icon: Globe,
              color: 'text-[#C2A773]',
            },
            {
              label: 'Mobile App Center',
              href: '/download',
              icon: Smartphone,
              color: 'text-[#C2A773]',
            },
            {
              label: 'System Status',
              href: '/status',
              icon: Activity,
              color: 'text-[#089981]',
            },
          ].map((lnk) => {
            const Icon = lnk.icon;
            return (
              <a
                key={lnk.href}
                href={lnk.href}
                target="_blank"
                rel="noopener noreferrer"
                title={mini ? lnk.label : undefined}
                onClick={() => isMobile && setMobileNavOpen(false)}
                className={`flex items-center gap-2 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-[#F2F1EE] dark:hover:bg-white/[0.05] hover:text-zinc-900 dark:hover:text-white transition-colors ${
                  mini ? 'h-8 w-8 justify-center' : 'h-8 px-2'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${lnk.color}`} />
                {!mini && (
                  <>
                    <span className="flex-1 truncate">{lnk.label}</span>
                    <ExternalLink className="w-3 h-3 text-zinc-400 shrink-0" />
                  </>
                )}
              </a>
            );
          })}
        </div>

        {/* Admin Footer */}
        <div
          className={`p-3 border-t border-stone-300/70 dark:border-white/[0.08] flex items-center gap-2.5 ${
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
    <div className="min-h-screen flex bg-[#F2F1EE] dark:bg-[#0C0C0E] text-zinc-900 dark:text-white overflow-x-clip">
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
        <header className="sticky top-0 z-30 h-[60px] px-3 sm:px-4 lg:px-7 bg-[#F2F1EE]/90 dark:bg-[#0C0C0E]/90 backdrop-blur-md border-b border-stone-300/70 dark:border-white/[0.08] flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="lg:hidden h-10 w-10 rounded-xl border border-stone-300/70 dark:border-white/[0.08] bg-[#FAF9F7] dark:bg-[#141418] hover:border-[#C2A773]/60 active:scale-[0.96] flex items-center justify-center shrink-0 transition-all"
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
              className="w-full h-9 pl-9 pr-8 sm:pr-10 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] text-xs outline-none focus:border-[#C2A773] shadow-xs"
            />
            <kbd className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.08] font-mono text-[10px] text-zinc-400">
              /
            </kbd>

            {/* Live Search Dropdown */}
            {searchFocused && globalMatches && (
              <div className="absolute left-0 right-0 top-[calc(100%+6px)] rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.1] shadow-2xl max-h-96 overflow-y-auto z-40 py-2">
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
                            <span className="font-mono text-[11px] text-[#089981] font-bold shrink-0 ml-2">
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
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#F23645]/15 border border-[#F23645]/40 text-[#F23645] text-[11px] font-bold"
              >
                <Power className="w-3 h-3" /> Orders PAUSED
              </button>
            )}

            <div className="hidden xl:flex items-center gap-2 px-2.5 h-8 rounded-lg bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              <span className="h-2 w-2 rounded-full bg-[#089981] animate-pulse" title="Live 5s sync" />
              <span className="tabular-nums">{utcTime}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setPaletteOpen(true);
                setPaletteQuery('');
              }}
              title="Command Palette (Ctrl+K)"
              className="hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] text-[11px] font-semibold hover:border-[#C2A773]/60 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/50"
            >
              <Command className="w-3 h-3 text-[#C2A773]" />
              <span>K</span>
            </button>

            <button
              type="button"
              onClick={() => setCompact((c) => !c)}
              title="Toggle density"
              className="hidden md:inline-flex items-center h-8 px-2.5 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] text-[11px] font-semibold hover:border-[#C2A773]/60 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/50"
            >
              {compact ? 'Compact' : 'Comfortable'}
            </button>

            <button
              type="button"
              onClick={() => void load(true)}
              title="Refresh now"
              className="h-8 w-8 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] flex items-center justify-center hover:border-[#C2A773]/60 active:scale-[0.96] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-[#C2A773]' : ''}`} />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                resolvedTheme === 'dark'
                  ? 'Switch to Light theme (synced across all Goltree apps)'
                  : 'Switch to Dark theme (synced across all Goltree apps)'
              }
              title={
                resolvedTheme === 'dark'
                  ? 'Switch to Light theme — synced across .goltree.com'
                  : 'Switch to Dark theme — synced across .goltree.com'
              }
              className="h-8 w-8 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] flex items-center justify-center hover:border-[#C2A773]/60 active:scale-[0.96] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/50"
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
              className="hidden sm:inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-[#089981]/15 border border-[#089981]/25 text-[#089981] text-[11px] font-bold hover:bg-[#089981]/25 hover:border-[#089981]/50 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#089981]/50"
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
                  ? 'bg-[#089981]/12 border-[#089981]/35 text-[#089981]'
                  : 'bg-[#F23645]/12 border-[#F23645]/35 text-[#F23645]'
              }`}
            >
              <span>{toast.msg}</span>
              <button type="button" onClick={() => setToast(null)}>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* ================================================================
           * 1. OVERVIEW (INSTITUTIONAL COMMAND CENTER + LIVE TELEMETRY)
           * ================================================================ */}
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
                    onClick={() => setSection('analytics')}
                    className="h-9 px-3.5 rounded-xl border border-stone-300/70 dark:border-white/[0.1] bg-[#FAF9F7] dark:bg-[#141418] hover:border-[#C2A773]/60 font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <BarChart3 className="w-3.5 h-3.5 text-[#C2A773]" /> Dealing Desk
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateUserOpen(true)}
                    className="goltree-gold-btn h-9 px-4 rounded-xl font-bold inline-flex items-center gap-1.5 transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/60"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Create User
                  </button>
                </div>
              </div>

              {/* Executive Telemetry Banner + 8 KPI Cards + 14d Cashflow SVG + Asset Donut + Net Imbalance Bars */}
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
                        target: 'trading' as AdminSection,
                      },
                      {
                        label: 'Funding Wallets',
                        value: formatUsdCents(data.stats.totalWalletCustodyCents),
                        sub: `Dep ${formatUsdCents(data.stats.completedDepositsCents)} · Wdr ${formatUsdCents(data.stats.completedWithdrawalsCents)}`,
                        icon: Wallet,
                        accent: 'text-[#C2A773] bg-[#C2A773]/15',
                        borderHover: 'hover:border-[#C2A773]/50',
                        target: 'treasury' as AdminSection,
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
                        target: 'trading' as AdminSection,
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
                        target: 'treasury' as AdminSection,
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
                {/* Actionable Priority Queues */}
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
                        target: 'treasury' as AdminSection,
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
                        target: 'support' as AdminSection,
                      },
                      {
                        label: 'Live Open Positions & Risk Monitor',
                        desc: 'Monitor mark-to-market risk, edit/close trades',
                        count: data.stats.openPositionsCount,
                        tone: 'text-[#089981]',
                        target: 'trading' as AdminSection,
                      },
                      {
                        label: 'Unpaid Partner IB Commissions',
                        desc: 'Settle introducing broker volume rebates',
                        count: (data.commissions ?? []).filter((c) => !c.paidOut).length,
                        tone: 'text-[#089981]',
                        target: 'partners' as AdminSection,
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

                {/* Live Activity Feed */}
                <div className="lg:col-span-4 rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] overflow-hidden shadow-sm flex flex-col">
                  <div className="px-5 py-3.5 border-b border-stone-300/70 dark:border-white/[0.08] flex items-center justify-between">
                    <h2 className="text-sm font-bold flex items-center gap-2">
                      <History className="w-4 h-4 text-[#C2A773]" />
                      Live Activity Feed
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('audit')}
                      className="text-[11px] font-bold text-[#9A8050] dark:text-[#C2A773] hover:underline"
                    >
                      All Logs →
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

                {/* Quick Broadcast + System Snapshot */}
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
                      className="goltree-gold-btn w-full h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/60 disabled:opacity-50"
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
                        onClick={() => setSection('terminal_controls')}
                        className="text-[10px] font-bold text-[#C2A773] hover:underline"
                      >
                        Controls →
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

          {/* ================================================================
           * 1B. ANALYTICS & DEALING DESK WORKSPACE
           * ================================================================ */}
          {section === 'analytics' && (
            <AnalyticsDealingDeskWorkspace
              analytics={analyticsPayload}
              syncing={syncing}
              compact={compact}
              onRefresh={() => void load(true)}
              onInspectUser={(uid) => setSelectedUserId(uid)}
            />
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
                    className="h-9 px-3.5 rounded-xl border border-stone-300/70 dark:border-white/[0.1] bg-[#FAF9F7] dark:bg-[#141418] hover:border-[#C2A773]/60 active:scale-[0.985] transition-all text-xs font-bold inline-flex items-center gap-1.5"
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

          {/* 9. SUPPORT DESK */}
          {section === 'support' && (
            <SupportWorkspace
              tickets={data.tickets}
              users={data.users}
              onRefresh={() => load(true)}
              onFlash={flash}
            />
          )}

          {/* 10. COMMS & LIVE POPUPS */}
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

          {/* 11. OFFERS & PROMOS */}
          {section === 'offers' && (
            <OffersAndPromosWorkspace
              settings={data.settings}
              onRefresh={() => load(true)}
              onFlash={flash}
            />
          )}

          {/* 12. WEBSITE & LANDING CMS */}
          {section === 'website' && (
            <WebsiteCmsWorkspace onRefresh={() => load(true)} onFlash={flash} />
          )}

          {/* 13. ACCESSIBILITY & LANGUAGES */}
          {section === 'accessibility' && (
            <AccessibilityWorkspace onRefresh={() => load(true)} onFlash={flash} />
          )}

          {/* 14. AUDIT LOGS, RISK THRESHOLDS, CF ACCESS & CSV EXPORTS */}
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

          {/* 15. SYSTEM TELEMETRY, TOPOLOGY, DB INSPECTOR & EMAIL TESTER */}
          {section === 'system' && (
            <SystemTelemetryWorkspace
              analytics={analyticsPayload}
              security={data.security}
              adminEmail={data.admin?.email}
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

      {/* Ctrl+K Command Palette Modal */}
      {paletteOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] p-4">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => setPaletteOpen(false)}
          />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-[#C2A773]/30 shadow-2xl overflow-hidden">
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-stone-300/70 dark:border-white/[0.08]">
              <Command className="w-4 h-4 text-[#C2A773]" />
              <input
                type="text"
                autoFocus
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
                placeholder="Jump to workspace, search user, or trigger action…"
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.08] font-mono text-[10px] text-zinc-400">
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
                  label: 'Open Dealing Desk & B-Book Analytics',
                  fn: () => setSection('analytics'),
                },
                {
                  label: 'Send Broadcast / Resend Email Campaign',
                  fn: () => setSection('comms'),
                },
                {
                  label: 'Manage Deposit Bonus Offers & Promos',
                  fn: () => setSection('offers'),
                },
                {
                  label: 'Open System Telemetry & Resend Email Tester',
                  fn: () => setSection('system'),
                },
                {
                  label: 'Open Live Website',
                  fn: () => window.open(urls.landing, '_blank', 'noopener,noreferrer'),
                },
                {
                  label: 'Open Mobile App Center (/download)',
                  fn: () => window.open('/download', '_blank', 'noopener,noreferrer'),
                },
                {
                  label: 'Open System Status (/status)',
                  fn: () => window.open('/status', '_blank', 'noopener,noreferrer'),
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
                      <span className="font-mono text-[#089981] font-bold shrink-0 ml-2">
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
