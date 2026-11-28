'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Calculator,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  KeyRound,
  Layers,
  LifeBuoy,
  LineChart,
  LogOut,
  Menu,
  MonitorSmartphone,
  Moon,
  Newspaper,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { IconBadge, Switch, type IconTone } from '@/components/ui/AppleUI';
import type { PublicUser } from '@/lib/types';

interface NavGroup {
  id: string;
  label: string;
  items: {
    label: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    tone: IconTone;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'trading',
    label: 'Trading',
    items: [
      { label: 'My Accounts', href: '/pa/trading/accounts', icon: Layers, tone: 'blue' },
      { label: 'Performance', href: '/pa/trading/performance', icon: BarChart3, tone: 'amber' },
      { label: 'Order history', href: '/pa/trading/orders-history', icon: Clock, tone: 'violet' },
      { label: 'Web Terminal', href: '/webtrading', icon: LineChart, tone: 'emerald' },
    ],
  },
  {
    id: 'payments',
    label: 'Payments & Wallet',
    items: [
      { label: 'Deposit', href: '/pa/payments/deposit', icon: ArrowDownLeft, tone: 'emerald' },
      { label: 'Withdrawal', href: '/pa/payments/withdrawal', icon: ArrowUpRight, tone: 'rose' },
      { label: 'Transfer', href: '/pa/payments/transfer', icon: ArrowLeftRight, tone: 'cyan' },
      { label: 'Transaction history', href: '/pa/payments/history', icon: CreditCard, tone: 'indigo' },
      { label: 'Funding wallet', href: '/pa/payments/funding-wallet', icon: Wallet, tone: 'amber' },
    ],
  },
  {
    id: 'insights',
    label: 'Markets & Tools',
    items: [
      { label: 'Market news', href: '/pa/insights/news', icon: Newspaper, tone: 'blue' },
      { label: 'Economic calendar', href: '/pa/insights/calendar', icon: Calendar, tone: 'orange' },
      { label: 'Calculator', href: '/pa/tools/calculator', icon: Calculator, tone: 'violet' },
    ],
  },
  {
    id: 'settings',
    label: 'Settings & Support',
    items: [
      { label: 'Verification (KYC)', href: '/pa/settings/verification', icon: UserCheck, tone: 'emerald' },
      { label: 'Security & 2FA', href: '/pa/settings/security', icon: ShieldCheck, tone: 'blue' },
      { label: 'Terminals', href: '/pa/settings/terminals', icon: MonitorSmartphone, tone: 'cyan' },
      { label: 'API keys', href: '/pa/settings/api', icon: KeyRound, tone: 'amber' },
      { label: 'Partnership', href: '/pa/partnership', icon: Users, tone: 'violet' },
      { label: 'Support', href: '/pa/support', icon: LifeBuoy, tone: 'rose' },
    ],
  },
];

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  link?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export function PAShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, toggleTheme } = useTheme();

  const [user, setUser] = useState<PublicUser | null>(null);
  const [walletCents, setWalletCents] = useState(0);
  const [accountsEquityCents, setAccountsEquityCents] = useState(0);
  const [hideBalance, setHideBalance] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [popover, setPopover] = useState<null | 'balance' | 'notifications' | 'profile'>(null);

  const headerRef = useRef<HTMLDivElement>(null);

  const loadShellData = async () => {
    try {
      const me = await apiFetch<{
        user: PublicUser | null;
        wallet?: { balanceCents: number };
      }>('/api/auth/me');
      if (!me.user) {
        router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      setUser(me.user);
      setWalletCents(me.wallet?.balanceCents ?? 0);

      const [accRes, notifRes] = await Promise.all([
        apiFetch<{
          accounts: { mode: string; status: string; metrics: { equityCents: number } }[];
        }>('/api/accounts'),
        apiFetch<{ notifications: NotificationItem[] }>('/api/notifications'),
      ]);
      const realEq = accRes.accounts
        .filter((a) => a.mode === 'REAL' && a.status === 'ACTIVE')
        .reduce((s, a) => s + a.metrics.equityCents, 0);
      setAccountsEquityCents(realEq);
      setNotifications(notifRes.notifications);
    } catch {
      /* handled by middleware/redirect */
    }
  };

  useEffect(() => {
    void loadShellData();
    const timer = setInterval(() => void loadShellData(), 5000);
    const onFocus = () => void loadShellData();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [pathname]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setPopover(null);
  }, [pathname]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setPopover(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.readAt).length;
  const totalRealCents = walletCents + accountsEquityCents;

  const markAllRead = async () => {
    await apiFetch('/api/notifications', { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
  };

  const handleSignOut = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
  };

  const renderSidebar = (isMobile = false) => (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5 no-scrollbar">
        {NAV_GROUPS.map((group) => (
          <div key={group.id}>
            {(!collapsed || isMobile) && (
              <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {group.label}
              </div>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(item.href + '/');
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={`flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13px] font-semibold transition-all ${
                      active
                        ? 'bg-gradient-to-r from-emerald-500/14 via-teal-500/10 to-transparent text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/25 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                    } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`}
                  >
                    <IconBadge tone={item.tone} size="xs">
                      <Icon className="w-3.5 h-3.5" />
                    </IconBadge>
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        {user?.role === 'ADMIN' && (
          <div>
            {(!collapsed || isMobile) && (
              <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Administration
              </div>
            )}
            <Link
              href="/admin"
              className={`flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-[13px] font-bold transition-all bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25 hover:opacity-95 ${
                collapsed && !isMobile ? 'justify-center px-2' : ''
              }`}
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              {(!collapsed || isMobile) && <span>Admin Console</span>}
            </Link>
          </div>
        )}
      </div>

      {!isMobile && (
        <div className="p-3 border-t border-slate-200/70 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-white dark:hover:bg-slate-800 transition-colors"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F6FB] dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      {/* Floating Pill-Shaped Header */}
      <div className="sticky top-3 z-40 px-3 sm:px-6 pointer-events-none">
        <header
          ref={headerRef}
          className="pointer-events-auto max-w-6xl mx-auto h-14 pill-header rounded-full px-3 sm:px-5 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden h-9 w-9 shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-emerald-500/15 hover:text-emerald-600 transition-colors"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <Link href="/pa/trading/accounts" className="flex items-center gap-2.5 min-w-0">
              <span className="h-8 w-8 shrink-0 rounded-xl brand-gradient text-white flex items-center justify-center shadow-sm shadow-emerald-500/30">
                <TrendingUp className="w-4 h-4" />
              </span>
              <span className="text-sm font-bold tracking-tight truncate hidden min-[440px]:inline">
                Apex<span className="text-emerald-600 dark:text-emerald-400">Trade</span>
              </span>
            </Link>
          </div>

          {/* Center Quick Nav Pills (Desktop) */}
          <nav className="hidden md:flex items-center gap-1">
            {[
              { label: 'Accounts', href: '/pa/trading/accounts', icon: Layers, color: 'text-blue-500' },
              { label: 'Deposit', href: '/pa/payments/deposit', icon: ArrowDownLeft, color: 'text-emerald-500' },
              { label: 'Terminal', href: '/webtrading', icon: LineChart, color: 'text-cyan-500' },
              { label: 'History', href: '/pa/trading/orders-history', icon: Clock, color: 'text-violet-500' },
            ].map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                    active
                      ? 'bg-emerald-500/14 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/25'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${item.color}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Pill Controls */}
          <div className="flex items-center gap-1.5 relative shrink-0">
            {/* Balance Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setPopover((p) => (p === 'balance' ? null : 'balance'))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/12 border border-emerald-500/25 hover:bg-emerald-500/20 text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-300 transition-colors"
              >
                <Wallet className="w-3.5 h-3.5 text-emerald-500" />
                <span>{formatUsdCents(totalRealCents, { hide: hideBalance })}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </button>

              {popover === 'balance' && (
                <div className="absolute right-0 mt-3 w-76 bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-4 z-50">
                  <div className="text-[11px] font-semibold text-slate-500">Total Real Equity</div>
                  <div className="text-2xl font-bold tabular-nums mt-0.5 text-emerald-600 dark:text-emerald-400">
                    {formatUsdCents(totalRealCents, { hide: hideBalance })}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 my-3.5">
                    <Link
                      href="/pa/payments/deposit"
                      className="text-center py-2 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 text-xs font-semibold hover:bg-emerald-500/20"
                    >
                      Deposit
                    </Link>
                    <Link
                      href="/pa/payments/withdrawal"
                      className="text-center py-2 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-500/20"
                    >
                      Withdraw
                    </Link>
                    <Link
                      href="/pa/payments/transfer"
                      className="text-center py-2 rounded-xl bg-blue-500/12 text-blue-600 dark:text-blue-400 text-xs font-semibold hover:bg-blue-500/20"
                    >
                      Transfer
                    </Link>
                  </div>
                  <div className="flex items-center justify-between py-2 border-y border-slate-200/80 dark:border-slate-800">
                    <span className="text-xs text-slate-500">Hide balance</span>
                    <Switch checked={hideBalance} onChange={setHideBalance} />
                  </div>
                  <div className="mt-2.5 space-y-1 text-xs">
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">Funding Wallet</span>
                      <span className="font-semibold tabular-nums">
                        {formatUsdCents(walletCents, { hide: hideBalance })}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">Real Accounts</span>
                      <span className="font-semibold tabular-nums">
                        {formatUsdCents(accountsEquityCents, { hide: hideBalance })}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-amber-500/15 transition-colors"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-500" />
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setPopover((p) => (p === 'notifications' ? null : 'notifications'))}
                className="relative h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-blue-500/15 hover:text-blue-500 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {popover === 'notifications' && (
                <div className="absolute right-0 mt-3 w-80 bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-4 z-50">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold">Notifications</span>
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-2.5 rounded-xl text-xs border ${
                            n.readAt
                              ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200/60 dark:border-slate-800'
                              : 'bg-blue-500/10 border-blue-500/25'
                          }`}
                        >
                          <div className="font-semibold">{n.title}</div>
                          <div className="text-slate-500 dark:text-slate-400 mt-0.5">{n.body}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setPopover((p) => (p === 'profile' ? null : 'profile'))}
                className="h-8 w-8 rounded-full brand-gradient text-white text-[11px] font-bold flex items-center justify-center shadow-sm shadow-emerald-500/30"
              >
                {user ? `${user.firstName[0] || ''}${user.lastName[0] || ''}`.toUpperCase() : '•'}
              </button>

              {popover === 'profile' && user && (
                <div className="absolute right-0 mt-3 w-64 bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-2 z-50 text-xs">
                  <div className="px-3 py-2 border-b border-slate-200/80 dark:border-slate-800">
                    <div className="font-bold text-sm">
                      {user.firstName} {user.lastName}
                    </div>
                    <div className="text-slate-500 truncate">{user.email}</div>
                  </div>
                  <div className="py-1 space-y-0.5">
                    <Link
                      href="/pa/settings/verification"
                      className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Verification ({user.kycStatus})</span>
                    </Link>
                    <Link
                      href="/pa/settings/security"
                      className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
                      <span>Security &amp; 2FA</span>
                    </Link>
                    {user.role === 'ADMIN' && (
                      <Link
                        href="/admin"
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 font-semibold"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Admin Console</span>
                      </Link>
                    )}
                  </div>
                  <div className="pt-1 border-t border-slate-200/80 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 font-semibold"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div onClick={() => setMobileMenuOpen(false)} className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" />
          <div className="relative z-10 w-76 max-w-[85vw] bg-white dark:bg-[#111827] h-full border-r border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-4 h-14 border-b border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center gap-2 font-bold text-sm">
                <span className="h-7 w-7 rounded-lg brand-gradient text-white flex items-center justify-center">
                  <TrendingUp className="w-3.5 h-3.5" />
                </span>
                <span>
                  Apex<span className="text-emerald-600 dark:text-emerald-400">Trade</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Main Layout */}
      <div className="flex-1 flex min-h-0 max-w-7xl w-full mx-auto pt-4">
        <aside
          className={`hidden lg:flex flex-col shrink-0 transition-all duration-200 sticky top-20 h-[calc(100vh-5.5rem)] ${
            collapsed ? 'w-[72px]' : 'w-64'
          }`}
        >
          {renderSidebar(false)}
        </aside>

        <main className="flex-1 min-w-0 pb-24 lg:pb-12 px-4 sm:px-6 lg:px-8 py-4">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 pill-header border-t border-slate-200/80 dark:border-slate-800 px-2 py-1.5 grid grid-cols-5">
        {[
          { label: 'Accounts', href: '/pa/trading/accounts', icon: Layers, activeColor: 'text-blue-600 dark:text-blue-400' },
          { label: 'Deposit', href: '/pa/payments/deposit', icon: Wallet, activeColor: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Trade', href: '/webtrading', icon: LineChart, activeColor: 'text-cyan-600 dark:text-cyan-400' },
          { label: 'Markets', href: '/pa/insights/calendar', icon: Sparkles, activeColor: 'text-amber-600 dark:text-amber-400' },
          { label: 'Settings', href: '/pa/settings/verification', icon: ShieldCheck, activeColor: 'text-violet-600 dark:text-violet-400' },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href || pathname.startsWith(tab.href + '/');
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center py-1 text-[10px] font-semibold transition-colors ${
                active ? tab.activeColor : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
