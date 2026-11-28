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
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { Switch } from '@/components/ui/AppleUI';
import type { PublicUser } from '@/lib/types';

interface NavGroup {
  id: string;
  label: string;
  items: {
    label: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'trading',
    label: 'Trading',
    items: [
      { label: 'Accounts', href: '/pa/trading/accounts', icon: Layers },
      { label: 'Performance', href: '/pa/trading/performance', icon: BarChart3 },
      { label: 'Order history', href: '/pa/trading/orders-history', icon: Clock },
      { label: 'Web Terminal', href: '/webtrading', icon: LineChart },
    ],
  },
  {
    id: 'payments',
    label: 'Payments & Wallet',
    items: [
      { label: 'Deposit', href: '/pa/payments/deposit', icon: ArrowDownLeft },
      { label: 'Withdrawal', href: '/pa/payments/withdrawal', icon: ArrowUpRight },
      { label: 'Transfer', href: '/pa/payments/transfer', icon: ArrowLeftRight },
      { label: 'Transaction history', href: '/pa/payments/history', icon: CreditCard },
      { label: 'Funding wallet', href: '/pa/payments/funding-wallet', icon: Wallet },
    ],
  },
  {
    id: 'insights',
    label: 'Markets & Tools',
    items: [
      { label: 'Market news', href: '/pa/insights/news', icon: Newspaper },
      { label: 'Economic calendar', href: '/pa/insights/calendar', icon: Calendar },
      { label: 'Calculator', href: '/pa/tools/calculator', icon: Calculator },
    ],
  },
  {
    id: 'settings',
    label: 'Settings & Support',
    items: [
      { label: 'Verification (KYC)', href: '/pa/settings/verification', icon: UserCheck },
      { label: 'Security & 2FA', href: '/pa/settings/security', icon: ShieldCheck },
      { label: 'Terminals', href: '/pa/settings/terminals', icon: MonitorSmartphone },
      { label: 'API keys', href: '/pa/settings/api', icon: KeyRound },
      { label: 'Partnership', href: '/pa/partnership', icon: Users },
      { label: 'Support', href: '/pa/support', icon: LifeBuoy },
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
              <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(item.href + '/');
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
                      active
                        ? 'bg-[#1D1D1F] text-white dark:bg-white dark:text-[#1D1D1F]'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] hover:text-zinc-900 dark:hover:text-white'
                    } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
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
              <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Administration
              </div>
            )}
            <Link
              href="/admin"
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
                pathname.startsWith('/admin')
                  ? 'bg-[#0071E3] text-white'
                  : 'text-[#0071E3] dark:text-[#0A84FF] hover:bg-[#0071E3]/10'
              }`}
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              {(!collapsed || isMobile) && <span>Admin Console</span>}
            </Link>
          </div>
        )}
      </div>

      {!isMobile && (
        <div className="p-3 border-t border-black/[0.06] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-medium text-zinc-500 hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F5F7] dark:bg-black text-zinc-900 dark:text-zinc-100">
      {/* Floating Pill-Shaped Header */}
      <div className="sticky top-3 z-40 px-3 sm:px-6 pointer-events-none">
        <header
          ref={headerRef}
          className="pointer-events-auto max-w-6xl mx-auto h-14 pill-header rounded-full px-3 sm:px-5 flex items-center justify-between gap-2 shadow-sm"
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden h-9 w-9 shrink-0 rounded-full flex items-center justify-center hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <Link href="/pa/trading/accounts" className="flex items-center gap-2.5 min-w-0">
              <span className="h-7 w-7 shrink-0 rounded-full bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F] flex items-center justify-center text-xs font-bold tracking-tight">
                A
              </span>
              <span className="text-sm font-semibold tracking-tight truncate hidden min-[440px]:inline">
                ApexTrade
              </span>
            </Link>
          </div>

          {/* Center Quick Nav Pills (Desktop) */}
          <nav className="hidden md:flex items-center gap-1">
            {[
              { label: 'Accounts', href: '/pa/trading/accounts' },
              { label: 'Deposit', href: '/pa/payments/deposit' },
              { label: 'Terminal', href: '/webtrading' },
              { label: 'History', href: '/pa/trading/orders-history' },
            ].map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    active
                      ? 'bg-black/[0.07] dark:bg-white/[0.12] text-zinc-900 dark:text-white'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.09] hover:bg-black/[0.09] dark:hover:bg-white/[0.14] text-xs font-semibold tabular-nums"
              >
                <span>{formatUsdCents(totalRealCents, { hide: hideBalance })}</span>
                <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
              </button>

              {popover === 'balance' && (
                <div className="absolute right-0 mt-3 w-72 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-xl p-4 z-50">
                  <div className="text-[11px] font-medium text-zinc-500">Total Real Equity</div>
                  <div className="text-xl font-semibold tabular-nums mt-0.5">
                    {formatUsdCents(totalRealCents, { hide: hideBalance })}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 my-3.5">
                    <Link
                      href="/pa/payments/deposit"
                      className="text-center py-2 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-xs font-medium hover:bg-black/[0.09]"
                    >
                      Deposit
                    </Link>
                    <Link
                      href="/pa/payments/withdrawal"
                      className="text-center py-2 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-xs font-medium hover:bg-black/[0.09]"
                    >
                      Withdraw
                    </Link>
                    <Link
                      href="/pa/payments/transfer"
                      className="text-center py-2 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-xs font-medium hover:bg-black/[0.09]"
                    >
                      Transfer
                    </Link>
                  </div>
                  <div className="flex items-center justify-between py-2 border-y border-black/[0.06] dark:border-white/[0.08]">
                    <span className="text-xs text-zinc-500">Hide balance</span>
                    <Switch checked={hideBalance} onChange={setHideBalance} />
                  </div>
                  <div className="mt-2.5 space-y-1 text-xs">
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-500">Funding Wallet</span>
                      <span className="font-medium tabular-nums">
                        {formatUsdCents(walletCents, { hide: hideBalance })}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-500">Real Accounts</span>
                      <span className="font-medium tabular-nums">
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
              className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setPopover((p) => (p === 'notifications' ? null : 'notifications'))}
                className="relative h-8 w-8 rounded-full flex items-center justify-center hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#0071E3]" />
                )}
              </button>

              {popover === 'notifications' && (
                <div className="absolute right-0 mt-3 w-80 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-xl p-4 z-50">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold">Notifications</span>
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="text-xs text-[#0071E3] dark:text-[#0A84FF]"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-zinc-500 py-4 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-2.5 rounded-xl text-xs ${
                            n.readAt
                              ? 'bg-black/[0.02] dark:bg-white/[0.03]'
                              : 'bg-[#0071E3]/[0.07]'
                          }`}
                        >
                          <div className="font-medium">{n.title}</div>
                          <div className="text-zinc-500 mt-0.5">{n.body}</div>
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
                className="h-8 w-8 rounded-full bg-[#1D1D1F] dark:bg-[#F5F5F7] text-white dark:text-[#1D1D1F] text-[11px] font-semibold flex items-center justify-center"
              >
                {user ? `${user.firstName[0] || ''}${user.lastName[0] || ''}`.toUpperCase() : '•'}
              </button>

              {popover === 'profile' && user && (
                <div className="absolute right-0 mt-3 w-60 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-xl p-2 z-50 text-xs">
                  <div className="px-3 py-2 border-b border-black/[0.06] dark:border-white/[0.08]">
                    <div className="font-semibold text-sm">
                      {user.firstName} {user.lastName}
                    </div>
                    <div className="text-zinc-500 truncate">{user.email}</div>
                  </div>
                  <div className="py-1 space-y-0.5">
                    <Link
                      href="/pa/settings/verification"
                      className="block px-3 py-2 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                    >
                      Verification ({user.kycStatus})
                    </Link>
                    <Link
                      href="/pa/settings/security"
                      className="block px-3 py-2 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                    >
                      Security & 2FA
                    </Link>
                    {user.role === 'ADMIN' && (
                      <Link
                        href="/admin"
                        className="block px-3 py-2 rounded-xl text-[#0071E3] hover:bg-[#0071E3]/10 font-medium"
                      >
                        Admin Console
                      </Link>
                    )}
                  </div>
                  <div className="pt-1 border-t border-black/[0.06] dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-[#FF3B30] hover:bg-[#FF3B30]/10 font-medium"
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
          <div onClick={() => setMobileMenuOpen(false)} className="fixed inset-0 bg-black/45 backdrop-blur-sm" />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-[#1C1C1E] h-full border-r border-black/[0.08] dark:border-white/[0.1] flex flex-col">
            <div className="flex items-center justify-between px-4 h-14 border-b border-black/[0.06] dark:border-white/[0.08]">
              <span className="font-semibold text-sm">Menu</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="h-8 w-8 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center"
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
            collapsed ? 'w-16' : 'w-60'
          }`}
        >
          {renderSidebar(false)}
        </aside>

        <main className="flex-1 min-w-0 pb-24 lg:pb-12 px-4 sm:px-6 lg:px-8 py-4">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 pill-header border-t border-black/[0.08] dark:border-white/[0.1] px-2 py-1.5 grid grid-cols-5">
        {[
          { label: 'Accounts', href: '/pa/trading/accounts', icon: Layers },
          { label: 'Deposit', href: '/pa/payments/deposit', icon: Wallet },
          { label: 'Trade', href: '/webtrading', icon: LineChart },
          { label: 'Markets', href: '/pa/insights/calendar', icon: Sparkles },
          { label: 'Settings', href: '/pa/settings/verification', icon: ShieldCheck },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href || pathname.startsWith(tab.href + '/');
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center py-1 text-[10px] font-medium ${
                active ? 'text-[#0071E3] dark:text-[#0A84FF]' : 'text-zinc-500'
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
