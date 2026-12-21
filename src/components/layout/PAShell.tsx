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
  CheckCheck,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Coins,
  Crown,
  Gift,
  Globe,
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
  Radio,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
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
import { getAppUrls } from '@/lib/urls';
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

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/60';

function formatRelativeTime(iso?: string | null): string {
  if (!iso) return '';
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function SmartLink({
  href,
  className,
  onClick,
  title,
  children,
}: {
  href: string;
  className?: string;
  onClick?: () => void;
  title?: string;
  children: React.ReactNode;
}) {
  if (/^https?:\/\//i.test(href)) {
    return (
      <a href={href} className={className} onClick={onClick} title={title}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} onClick={onClick} title={title}>
      {children}
    </Link>
  );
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
          <span className="text-stone-900 dark:text-[#F2F1EE]">Gol</span>
          <span className="text-[#C2A773]">tree</span>
        </span>
      )}
    </span>
  );
}

export function PAShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();

  const [urls, setUrls] = useState(() => getAppUrls(''));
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
  const [popover, setPopover] = useState<null | 'balance' | 'notifications' | 'profile'>(null);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    trading: true,
    payment: false,
    analytics: false,
    benefits: false,
    account: true,
  });

  const headerRef = useRef<HTMLDivElement>(null);
  const mobileSheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setUrls(getAppUrls());
  }, []);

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
      const target = e.target as Node;
      const inHeader = headerRef.current?.contains(target) ?? false;
      const inMobileSheet = mobileSheetRef.current?.contains(target) ?? false;
      if (!inHeader && !inMobileSheet) {
        setPopover(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPopover(null);
        setPlatformModalOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.readAt).length;
  const totalBalanceCents = walletCents + accountsEquityCents;
  const landingBase = urls.isMultiSubdomain ? 'https://goltree.com' : '';
  const downloadUrl = `${landingBase}/download`;
  const statusUrl = `${landingBase}/status`;

  const openAccessibilityPanel = () => {
    setMobileMenuOpen(false);
    setPopover(null);
    window.dispatchEvent(new CustomEvent('goltree:open-a11y'));
  };

  const resolveNotificationLink = (rawLink: string): string => {
    if (/^https?:\/\//i.test(rawLink)) return rawLink;
    if (rawLink.startsWith('/webtrading')) {
      const qIdx = rawLink.indexOf('?');
      return qIdx >= 0 ? `${urls.terminal}${rawLink.slice(qIdx)}` : urls.terminal;
    }
    if (rawLink.startsWith('/admin')) {
      const suffix = rawLink.slice('/admin'.length);
      return `${urls.admin}${suffix}`;
    }
    return rawLink;
  };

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
    const adminUrl = getAppUrls().admin;
    try {
      await apiFetch('/api/admin/full-control', {
        method: 'POST',
        body: JSON.stringify({ action: 'STOP_IMPERSONATE' }),
      });
      window.location.href = adminUrl;
    } catch {
      setStoppingImpersonation(false);
      window.location.href = adminUrl;
    }
  };

  const handleSignOut = async () => {
    setPopover(null);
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

  /* ---------- Popover / Mobile Sheet Inner Panels ---------- */

  const renderBalancePanel = () => (
    <div className="p-4">
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-stone-200/80 dark:border-white/[0.07]">
        <div>
          <div className="text-[11px] font-medium text-stone-500 dark:text-[#98968F]">Total Real Balance</div>
          <div className="text-xl font-bold tabular-nums text-[#9A8050] dark:text-[#C2A773] mt-0.5">
            {formatUsdCents(totalBalanceCents, { hide: hideBalance })}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPopover(null)}
          aria-label="Close balance panel"
          className={`h-8 w-8 rounded-full bg-stone-200/75 dark:bg-white/[0.07] border border-stone-300/60 dark:border-white/[0.08] flex items-center justify-center text-stone-500 dark:text-[#B5B2AA] hover:text-stone-900 dark:hover:text-white transition-colors shrink-0 ${FOCUS_RING}`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1.5 my-3.5">
        <Link
          href="/pa/payments/deposit"
          onClick={() => setPopover(null)}
          className={`text-center py-2 min-h-[38px] flex items-center justify-center rounded-xl goltree-gold-btn text-xs font-semibold ${FOCUS_RING}`}
        >
          Deposit
        </Link>
        <Link
          href="/pa/payments/withdrawal"
          onClick={() => setPopover(null)}
          className={`text-center py-2 min-h-[38px] flex items-center justify-center rounded-xl bg-stone-200/80 dark:bg-[#1C1C22] hover:bg-stone-300/75 dark:hover:bg-[#24242D] border border-stone-300/70 dark:border-white/[0.08] text-xs font-semibold text-stone-900 dark:text-[#F1F0EC] transition-colors ${FOCUS_RING}`}
        >
          Withdraw
        </Link>
        <Link
          href="/pa/payments/transfer"
          onClick={() => setPopover(null)}
          className={`text-center py-2 min-h-[38px] flex items-center justify-center rounded-xl bg-stone-200/80 dark:bg-[#1C1C22] hover:bg-stone-300/75 dark:hover:bg-[#24242D] border border-stone-300/70 dark:border-white/[0.08] text-xs font-semibold text-stone-900 dark:text-[#F1F0EC] transition-colors ${FOCUS_RING}`}
        >
          Transfer
        </Link>
      </div>

      <div className="flex items-center justify-between py-2.5 border-y border-stone-200/80 dark:border-white/[0.07]">
        <span className="text-xs font-medium text-stone-600 dark:text-[#98968F]">Hide balance</span>
        <Switch checked={hideBalance} onChange={setHideBalance} />
      </div>

      <div className="mt-2.5 space-y-1.5 text-xs">
        <div className="flex justify-between items-center py-1">
          <span className="text-stone-500 dark:text-[#98968F]">Main Wallet</span>
          <span className="font-semibold tabular-nums text-stone-900 dark:text-[#F1F0EC]">
            {formatUsdCents(walletCents, { hide: hideBalance })}
          </span>
        </div>
        <div className="flex justify-between items-center py-1">
          <span className="text-stone-500 dark:text-[#98968F]">Real Trading Accounts</span>
          <span className="font-semibold tabular-nums text-stone-900 dark:text-[#F1F0EC]">
            {formatUsdCents(accountsEquityCents, { hide: hideBalance })}
          </span>
        </div>
      </div>
    </div>
  );

  const renderNotificationsPanel = () => (
    <div className="p-4">
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-stone-200/80 dark:border-white/[0.07]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-bold tracking-tight text-stone-900 dark:text-[#F1F0EC]">
            Notifications
          </span>
          {unreadCount > 0 && (
            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-[#9A8050]/16 border border-[#9A8050]/30 text-[#856D41] dark:text-[#C2A773] text-[10px] font-bold tabular-nums">
              {unreadCount} new
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              disabled={unreadCount === 0}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${FOCUS_RING} ${
                unreadCount > 0
                  ? 'text-[#9A8050] dark:text-[#C2A773] hover:bg-[#9A8050]/12'
                  : 'text-stone-400 dark:text-stone-600 cursor-default'
              }`}
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark all read</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setPopover(null)}
            aria-label="Close notifications"
            className={`h-8 w-8 rounded-full bg-stone-200/75 dark:bg-white/[0.07] border border-stone-300/60 dark:border-white/[0.08] flex items-center justify-center text-stone-500 dark:text-[#B5B2AA] hover:text-stone-900 dark:hover:text-white transition-colors ${FOCUS_RING}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="space-y-2 max-h-[52dvh] sm:max-h-72 overflow-y-auto pr-0.5">
        {notifications.length === 0 ? (
          <div className="py-8 px-4 flex flex-col items-center justify-center text-center">
            <span className="h-11 w-11 rounded-2xl bg-stone-200/75 dark:bg-white/[0.06] border border-stone-300/70 dark:border-white/[0.08] flex items-center justify-center text-stone-400 dark:text-[#98968F] mb-3">
              <Bell className="w-5 h-5" />
            </span>
            <p className="text-xs font-semibold text-stone-800 dark:text-[#ECEAE4]">
              You&apos;re all caught up
            </p>
            <p className="text-[11px] text-stone-500 dark:text-[#98968F] mt-1 max-w-[220px]">
              Trade alerts, deposits, and account updates will appear here.
            </p>
          </div>
        ) : (
          notifications.map((n) => {
            const relTime = formatRelativeTime(n.createdAt);
            const unread = !n.readAt;
            const itemClasses = `block w-full text-left p-3 rounded-xl text-xs border transition-all ${
              unread
                ? 'bg-[#9A8050]/10 dark:bg-[#9A8050]/14 border-[#9A8050]/30'
                : 'bg-stone-100/80 dark:bg-[#191920] border-stone-200/80 dark:border-white/[0.06]'
            } ${n.link ? 'hover:border-[#C2A773]/60 hover:bg-[#9A8050]/14 cursor-pointer' : ''}`;

            const inner = (
              <div className="flex items-start gap-2.5">
                <span
                  className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                    unread ? 'bg-[#9A8050] dark:bg-[#C2A773]' : 'bg-stone-300 dark:bg-white/15'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-stone-900 dark:text-[#F1F0EC] leading-snug">
                      {n.title}
                    </div>
                    {n.link && (
                      <ChevronRight className="w-3.5 h-3.5 text-stone-400 dark:text-[#98968F] shrink-0 mt-0.5" />
                    )}
                  </div>
                  <div className="text-stone-600 dark:text-[#98968F] mt-0.5 leading-relaxed">
                    {n.body}
                  </div>
                  {relTime && (
                    <div className="mt-1.5 flex items-center gap-1 text-[10.5px] text-stone-400 dark:text-[#7B7973]">
                      <Clock className="w-3 h-3 shrink-0" />
                      <span>{relTime}</span>
                    </div>
                  )}
                </div>
              </div>
            );

            if (n.link) {
              return (
                <SmartLink
                  key={n.id}
                  href={resolveNotificationLink(n.link)}
                  onClick={() => setPopover(null)}
                  className={`${itemClasses} ${FOCUS_RING}`}
                >
                  {inner}
                </SmartLink>
              );
            }

            return (
              <div key={n.id} className={itemClasses}>
                {inner}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  const renderProfilePanel = () => {
    if (!user) return null;
    const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase();
    return (
      <div className="p-3 text-xs">
        <div className="flex items-center justify-between gap-2.5 px-2 pb-3 border-b border-stone-200/80 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-9 w-9 rounded-full bg-[#9A8050]/18 border border-[#9A8050]/45 text-[#9A8050] dark:text-[#C2A773] text-xs font-bold flex items-center justify-center shrink-0">
              {initials || <User className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <div className="font-bold text-sm text-stone-900 dark:text-[#F1F0EC] truncate">
                {user.firstName} {user.lastName}
              </div>
              <div className="text-[11px] text-stone-500 dark:text-[#98968F] truncate">{user.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPopover(null)}
            aria-label="Close profile menu"
            className={`h-8 w-8 rounded-full bg-stone-200/75 dark:bg-white/[0.07] border border-stone-300/60 dark:border-white/[0.08] flex items-center justify-center text-stone-500 dark:text-[#B5B2AA] hover:text-stone-900 dark:hover:text-white transition-colors shrink-0 ${FOCUS_RING}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-1.5 space-y-0.5">
          <Link
            href="/pa/settings/verification"
            onClick={() => setPopover(null)}
            className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-stone-800 dark:text-[#ECEAE4] hover:bg-stone-200/65 dark:hover:bg-white/[0.06] transition-colors ${FOCUS_RING}`}
          >
            <span className="flex items-center gap-2">
              <UserCheck className="w-3.5 h-3.5 text-stone-500 dark:text-[#98968F]" />
              <span>Verification</span>
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-stone-200/80 dark:bg-white/[0.08] text-stone-600 dark:text-[#C4C1B8]">
              {user.kycStatus}
            </span>
          </Link>
          <Link
            href="/pa/settings/security"
            onClick={() => setPopover(null)}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-stone-800 dark:text-[#ECEAE4] hover:bg-stone-200/65 dark:hover:bg-white/[0.06] transition-colors ${FOCUS_RING}`}
          >
            <KeyRound className="w-3.5 h-3.5 text-stone-500 dark:text-[#98968F]" />
            <span>Security &amp; 2FA</span>
          </Link>
          <button
            type="button"
            onClick={openAccessibilityPanel}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-stone-800 dark:text-[#ECEAE4] hover:bg-stone-200/65 dark:hover:bg-white/[0.06] transition-colors text-left ${FOCUS_RING}`}
          >
            <Globe className="w-3.5 h-3.5 text-stone-500 dark:text-[#98968F]" />
            <span>Accessibility &amp; Language</span>
          </button>
          <SmartLink
            href={downloadUrl}
            onClick={() => setPopover(null)}
            className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-stone-800 dark:text-[#ECEAE4] hover:bg-stone-200/65 dark:hover:bg-white/[0.06] transition-colors ${FOCUS_RING}`}
          >
            <span className="flex items-center gap-2">
              <Smartphone className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
              <span>Mobile App (iOS &amp; Android)</span>
            </span>
            <ArrowRight className="w-3 h-3 text-stone-400 dark:text-[#98968F]" />
          </SmartLink>
          <SmartLink
            href={statusUrl}
            onClick={() => setPopover(null)}
            className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-stone-800 dark:text-[#ECEAE4] hover:bg-stone-200/65 dark:hover:bg-white/[0.06] transition-colors ${FOCUS_RING}`}
          >
            <span className="flex items-center gap-2">
              <Radio className="w-3.5 h-3.5 text-[#067663] dark:text-[#089981]" />
              <span>System Status</span>
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#089981] shrink-0" aria-hidden="true" />
          </SmartLink>
          <div className="px-3 py-2">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-medium text-stone-500 dark:text-[#98968F]">Theme</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-[#7B7973]">
                {resolvedTheme}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-stone-200/75 dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.075]">
              {(
                [
                  { id: 'light', label: 'Light' },
                  { id: 'dark', label: 'Dark' },
                  { id: 'system', label: 'Auto' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTheme(opt.id)}
                  className={`py-1 rounded-lg text-[11px] font-semibold transition-colors ${FOCUS_RING} ${
                    theme === opt.id
                      ? 'bg-[#FAF9F7] dark:bg-[#1C1C22] text-stone-900 dark:text-[#F2F1EE] shadow-sm'
                      : 'text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F2F1EE]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          {user.role === 'ADMIN' && (
            <SmartLink
              href={urls.admin}
              onClick={() => setPopover(null)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-[#9A8050] dark:text-[#C2A773] hover:bg-[#9A8050]/12 font-semibold transition-colors ${FOCUS_RING}`}
            >
              <span className="flex items-center gap-2">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Admin Console</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 opacity-75" />
            </SmartLink>
          )}
        </div>

        <div className="pt-1.5 border-t border-stone-200/80 dark:border-white/[0.075]">
          <button
            type="button"
            onClick={handleSignOut}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-[#C82836] dark:text-[#F23645] hover:bg-[#F23645]/10 font-semibold transition-colors ${FOCUS_RING}`}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    );
  };

  /* ---------- Sidebar Renderer ---------- */

  const renderSidebarContent = (isMobile = false) => {
    const compact = collapsed && !isMobile;
    return (
      <div className="flex flex-col h-full bg-[#FAF9F7] dark:bg-[#101014] text-[13px]">
        {/* Brand Header */}
        <div
          className={`h-14 flex items-center border-b border-stone-200/80 dark:border-white/[0.065] ${
            compact ? 'justify-center px-2' : 'px-4 justify-between'
          }`}
        >
          <Link href="/pa/trading/accounts" className={`flex items-center rounded-lg ${FOCUS_RING}`}>
            <GoltreeLogo compact={compact} />
          </Link>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className={`h-8 w-8 rounded-full bg-stone-200/75 dark:bg-white/[0.07] border border-stone-300/60 dark:border-white/[0.08] flex items-center justify-center text-stone-600 dark:text-[#B5B2AA] hover:text-stone-900 dark:hover:text-white transition-colors ${FOCUS_RING}`}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1 no-scrollbar">
          {/* Trading Group */}
          <div>
            <button
              type="button"
              onClick={() => toggleGroup('trading')}
              title={compact ? 'Trading' : undefined}
              className={`w-full flex items-center ${
                compact ? 'justify-center px-2' : 'justify-between px-3'
              } py-2 rounded-xl font-medium transition-colors ${FOCUS_RING} ${
                openGroups.trading
                  ? 'text-[#9A8050] dark:text-[#C2A773] bg-[#9A8050]/[0.08]'
                  : 'text-stone-600 dark:text-[#C4C1B8] hover:bg-stone-200/60 dark:hover:bg-white/[0.05]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Activity className="w-4 h-4 shrink-0" />
                {!compact && <span>Trading</span>}
              </span>
              {!compact &&
                (openGroups.trading ? (
                  <ChevronUp className="w-3.5 h-3.5 opacity-60" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                ))}
            </button>
            {openGroups.trading && !compact && (
              <div className="mt-1 ml-3 pl-3 border-l border-stone-200/90 dark:border-white/[0.07] space-y-0.5">
                {[
                  { label: 'My Accounts', href: '/pa/trading/accounts' },
                  { label: 'Performance', href: '/pa/trading/performance' },
                  { label: 'History', href: '/pa/trading/orders-history' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`block px-3 py-1.5 rounded-lg transition-colors ${FOCUS_RING} ${
                      isLinkActive(item.href)
                        ? 'bg-stone-200/75 dark:bg-[#1B1B22] text-stone-950 dark:text-[#F1F0EC] font-semibold'
                        : 'text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setPlatformModalOpen(true);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-stone-500 dark:text-[#98968F] hover:text-[#9A8050] dark:hover:text-[#C2A773] transition-colors ${FOCUS_RING}`}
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
              title={compact ? 'Payment & wallet' : undefined}
              className={`w-full flex items-center ${
                compact ? 'justify-center px-2' : 'justify-between px-3'
              } py-2 rounded-xl text-stone-600 dark:text-[#C4C1B8] hover:bg-stone-200/60 dark:hover:bg-white/[0.05] font-medium transition-colors ${FOCUS_RING}`}
            >
              <span className="flex items-center gap-2.5">
                <Wallet className="w-4 h-4 shrink-0" />
                {!compact && <span>Payment &amp; wallet</span>}
              </span>
              {!compact &&
                (openGroups.payment ? (
                  <ChevronUp className="w-3.5 h-3.5 opacity-60" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                ))}
            </button>
            {openGroups.payment && !compact && (
              <div className="mt-1 ml-3 pl-3 border-l border-stone-200/90 dark:border-white/[0.07] space-y-0.5">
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
                    className={`block px-3 py-1.5 rounded-lg transition-colors ${FOCUS_RING} ${
                      isLinkActive(item.href)
                        ? 'bg-stone-200/75 dark:bg-[#1B1B22] text-stone-950 dark:text-[#F1F0EC] font-semibold'
                        : 'text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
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
              title={compact ? 'Analytics' : undefined}
              className={`w-full flex items-center ${
                compact ? 'justify-center px-2' : 'justify-between px-3'
              } py-2 rounded-xl text-stone-600 dark:text-[#C4C1B8] hover:bg-stone-200/60 dark:hover:bg-white/[0.05] font-medium transition-colors ${FOCUS_RING}`}
            >
              <span className="flex items-center gap-2.5">
                <BarChart2 className="w-4 h-4 shrink-0" />
                {!compact && <span>Analytics</span>}
              </span>
              {!compact &&
                (openGroups.analytics ? (
                  <ChevronUp className="w-3.5 h-3.5 opacity-60" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                ))}
            </button>
            {openGroups.analytics && !compact && (
              <div className="mt-1 ml-3 pl-3 border-l border-stone-200/90 dark:border-white/[0.07] space-y-0.5">
                {[
                  { label: 'Market scanner', href: '/pa/insights/signals' },
                  { label: 'Market news', href: '/pa/insights/news' },
                  { label: 'Economic calendar', href: '/pa/insights/calendar' },
                  { label: 'Calculator', href: '/pa/tools/calculator' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`block px-3 py-1.5 rounded-lg transition-colors ${FOCUS_RING} ${
                      isLinkActive(item.href)
                        ? 'bg-stone-200/75 dark:bg-[#1B1B22] text-stone-950 dark:text-[#F1F0EC] font-semibold'
                        : 'text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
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
              title={compact ? 'Trading Benefits' : undefined}
              className={`w-full flex items-center ${
                compact ? 'justify-center px-2' : 'justify-between px-3'
              } py-2 rounded-xl text-stone-600 dark:text-[#C4C1B8] hover:bg-stone-200/60 dark:hover:bg-white/[0.05] font-medium transition-colors ${FOCUS_RING}`}
            >
              <span className="flex items-center gap-2.5">
                <Crown className="w-4 h-4 shrink-0" />
                {!compact && <span>Trading Benefits</span>}
              </span>
              {!compact &&
                (openGroups.benefits ? (
                  <ChevronUp className="w-3.5 h-3.5 opacity-60" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                ))}
            </button>
            {openGroups.benefits && !compact && (
              <div className="mt-1 ml-3 pl-3 border-l border-stone-200/90 dark:border-white/[0.07] space-y-0.5">
                {[
                  { label: 'Trading conditions', href: '/pa/benefits/conditions' },
                  { label: 'Spread savings', href: '/pa/benefits/savings' },
                  { label: 'Free VPS', href: '/pa/benefits/vps' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`block px-3 py-1.5 rounded-lg transition-colors ${FOCUS_RING} ${
                      isLinkActive(item.href)
                        ? 'bg-stone-200/75 dark:bg-[#1B1B22] text-stone-950 dark:text-[#F1F0EC] font-semibold'
                        : 'text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Standalone items */}
          <Link
            href="/pa/partnership"
            title={compact ? 'Refer & Earn' : undefined}
            className={`flex items-center ${
              compact ? 'justify-center px-2' : 'gap-2.5 px-3'
            } py-2 rounded-xl font-medium transition-colors ${FOCUS_RING} ${
              isLinkActive('/pa/partnership')
                ? 'bg-stone-200/75 dark:bg-[#1B1B22] text-stone-950 dark:text-[#F1F0EC] font-semibold'
                : 'text-stone-600 dark:text-[#C4C1B8] hover:bg-stone-200/60 dark:hover:bg-white/[0.05]'
            }`}
          >
            <Gift className="w-4 h-4 shrink-0" />
            {!compact && <span>Refer &amp; Earn</span>}
          </Link>

          <Link
            href="/pa/support"
            title={compact ? 'Support Center' : undefined}
            className={`flex items-center ${
              compact ? 'justify-center px-2' : 'gap-2.5 px-3'
            } py-2 rounded-xl font-medium transition-colors ${FOCUS_RING} ${
              isLinkActive('/pa/support')
                ? 'bg-stone-200/75 dark:bg-[#1B1B22] text-stone-950 dark:text-[#F1F0EC] font-semibold'
                : 'text-stone-600 dark:text-[#C4C1B8] hover:bg-stone-200/60 dark:hover:bg-white/[0.05]'
            }`}
          >
            <HelpCircle className="w-4 h-4 shrink-0" />
            {!compact && <span>Support Center</span>}
          </Link>

          <Link
            href="/pa/partnership"
            title={compact ? 'Partner Hub' : undefined}
            className={`flex items-center ${
              compact ? 'justify-center px-2' : 'gap-2.5 px-3'
            } py-2 rounded-xl font-medium text-stone-600 dark:text-[#C4C1B8] hover:bg-stone-200/60 dark:hover:bg-white/[0.05] transition-colors ${FOCUS_RING}`}
          >
            <Handshake className="w-4 h-4 shrink-0" />
            {!compact && <span>Partner Hub</span>}
          </Link>

          {/* My account group */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => toggleGroup('account')}
              title={compact ? 'My account' : undefined}
              className={`w-full flex items-center ${
                compact ? 'justify-center px-2' : 'justify-between px-3'
              } py-2 rounded-xl text-stone-700 dark:text-[#ECEAE4] hover:bg-stone-200/60 dark:hover:bg-white/[0.05] font-medium transition-colors ${FOCUS_RING}`}
            >
              <span className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                {!compact && <span>My account</span>}
              </span>
              {!compact &&
                (openGroups.account ? (
                  <ChevronUp className="w-3.5 h-3.5 opacity-60" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                ))}
            </button>

            {openGroups.account && !compact && (
              <div className="mt-1 space-y-0.5 pl-2">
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
                      className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[12.5px] transition-colors ${FOCUS_RING} ${
                        isLinkActive(item.href)
                          ? 'bg-stone-200/75 dark:bg-[#1B1B22] text-stone-950 dark:text-[#F1F0EC] font-semibold'
                          : 'text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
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
              <SmartLink
                href={urls.admin}
                title={compact ? 'Admin Console' : undefined}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-semibold goltree-gold-btn shadow-[0_1px_2px_rgba(0,0,0,0.16)] transition-all ${FOCUS_RING} ${
                  compact ? 'justify-center px-2' : ''
                }`}
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                {!compact && <span>Admin Console</span>}
              </SmartLink>
            </div>
          )}
        </div>

        {/* Bottom App, Status, Accessibility & Settings Footer */}
        <div className="p-2.5 border-t border-stone-200/80 dark:border-white/[0.075] space-y-1">
          <SmartLink
            href={downloadUrl}
            onClick={() => setMobileMenuOpen(false)}
            title="Mobile App (iOS & Android)"
            className={`flex items-center ${
              compact ? 'justify-center px-2' : 'justify-between px-3'
            } py-2 rounded-xl text-stone-700 dark:text-[#ECEAE4] hover:text-stone-950 dark:hover:text-[#F2F1EE] bg-[#9A8050]/[0.08] hover:bg-[#9A8050]/[0.14] border border-[#C2A773]/25 text-xs font-semibold transition-colors ${FOCUS_RING}`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Smartphone className="w-4 h-4 shrink-0 text-[#9A8050] dark:text-[#C2A773]" />
              {!compact && <span className="truncate">Mobile App (iOS &amp; Android)</span>}
            </span>
          </SmartLink>
          <SmartLink
            href={statusUrl}
            onClick={() => setMobileMenuOpen(false)}
            title="System Status"
            className={`flex items-center ${
              compact ? 'justify-center px-2' : 'justify-between px-3'
            } py-2 rounded-xl text-stone-600 dark:text-[#B5B2AA] hover:text-stone-900 dark:hover:text-[#F2F1EE] hover:bg-stone-200/65 dark:hover:bg-white/[0.06] text-xs font-medium transition-colors ${FOCUS_RING}`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Radio className="w-4 h-4 shrink-0 text-[#067663] dark:text-[#089981]" />
              {!compact && <span className="truncate">System Status</span>}
            </span>
            {!compact && (
              <span className="h-1.5 w-1.5 rounded-full bg-[#089981] shrink-0" aria-hidden="true" />
            )}
          </SmartLink>
          <button
            type="button"
            onClick={openAccessibilityPanel}
            title="Accessibility & Language (Alt + A)"
            className={`w-full flex items-center ${
              compact ? 'justify-center px-2' : 'gap-2.5 px-3'
            } py-2 rounded-xl text-stone-600 dark:text-[#B5B2AA] hover:text-stone-900 dark:hover:text-[#F2F1EE] hover:bg-stone-200/65 dark:hover:bg-white/[0.06] text-xs font-medium transition-colors ${FOCUS_RING}`}
          >
            <Globe className="w-4 h-4 shrink-0 text-[#9A8050] dark:text-[#C2A773]" />
            {!compact && <span className="truncate">Accessibility &amp; Language</span>}
          </button>
          <Link
            href="/pa/settings/security"
            title={compact ? 'Settings' : undefined}
            className={`flex items-center ${
              compact ? 'justify-center px-2' : 'gap-2.5 px-3'
            } py-2 rounded-xl text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F2F1EE] hover:bg-stone-200/65 dark:hover:bg-white/[0.06] text-xs font-medium transition-colors ${FOCUS_RING}`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            {!compact && <span>Settings</span>}
          </Link>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F2F1EE] dark:bg-[#0C0C0E] text-stone-900 dark:text-[#F1F0EC]">
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-stone-300/70 dark:border-white/[0.075] sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[232px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-[3px]"
          />
          <div className="relative z-10 w-[264px] max-w-[85vw] h-full border-r border-stone-300/75 dark:border-white/[0.08] shadow-2xl">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Mobile (< sm) Tap-to-Close Backdrop & Full-Width Sheet for Active Header Popover */}
      {popover && (popover !== 'profile' || Boolean(user)) && (
        <>
          <div
            onClick={() => setPopover(null)}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px] z-40 sm:hidden"
            aria-hidden="true"
          />
          <div
            ref={mobileSheetRef}
            role="dialog"
            aria-modal="true"
            className="sm:hidden fixed inset-x-3 top-16 z-50 max-h-[76dvh] overflow-y-auto rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.1] shadow-2xl"
          >
            {popover === 'balance' && renderBalancePanel()}
            {popover === 'notifications' && renderNotificationsPanel()}
            {popover === 'profile' && renderProfilePanel()}
          </div>
        </>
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
              className={`px-3 py-1.5 rounded-lg bg-[#141418] text-[#FAF9F7] hover:bg-[#1E1E24] text-xs font-bold transition-colors shrink-0 disabled:opacity-50 ${FOCUS_RING}`}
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
          className="sticky top-0 z-30 h-14 bg-[#FAF9F7]/92 dark:bg-[#0C0C0E]/92 backdrop-blur-md border-b border-stone-300/70 dark:border-white/[0.075] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className={`lg:hidden h-9 w-9 rounded-xl bg-stone-200/75 dark:bg-[#151519] border border-stone-300/65 dark:border-white/[0.08] flex items-center justify-center text-stone-700 dark:text-[#D5D2CA] hover:border-[#C2A773]/60 transition-colors shrink-0 ${FOCUS_RING}`}
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className={`hidden lg:flex h-9 w-9 rounded-xl hover:bg-stone-200/70 dark:hover:bg-white/[0.06] items-center justify-center text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC] transition-colors ${FOCUS_RING}`}
              aria-label="Toggle sidebar"
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
            <Link href="/pa/trading/accounts" className={`lg:hidden shrink-0 rounded-lg ${FOCUS_RING}`}>
              <GoltreeLogo />
            </Link>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 relative shrink-0">
            <span className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-full bg-stone-200/70 dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.075] text-xs font-semibold text-stone-700 dark:text-[#D5D2CA]">
              $ USD
            </span>

            <Link
              href="/pa/payments/funding-wallet"
              className={`hidden sm:flex h-9 w-9 rounded-full bg-stone-200/70 dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.075] items-center justify-center text-stone-700 dark:text-[#D5D2CA] hover:border-[#C2A773]/60 transition-colors ${FOCUS_RING}`}
              title="Main wallet"
            >
              <Wallet className="w-4 h-4" />
            </Link>

            {/* Balance Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setPopover((p) => (p === 'balance' ? null : 'balance'))}
                aria-expanded={popover === 'balance'}
                className={`px-2.5 sm:px-3.5 py-1.5 min-h-[36px] rounded-full bg-stone-200/75 dark:bg-[#141418] border transition-colors text-xs sm:text-sm font-bold tabular-nums text-stone-900 dark:text-[#F1F0EC] ${FOCUS_RING} ${
                  popover === 'balance'
                    ? 'border-[#C2A773]/80'
                    : 'border-stone-300/75 dark:border-white/[0.085] hover:border-[#C2A773]/60'
                }`}
              >
                {formatUsdCents(totalBalanceCents, { hide: hideBalance })}
              </button>

              {popover === 'balance' && (
                <div className="hidden sm:block absolute right-0 mt-2.5 w-72 bg-[#FAF9F7] dark:bg-[#141418] rounded-2xl border border-stone-300/80 dark:border-white/[0.1] shadow-[0_20px_50px_-14px_rgba(0,0,0,0.45)] z-50">
                  {renderBalancePanel()}
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setPopover((p) => (p === 'notifications' ? null : 'notifications'))}
                aria-label="Notifications"
                aria-expanded={popover === 'notifications'}
                className={`relative h-9 w-9 rounded-full bg-stone-200/75 dark:bg-[#141418] border flex items-center justify-center text-stone-700 dark:text-[#D5D2CA] transition-colors ${FOCUS_RING} ${
                  popover === 'notifications'
                    ? 'border-[#C2A773]/80'
                    : 'border-stone-300/75 dark:border-white/[0.08] hover:border-[#C2A773]/60'
                }`}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-[#9A8050] text-[#FAF9F6] text-[9px] font-bold flex items-center justify-center shadow-sm">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {popover === 'notifications' && (
                <div className="hidden sm:block absolute right-0 mt-2.5 w-[22rem] bg-[#FAF9F7] dark:bg-[#141418] rounded-2xl border border-stone-300/80 dark:border-white/[0.1] shadow-[0_20px_50px_-14px_rgba(0,0,0,0.45)] z-50">
                  {renderNotificationsPanel()}
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`h-9 w-9 rounded-full bg-stone-200/75 dark:bg-[#141418] border border-stone-300/75 dark:border-white/[0.08] flex items-center justify-center text-stone-700 dark:text-[#D5D2CA] hover:border-[#C2A773]/60 transition-colors ${FOCUS_RING}`}
              aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Profile Avatar */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setPopover((p) => (p === 'profile' ? null : 'profile'))}
                aria-label="Profile menu"
                aria-expanded={popover === 'profile'}
                className={`h-9 w-9 rounded-full bg-[#9A8050]/18 border-2 border-[#9A8050] text-[#9A8050] dark:text-[#C2A773] text-xs font-bold flex items-center justify-center hover:bg-[#9A8050]/25 transition-colors ${FOCUS_RING}`}
              >
                {user
                  ? `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || <User className="w-4 h-4" />
                  : <User className="w-4 h-4" />}
              </button>

              {popover === 'profile' && user && (
                <div className="hidden sm:block absolute right-0 mt-2.5 w-64 bg-[#FAF9F7] dark:bg-[#141418] rounded-2xl border border-stone-300/80 dark:border-white/[0.1] shadow-[0_20px_50px_-14px_rgba(0,0,0,0.45)] z-50">
                  {renderProfilePanel()}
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

      {/* Mobile Bottom Tab Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FAF9F7]/95 dark:bg-[#0C0C0E]/95 backdrop-blur-md border-t border-stone-300/75 dark:border-white/[0.08] px-1 pt-1 pb-[env(safe-area-inset-bottom,0px)] grid grid-cols-5">
        {[
          { label: 'Accounts', href: '/pa/trading/accounts', icon: Wallet },
          { label: 'Trade', href: urls.terminal, icon: LineChart },
          { label: 'Markets', href: '/pa/insights/signals', icon: Activity },
          { label: 'Performance', href: '/pa/trading/performance', icon: BarChart2 },
          { label: 'Profile', href: '/pa/settings/verification', icon: User },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = isLinkActive(tab.href);
          return (
            <SmartLink
              key={tab.label}
              href={tab.href}
              className={`min-h-[46px] flex flex-col items-center justify-center py-1 text-[10px] font-semibold transition-colors rounded-lg ${FOCUS_RING} ${
                active ? 'text-[#9A8050] dark:text-[#C2A773]' : 'text-stone-500 dark:text-[#98968F]'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="truncate max-w-full px-0.5">{tab.label}</span>
            </SmartLink>
          );
        })}
      </nav>

      {/* Goltree "Choose your platform" Modal */}
      {platformModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setPlatformModalOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-[3px]"
          />
          <div className="relative z-10 w-full max-w-md bg-[#FAF9F7] dark:bg-[#141418] text-stone-900 dark:text-[#F1F0EC] rounded-2xl border border-stone-300/80 dark:border-white/[0.1] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.65)] p-5">
            <div className="flex items-center justify-between pb-4 border-b border-stone-200/85 dark:border-white/[0.08]">
              <h3 className="text-base font-bold tracking-tight">Choose your platform</h3>
              <button
                type="button"
                onClick={() => setPlatformModalOpen(false)}
                aria-label="Close platform selector"
                className={`h-8 w-8 rounded-full bg-stone-200/75 dark:bg-white/[0.07] border border-stone-300/60 dark:border-white/[0.08] flex items-center justify-center text-stone-500 dark:text-[#B5B2AA] hover:text-stone-900 dark:hover:text-white transition-colors ${FOCUS_RING}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="py-4 space-y-3">
              <SmartLink
                href={urls.terminal}
                onClick={() => setPlatformModalOpen(false)}
                className={`flex items-center justify-between gap-3 p-4 rounded-xl bg-stone-100/90 dark:bg-[#18181F] border border-[#9A8050]/70 hover:border-[#C2A773] transition-colors ${FOCUS_RING}`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-[#9A8050] text-[#FAF9F6] text-[10px] font-bold tracking-wide">
                      LIVE
                    </span>
                    <span className="font-semibold text-sm">Goltree Web</span>
                  </div>
                  <p className="text-xs text-stone-500 dark:text-[#98968F] mt-1.5 leading-relaxed">
                    Our browser terminal: live charts, 40+ indicators and one-click trading.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773] shrink-0" />
              </SmartLink>

              <SmartLink
                href={downloadUrl}
                onClick={() => setPlatformModalOpen(false)}
                className={`flex items-center justify-between gap-3 p-4 rounded-xl bg-stone-100/60 dark:bg-[#16161C] border border-stone-300/70 dark:border-white/[0.075] hover:border-[#C2A773]/50 transition-colors ${FOCUS_RING}`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773]" />
                    <span className="font-semibold text-sm">Mobile App (iOS &amp; Android)</span>
                  </div>
                  <p className="text-xs text-stone-500 dark:text-[#98968F] mt-1.5">
                    Install Goltree on iOS or Android — same login, same account.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-stone-400 dark:text-[#98968F] shrink-0" />
              </SmartLink>

              <SmartLink
                href={urls.terminal}
                onClick={() => setPlatformModalOpen(false)}
                className={`w-full min-h-[44px] py-3 rounded-xl goltree-gold-btn shadow-[0_1px_2px_rgba(0,0,0,0.16)] flex items-center justify-center gap-2 text-sm font-semibold mt-2 ${FOCUS_RING}`}
              >
                <Sparkles className="w-4 h-4" />
                <span>Continue with Goltree Web</span>
                <ArrowRight className="w-4 h-4" />
              </SmartLink>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
