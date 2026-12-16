'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Command,
  ExternalLink,
  FileCheck2,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import type { AdminOverviewData, AdminPosition, AdminSection, AdminUser } from './_components/types';
import { User360Drawer } from './_components/User360Drawer';
import {
  ForceCloseModal,
  InstrumentsWorkspace,
  LiveTradingWorkspace,
} from './_components/TradingAndInstruments';
import { KycWorkspace, TreasuryWorkspace } from './_components/TreasuryAndKyc';
import { SupportWorkspace, SystemWorkspace } from './_components/SupportAndSystem';

const NAV_GROUPS: {
  group: string;
  items: {
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
    badgeTone?: 'amber' | 'rose' | 'emerald' | 'sapphire';
  }[];
}[] = [
  {
    group: 'Command',
    items: [
      {
        id: 'overview',
        label: 'Overview',
        icon: LayoutDashboard,
        iconColor: 'text-[#2bd391]',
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
        iconColor: 'text-[#3B82F6]',
      },
    ],
  },
  {
    group: 'Trading Desk',
    items: [
      {
        id: 'trading',
        label: 'Live Trading Monitor',
        icon: Activity,
        iconColor: 'text-[#2bd391]',
        badgeTone: 'emerald',
      },
      {
        id: 'instruments',
        label: 'Instruments & Spreads',
        icon: SlidersHorizontal,
        iconColor: 'text-[#8B5CF6]',
      },
    ],
  },
  {
    group: 'Treasury',
    items: [
      {
        id: 'treasury',
        label: 'Treasury & Payments',
        icon: Wallet,
        iconColor: 'text-[#F59E0B]',
        badgeTone: 'amber',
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
        iconColor: 'text-[#F43F5E]',
        badgeTone: 'rose',
      },
      {
        id: 'support',
        label: 'Support & Broadcasts',
        icon: LifeBuoy,
        iconColor: 'text-[#3B82F6]',
        badgeTone: 'sapphire',
      },
    ],
  },
  {
    group: 'System',
    items: [
      {
        id: 'system',
        label: 'Risk Settings & Audit',
        icon: Settings,
        iconColor: 'text-[#8B5CF6]',
      },
    ],
  },
];

export default function AdminConsolePage() {
  const { resolvedTheme, toggleTheme } = useTheme();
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

  // Selected User 360 Drawer & Force Close Modal
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [forceCloseTarget, setForceCloseTarget] = useState<AdminPosition | null>(null);

  // Quick Broadcast on Overview
  const [quickBcTitle, setQuickBcTitle] = useState('');
  const [quickBcBody, setQuickBcBody] = useState('');
  const [sendingQuickBc, setSendingQuickBc] = useState(false);

  const flash = useCallback((msg: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ msg, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 3800);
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

  const handleForceCloseConfirm = async (positionId: string, reason: string) => {
    try {
      await apiFetch('/api/admin/controls', {
        method: 'POST',
        body: JSON.stringify({ action: 'FORCE_CLOSE_POSITION', positionId, reason }),
      });
      flash('Position force-closed & trader notified.', 'ok');
      await load(true);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Force close failed.', 'err');
    }
  };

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
          <div className="h-12 w-12 rounded-2xl bg-[#F43F5E]/15 text-[#F43F5E] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold">Admin Access Required</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {error || 'Sign in with an administrator account to access the command console.'}
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link
              href="/login?next=/admin"
              className="h-9 px-4 rounded-xl bg-[#C2A773] text-[#0C0C0E] text-xs font-bold inline-flex items-center"
            >
              Sign in
            </Link>
            <Link
              href="/pa/trading/accounts"
              className="h-9 px-4 rounded-xl border border-zinc-200 dark:border-white/[0.1] text-xs font-semibold inline-flex items-center"
            >
              Personal Area
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const floatingPnlCents =
    data.stats.totalFloatingPnlCents ??
    data.openPositions.reduce((s, p) => s + p.profitCents, 0);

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
                className={mini ? 'pt-2 border-t border-[#E6EBEF] dark:border-[#1F2730] first:border-0 first:pt-0' : ''}
              >
                {!mini && (
                  <div className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#63707C]">
                    {grp.group}
                  </div>
                )}
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = section === item.id;
                    const count = badgeCount(item.id);
                    const badgeClass =
                      item.badgeTone === 'rose'
                        ? 'bg-[#F43F5E]/15 text-[#F43F5E]'
                        : item.badgeTone === 'amber'
                        ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                        : item.badgeTone === 'sapphire'
                        ? 'bg-[#3B82F6]/15 text-[#3B82F6]'
                        : 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSection(item.id);
                          setMobileNavOpen(false);
                        }}
                        title={mini ? item.label : undefined}
                        className={`relative w-full flex items-center gap-2.5 h-9 px-2.5 rounded-lg text-[13px] font-medium transition-colors ${
                          active
                            ? 'bg-[#C2A773]/12 text-zinc-900 dark:text-white font-semibold'
                            : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.05]'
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
                          <span className="absolute top-1 right-1.5 h-2 w-2 rounded-full bg-[#F59E0B]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Admin Footer */}
        <div
          className={`p-3 border-t border-zinc-200 dark:border-white/[0.08] flex items-center gap-2.5 ${
            mini ? 'justify-center' : ''
          }`}
        >
          <span className="h-8 w-8 rounded-full bg-[#C2A773]/15 text-[#C2A773] font-bold text-xs flex items-center justify-center shrink-0">
            {data.admin ? `${data.admin.firstName[0]}${data.admin.lastName[0]}` : 'AD'}
          </span>
          {!mini && (
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold truncate">
                {data.admin ? `${data.admin.firstName} ${data.admin.lastName}` : 'Administrator'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#8795A3] truncate">
                {data.admin?.email || 'Super Admin'}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F7F7F9] dark:bg-[#0C0C0E] text-zinc-900 dark:text-white">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          sidebarCollapsed ? 'w-[68px]' : 'w-[252px]'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-[268px] max-w-[85vw] h-full shadow-2xl">
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Command Bar */}
        <header className="sticky top-0 z-30 h-[60px] px-4 lg:px-7 bg-[#F7F7F9]/85 dark:bg-[#0C0C0E]/85 backdrop-blur-md border-b border-zinc-200 dark:border-white/[0.08] flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="lg:hidden h-9 w-9 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#141418] flex items-center justify-center shrink-0"
            aria-label="Open menu"
          >
            <Menu className="w-4 h-4" />
          </button>

          {/* Global / Search */}
          <div className="relative flex-1 max-w-lg">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchRef}
              type="search"
              value={globalQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Search users, #accounts, TX refs, symbols…"
              className="w-full h-9 pl-9 pr-10 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-xs outline-none focus:border-[#C2A773] shadow-xs"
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
                  <div className="px-4 py-6 text-center text-xs text-slate-500">
                    No matches for “{globalQuery}”
                  </div>
                ) : (
                  <>
                    {globalMatches.users.length > 0 && (
                      <div>
                        <div className="px-3.5 py-1 text-[10px] font-bold uppercase text-slate-400">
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
                            <div>
                              <div className="font-semibold">
                                {u.firstName} {u.lastName}
                              </div>
                              <div className="text-[11px] text-slate-500">{u.email}</div>
                            </div>
                            <span className="font-mono text-[11px] text-[#0c9a63] dark:text-[#2bd391] font-bold">
                              {formatUsdCents(u.walletBalanceCents)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {globalMatches.transactions.length > 0 && (
                      <div>
                        <div className="px-3.5 py-1 text-[10px] font-bold uppercase text-slate-400">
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
                            <span className="font-mono font-semibold">
                              {t.reference} · {t.type}
                            </span>
                            <span className="font-mono font-bold">
                              {formatUsdCents(t.amountCents)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {globalMatches.instruments.length > 0 && (
                      <div>
                        <div className="px-3.5 py-1 text-[10px] font-bold uppercase text-slate-400">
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
                            <span className="font-bold">{i.symbol}</span>
                            <span className="text-[11px] text-slate-500">{i.name}</span>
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
            <div className="hidden xl:flex items-center gap-2 px-2.5 h-8 rounded-lg bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              <span className="h-2 w-2 rounded-full bg-[#2bd391] animate-pulse" title="Live 5s sync" />
              <span className="tabular-nums">{utcTime}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setPaletteOpen(true);
                setPaletteQuery('');
              }}
              title="Command Palette (Ctrl+K)"
              className="hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-[11px] font-semibold hover:border-[#C2A773]"
            >
              <Command className="w-3 h-3 text-[#C2A773]" />
              <span>K</span>
            </button>

            <button
              type="button"
              onClick={() => setCompact((c) => !c)}
              title="Toggle density"
              className="hidden md:inline-flex items-center h-8 px-2.5 rounded-lg bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-[11px] font-semibold hover:border-[#C2A773]"
            >
              {compact ? 'Compact' : 'Comfortable'}
            </button>

            <button
              type="button"
              onClick={() => void load(true)}
              title="Refresh now"
              className="h-8 w-8 rounded-lg bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center hover:border-[#C2A773]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-[#C2A773]' : ''}`} />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title="Switch light / dark theme"
              className="h-8 w-8 rounded-lg bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center hover:border-[#C2A773]"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-[#C2A773]" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[#3B82F6]" />
              )}
            </button>

            <Link
              href="/pa/trading/accounts"
              className="hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#3B82F6]/12 text-[#3B82F6] text-[11px] font-bold hover:bg-[#3B82F6]/20"
            >
              <span>PA</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
            <Link
              href="/webtrading"
              className="hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391] text-[11px] font-bold hover:bg-[#2bd391]/25"
            >
              <span>Terminal</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 p-4 lg:p-7 max-w-[1520px] w-full mx-auto space-y-6 pb-16">
          {/* Live Toast Banner */}
          {toast && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between border ${
                toast.tone === 'ok'
                  ? 'bg-[#2bd391]/12 border-[#2bd391]/35 text-[#0c9a63] dark:text-[#2bd391]'
                  : 'bg-[#F43F5E]/12 border-[#F43F5E]/35 text-[#F43F5E]'
              }`}
            >
              <span>{toast.msg}</span>
              <button type="button" onClick={() => setToast(null)}>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* ================================================================
           * 1. OVERVIEW (COMMAND CENTER)
           * ================================================================ */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight">Command Center</h1>
                  <p className="text-xs text-slate-500 dark:text-[#8795A3] mt-1">
                    Real-time brokerage custody, live market exposure, compliance queues, and instant trader controls.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2bd391]/12 text-[#0c9a63] dark:text-[#2bd391] font-bold">
                    <span className="h-2 w-2 rounded-full bg-[#2bd391] animate-pulse" />
                    {data.stats.liveQuotesCount} Live Feeds Online
                  </span>
                </div>
              </div>

              {/* 6 Vibrant KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {[
                  {
                    label: 'Total Users',
                    value: String(data.stats.totalUsers),
                    sub: `${data.stats.verifiedUsers} KYC approved · ${data.accounts.length} accounts`,
                    icon: Users,
                    accent: 'text-[#3B82F6] bg-[#3B82F6]/15',
                    borderHover: 'hover:border-[#3B82F6]/50',
                    target: 'users' as AdminSection,
                  },
                  {
                    label: 'Total Real Equity',
                    value: formatUsdCents(data.stats.totalRealAccountBalanceCents),
                    sub: 'Active REAL trading accounts',
                    icon: TrendingUp,
                    accent: 'text-[#2bd391] bg-[#2bd391]/15',
                    borderHover: 'hover:border-[#2bd391]/50',
                    target: 'trading' as AdminSection,
                  },
                  {
                    label: 'Funding Wallets',
                    value: formatUsdCents(data.stats.totalWalletCustodyCents),
                    sub: `Deposits ${formatUsdCents(data.stats.completedDepositsCents)} · Wdr ${formatUsdCents(data.stats.completedWithdrawalsCents)}`,
                    icon: Wallet,
                    accent: 'text-[#8B5CF6] bg-[#8B5CF6]/15',
                    borderHover: 'hover:border-[#8B5CF6]/50',
                    target: 'treasury' as AdminSection,
                  },
                  {
                    label: 'Open Positions & PnL',
                    value: `${data.stats.openPositionsCount} open`,
                    sub: `Floating PnL: ${floatingPnlCents >= 0 ? '+' : ''}${formatUsdCents(floatingPnlCents)} · ${data.pendingOrders?.length ?? 0} pending`,
                    icon: Activity,
                    accent:
                      floatingPnlCents >= 0
                        ? 'text-[#2bd391] bg-[#2bd391]/15'
                        : 'text-[#F43F5E] bg-[#F43F5E]/15',
                    borderHover: 'hover:border-[#2bd391]/50',
                    target: 'trading' as AdminSection,
                  },
                  {
                    label: 'Pending Treasury',
                    value: String(
                      data.stats.pendingDepositsCount + data.stats.pendingWithdrawalsCount
                    ),
                    sub: `${data.stats.pendingDepositsCount} deposits · ${data.stats.pendingWithdrawalsCount} withdrawals`,
                    icon: BarChart3,
                    accent: 'text-[#F59E0B] bg-[#F59E0B]/15',
                    borderHover: 'hover:border-[#F59E0B]/50',
                    target: 'treasury' as AdminSection,
                  },
                  {
                    label: 'Compliance & Support',
                    value: `${data.stats.pendingKycCount} KYC · ${data.stats.openTicketsCount} Tickets`,
                    sub: 'Awaiting administrator review',
                    icon: FileCheck2,
                    accent: 'text-[#F43F5E] bg-[#F43F5E]/15',
                    borderHover: 'hover:border-[#F43F5E]/50',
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
                        <span className="text-xs font-semibold text-slate-500 dark:text-[#8795A3]">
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
                      <div className="text-[11px] text-slate-500 dark:text-[#8795A3] mt-1 truncate">
                        {kpi.sub}
                      </div>
                    </button>
                  );
                })}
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
                        tone: 'text-[#F59E0B]',
                        target: 'treasury' as AdminSection,
                      },
                      {
                        label: 'KYC Document Verification',
                        desc: 'Review uploaded ID & proof of address files',
                        count: data.stats.pendingKycCount,
                        tone: 'text-[#F43F5E]',
                        target: 'kyc' as AdminSection,
                      },
                      {
                        label: 'Open Support Tickets',
                        desc: 'Reply to clients and update ticket status',
                        count: data.stats.openTicketsCount,
                        tone: 'text-[#3B82F6]',
                        target: 'support' as AdminSection,
                      },
                      {
                        label: 'Live Open Positions',
                        desc: 'Monitor mark-to-market risk & force close if needed',
                        count: data.stats.openPositionsCount,
                        tone: 'text-[#2bd391]',
                        target: 'trading' as AdminSection,
                      },
                    ].map((q) => (
                      <button
                        key={q.label}
                        type="button"
                        onClick={() => setSection(q.target)}
                        className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-100 dark:hover:bg-white/[0.05] transition-colors text-left"
                      >
                        <div>
                          <div className="text-xs font-bold">{q.label}</div>
                          <div className="text-[11px] text-slate-500 dark:text-[#8795A3]">
                            {q.desc}
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className={`font-mono font-bold text-base ${q.count > 0 ? q.tone : 'text-slate-400'}`}>
                            {q.count}
                          </span>
                          <ArrowRight className="w-4 h-4 text-slate-400" />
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
                      className="w-full h-9 rounded-xl bg-[#C2A773] text-[#0C0C0E] text-xs font-bold hover:bg-[#9A8050] hover:text-white flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {sendingQuickBc ? 'Broadcasting…' : `Broadcast to All (${data.stats.totalUsers})`}
                    </button>
                  </form>

                  <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-2.5 shadow-sm">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#2bd391]" />
                      <h2 className="text-sm font-bold">System Health</h2>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E]">
                        <div className="text-[10px] text-zinc-500">Instruments</div>
                        <div className="font-mono font-bold text-[#0c9a63] dark:text-[#2bd391]">
                          {data.instruments.filter((i) => i.enabled).length} / {data.instruments.length} Active
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E]">
                        <div className="text-[10px] text-zinc-500">Payment Rails</div>
                        <div className="font-mono font-bold text-[#3B82F6]">
                          {data.paymentMethods.filter((p) => p.depositEnabled).length} / {data.paymentMethods.length} Online
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E]">
                        <div className="text-[10px] text-zinc-500">Stop-Out / Margin Call</div>
                        <div className="font-mono font-bold">
                          {String(data.settings['risk.stopOutLevel'] ?? 20)}% / {String(data.settings['risk.marginCallLevel'] ?? 60)}%
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E]">
                        <div className="text-[10px] text-zinc-500">Maintenance Mode</div>
                        <div className={`font-bold ${data.settings['platform.maintenanceMode'] ? 'text-[#F43F5E]' : 'text-[#2bd391]'}`}>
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
           * 2. USERS & FULL CONTROL
           * ================================================================ */}
          {section === 'users' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Users & Full Control</h1>
                <p className="text-xs text-slate-500 dark:text-[#8795A3] mt-1">
                  Click any user to open the User 360 Control Drawer — credit/debit wallets, edit trading accounts, override KYC, or manage roles.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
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
                    <tbody className="divide-y divide-[#E6EBEF] dark:divide-[#1F2730]">
                      {filteredUsers.map((u) => (
                        <tr
                          key={u.id}
                          onClick={() => setSelectedUserId(u.id)}
                          className="cursor-pointer hover:bg-zinc-100 dark:hover:bg-white/[0.05] transition-colors"
                        >
                          <td className={`px-4 ${cellPy}`}>
                            <div className="font-bold">
                              {u.firstName} {u.lastName}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-[#8795A3]">
                              {u.email}
                            </div>
                          </td>
                          <td className={`px-4 ${cellPy}`}>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  u.role === 'ADMIN'
                                    ? 'bg-[#8B5CF6]/15 text-[#8B5CF6]'
                                    : 'bg-[#3B82F6]/15 text-[#3B82F6]'
                                }`}
                              >
                                {u.role}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  u.status === 'ACTIVE'
                                    ? 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]'
                                    : 'bg-[#F43F5E]/15 text-[#F43F5E]'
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
                                  ? 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]'
                                  : u.kycStatus === 'PENDING'
                                  ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                                  : u.kycStatus === 'REJECTED'
                                  ? 'bg-[#F43F5E]/15 text-[#F43F5E]'
                                  : 'bg-slate-200 dark:bg-[#1F2730] text-slate-500'
                              }`}
                            >
                              {u.kycStatus}
                            </span>
                          </td>
                          <td className={`px-4 ${cellPy} text-right font-mono font-bold text-[#0c9a63] dark:text-[#2bd391]`}>
                            {formatUsdCents(u.walletBalanceCents)}
                          </td>
                          <td className={`px-4 ${cellPy} text-right font-mono`}>
                            {u.accountsCount}
                          </td>
                          <td className={`px-4 ${cellPy} text-slate-500 dark:text-[#8795A3]`}>
                            {formatDateTime(u.createdAt)}
                          </td>
                          <td className={`px-4 ${cellPy} text-right`}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedUserId(u.id);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#3B82F6]/15 text-[#3B82F6] hover:bg-[#3B82F6] hover:text-white text-[11px] font-bold transition-colors"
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

          {/* 3. LIVE TRADING MONITOR */}
          {section === 'trading' && (
            <LiveTradingWorkspace
              positions={data.openPositions}
              pendingOrders={data.pendingOrders ?? []}
              compact={compact}
              onRefresh={() => load(true)}
              onFlash={flash}
              onOpenForceClose={(p) => setForceCloseTarget(p)}
            />
          )}

          {/* 4. TREASURY & PAYMENTS */}
          {section === 'treasury' && (
            <TreasuryWorkspace
              pendingTx={data.pendingTx}
              recentTx={data.recentTx}
              paymentMethods={data.paymentMethods}
              compact={compact}
              onRefresh={() => load(true)}
              onFlash={flash}
            />
          )}

          {/* 5. KYC VERIFICATION QUEUE */}
          {section === 'kyc' && (
            <KycWorkspace
              pendingKyc={data.pendingKyc}
              allKyc={data.allKyc}
              compact={compact}
              onRefresh={() => load(true)}
              onFlash={flash}
            />
          )}

          {/* 6. INSTRUMENTS & SPREADS */}
          {section === 'instruments' && (
            <InstrumentsWorkspace
              instruments={data.instruments}
              compact={compact}
              onRefresh={() => load(true)}
              onFlash={flash}
            />
          )}

          {/* 7. SUPPORT DESK & BROADCASTS */}
          {section === 'support' && (
            <SupportWorkspace
              tickets={data.tickets}
              users={data.users}
              onRefresh={() => load(true)}
              onFlash={flash}
            />
          )}

          {/* 8. RISK SETTINGS & AUDIT LOG */}
          {section === 'system' && (
            <SystemWorkspace
              settings={data.settings}
              auditLogs={data.auditLogs}
              security={data.security}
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
        transactions={data.recentTx}
        kycDocs={data.allKyc}
        onClose={() => setSelectedUserId(null)}
        onRefresh={() => load(true)}
        onFlash={flash}
        onForceClosePosition={(p) => setForceCloseTarget(p)}
      />

      {/* Force Close Confirmation Modal */}
      <ForceCloseModal
        position={forceCloseTarget}
        onClose={() => setForceCloseTarget(null)}
        onConfirm={handleForceCloseConfirm}
      />

      {/* Ctrl+K Command Palette Modal */}
      {paletteOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] p-4">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setPaletteOpen(false)}
          />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.1] shadow-2xl overflow-hidden">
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
                      <span className="text-[10px] text-slate-400">Workspace</span>
                    </button>
                  );
                })}

              {/* Quick Actions */}
              {[
                { label: 'Refresh All Live Data', fn: () => void load(true) },
                { label: `Switch to ${resolvedTheme === 'dark' ? 'Light' : 'Dark'} Theme`, fn: toggleTheme },
                { label: `Switch to ${compact ? 'Comfortable' : 'Compact'} Density`, fn: () => setCompact((c) => !c) },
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
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-white/[0.05] text-xs font-semibold text-[#3B82F6]"
                  >
                    <span>{a.label}</span>
                    <span className="text-[10px] text-slate-400">Action</span>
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
                      <span className="font-semibold">
                        User 360: {u.firstName} {u.lastName} ({u.email})
                      </span>
                      <span className="font-mono text-[#2bd391] font-bold">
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
