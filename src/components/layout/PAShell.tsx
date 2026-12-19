'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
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
  const [impersonating, setImpersonating] = useState(false);
  const [stoppingImpersonation, setStoppingImpersonation] = useState(false);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState<string | null>(null);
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
    benefits: false,
    account: true,
  });

  const headerRef = useRef<HTMLDivElement>(null);

  const loadShellData = async () => {
    try {
      const me = await apiFetch<{
        user: PublicUser | null;
        wallet?: { balanceCents: number };
        impersonating?: boolean;
      }>('/api/auth/me');
      if (!me.user) {
        router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      setUser(me.user);
      setImpersonating(Boolean(me.impersonating));
      setWalletCents(me.wallet?.balanceCents ?? 0);

      const [accRes, notifRes] = await Promise.all([
        apiFetch<{
          accounts: { mode: string; status: string; metrics?: { equityCents: number } }[];
        }>('/api/accounts'),
        apiFetch<{ notifications: NotificationItem[] }>('/api/notifications'),
      ]);
      const realEq = (accRes.accounts || [])
        .filter((a) => a.mode === 'REAL' && a.status === 'ACTIVE')
        .reduce((s, a) => s + (a.metrics?.equityCents ?? 0), 0);
      setAccountsEquityCents(realEq);
      setNotifications(notifRes.notifications || []);
    } catch {
      /* ignore transient poll error */
    }

    try {
      const pub = await apiFetch<{
        maintenanceMode?: boolean;
        maintenanceMessage?: string | null;
      }>('/api/settings/public');
      setMaintenanceMode(Boolean(pub.maintenanceMode));
      setMaintenanceMessage(pub.maintenanceMessage || null);
    } catch {
      /* ignore if public settings endpoint is still booting */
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
    setOpenGroups((prev) => ({
      ...prev,
      trading: prev.trading || pathname.startsWith('/pa/trading') || pathname.startsWith('/pa/new-account'),
      payment: prev.payment || pathname.startsWith('/pa/payments'),
      analytics: prev.analytics || pathname.startsWith('/pa/insights') || pathname.startsWith('/pa/tools'),
      benefits: prev.benefits || pathname.startsWith('/pa/benefits'),
      account: prev.account || pathname.startsWith('/pa/settings'),
    }));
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
    try {
      await apiFetch('/api/notifications', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
    } catch {
      /* ignore */
    }
  };

  const handleStopImpersonation = async () => {
    setStoppingImpersonation(true);
    try {
      await apiFetch('/api/admin/full-control', {
        method: 'POST',
        body: JSON.stringify({ action: 'STOP_IMPERSONATE' }),
      });
      window.location.href = '/admin';
    } catch {
      setStoppingImpersonation(false);
      router.replace('/admin');
    }
  };

  const handleSignOut = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      /* ignore */
    }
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
                  { label: 'Crypto wallet', href: '/pa/payments/crypto-wallet' },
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
                  { label: 'Market scanner', href: '/pa/insights/signals' },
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

          {/* Benefits */}
          <div>
            <button
              type="button"
              onClick={() => toggleGroup('benefits')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.05] font-medium transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Crown className="w-4 h-4 shrink-0" />
                {!compact && <span>Trading Benefits</span>}
              </span>
              {!compact && (openGroups.benefits ? <ChevronUp className="w-3.5 h-3.5 opacity-60" /> : <ChevronDown className="w-3.5 h-3.5 opacity-60" />)}
            </button>
            {openGroups.benefits && !compact && (
              <div className="mt-0.5 ml-3 pl-3 border-l border-zinc-200 dark:border-white/[0.07] space-y-0.5">
                {[
                  { label: 'Trading conditions', href: '/pa/benefits/conditions' },
                  { label: 'Spread savings', href: '/pa/benefits/savings' },
                  { label: 'Free VPS', href: '/pa/benefits/vps' },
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
                  { label: 'Terminals', href: '/pa/settings/terminals', icon: Monitor },
                  { label: 'API Keys', href: '/pa/settings/api', icon: Crown },
                  { label: 'Crypto deposit', href: '/pa/payments/crypto-wallet', icon: Bitcoin },
                  { label: 'Payouts', href: '/pa/payments/withdrawal', icon: Coins },
                  { label: 'Price alerts', href: '/pa/insights/signals', icon: Bell },
                  { label: 'My tickets', href: '/pa/support', icon: Ticket },
                  { label: 'Transfer to user', href: '/pa/payments/transfer', icon: Send },
                  { label: 'Main wallet', href: '/pa/payments/funding-wallet', icon: Wallet },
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
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Admin Impersonation Bar */}
        {impersonating && user && (
          <div className="bg-[#9A8050] text-[#FAF9F6] px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 z-40 border-b border-[#C2A773]/40">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span className="truncate">
                Viewing as <strong className="underline">{user.email}</strong> (Admin Impersonation)
              </span>
            </div>
            <button
              type="button"
              disabled={stoppingImpersonation}
              onClick={() => void handleStopImpersonation()}
              className="px-3 py-1 rounded-lg bg-[#141418] text-[#FAF9F7] hover:bg-[#1E1E24] text-xs font-bold transition-colors shrink-0 disabled:opacity-50"
            >
              {stoppingImpersonation ? 'Returning…' : 'Return to Admin Console'}
            </button>
          </div>
        )}

        {/* Maintenance Notice Banner */}
        {maintenanceMode && user?.role !== 'ADMIN' && (
          <div className="bg-[#9A8050]/15 dark:bg-[#9A8050]/20 border-b border-[#9A8050]/35 px-4 py-2 text-xs text-[#735C32] dark:text-[#E2C282] flex items-center justify-center gap-2 text-center">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="font-medium">
              {maintenanceMessage ||
                'Scheduled maintenance is currently active. Some trading and payment actions may be temporarily limited.'}
            </span>
          </div>
        )}

        {/* Goltree Top Bar */}
        <header
          ref={headerRef}
          className="sticky top-0 z-30 h-14 bg-[#FAF9F7]/92 dark:bg-[#0C0C0E]/92 backdrop-blur-md border-b border-stone-300/70 dark:border-white/[0.06] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden h-10 w-10 rounded-xl bg-stone-200/70 dark:bg-[#151519] flex items-center justify-center text-stone-700 dark:text-zinc-300 shrink-0"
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
            <Link href="/pa/trading/accounts" className="lg:hidden shrink-0">
              <GoltreeLogo />
            </Link>
          </div>

          {/* Right Header Controls matching Goltree */}
          <div className="flex items-center gap-1.5 sm:gap-2 relative shrink-0">
            <span className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-full bg-stone-200/70 dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.07] text-xs font-semibold text-stone-700 dark:text-zinc-200">
              $ USD
            </span>

            <Link
              href="/pa/payments/funding-wallet"
              className="hidden sm:flex h-9 w-9 rounded-full bg-stone-200/70 dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.07] items-center justify-center text-stone-700 dark:text-zinc-300 hover:border-[#C2A773]/60"
              title="Main wallet"
            >
              <Wallet className="w-4 h-4" />
            </Link>

            {/* Balance Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setPopover((p) => (p === 'balance' ? null : 'balance'))}
                className="px-2.5 sm:px-3.5 py-1.5 min-h-[36px] rounded-full bg-stone-200/70 dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.08] hover:border-[#C2A773]/60 text-xs sm:text-sm font-bold tabular-nums text-stone-900 dark:text-white transition-colors"
              >
                {formatUsdCents(totalBalanceCents, { hide: hideBalance })}
              </button>

              {popover === 'balance' && (
                <div className="absolute right-0 mt-2.5 w-[min(18rem,calc(100vw-1.5rem))] bg-[#FAF9F7] dark:bg-[#141418] rounded-2xl border border-stone-300/80 dark:border-white/[0.1] shadow-2xl p-4 z-50">
                  <div className="text-[11px] text-stone-500 dark:text-[#98968F]">Total Real Balance</div>
                  <div className="text-xl font-bold tabular-nums text-[#9A8050] dark:text-[#C2A773] mt-0.5">
                    {formatUsdCents(totalBalanceCents, { hide: hideBalance })}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 my-3">
                    <Link href="/pa/payments/deposit" className="text-center py-2 rounded-xl goltree-gold-btn text-xs font-semibold">
                      Deposit
                    </Link>
                    <Link href="/pa/payments/withdrawal" className="text-center py-2 rounded-xl bg-stone-200/80 dark:bg-[#1A1A20] text-xs font-semibold">
                      Withdraw
                    </Link>
                    <Link href="/pa/payments/transfer" className="text-center py-2 rounded-xl bg-stone-200/80 dark:bg-[#1A1A20] text-xs font-semibold">
                      Transfer
                    </Link>
                  </div>
                  <div className="flex items-center justify-between py-2 border-y border-stone-200 dark:border-white/[0.07]">
                    <span className="text-xs text-stone-500 dark:text-[#98968F]">Hide balance</span>
                    <Switch checked={hideBalance} onChange={setHideBalance} />
                  </div>
                  <div className="mt-2 space-y-1 text-xs">
                    <div className="flex justify-between py-1">
                      <span className="text-stone-500 dark:text-[#98968F]">Main Wallet</span>
                      <span className="font-semibold tabular-nums">{formatUsdCents(walletCents, { hide: hideBalance })}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-stone-500 dark:text-[#98968F]">Real Trading Accounts</span>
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
                className="relative h-9 w-9 rounded-full bg-stone-200/70 dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.07] flex items-center justify-center text-stone-700 dark:text-zinc-300 hover:border-[#C2A773]/60"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-[#9A8050] text-[#FAF9F6] text-[9px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {popover === 'notifications' && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-auto sm:mt-2.5 w-[min(20rem,calc(100vw-1.5rem))] bg-[#FAF9F7] dark:bg-[#141418] rounded-2xl border border-stone-300/80 dark:border-white/[0.1] shadow-2xl p-4 z-50">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold">Notifications</span>
                    <button type="button" onClick={markAllRead} className="text-xs text-[#9A8050] dark:text-[#C2A773] hover:underline">
                      Mark all read
                    </button>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-stone-500 dark:text-[#98968F] py-4 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-2.5 rounded-xl text-xs border ${
                            n.readAt
                              ? 'bg-stone-100/80 dark:bg-[#1A1A20] border-stone-200/70 dark:border-white/[0.06]'
                              : 'bg-[#9A8050]/12 border-[#9A8050]/30'
                          }`}
                        >
                          <div className="font-semibold">{n.title}</div>
                          <div className="text-stone-500 dark:text-[#98968F] mt-0.5">{n.body}</div>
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
              className="h-9 w-9 rounded-full bg-stone-200/70 dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.07] flex items-center justify-center text-stone-700 dark:text-zinc-300 hover:border-[#C2A773]/60"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Profile Avatar */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setPopover((p) => (p === 'profile' ? null : 'profile'))}
                className="h-9 w-9 rounded-full bg-[#9A8050]/20 border-2 border-[#9A8050] text-[#9A8050] dark:text-[#C2A773] text-xs font-bold flex items-center justify-center"
                aria-label="Profile menu"
              >
                {user
                  ? `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || <User className="w-4 h-4" />
                  : <User className="w-4 h-4" />}
              </button>

              {popover === 'profile' && user && (
                <div className="absolute right-0 mt-2.5 w-[min(15rem,calc(100vw-1.5rem))] bg-[#FAF9F7] dark:bg-[#141418] rounded-2xl border border-stone-300/80 dark:border-white/[0.1] shadow-2xl p-2 z-50 text-xs">
                  <div className="px-3 py-2 border-b border-stone-200 dark:border-white/[0.08]">
                    <div className="font-bold text-sm truncate">{user.firstName} {user.lastName}</div>
                    <div className="text-stone-500 dark:text-[#98968F] truncate">{user.email}</div>
                  </div>
                  <div className="py-1 space-y-0.5">
                    <Link href="/pa/settings/verification" className="block px-3 py-2 rounded-xl hover:bg-stone-200/60 dark:hover:bg-white/[0.06]">
                      Verification ({user.kycStatus})
                    </Link>
                    <Link href="/pa/settings/security" className="block px-3 py-2 rounded-xl hover:bg-stone-200/60 dark:hover:bg-white/[0.06]">
                      Security &amp; 2FA
                    </Link>
                    {user.role === 'ADMIN' && (
                      <Link href="/admin" className="block px-3 py-2 rounded-xl text-[#9A8050] dark:text-[#C2A773] hover:bg-[#9A8050]/12 font-semibold">
                        Admin Console
                      </Link>
                    )}
                  </div>
                  <div className="pt-1 border-t border-stone-200 dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-[#B8545C] dark:text-[#D98289] hover:bg-[#C9626A]/10 font-semibold"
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
        <main className="flex-1 min-w-0 overflow-x-hidden pb-24 lg:pb-10 px-3.5 sm:px-6 lg:px-7 py-5">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar matching Goltree */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FAF9F7]/95 dark:bg-[#0C0C0E]/95 backdrop-blur-md border-t border-stone-300/70 dark:border-white/[0.08] px-1 pt-1 pb-[env(safe-area-inset-bottom,0px)] grid grid-cols-5">
        {[
          { label: 'Accounts', href: '/pa/trading/accounts', icon: Wallet },
          { label: 'Trade', href: '/webtrading', icon: LineChart },
          { label: 'Markets', href: '/pa/insights/signals', icon: Activity },
          { label: 'Performance', href: '/pa/trading/performance', icon: BarChart2 },
          { label: 'Profile', href: '/pa/settings/verification', icon: User },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = isLinkActive(tab.href);
          return (
            <Link
              key={tab.label}
              href={tab.href}
              className={`min-h-[44px] flex flex-col items-center justify-center py-1 text-[10px] font-semibold transition-colors ${
                active ? 'text-[#9A8050] dark:text-[#C2A773]' : 'text-stone-500 dark:text-[#98968F]'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="truncate max-w-full px-0.5">{tab.label}</span>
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
