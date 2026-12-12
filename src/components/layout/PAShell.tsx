'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  ArrowRight,
  BarChart2,
  Bell,
  Bitcoin,
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  Gift,
  Handshake,
  HelpCircle,
  KeyRound,
  LineChart,
  LogOut,
  Menu,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Ticket,
  User,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { Switch } from '@/components/ui/AppleUI';
import type { PublicUser } from '@/lib/types';

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  link?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export function GoltreeLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <img
        src="/images/goltree-logo.png"
        alt="Goltree"
        className="h-7 w-7 object-contain shrink-0"
      />
      {!compact && (
        <span className="text-[19px] font-bold tracking-tight leading-none">
          <span className="text-stone-900 dark:text-[#F1F0EC]">Gol</span>
          <span className="text-[#C2A773]">tree</span>
        </span>
      )}
    </span>
  );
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
  const [platformModalOpen, setPlatformModalOpen] = useState(false);
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [popover, setPopover] = useState<null | 'balance' | 'notifications' | 'profile'>(null);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    trading: true,
    payment: false,
    analytics: false,
    support: false,
    account: true,
  });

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
        .filter((a) => a.status === 'ACTIVE')
        .reduce((s, a) => s + a.metrics.equityCents, 0);
      setAccountsEquityCents(realEq);
      setNotifications(notifRes.notifications);
    } catch {
      /* ignore */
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
  const totalBalanceCents = walletCents + accountsEquityCents;

  const markAllRead = async () => {
    await apiFetch('/api/notifications', { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
  };

  const handleSignOut = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
  };

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isLinkActive = (href: string) => pathname === href || pathname.startsWith(href + '/');

  const renderSidebarContent = (isMobile = false) => {
    const compact = collapsed && !isMobile;
    return (
      <div className="flex flex-col h-full bg-[#FAF9F7] dark:bg-[#101014] text-[13px]">
        {/* Brand Header */}
        <div className={`h-14 flex items-center border-b border-zinc-200/80 dark:border-white/[0.06] ${compact ? 'justify-center px-2' : 'px-5 justify-between'}`}>
          <Link href="/pa/trading/accounts" className="flex items-center">
            <GoltreeLogo compact={compact} />
          </Link>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="h-8 w-8 rounded-lg bg-zinc-100 dark:bg-white/[0.07] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1 no-scrollbar">
          {/* Trading Group */}
          <div>
            <button
              type="button"
              onClick={() => toggleGroup('trading')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg font-medium transition-colors ${
                openGroups.trading ? 'text-[#C9972C]' : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.05]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Activity className="w-4 h-4 shrink-0" />
                {!compact && <span>Trading</span>}
              </span>
              {!compact && (openGroups.trading ? <ChevronUp className="w-3.5 h-3.5 opacity-60" /> : <ChevronDown className="w-3.5 h-3.5 opacity-60" />)}
            </button>
            {openGroups.trading && !compact && (
              <div className="mt-0.5 ml-3 pl-3 border-l border-zinc-200 dark:border-white/[0.07] space-y-0.5">
                {[
                  { label: 'My Accounts', href: '/pa/trading/accounts' },
                  { label: 'Performance', href: '/pa/trading/performance' },
                  { label: 'History', href: '/pa/trading/orders-history' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`block px-3 py-1.5 rounded-lg transition-colors ${
                      isLinkActive(item.href)
                        ? 'bg-zinc-100 dark:bg-[#1A1A20] text-zinc-950 dark:text-white font-semibold'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={() => setPlatformModalOpen(true)}
                  className="w-full text-left px-3 py-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-[#C9972C] transition-colors"
                >
                  Goltree Web
                </button>
              </div>
            )}
          </div>

          {/* Payment & wallet */}
          <div>
            <button
              type="button"
              onClick={() => toggleGroup('payment')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.05] font-medium transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Wallet className="w-4 h-4 shrink-0" />
                {!compact && <span>Payment &amp; wallet</span>}
              </span>
              {!compact && (openGroups.payment ? <ChevronUp className="w-3.5 h-3.5 opacity-60" /> : <ChevronDown className="w-3.5 h-3.5 opacity-60" />)}
            </button>
            {openGroups.payment && !compact && (
              <div className="mt-0.5 ml-3 pl-3 border-l border-zinc-200 dark:border-white/[0.07] space-y-0.5">
                {[
                  { label: 'Deposit', href: '/pa/payments/deposit' },
                  { label: 'Withdraw', href: '/pa/payments/withdrawal' },
                  { label: 'Transfer', href: '/pa/payments/transfer' },
                  { label: 'Transaction history', href: '/pa/payments/history' },
                  { label: 'Funding wallet', href: '/pa/payments/funding-wallet' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`block px-3 py-1.5 rounded-lg transition-colors ${
                      isLinkActive(item.href)
                        ? 'bg-zinc-100 dark:bg-[#1A1A20] text-zinc-950 dark:text-white font-semibold'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Analytics */}
          <div>
            <button
              type="button"
              onClick={() => toggleGroup('analytics')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.05] font-medium transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <BarChart2 className="w-4 h-4 shrink-0" />
                {!compact && <span>Analytics</span>}
              </span>
              {!compact && (openGroups.analytics ? <ChevronUp className="w-3.5 h-3.5 opacity-60" /> : <ChevronDown className="w-3.5 h-3.5 opacity-60" />)}
            </button>
            {openGroups.analytics && !compact && (
              <div className="mt-0.5 ml-3 pl-3 border-l border-zinc-200 dark:border-white/[0.07] space-y-0.5">
                {[
                  { label: 'Market news', href: '/pa/insights/news' },
                  { label: 'Economic calendar', href: '/pa/insights/calendar' },
                  { label: 'Calculator', href: '/pa/tools/calculator' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`block px-3 py-1.5 rounded-lg transition-colors ${
                      isLinkActive(item.href)
                        ? 'bg-zinc-100 dark:bg-[#1A1A20] text-zinc-950 dark:text-white font-semibold'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Standalone items matching Goltree */}
          <Link
            href="/pa/partnership"
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium transition-colors ${
              isLinkActive('/pa/partnership')
                ? 'bg-zinc-100 dark:bg-[#1A1A20] text-zinc-950 dark:text-white'
                : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.05]'
            }`}
          >
            <Gift className="w-4 h-4 shrink-0" />
            {!compact && <span>Refer &amp; Earn</span>}
          </Link>

          <Link
            href="/pa/support"
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium transition-colors ${
              isLinkActive('/pa/support')
                ? 'bg-zinc-100 dark:bg-[#1A1A20] text-zinc-950 dark:text-white'
                : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.05]'
            }`}
          >
            <HelpCircle className="w-4 h-4 shrink-0" />
            {!compact && <span>Support Center</span>}
          </Link>

          <Link
            href="/pa/partnership"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.05] transition-colors"
          >
            <Handshake className="w-4 h-4 shrink-0" />
            {!compact && <span>Partner Hub</span>}
          </Link>

          {/* My account group */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => toggleGroup('account')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.05] font-medium transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                {!compact && <span>My account</span>}
              </span>
              {!compact && (openGroups.account ? <ChevronUp className="w-3.5 h-3.5 opacity-60" /> : <ChevronDown className="w-3.5 h-3.5 opacity-60" />)}
            </button>

            {openGroups.account && !compact && (
              <div className="mt-0.5 space-y-0.5 pl-2">
                {[
                  { label: 'Verification (KYC)', href: '/pa/settings/verification', icon: UserCheck },
                  { label: 'Security & 2FA', href: '/pa/settings/security', icon: KeyRound },
                  { label: 'Crypto deposit', href: '/pa/payments/deposit', icon: Bitcoin },
                  { label: 'Payouts', href: '/pa/payments/withdrawal', icon: Coins },
                  { label: 'Price alerts', href: '/pa/insights/signals', icon: Bell },
                  { label: 'My tickets', href: '/pa/support', icon: Ticket },
                  { label: 'Transfer to user', href: '/pa/payments/transfer', icon: Send },
                  { label: 'Withdraw & limits', href: '/pa/payments/withdrawal', icon: ShieldCheck },
                  { label: 'Main wallet', href: '/pa/payments/funding-wallet', icon: Wallet },
                  { label: 'Refer & earn', href: '/pa/partnership', icon: Gift },
                  { label: 'Partner tools', href: '/pa/settings/api', icon: Crown },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[12.5px] transition-colors ${
                        isLinkActive(item.href)
                          ? 'bg-zinc-100 dark:bg-[#1A1A20] text-zinc-950 dark:text-white font-semibold'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0 opacity-75" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {user?.role === 'ADMIN' && (
            <div className="pt-2">
              <Link
                href="/admin"
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl font-semibold goltree-gold-btn ${
                  compact ? 'justify-center px-2' : ''
                }`}
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                {!compact && <span>Admin Console</span>}
              </Link>
            </div>
          )}
        </div>

        {/* Bottom Language & Settings Footer */}
        {!compact && (
          <div className="p-3 border-t border-zinc-200/80 dark:border-white/[0.06] space-y-2">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-[#16161B]">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`py-1 rounded-md text-xs font-medium transition-colors ${
                  lang === 'en' ? 'bg-white dark:bg-[#23232B] text-zinc-900 dark:text-white shadow-sm' : 'text-zinc-500'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`py-1 rounded-md text-xs font-medium transition-colors ${
                  lang === 'hi' ? 'bg-white dark:bg-[#23232B] text-zinc-900 dark:text-white shadow-sm' : 'text-zinc-500'
                }`}
              >
                हिन्दी
              </button>
            </div>
            <Link
              href="/pa/settings/security"
              className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-xs font-medium"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Settings</span>
            </Link>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F2F1EE] dark:bg-[#0C0C0E] text-stone-900 dark:text-[#F1F0EC]">
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-zinc-200/80 dark:border-white/[0.07] sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[228px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div onClick={() => setMobileMenuOpen(false)} className="fixed inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative z-10 w-[260px] max-w-[85vw] h-full border-r border-zinc-200 dark:border-white/[0.08] shadow-2xl">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Goltree Top Bar */}
        <header
          ref={headerRef}
          className="sticky top-0 z-30 h-14 bg-[#FAF9F7]/92 dark:bg-[#0C0C0E]/92 backdrop-blur-md border-b border-stone-300/70 dark:border-white/[0.06] px-4 sm:px-6 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden h-9 w-9 rounded-lg bg-zinc-100 dark:bg-[#151519] flex items-center justify-center text-zinc-600 dark:text-zinc-300"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden lg:flex h-8 w-8 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/[0.06] items-center justify-center text-zinc-500 dark:text-zinc-400"
              aria-label="Toggle sidebar"
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
            <Link href="/pa/trading/accounts" className="lg:hidden">
              <GoltreeLogo />
            </Link>
          </div>

          {/* Right Header Controls matching Goltree */}
          <div className="flex items-center gap-2 relative">
            <span className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-full bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.07] text-xs font-semibold text-zinc-700 dark:text-zinc-200">
              $ USD
            </span>

            <Link
              href="/pa/payments/funding-wallet"
              className="hidden sm:flex h-9 w-9 rounded-full bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.07] items-center justify-center text-zinc-600 dark:text-zinc-300 hover:border-[#C9972C]/50"
              title="Main wallet"
            >
              <Wallet className="w-4 h-4" />
            </Link>

            {/* Balance Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setPopover((p) => (p === 'balance' ? null : 'balance'))}
                className="px-3.5 py-1.5 rounded-full bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] hover:border-[#C9972C]/50 text-xs sm:text-sm font-bold tabular-nums text-zinc-900 dark:text-white transition-colors"
              >
                {formatUsdCents(totalBalanceCents, { hide: hideBalance })}
              </button>

              {popover === 'balance' && (
                <div className="absolute right-0 mt-2.5 w-72 bg-white dark:bg-[#111114] rounded-2xl border border-zinc-200 dark:border-white/[0.1] shadow-2xl p-4 z-50">
                  <div className="text-[11px] text-zinc-500">Total Balance</div>
                  <div className="text-xl font-bold tabular-nums text-[#C9972C] mt-0.5">
                    {formatUsdCents(totalBalanceCents, { hide: hideBalance })}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 my-3">
                    <Link href="/pa/payments/deposit" className="text-center py-2 rounded-xl goltree-gold-btn text-xs font-semibold">
                      Deposit
                    </Link>
                    <Link href="/pa/payments/withdrawal" className="text-center py-2 rounded-xl bg-zinc-100 dark:bg-[#1A1A20] text-xs font-semibold">
                      Withdraw
                    </Link>
                    <Link href="/pa/payments/transfer" className="text-center py-2 rounded-xl bg-zinc-100 dark:bg-[#1A1A20] text-xs font-semibold">
                      Transfer
                    </Link>
                  </div>
                  <div className="flex items-center justify-between py-2 border-y border-zinc-200 dark:border-white/[0.07]">
                    <span className="text-xs text-zinc-500">Hide balance</span>
                    <Switch checked={hideBalance} onChange={setHideBalance} />
                  </div>
                  <div className="mt-2 space-y-1 text-xs">
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-500">Main Wallet</span>
                      <span className="font-semibold tabular-nums">{formatUsdCents(walletCents, { hide: hideBalance })}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-500">Trading Accounts</span>
                      <span className="font-semibold tabular-nums">{formatUsdCents(accountsEquityCents, { hide: hideBalance })}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setPopover((p) => (p === 'notifications' ? null : 'notifications'))}
                className="relative h-9 w-9 rounded-full bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.07] flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:border-[#C9972C]/50"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-[#C9972C] text-black text-[9px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {popover === 'notifications' && (
                <div className="absolute right-0 mt-2.5 w-80 bg-white dark:bg-[#111114] rounded-2xl border border-zinc-200 dark:border-white/[0.1] shadow-2xl p-4 z-50">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold">Notifications</span>
                    <button type="button" onClick={markAllRead} className="text-xs text-[#C9972C] hover:underline">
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
                          className={`p-2.5 rounded-xl text-xs border ${
                            n.readAt
                              ? 'bg-zinc-50 dark:bg-[#16161B] border-zinc-200/70 dark:border-white/[0.06]'
                              : 'bg-[#C9972C]/10 border-[#C9972C]/30'
                          }`}
                        >
                          <div className="font-semibold">{n.title}</div>
                          <div className="text-zinc-500 dark:text-zinc-400 mt-0.5">{n.body}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="h-9 w-9 rounded-full bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.07] flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:border-[#C9972C]/50"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Profile Avatar */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setPopover((p) => (p === 'profile' ? null : 'profile'))}
                className="h-9 w-9 rounded-full bg-[#C9972C]/25 border-2 border-[#C9972C] text-[#E2B95B] text-xs font-bold flex items-center justify-center"
              >
                {user ? `${user.firstName[0] || ''}${user.lastName[0] || ''}`.toUpperCase() : <User className="w-4 h-4" />}
              </button>

              {popover === 'profile' && user && (
                <div className="absolute right-0 mt-2.5 w-60 bg-white dark:bg-[#111114] rounded-2xl border border-zinc-200 dark:border-white/[0.1] shadow-2xl p-2 z-50 text-xs">
                  <div className="px-3 py-2 border-b border-zinc-200 dark:border-white/[0.08]">
                    <div className="font-bold text-sm">{user.firstName} {user.lastName}</div>
                    <div className="text-zinc-500 truncate">{user.email}</div>
                  </div>
                  <div className="py-1 space-y-0.5">
                    <Link href="/pa/settings/verification" className="block px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-white/[0.06]">
                      Verification ({user.kycStatus})
                    </Link>
                    <Link href="/pa/settings/security" className="block px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-white/[0.06]">
                      Security &amp; 2FA
                    </Link>
                    {user.role === 'ADMIN' && (
                      <Link href="/admin" className="block px-3 py-2 rounded-xl text-[#C9972C] hover:bg-[#C9972C]/10 font-semibold">
                        Admin Console
                      </Link>
                    )}
                  </div>
                  <div className="pt-1 border-t border-zinc-200 dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-rose-500 hover:bg-rose-500/10 font-semibold"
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

        {/* Main Content */}
        <main className="flex-1 min-w-0 pb-20 lg:pb-10 px-4 sm:px-6 lg:px-7 py-5">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar matching Goltree */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0C0C0F]/95 backdrop-blur-md border-t border-zinc-200 dark:border-white/[0.08] px-2 py-1.5 grid grid-cols-5">
        {[
          { label: 'Accounts', href: '/pa/trading/accounts', icon: Wallet },
          { label: 'Trade', href: '/webtrading', icon: LineChart },
          { label: 'Markets', href: '/pa/insights/calendar', icon: Activity },
          { label: 'Performance', href: '/pa/trading/performance', icon: BarChart2 },
          { label: 'Profile', href: '/pa/settings/verification', icon: User },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = isLinkActive(tab.href);
          return (
            <Link
              key={tab.label}
              href={tab.href}
              className={`flex flex-col items-center justify-center py-1 text-[10px] font-semibold ${
                active ? 'text-[#C9972C]' : 'text-zinc-500'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Goltree "Choose your platform" Modal */}
      {platformModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setPlatformModalOpen(false)} className="fixed inset-0 bg-black/75 backdrop-blur-sm" />
          <div className="relative z-10 w-full max-w-md bg-[#111114] text-white rounded-2xl border border-white/[0.1] shadow-2xl p-5">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <h3 className="text-base font-semibold">Choose your platform</h3>
              <button
                type="button"
                onClick={() => setPlatformModalOpen(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="py-4 space-y-3">
              <Link
                href="/webtrading"
                onClick={() => setPlatformModalOpen(false)}
                className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#16161B] border border-[#C9972C] hover:bg-[#1B1B22] transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-[#C9972C] text-black text-[10px] font-bold">BETA</span>
                    <span className="font-semibold text-sm">Goltree Web</span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                    Our browser terminal: live charts, 40+ indicators and one-click trading.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#C9972C] shrink-0" />
              </Link>

              <Link
                href="/pa/settings/terminals"
                onClick={() => setPlatformModalOpen(false)}
                className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#141418] border border-white/[0.08] hover:border-white/20 transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Monitor className="w-4 h-4 text-zinc-400" />
                    <span className="font-semibold text-sm">Goltree Android app</span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1.5">
                    Install the app on Android — same login, same account.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-400 shrink-0" />
              </Link>

              <Link
                href="/webtrading"
                onClick={() => setPlatformModalOpen(false)}
                className="w-full py-3 rounded-xl goltree-gold-btn flex items-center justify-center gap-2 text-sm font-semibold mt-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Continue with Goltree Web</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
