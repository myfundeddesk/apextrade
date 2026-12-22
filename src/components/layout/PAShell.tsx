'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BarChart2,
  Bell,
  Bitcoin,
  CandlestickChart,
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
import { GoltreeLoader } from '@/components/ui/GoltreeLoader';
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
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#947840]/50';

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
        alt=""
        aria-hidden="true"
        className="h-8 w-8 rounded-full object-contain shrink-0"
      />
      {!compact && (
        <span className="font-display text-[19px] font-bold tracking-tight leading-none">
          <span className="text-[#171614] dark:text-[#F4F2EC]">Gol</span>
          <span className="text-[#947840] dark:text-[#D8BE86]">tree</span>
        </span>
      )}
    </span>
  );
}

const ACTIVE_SUBLINK =
  'relative bg-[#947840]/10 dark:bg-[#C8AC70]/15 text-[#745B2B] dark:text-[#D8BE86] font-semibold before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[3px] before:rounded-r-full before:bg-[#947840] dark:before:bg-[#C8AC70]';
const INACTIVE_SUBLINK =
  'text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20]';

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
  const [liveUnreadCount, setLiveUnreadCount] = useState<number | null>(null);
  const [shellLoaded, setShellLoaded] = useState(false);
  const [pushPermission, setPushPermission] = useState<
    'default' | 'granted' | 'denied' | 'unsupported'
  >('default');
  const [isNativeContainer, setIsNativeContainer] = useState(false);
  const [nativePushEnabled, setNativePushEnabled] = useState(false);
  const [testingAlert, setTestingAlert] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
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
      const list = notifRes.notifications || [];
      setNotifications(list);
      setLiveUnreadCount(list.filter((n) => !n.readAt).length);
      setShellLoaded(true);
    } catch {
      setShellLoaded(true);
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
    if (typeof window === 'undefined') return;
    const nativeDetected = Boolean(
      window.GoltreeNative?.isNativeApp?.() ||
        window.GoltreeNative?.requestNotificationPermission ||
        window.webkit?.messageHandlers?.goltreeNative
    );
    setIsNativeContainer(nativeDetected);
    if (nativeDetected) {
      setPushPermission('default');
    } else if (typeof Notification !== 'undefined') {
      setPushPermission(Notification.permission);
    } else {
      setPushPermission('unsupported');
    }
  }, []);

  useEffect(() => {
    const onNotificationsUpdated = (evt: Event) => {
      const detail = (
        evt as CustomEvent<{
          notifications?: NotificationItem[];
          unreadCount?: number;
        }>
      ).detail;
      if (!detail) return;
      if (typeof detail.unreadCount === 'number') {
        setLiveUnreadCount(detail.unreadCount);
      }
      if (Array.isArray(detail.notifications) && detail.notifications.length > 0) {
        setNotifications((prev) => {
          const byId = new Map<string, NotificationItem>();
          for (const item of detail.notifications!) {
            byId.set(item.id, item);
          }
          for (const item of prev) {
            if (!byId.has(item.id)) {
              byId.set(item.id, item);
            }
          }
          return Array.from(byId.values()).sort(
            (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
          );
        });
        setShellLoaded(true);
      }
    };
    window.addEventListener('goltree:notifications-updated', onNotificationsUpdated);
    return () => {
      window.removeEventListener('goltree:notifications-updated', onNotificationsUpdated);
    };
  }, []);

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

  const unreadCount = liveUnreadCount ?? notifications.filter((n) => !n.readAt).length;
  const totalBalanceCents = walletCents + accountsEquityCents;
  const landingBase = urls.isMultiSubdomain ? 'https://goltree.com' : '';
  const terminalUrl = urls.isMultiSubdomain ? 'https://tv.goltree.com/' : '/webtrading';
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
      return qIdx >= 0 ? `${terminalUrl}${rawLink.slice(qIdx)}` : terminalUrl;
    }
    if (rawLink.startsWith('/admin')) {
      return '/pa/trading/accounts';
    }
    return rawLink;
  };

  const markAllRead = async () => {
    try {
      await apiFetch('/api/notifications', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
      setLiveUnreadCount(0);
    } catch {
      /* ignore */
    }
  };

  const requestPushPermission = async (): Promise<boolean> => {
    if (typeof window === 'undefined') return false;
    try {
      if (typeof window.GoltreeNative?.requestNotificationPermission === 'function') {
        window.GoltreeNative.requestNotificationPermission();
        setNativePushEnabled(true);
        setPushPermission('granted');
        return true;
      }
      if (window.webkit?.messageHandlers?.goltreeNative) {
        window.webkit.messageHandlers.goltreeNative.postMessage({
          action: 'requestNotificationPermission',
        });
        setNativePushEnabled(true);
        setPushPermission('granted');
        return true;
      }
      if (typeof Notification !== 'undefined' && typeof Notification.requestPermission === 'function') {
        const perm = await Notification.requestPermission();
        setPushPermission(perm);
        return perm === 'granted';
      }
    } catch {
      /* ignore permission request errors */
    }
    return false;
  };

  const handleEnablePush = async () => {
    setAlertFeedback(null);
    const granted = await requestPushPermission();
    if (granted) {
      setAlertFeedback({ kind: 'ok', text: 'Push alerts enabled on this device.' });
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
      setAlertFeedback({ kind: 'err', text: 'Notifications are blocked in browser settings.' });
    }
  };

  const handleTestLiveAlert = async () => {
    if (testingAlert) return;
    setTestingAlert(true);
    setAlertFeedback(null);
    try {
      await requestPushPermission();
      const res = await fetch('/api/notifications/test', {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        throw new Error('Could not send live test alert.');
      }
      const json = (await res.json().catch(() => null)) as {
        notification?: NotificationItem;
      } | null;
      if (json?.notification?.id) {
        const created = json.notification;
        setNotifications((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
        setLiveUnreadCount((prev) => (prev !== null ? prev + 1 : null));
      }
      window.dispatchEvent(new CustomEvent('goltree:notify-now'));
      setAlertFeedback({ kind: 'ok', text: 'Live test alert dispatched.' });
    } catch {
      setAlertFeedback({ kind: 'err', text: 'Could not dispatch test alert.' });
    } finally {
      setTestingAlert(false);
    }
  };

  const showEnablePush = isNativeContainer
    ? !nativePushEnabled
    : pushPermission !== 'granted' && pushPermission !== 'unsupported';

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
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E2DDD2] dark:border-white/[0.075]">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
            Total Real Balance
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#947840] dark:text-[#D8BE86] mt-0.5">
            {formatUsdCents(totalBalanceCents, { hide: hideBalance })}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPopover(null)}
          aria-label="Close balance panel"
          className={`h-8 w-8 rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] flex items-center justify-center text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-white transition-colors shrink-0 cursor-pointer ${FOCUS_RING}`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1.5 my-3.5">
        <Link
          href="/pa/payments/deposit"
          onClick={() => setPopover(null)}
          className={`text-center py-2 min-h-[38px] flex items-center justify-center rounded-xl goltree-gold-btn text-xs font-semibold transition-colors ${FOCUS_RING}`}
        >
          Deposit
        </Link>
        <Link
          href="/pa/payments/withdrawal"
          onClick={() => setPopover(null)}
          className={`text-center py-2 min-h-[38px] flex items-center justify-center rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] hover:bg-[#E6E1D5] dark:hover:bg-[#22222A] border border-[#E2DDD2] dark:border-white/[0.075] text-xs font-semibold text-[#171614] dark:text-[#F4F2EC] transition-colors ${FOCUS_RING}`}
        >
          Withdraw
        </Link>
        <Link
          href="/pa/payments/transfer"
          onClick={() => setPopover(null)}
          className={`text-center py-2 min-h-[38px] flex items-center justify-center rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] hover:bg-[#E6E1D5] dark:hover:bg-[#22222A] border border-[#E2DDD2] dark:border-white/[0.075] text-xs font-semibold text-[#171614] dark:text-[#F4F2EC] transition-colors ${FOCUS_RING}`}
        >
          Transfer
        </Link>
      </div>

      <div className="flex items-center justify-between py-2.5 border-y border-[#E2DDD2] dark:border-white/[0.075]">
        <span className="text-xs font-medium text-[#5F5B52] dark:text-[#9E9A90]">Hide balance</span>
        <Switch checked={hideBalance} onChange={setHideBalance} />
      </div>

      <div className="mt-2.5 space-y-1.5 text-xs">
        <div className="flex justify-between items-center py-1">
          <span className="text-[#6F6B61] dark:text-[#9E9A90]">Main Wallet</span>
          <span className="font-semibold font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC]">
            {formatUsdCents(walletCents, { hide: hideBalance })}
          </span>
        </div>
        <div className="flex justify-between items-center py-1">
          <span className="text-[#6F6B61] dark:text-[#9E9A90]">Real Trading Accounts</span>
          <span className="font-semibold font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC]">
            {formatUsdCents(accountsEquityCents, { hide: hideBalance })}
          </span>
        </div>
      </div>
    </div>
  );

  const renderNotificationsPanel = () => (
    <div className="p-4">
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[#E2DDD2] dark:border-white/[0.075]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-display text-sm font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
            Notifications
          </span>
          {unreadCount > 0 && (
            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-[#947840]/10 dark:bg-[#C8AC70]/15 border border-[#947840]/20 text-[#745B2B] dark:text-[#D8BE86] text-[10px] font-bold font-mono tabular-nums">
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
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
                unreadCount > 0
                  ? 'text-[#947840] dark:text-[#D8BE86] hover:bg-[#947840]/10'
                  : 'text-[#9E9A90] dark:text-[#5F5B52] cursor-default'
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
            className={`h-8 w-8 rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] flex items-center justify-center text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-white transition-colors cursor-pointer ${FOCUS_RING}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Alert Controls */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {showEnablePush && (
          <button
            type="button"
            onClick={() => void handleEnablePush()}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#947840]/10 dark:bg-[#C8AC70]/15 hover:bg-[#947840]/18 dark:hover:bg-[#C8AC70]/22 border border-[#947840]/25 dark:border-[#C8AC70]/30 text-[11px] font-semibold text-[#745B2B] dark:text-[#D8BE86] transition-colors cursor-pointer ${FOCUS_RING}`}
          >
            <Bell className="w-3 h-3 shrink-0" />
            <span>Enable Push</span>
          </button>
        )}
        <button
          type="button"
          disabled={testingAlert}
          onClick={() => void handleTestLiveAlert()}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EFECE4] dark:bg-[#1A1A20] hover:border-[#947840]/50 dark:hover:border-[#C8AC70]/50 border border-[#E2DDD2] dark:border-white/[0.08] text-[11px] font-semibold text-[#171614] dark:text-[#F4F2EC] transition-colors disabled:opacity-55 cursor-pointer ${FOCUS_RING}`}
        >
          <Radio
            className={`w-3 h-3 shrink-0 text-[#089981] ${testingAlert ? 'animate-pulse' : ''}`}
          />
          <span>{testingAlert ? 'Sending…' : 'Test Live Alert'}</span>
        </button>
      </div>

      {alertFeedback && (
        <div
          className={`mb-2.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border ${
            alertFeedback.kind === 'ok'
              ? 'bg-[#089981]/10 border-[#089981]/25 text-[#089981]'
              : 'bg-[#E11D48]/10 border-[#E11D48]/25 text-[#E11D48] dark:text-[#FB7185]'
          }`}
        >
          {alertFeedback.text}
        </div>
      )}

      <div className="space-y-2 max-h-[52dvh] sm:max-h-72 overflow-y-auto pr-0.5">
        {!shellLoaded && notifications.length === 0 ? (
          <div className="py-8 px-4 flex flex-col items-center justify-center">
            <GoltreeLoader size="sm" label="Syncing alerts…" />
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-8 px-4 flex flex-col items-center justify-center text-center">
            <span className="h-11 w-11 rounded-2xl bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] flex items-center justify-center text-[#6F6B61] dark:text-[#9E9A90] mb-3">
              <Bell className="w-5 h-5" />
            </span>
            <p className="text-xs font-semibold text-[#171614] dark:text-[#F4F2EC]">
              You&apos;re all caught up
            </p>
            <p className="text-[11px] text-[#6F6B61] dark:text-[#9E9A90] mt-1 max-w-[220px]">
              Trade alerts, deposits, and account updates will appear here.
            </p>
          </div>
        ) : (
          notifications.map((n) => {
            const relTime = formatRelativeTime(n.createdAt);
            const unread = !n.readAt;
            const itemClasses = `block w-full text-left p-3 rounded-xl text-xs border transition-all ${
              unread
                ? 'bg-[#947840]/[0.06] dark:bg-[#C8AC70]/10 border-[#947840]/25 dark:border-[#C8AC70]/30'
                : 'bg-[#F7F5F0] dark:bg-[#1A1A20] border-[#E2DDD2] dark:border-white/[0.075]'
            } ${n.link ? 'hover:border-[#947840]/50 cursor-pointer' : ''}`;

            const inner = (
              <div className="flex items-start gap-2.5">
                <span
                  className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                    unread ? 'bg-[#947840] dark:bg-[#C8AC70]' : 'bg-[#D6D0C4] dark:bg-[#2E2E38]'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-[#171614] dark:text-[#F4F2EC] leading-snug">
                      {n.title}
                    </div>
                    {n.link && (
                      <ChevronRight className="w-3.5 h-3.5 text-[#9E9A90] shrink-0 mt-0.5" />
                    )}
                  </div>
                  <div className="text-[#5F5B52] dark:text-[#9E9A90] mt-0.5 leading-relaxed">
                    {n.body}
                  </div>
                  {relTime && (
                    <div className="mt-1.5 flex items-center gap-1 text-[10.5px] text-[#6F6B61]">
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
        <div className="flex items-center justify-between gap-2.5 px-2 pb-3 border-b border-[#E2DDD2] dark:border-white/[0.075]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-9 w-9 rounded-full bg-[#947840]/10 dark:bg-[#C8AC70]/15 border border-[#947840]/30 text-[#745B2B] dark:text-[#D8BE86] text-xs font-bold flex items-center justify-center shrink-0">
              {initials || <User className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm text-[#171614] dark:text-[#F4F2EC] truncate">
                {user.firstName} {user.lastName}
              </div>
              <div className="text-[11px] text-[#6F6B61] dark:text-[#9E9A90] truncate">{user.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPopover(null)}
            aria-label="Close profile menu"
            className={`h-8 w-8 rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] flex items-center justify-center text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-white transition-colors shrink-0 cursor-pointer ${FOCUS_RING}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-1.5 space-y-0.5">
          <Link
            href="/pa/settings/verification"
            onClick={() => setPopover(null)}
            className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-[#171614] dark:text-[#F4F2EC] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20] transition-colors ${FOCUS_RING}`}
          >
            <span className="flex items-center gap-2">
              <UserCheck className="w-3.5 h-3.5 text-[#6F6B61] dark:text-[#9E9A90]" />
              <span>Verification</span>
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#CFC8B8] border border-[#E2DDD2] dark:border-white/[0.075]">
              {user.kycStatus}
            </span>
          </Link>
          <Link
            href="/pa/settings/security"
            onClick={() => setPopover(null)}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-[#171614] dark:text-[#F4F2EC] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20] transition-colors ${FOCUS_RING}`}
          >
            <KeyRound className="w-3.5 h-3.5 text-[#6F6B61] dark:text-[#9E9A90]" />
            <span>Security &amp; 2FA</span>
          </Link>
          <button
            type="button"
            onClick={openAccessibilityPanel}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-[#171614] dark:text-[#F4F2EC] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20] transition-colors text-left cursor-pointer ${FOCUS_RING}`}
          >
            <Globe className="w-3.5 h-3.5 text-[#6F6B61] dark:text-[#9E9A90]" />
            <span>Accessibility &amp; Language</span>
          </button>
          <SmartLink
            href={downloadUrl}
            onClick={() => setPopover(null)}
            className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-[#171614] dark:text-[#F4F2EC] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20] transition-colors ${FOCUS_RING}`}
          >
            <span className="flex items-center gap-2">
              <Smartphone className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" />
              <span>Mobile App (iOS &amp; Android)</span>
            </span>
            <ArrowRight className="w-3 h-3 text-[#9E9A90]" />
          </SmartLink>
          <SmartLink
            href={statusUrl}
            onClick={() => setPopover(null)}
            className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-[#171614] dark:text-[#F4F2EC] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20] transition-colors ${FOCUS_RING}`}
          >
            <span className="flex items-center gap-2">
              <Radio className="w-3.5 h-3.5 text-[#089981]" />
              <span>System Status</span>
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#089981] shrink-0" aria-hidden="true" />
          </SmartLink>
          <div className="px-3 py-2">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-medium text-[#6F6B61] dark:text-[#9E9A90]">Theme</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6F6B61]">
                {resolvedTheme}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-white/[0.075]">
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
                  className={`py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
                    theme === opt.id
                      ? 'bg-[#FCFBFA] dark:bg-[#1A1A20] text-[#171614] dark:text-[#F4F2EC] shadow-sm'
                      : 'text-[#6F6B61] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-1.5 border-t border-[#E2DDD2] dark:border-white/[0.075]">
          <button
            type="button"
            onClick={handleSignOut}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-[#BE123C] dark:text-[#FB7185] hover:bg-[#E11D48]/10 font-semibold transition-colors cursor-pointer ${FOCUS_RING}`}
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
      <div className="flex flex-col h-full bg-[#FCFBFA] dark:bg-[#131317] text-[13px]">
        {/* Brand Header */}
        <div
          className={`h-14 flex items-center border-b border-[#E2DDD2] dark:border-white/[0.075] ${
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
              className={`h-8 w-8 rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] flex items-center justify-center text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-white transition-colors cursor-pointer ${FOCUS_RING}`}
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
              } py-2 rounded-xl font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
                openGroups.trading
                  ? 'text-[#745B2B] dark:text-[#D8BE86] bg-[#947840]/[0.07] dark:bg-[#C8AC70]/[0.1]'
                  : 'text-[#5F5B52] dark:text-[#CFC8B8] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20]'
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
              <div className="mt-1 ml-3 pl-2.5 border-l border-[#E2DDD2] dark:border-white/[0.075] space-y-0.5">
                {[
                  { label: 'My Accounts', href: '/pa/trading/accounts' },
                  { label: 'Performance', href: '/pa/trading/performance' },
                  { label: 'History', href: '/pa/trading/orders-history' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`block px-3 py-1.5 rounded-lg transition-colors ${FOCUS_RING} ${
                      isLinkActive(item.href) ? ACTIVE_SUBLINK : INACTIVE_SUBLINK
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
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#806633] dark:hover:text-[#D8BE86] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20] transition-colors cursor-pointer ${FOCUS_RING}`}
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
              } py-2 rounded-xl font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
                openGroups.payment
                  ? 'text-[#745B2B] dark:text-[#D8BE86] bg-[#947840]/[0.07] dark:bg-[#C8AC70]/[0.1]'
                  : 'text-[#5F5B52] dark:text-[#CFC8B8] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20]'
              }`}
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
              <div className="mt-1 ml-3 pl-2.5 border-l border-[#E2DDD2] dark:border-white/[0.075] space-y-0.5">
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
                      isLinkActive(item.href) ? ACTIVE_SUBLINK : INACTIVE_SUBLINK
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
              } py-2 rounded-xl font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
                openGroups.analytics
                  ? 'text-[#745B2B] dark:text-[#D8BE86] bg-[#947840]/[0.07] dark:bg-[#C8AC70]/[0.1]'
                  : 'text-[#5F5B52] dark:text-[#CFC8B8] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20]'
              }`}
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
              <div className="mt-1 ml-3 pl-2.5 border-l border-[#E2DDD2] dark:border-white/[0.075] space-y-0.5">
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
                      isLinkActive(item.href) ? ACTIVE_SUBLINK : INACTIVE_SUBLINK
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
              } py-2 rounded-xl font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
                openGroups.benefits
                  ? 'text-[#745B2B] dark:text-[#D8BE86] bg-[#947840]/[0.07] dark:bg-[#C8AC70]/[0.1]'
                  : 'text-[#5F5B52] dark:text-[#CFC8B8] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20]'
              }`}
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
              <div className="mt-1 ml-3 pl-2.5 border-l border-[#E2DDD2] dark:border-white/[0.075] space-y-0.5">
                {[
                  { label: 'Trading conditions', href: '/pa/benefits/conditions' },
                  { label: 'Spread savings', href: '/pa/benefits/savings' },
                  { label: 'Free VPS', href: '/pa/benefits/vps' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`block px-3 py-1.5 rounded-lg transition-colors ${FOCUS_RING} ${
                      isLinkActive(item.href) ? ACTIVE_SUBLINK : INACTIVE_SUBLINK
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
                ? ACTIVE_SUBLINK
                : 'text-[#5F5B52] dark:text-[#CFC8B8] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20]'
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
                ? ACTIVE_SUBLINK
                : 'text-[#5F5B52] dark:text-[#CFC8B8] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20]'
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
            } py-2 rounded-xl font-medium text-[#5F5B52] dark:text-[#CFC8B8] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20] transition-colors ${FOCUS_RING}`}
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
              } py-2 rounded-xl text-[#171614] dark:text-[#F4F2EC] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20] font-semibold transition-colors cursor-pointer ${FOCUS_RING}`}
            >
              <span className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 shrink-0 text-[#947840] dark:text-[#D8BE86]" />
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
                        isLinkActive(item.href) ? ACTIVE_SUBLINK : INACTIVE_SUBLINK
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
        </div>

        {/* Bottom App, Status, Accessibility & Settings Footer */}
        <div className="p-2.5 border-t border-[#E2DDD2] dark:border-white/[0.075] space-y-1">
          <SmartLink
            href={downloadUrl}
            onClick={() => setMobileMenuOpen(false)}
            title="Mobile App (iOS & Android)"
            className={`flex items-center ${
              compact ? 'justify-center px-2' : 'justify-between px-3'
            } py-2 rounded-xl text-[#745B2B] dark:text-[#D8BE86] bg-[#947840]/[0.08] hover:bg-[#947840]/[0.14] border border-[#947840]/20 text-xs font-semibold transition-colors ${FOCUS_RING}`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Smartphone className="w-4 h-4 shrink-0" />
              {!compact && <span className="truncate">Mobile App (iOS &amp; Android)</span>}
            </span>
          </SmartLink>
          <SmartLink
            href={statusUrl}
            onClick={() => setMobileMenuOpen(false)}
            title="System Status"
            className={`flex items-center ${
              compact ? 'justify-center px-2' : 'justify-between px-3'
            } py-2 rounded-xl text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20] text-xs font-medium transition-colors ${FOCUS_RING}`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Radio className="w-4 h-4 shrink-0 text-[#089981]" />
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
            } py-2 rounded-xl text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20] text-xs font-medium transition-colors cursor-pointer ${FOCUS_RING}`}
          >
            <Globe className="w-4 h-4 shrink-0 text-[#947840] dark:text-[#D8BE86]" />
            {!compact && <span className="truncate">Accessibility &amp; Language</span>}
          </button>
          <Link
            href="/pa/settings/security"
            title={compact ? 'Settings' : undefined}
            className={`flex items-center ${
              compact ? 'justify-center px-2' : 'gap-2.5 px-3'
            } py-2 rounded-xl text-[#6F6B61] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20] text-xs font-medium transition-colors ${FOCUS_RING}`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            {!compact && <span>Settings</span>}
          </Link>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F3F1EC] dark:bg-[#0A0A0C] text-[#171614] dark:text-[#F4F2EC]">
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-[#E2DDD2] dark:border-white/[0.075] sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[236px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#171614]/55 backdrop-blur-[3px]"
          />
          <div className="relative z-10 w-[268px] max-w-[85vw] h-full border-r border-[#E2DDD2] dark:border-white/[0.075] shadow-2xl">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Mobile (< sm) Tap-to-Close Backdrop & Full-Width Sheet for Active Header Popover */}
      {popover && (popover !== 'profile' || Boolean(user)) && (
        <>
          <div
            onClick={() => setPopover(null)}
            className="fixed inset-0 bg-[#171614]/50 backdrop-blur-[2px] z-40 sm:hidden"
            aria-hidden="true"
          />
          <div
            ref={mobileSheetRef}
            role="dialog"
            aria-modal="true"
            className="sm:hidden fixed inset-x-3 top-16 z-50 max-h-[76dvh] overflow-y-auto rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] shadow-2xl"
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
          <div className="bg-[#1A1712] text-[#F4F2EC] px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 z-40 border-b border-[#C8AC70]/35">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="w-4 h-4 shrink-0 text-[#D8BE86]" />
              <span className="truncate">
                Viewing as <strong className="underline text-[#D8BE86]">{user.email}</strong> (Admin Impersonation)
              </span>
            </div>
            <button
              type="button"
              disabled={stoppingImpersonation}
              onClick={() => void handleStopImpersonation()}
              className={`px-3 py-1.5 rounded-lg goltree-gold-btn text-xs font-bold transition-all shrink-0 disabled:opacity-50 cursor-pointer ${FOCUS_RING}`}
            >
              {stoppingImpersonation ? 'Returning…' : 'Return to Admin Console'}
            </button>
          </div>
        )}

        {/* Maintenance Notice Banner */}
        {maintenanceMode && user?.role !== 'ADMIN' && (
          <div className="bg-[#947840]/10 dark:bg-[#C8AC70]/15 border-b border-[#947840]/25 px-4 py-2 text-xs text-[#745B2B] dark:text-[#D8BE86] flex items-center justify-center gap-2 text-center">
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
          className="sticky top-0 z-30 h-14 bg-[#FCFBFA]/92 dark:bg-[#131317]/92 backdrop-blur-md border-b border-[#E2DDD2] dark:border-white/[0.075] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className={`lg:hidden h-9 w-9 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] flex items-center justify-center text-[#171614] dark:text-[#F4F2EC] hover:border-[#947840]/50 transition-colors shrink-0 cursor-pointer ${FOCUS_RING}`}
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className={`hidden lg:flex h-9 w-9 rounded-xl hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] items-center justify-center text-[#6F6B61] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC] transition-colors cursor-pointer ${FOCUS_RING}`}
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
            {/* Clean Trade CTA opening tv.goltree.com */}
            <SmartLink
              href={terminalUrl}
              className={`hidden md:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full goltree-gold-btn text-xs font-semibold shadow-[0_1px_2px_rgba(200,172,112,0.25)] transition-colors ${FOCUS_RING}`}
            >
              <CandlestickChart className="w-3.5 h-3.5" />
              <span>Trade</span>
              <ArrowUpRight className="w-3.5 h-3.5 opacity-85" />
            </SmartLink>

            <span className="hidden xl:inline-flex items-center px-3 py-1.5 rounded-full bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] text-xs font-semibold text-[#5F5B52] dark:text-[#CFC8B8]">
              $ USD
            </span>

            <Link
              href="/pa/payments/funding-wallet"
              className={`hidden sm:flex h-9 w-9 rounded-full bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] items-center justify-center text-[#5F5B52] dark:text-[#CFC8B8] hover:text-[#806633] dark:hover:text-[#D8BE86] hover:border-[#947840]/45 transition-colors ${FOCUS_RING}`}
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
                className={`px-2.5 sm:px-3.5 py-1.5 min-h-[36px] rounded-full bg-[#F3F1EC] dark:bg-[#1A1A20] border transition-colors text-xs sm:text-sm font-bold font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC] cursor-pointer ${FOCUS_RING} ${
                  popover === 'balance'
                    ? 'border-[#947840] ring-2 ring-[#947840]/15'
                    : 'border-[#E2DDD2] dark:border-white/[0.075] hover:border-[#947840]/50'
                }`}
              >
                {formatUsdCents(totalBalanceCents, { hide: hideBalance })}
              </button>

              {popover === 'balance' && (
                <div className="hidden sm:block absolute right-0 mt-2.5 w-72 bg-[#FCFBFA] dark:bg-[#131317] rounded-2xl border border-[#E2DDD2] dark:border-white/[0.075] shadow-[0_20px_50px_-14px_rgba(23,22,20,0.2)] dark:shadow-[0_20px_50px_-14px_rgba(0,0,0,0.65)] z-50">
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
                className={`relative h-9 w-9 rounded-full bg-[#F3F1EC] dark:bg-[#1A1A20] border flex items-center justify-center text-[#5F5B52] dark:text-[#CFC8B8] transition-colors cursor-pointer ${FOCUS_RING} ${
                  popover === 'notifications'
                    ? 'border-[#947840] text-[#947840] dark:text-[#D8BE86]'
                    : 'border-[#E2DDD2] dark:border-white/[0.075] hover:border-[#947840]/50 hover:text-[#806633] dark:hover:text-[#D8BE86]'
                }`}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-[9px] font-bold font-mono flex items-center justify-center shadow-sm">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {popover === 'notifications' && (
                <div className="hidden sm:block absolute right-0 mt-2.5 w-[22rem] bg-[#FCFBFA] dark:bg-[#131317] rounded-2xl border border-[#E2DDD2] dark:border-white/[0.075] shadow-[0_20px_50px_-14px_rgba(23,22,20,0.2)] dark:shadow-[0_20px_50px_-14px_rgba(0,0,0,0.65)] z-50">
                  {renderNotificationsPanel()}
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`h-9 w-9 rounded-full bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] flex items-center justify-center text-[#5F5B52] dark:text-[#CFC8B8] hover:text-[#806633] dark:hover:text-[#D8BE86] hover:border-[#947840]/50 transition-colors cursor-pointer ${FOCUS_RING}`}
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
                className={`h-9 w-9 rounded-full bg-[#947840]/10 dark:bg-[#C8AC70]/15 border-2 border-[#947840] dark:border-[#C8AC70] text-[#745B2B] dark:text-[#D8BE86] text-xs font-bold flex items-center justify-center hover:bg-[#947840]/18 transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                {user
                  ? `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || <User className="w-4 h-4" />
                  : <User className="w-4 h-4" />}
              </button>

              {popover === 'profile' && user && (
                <div className="hidden sm:block absolute right-0 mt-2.5 w-64 bg-[#FCFBFA] dark:bg-[#131317] rounded-2xl border border-[#E2DDD2] dark:border-white/[0.075] shadow-[0_20px_50px_-14px_rgba(23,22,20,0.2)] dark:shadow-[0_20px_50px_-14px_rgba(0,0,0,0.65)] z-50">
                  {renderProfilePanel()}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 min-w-0 overflow-x-hidden pb-24 lg:pb-8 px-3.5 sm:px-6 lg:px-7 py-5">
          {children}
        </main>
      </div>

      {/* Floating Capsule Pill Mobile Bottom Nav (pa-mobile-nav preserved for native app containers) */}
      <nav
        aria-label="Mobile navigation"
        className="pa-mobile-nav lg:hidden fixed bottom-[max(10px,env(safe-area-inset-bottom))] inset-x-3 mx-auto max-w-[400px] z-40 h-[54px] rounded-full px-1.5 py-1 goltree-capsule-nav grid grid-cols-5 items-center gap-0.5"
      >
        {[
          { label: 'Accounts', href: '/pa/trading/accounts', icon: Wallet },
          { label: 'Trade', href: terminalUrl, icon: LineChart },
          { label: 'Markets', href: '/pa/insights/signals', icon: Activity },
          { label: 'Stats', href: '/pa/trading/performance', icon: BarChart2 },
          { label: 'Profile', href: '/pa/settings/verification', icon: User },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = isLinkActive(tab.href);
          return (
            <SmartLink
              key={tab.label}
              href={tab.href}
              className={`h-full flex flex-col items-center justify-center gap-[2px] px-1 text-[9.5px] leading-none font-semibold transition-all duration-150 rounded-full ${FOCUS_RING} ${
                active
                  ? 'bg-[#947840]/[0.14] dark:bg-[#C8AC70]/[0.18] text-[#745B2B] dark:text-[#D8BE86] ring-1 ring-[#947840]/25 dark:ring-[#C8AC70]/35'
                  : 'text-[#5F5B52] dark:text-[#C8C4BA] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
              }`}
            >
              <Icon className="w-[17px] h-[17px]" />
              <span className="truncate max-w-full tracking-tight">{tab.label}</span>
            </SmartLink>
          );
        })}
      </nav>

      {/* Goltree "Choose your platform" Modal */}
      {platformModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setPlatformModalOpen(false)}
            className="fixed inset-0 bg-[#171614]/55 backdrop-blur-[3px]"
          />
          <div className="relative z-10 w-full max-w-md bg-[#FCFBFA] dark:bg-[#131317] text-[#171614] dark:text-[#F4F2EC] rounded-2xl border border-[#E2DDD2] dark:border-white/[0.075] shadow-[0_24px_60px_-12px_rgba(23,22,20,0.35)] p-5">
            <div className="flex items-center justify-between pb-4 border-b border-[#E2DDD2] dark:border-white/[0.075]">
              <h3 className="font-display text-base font-bold tracking-tight">Choose your platform</h3>
              <button
                type="button"
                onClick={() => setPlatformModalOpen(false)}
                aria-label="Close platform selector"
                className={`h-8 w-8 rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] flex items-center justify-center text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-white transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="py-4 space-y-3">
              <SmartLink
                href={terminalUrl}
                onClick={() => setPlatformModalOpen(false)}
                className={`flex items-center justify-between gap-3 p-4 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#947840]/45 hover:border-[#947840] transition-colors ${FOCUS_RING}`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-[10px] font-bold tracking-wide">
                      LIVE
                    </span>
                    <span className="font-semibold text-sm">Goltree Web</span>
                  </div>
                  <p className="text-xs text-[#6F6B61] dark:text-[#9E9A90] mt-1.5 leading-relaxed">
                    Our browser terminal: live charts, 40+ indicators and one-click trading.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#947840] dark:text-[#D8BE86] shrink-0" />
              </SmartLink>

              <SmartLink
                href={downloadUrl}
                onClick={() => setPlatformModalOpen(false)}
                className={`flex items-center justify-between gap-3 p-4 rounded-xl bg-[#F7F5F0] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] hover:border-[#947840]/45 transition-colors ${FOCUS_RING}`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                    <span className="font-semibold text-sm">Mobile App (iOS &amp; Android)</span>
                  </div>
                  <p className="text-xs text-[#6F6B61] dark:text-[#9E9A90] mt-1.5">
                    Install Goltree v2.2.0 on iOS or Android — same login, same account.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#9E9A90] shrink-0" />
              </SmartLink>

              <SmartLink
                href={terminalUrl}
                onClick={() => setPlatformModalOpen(false)}
                className={`w-full min-h-[44px] py-3 rounded-xl goltree-gold-btn shadow-[0_1px_2px_rgba(200,172,112,0.25)] flex items-center justify-center gap-2 text-sm font-semibold mt-2 transition-colors ${FOCUS_RING}`}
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
