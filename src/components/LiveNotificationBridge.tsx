'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { getAppUrls } from '@/lib/urls';

export interface LiveNotificationItem {
  id: string;
  title: string;
  body: string;
  link?: string | null;
  readAt?: string | null;
  createdAt: string;
}

const SEEN_STORAGE_KEY = 'gt_seen_notif_ids_v2';
const MAX_SEEN_IDS = 180;

function readSeenIds(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return new Set(parsed.filter((x): x is string => typeof x === 'string'));
  } catch {
    // ignore
  }
  return new Set();
}

function writeSeenIds(set: Set<string>) {
  try {
    const arr = Array.from(set).slice(-MAX_SEEN_IDS);
    localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(arr));
  } catch {
    // ignore
  }
}

function isUserAppContext(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  const path = window.location.pathname;
  // Never poll trader notifications on isolated admin subdomain or admin routes
  if (host.startsWith('admin.') || path.startsWith('/admin')) return false;
  // Poll on dash.*, tv.*, or trader/terminal paths (and inside native mobile WebViews)
  if (host.startsWith('dash.') || host.startsWith('tv.')) return true;
  if (path.startsWith('/pa') || path.startsWith('/webtrading')) return true;
  if (typeof window.GoltreeNative !== 'undefined' || Boolean(window.webkit?.messageHandlers?.goltreeNative)) {
    return true;
  }
  return false;
}

function resolveNotificationTarget(link?: string | null): string {
  const urls = getAppUrls();
  if (!link) return urls.dashboard;
  if (/^https?:\/\//i.test(link)) return link;
  const p = link.startsWith('/') ? link : `/${link}`;
  if (p === '/webtrading' || p.startsWith('/webtrading?')) {
    return urls.isMultiSubdomain ? `https://tv.goltree.com${p === '/webtrading' ? '' : p.slice('/webtrading'.length)}` : p;
  }
  return urls.paPath(p);
}

export function LiveNotificationBridge() {
  const [banner, setBanner] = useState<LiveNotificationItem | null>(null);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedRef = useRef(false);
  const unauthedRef = useRef(false);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!isUserAppContext()) return;

    const deliverNotification = (item: LiveNotificationItem) => {
      const targetUrl = resolveNotificationTarget(item.link);
      let deliveredNatively = false;

      // 1. Native Android WebView bridge -> real high-priority heads-up notification in status bar
      try {
        if (typeof window.GoltreeNative?.showNotification === 'function') {
          window.GoltreeNative.showNotification(item.id, item.title, item.body, targetUrl);
          deliveredNatively = true;
        }
      } catch {
        // fallback below
      }

      // 2. Native iOS WKWebView bridge -> UNUserNotificationCenter banner with sound
      try {
        if (!deliveredNatively && window.webkit?.messageHandlers?.goltreeNative) {
          window.webkit.messageHandlers.goltreeNative.postMessage({
            action: 'showNotification',
            id: item.id,
            title: item.title,
            body: item.body,
            url: targetUrl,
          });
          deliveredNatively = true;
        }
      } catch {
        // fallback below
      }

      // 3. Browser Web Notification API when granted
      try {
        if (
          !deliveredNatively &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          const n = new Notification(item.title, {
            body: item.body,
            icon: '/icon-192.png',
            tag: `goltree-${item.id}`,
          });
          n.onclick = () => {
            window.focus();
            window.location.href = targetUrl;
          };
        }
      } catch {
        // ignore
      }

      // 4. Always show sleek Matte Obsidian & Gold in-app toast banner for immediate visibility
      setBanner(item);
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = setTimeout(() => {
        setBanner((cur) => (cur?.id === item.id ? null : cur));
      }, 6500);
    };

    const poll = async (force = false) => {
      if (inFlightRef.current) return;
      if (unauthedRef.current && !force) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden' && !force) return;

      inFlightRef.current = true;
      try {
        const res = await fetch('/api/notifications?unreadOnly=1&limit=15', {
          credentials: 'include',
          cache: 'no-store',
        });
        if (res.status === 401 || res.status === 403) {
          unauthedRef.current = true;
          return;
        }
        if (!res.ok) return;
        unauthedRef.current = false;

        const data = (await res.json()) as {
          notifications?: LiveNotificationItem[];
          unreadCount?: number;
        };
        const items = Array.isArray(data.notifications) ? data.notifications : [];
        const unreadCount = typeof data.unreadCount === 'number' ? data.unreadCount : items.length;

        // Broadcast fresh count to header bells & shells
        window.dispatchEvent(
          new CustomEvent('goltree:notifications-updated', {
            detail: { notifications: items, unreadCount },
          })
        );

        const seen = readSeenIds();
        const now = Date.now();
        const isFirstPoll = !initializedRef.current;
        initializedRef.current = true;

        // Process oldest -> newest so the latest alert sits on top
        const ordered = [...items].reverse();
        const freshToAlert: LiveNotificationItem[] = [];

        for (const item of ordered) {
          if (seen.has(item.id)) continue;
          const createdMs = Date.parse(item.createdAt);
          const ageMs = Number.isFinite(createdMs) ? now - createdMs : 0;
          seen.add(item.id);
          // On initial page load, only alert brand-new items (< 25s old) so old backlog never spams
          if (!isFirstPoll || ageMs <= 25_000) {
            freshToAlert.push(item);
          }
        }

        writeSeenIds(seen);
        // Cap burst to 3 most recent notifications
        for (const item of freshToAlert.slice(-3)) {
          deliverNotification(item);
        }
      } catch {
        // transient offline error — retry on next tick
      } finally {
        inFlightRef.current = false;
      }
    };

    void poll(true);
    const intervalId = setInterval(() => {
      void poll(false);
    }, 5000);

    const onNotifyNow = () => {
      unauthedRef.current = false;
      void poll(true);
    };
    const onFocus = () => {
      void poll(false);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void poll(false);
    };

    window.addEventListener('goltree:notify-now', onNotifyNow);
    window.addEventListener('goltree:auth-changed', onNotifyNow);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(intervalId);
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
      window.removeEventListener('goltree:notify-now', onNotifyNow);
      window.removeEventListener('goltree:auth-changed', onNotifyNow);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  if (!banner) return null;

  const openTarget = () => {
    const target = resolveNotificationTarget(banner.link);
    const id = banner.id;
    setBanner(null);
    void fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ id }),
    }).catch(() => undefined);
    window.location.href = target;
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-[max(12px,env(safe-area-inset-top))] right-3 left-3 sm:left-auto sm:w-[360px] z-[95] pointer-events-auto animate-in fade-in slide-in-from-top-3 duration-200"
    >
      <div className="flex items-start gap-3 rounded-2xl border border-[#C8AC70]/40 bg-[#131317]/95 dark:bg-[#131317]/95 text-[#F4F2EC] shadow-[0_14px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl p-3.5">
        <button
          type="button"
          onClick={openTarget}
          className="flex flex-1 items-start gap-3 text-left min-w-0"
        >
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#C8AC70]/15 border border-[#C8AC70]/35 text-[#C8AC70]">
            <Bell className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#10B981] shrink-0" />
              <p className="text-[12.5px] font-semibold leading-tight text-[#F4F2EC] truncate">
                {banner.title}
              </p>
            </div>
            <p className="mt-1 text-[11.5px] leading-snug text-[#B8B4A9] line-clamp-2">
              {banner.body}
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setBanner(null)}
          aria-label="Dismiss notification"
          className="shrink-0 rounded-lg p-1 text-[#9E9A90] hover:bg-white/10 hover:text-[#F4F2EC] transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
