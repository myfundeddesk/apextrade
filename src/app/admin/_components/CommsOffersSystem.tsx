'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  Database,
  Edit3,
  ExternalLink,
  Gift,
  Globe,
  HardDrive,
  Key,
  Layers,
  Lock,
  Mail,
  Megaphone,
  Monitor,
  Percent,
  Plus,
  RefreshCw,
  Search,
  Send,
  Server,
  ShieldCheck,
  Sparkles,
  Tag,
  Terminal,
  Ticket,
  Trash2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import { getAppUrls } from '@/lib/urls';
import { formatUptime } from './BrokerageAnalytics';
import type {
  AdminAnalyticsPayload,
  AdminSecurityStatus,
  AdminUser,
  PromoOffer,
  SitePopupConfig,
} from './types';

type BroadcastAudience = 'ALL' | 'VERIFIED' | 'UNVERIFIED' | 'REAL_TRADERS' | 'SPECIFIC_USER';

const DEFAULT_POPUP: SitePopupConfig = {
  id: 'default-popup',
  enabled: false,
  badge: 'LIMITED OFFER',
  title: '50% Welcome Deposit Bonus Live Now',
  body: 'Fund your Goltree account today and unlock up to $5,000 in extra trading margin with raw institutional spreads.',
  ctaLabel: 'Claim Deposit Bonus',
  ctaHref: '/pa/payments/deposit',
  tone: 'gold',
  places: {
    public: true,
    dashboard: true,
    terminal: false,
  },
};

function parsePopup(raw: unknown): SitePopupConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return DEFAULT_POPUP;
  const r = raw as Partial<SitePopupConfig>;
  return {
    id: typeof r.id === 'string' && r.id ? r.id : DEFAULT_POPUP.id,
    enabled: Boolean(r.enabled),
    badge: typeof r.badge === 'string' ? r.badge : DEFAULT_POPUP.badge,
    title: typeof r.title === 'string' ? r.title : DEFAULT_POPUP.title,
    body: typeof r.body === 'string' ? r.body : DEFAULT_POPUP.body,
    ctaLabel: typeof r.ctaLabel === 'string' ? r.ctaLabel : DEFAULT_POPUP.ctaLabel,
    ctaHref: typeof r.ctaHref === 'string' ? r.ctaHref : DEFAULT_POPUP.ctaHref,
    tone:
      r.tone === 'emerald' || r.tone === 'crimson' || r.tone === 'slate' || r.tone === 'gold'
        ? r.tone
        : 'gold',
    places: {
      public: r.places?.public ?? true,
      dashboard: r.places?.dashboard ?? true,
      terminal: r.places?.terminal ?? false,
    },
  };
}

function parseOffers(raw: unknown): PromoOffer[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((o): o is PromoOffer => Boolean(o && typeof o === 'object'))
    .map((o, idx) => ({
      id: typeof o.id === 'string' && o.id ? o.id : `offer-${idx}-${Date.now()}`,
      code: String(o.code || 'GOLTREE').toUpperCase(),
      title: String(o.title || 'Promo Offer'),
      description: String(o.description || ''),
      bonusPct: Number(o.bonusPct ?? 0),
      maxBonusUsd: Number(o.maxBonusUsd ?? 0),
      minDepositUsd: Number(o.minDepositUsd ?? 0),
      active: Boolean(o.active),
      expiresAt: typeof o.expiresAt === 'string' ? o.expiresAt : '',
    }));
}

/* ============================================================================
 * 1. COMMS & LIVE POPUPS WORKSPACE ('comms')
 * ============================================================================ */
export function CommsAndPopupsWorkspace({
  users,
  settings,
  resendConfigured = false,
  onRefresh,
  onFlash,
}: {
  users: AdminUser[];
  settings: Record<string, unknown>;
  resendConfigured?: boolean;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [tab, setTab] = useState<'BROADCAST' | 'POPUP'>('BROADCAST');

  // --- Tab 1: Broadcast & Resend Email Campaign state ---
  const [audience, setAudience] = useState<BroadcastAudience>('ALL');
  const [userSearch, setUserSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [link, setLink] = useState('/pa/payments/deposit');
  const [alsoSendEmail, setAlsoSendEmail] = useState(true);
  const [previewMode, setPreviewMode] = useState<'INAPP' | 'EMAIL'>('INAPP');
  const [sending, setSending] = useState(false);
  const [lastDelivery, setLastDelivery] = useState<{
    notificationsCreated: number;
    emailsSent: number;
    at: string;
  } | null>(null);

  // --- Tab 2: Live Site-Wide Popup Builder state ---
  const [popup, setPopup] = useState<SitePopupConfig>(() => parsePopup(settings['popup.active']));
  const [savingPopup, setSavingPopup] = useState(false);
  const [popupSynced, setPopupSynced] = useState(false);

  useEffect(() => {
    if (!popupSynced && settings['popup.active']) {
      setPopup(parsePopup(settings['popup.active']));
      setPopupSynced(true);
    }
  }, [settings, popupSynced]);

  useEffect(() => {
    let alive = true;
    apiFetch<{ settings?: Record<string, unknown> }>('/api/admin/settings')
      .then((res) => {
        if (!alive || !res.settings) return;
        if (res.settings['popup.active']) {
          setPopup(parsePopup(res.settings['popup.active']));
          setPopupSynced(true);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const audienceCounts = useMemo(() => {
    const verified = users.filter((u) => u.kycStatus === 'APPROVED').length;
    const unverified = users.filter((u) => u.kycStatus !== 'APPROVED').length;
    const realTraders = users.filter((u) => u.accounts.some((a) => a.mode === 'REAL')).length;
    return {
      ALL: users.length,
      VERIFIED: verified,
      UNVERIFIED: unverified,
      REAL_TRADERS: realTraders,
      SPECIFIC_USER: selectedUserId ? 1 : 0,
    };
  }, [users, selectedUserId]);

  const matchingUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const list = q
      ? users.filter(
          (u) =>
            u.email.toLowerCase().includes(q) ||
            `${u.firstName} ${u.lastName}`.toLowerCase().includes(q)
        )
      : users;
    return list.slice(0, 25);
  }, [users, userSearch]);

  const selectedTargetUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) ?? null,
    [users, selectedUserId]
  );

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      onFlash('Please enter both a headline and message body.', 'err');
      return;
    }
    if (audience === 'SPECIFIC_USER' && !selectedUserId) {
      onFlash('Please select a target trader from the user dropdown.', 'err');
      return;
    }
    setSending(true);
    try {
      const res = await apiFetch<{
        ok: boolean;
        notificationsCreated: number;
        emailsSent: number;
      }>('/api/admin/comms', {
        method: 'POST',
        body: JSON.stringify({
          action: 'BROADCAST_NOTIFICATION',
          audience,
          userId: audience === 'SPECIFIC_USER' ? selectedUserId : undefined,
          title: title.trim(),
          body: body.trim(),
          link: link.trim() || undefined,
          alsoSendEmail,
        }),
      });
      setLastDelivery({
        notificationsCreated: res.notificationsCreated,
        emailsSent: res.emailsSent,
        at: new Date().toISOString().slice(11, 19) + ' UTC',
      });
      onFlash(
        `Delivered ${res.notificationsCreated} notification(s)${
          alsoSendEmail ? ` & ${res.emailsSent} Resend email(s)` : ''
        }.`,
        'ok'
      );
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Broadcast delivery failed.', 'err');
    } finally {
      setSending(false);
    }
  };

  const publishPopup = async (overrideEnabled?: boolean) => {
    const nextPopup: SitePopupConfig = {
      ...popup,
      id: Date.now().toString(),
      enabled: overrideEnabled !== undefined ? overrideEnabled : popup.enabled,
      badge: popup.badge.trim() || 'Goltree Update',
      title: popup.title.trim(),
      body: popup.body.trim(),
      ctaLabel: popup.ctaLabel.trim(),
      ctaHref: popup.ctaHref.trim(),
    };
    if (nextPopup.enabled && !nextPopup.title) {
      onFlash('Enter a popup headline before publishing.', 'err');
      return;
    }
    setSavingPopup(true);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'POST',
        body: JSON.stringify({ settings: { 'popup.active': nextPopup } }),
      });
      setPopup(nextPopup);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('goltree:popup-updated'));
      }
      onFlash(
        nextPopup.enabled
          ? 'Live site-wide popup published across selected surfaces.'
          : 'Site-wide popup disabled.',
        'ok'
      );
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to publish popup.', 'err');
    } finally {
      setSavingPopup(false);
    }
  };

  const popupAccentClass =
    popup.tone === 'emerald'
      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
      : popup.tone === 'crimson'
      ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
      : popup.tone === 'slate'
      ? 'border-zinc-500/40 bg-zinc-500/10 text-zinc-200'
      : 'border-[#C2A773]/40 bg-[#C2A773]/12 text-[#D8BE8B]';

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Comms &amp; Live Popups</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Push segmented in-app notifications, branded Resend HTML email campaigns, and real-time site-wide promo modals.
          </p>
        </div>
        <div className="inline-flex rounded-xl p-1 bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => setTab('BROADCAST')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              tab === 'BROADCAST'
                ? 'bg-[#C2A773] text-[#0C0C0E]'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" /> Broadcast &amp; Email
          </button>
          <button
            type="button"
            onClick={() => setTab('POPUP')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              tab === 'POPUP'
                ? 'bg-[#C2A773] text-[#0C0C0E]'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> Live Site Popup
            <span
              className={`ml-1 h-2 w-2 rounded-full ${
                popup.enabled ? 'bg-[#4DA37E]' : 'bg-zinc-400'
              }`}
            />
          </button>
        </div>
      </div>

      {/* ================================================================
       * TAB 1: BROADCAST NOTIFICATION & RESEND EMAIL CAMPAIGN
       * ================================================================ */}
      {tab === 'BROADCAST' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={handleBroadcast}
            className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Send className="w-4 h-4 text-[#C2A773]" />
                Campaign Composer
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                  resendConfigured
                    ? 'bg-[#4DA37E]/15 text-[#4DA37E]'
                    : 'bg-amber-500/15 text-amber-500'
                }`}
              >
                <Mail className="w-3 h-3" />
                Resend {resendConfigured ? 'Connected' : 'Env Pending'}
              </span>
            </div>

            {/* Audience Selector */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-zinc-500">
                Target Audience Segment
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(
                  [
                    { id: 'ALL', label: 'All Users' },
                    { id: 'VERIFIED', label: 'KYC Verified' },
                    { id: 'UNVERIFIED', label: 'Unverified' },
                    { id: 'REAL_TRADERS', label: 'Real Traders' },
                    { id: 'SPECIFIC_USER', label: 'Single User' },
                  ] as const
                ).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAudience(a.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      audience === a.id
                        ? 'bg-[#C2A773]/15 border-[#C2A773] text-zinc-900 dark:text-white'
                        : 'bg-zinc-50 dark:bg-[#0C0C0E] border-zinc-200 dark:border-white/[0.08] text-zinc-500 hover:border-[#C2A773]/40'
                    }`}
                  >
                    <div className="text-[11px] font-bold truncate">{a.label}</div>
                    <div className="text-[10px] font-mono text-[#9A8050] dark:text-[#C2A773] mt-0.5">
                      {audienceCounts[a.id]} user{audienceCounts[a.id] === 1 ? '' : 's'}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Specific User Search Dropdown */}
            {audience === 'SPECIFIC_USER' && (
              <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08] space-y-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Filter traders by name or email…"
                    className="w-full h-9 pl-9 pr-3 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773]"
                  />
                </div>
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.1] text-xs font-semibold outline-none focus:border-[#C2A773]"
                >
                  <option value="">— Select recipient trader —</option>
                  {matchingUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.firstName} {u.lastName} ({u.email}) · {u.kycStatus}
                    </option>
                  ))}
                </select>
                {selectedTargetUser && (
                  <div className="text-[11px] text-[#4DA37E] font-medium">
                    Target locked: {selectedTargetUser.firstName} {selectedTargetUser.lastName} (
                    {selectedTargetUser.email})
                  </div>
                )}
              </div>
            )}

            {/* Title */}
            <div>
              <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                Announcement Title
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Zero-Commission Gold & BTC Weekend Trading"
                className="w-full h-10 px-3.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773]"
              />
            </div>

            {/* Body */}
            <div>
              <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                Message Body
              </label>
              <textarea
                rows={4}
                required
                maxLength={2000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your announcement message. Line breaks are preserved in both the notification bell and branded Resend email…"
                className="w-full p-3.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773] leading-relaxed"
              />
            </div>

            {/* Optional CTA Link */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-zinc-500">
                Optional CTA Link
              </label>
              <input
                type="text"
                maxLength={300}
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="/pa/payments/deposit"
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs outline-none focus:border-[#C2A773]"
              />
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {[
                  { label: 'Deposit Page', href: '/pa/payments/deposit' },
                  { label: 'Accounts', href: '/pa/trading/accounts' },
                  { label: 'KYC Verify', href: '/pa/settings/verification' },
                  { label: 'Web Terminal', href: '/webtrading' },
                ].map((preset) => (
                  <button
                    key={preset.href}
                    type="button"
                    onClick={() => setLink(preset.href)}
                    className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08] text-[10px] font-mono text-zinc-500 hover:text-[#C2A773] hover:border-[#C2A773]/40 transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Resend Checkbox + Submit */}
            <div className="pt-2 border-t border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={alsoSendEmail}
                  onChange={(e) => setAlsoSendEmail(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#C2A773]"
                />
                <Mail className="w-3.5 h-3.5 text-[#C2A773]" />
                <span>Also send branded Goltree HTML Email via Resend</span>
              </label>

              <button
                type="submit"
                disabled={sending}
                className="goltree-gold-btn h-10 px-5 rounded-xl text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {sending
                  ? 'Delivering…'
                  : `Send Broadcast (${audienceCounts[audience]})`}
              </button>
            </div>

            {lastDelivery && (
              <div className="rounded-xl bg-[#4DA37E]/12 border border-[#4DA37E]/30 px-4 py-3 text-xs text-[#4DA37E] flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Delivered {lastDelivery.notificationsCreated} in-app notification(s) &amp;{' '}
                  {lastDelivery.emailsSent} Resend email(s)
                </span>
                <span className="font-mono text-[11px]">{lastDelivery.at}</span>
              </div>
            )}
          </form>

          {/* Live Preview Card */}
          <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Live Trader Preview</h2>
              <div className="inline-flex rounded-lg p-0.5 bg-zinc-100 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setPreviewMode('INAPP')}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-bold ${
                    previewMode === 'INAPP'
                      ? 'bg-[#C2A773] text-[#0C0C0E]'
                      : 'text-zinc-500'
                  }`}
                >
                  Bell Card
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('EMAIL')}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-bold ${
                    previewMode === 'EMAIL'
                      ? 'bg-[#C2A773] text-[#0C0C0E]'
                      : 'text-zinc-500'
                  }`}
                >
                  Resend Email
                </button>
              </div>
            </div>

            {previewMode === 'INAPP' ? (
              <div className="flex-1 flex items-center justify-center p-4 rounded-xl bg-[#0C0C0E] border border-white/[0.08]">
                <div className="w-full max-w-sm rounded-2xl bg-[#141418] border border-white/[0.1] p-4 space-y-2.5 text-white shadow-xl">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#C2A773]">
                      <Bell className="w-3 h-3" /> Goltree Notification
                    </span>
                    <span className="text-[10px] text-zinc-500">Just now</span>
                  </div>
                  <div className="text-sm font-bold leading-snug">
                    {title.trim() || 'Your announcement headline will appear here'}
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap">
                    {body.trim() ||
                      'Compose a message on the left to preview how traders will read it inside their Personal Area notification feed.'}
                  </p>
                  {link.trim() && (
                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C2A773]">
                        Open {link.trim()} <ArrowUpRight className="w-3 h-3" />
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex-1 p-4 rounded-xl bg-[#0C0C0E] border border-white/[0.08]">
                <div className="rounded-2xl bg-[#141418] border border-[#2A2A32] p-5 text-[#F5F4F0] space-y-3">
                  <div className="text-[10px] tracking-[0.16em] uppercase font-bold text-[#C2A773]">
                    GOLTREE ANNOUNCEMENT
                  </div>
                  <h3 className="text-base font-bold text-white leading-snug">
                    {title.trim() || 'Your branded Resend email subject'}
                  </h3>
                  <div className="text-xs text-[#D4D2CC] leading-relaxed whitespace-pre-wrap">
                    {body.trim() ||
                      'Branded Goltree obsidian-gold HTML email delivered via Resend directly to matching traders.'}
                  </div>
                  {link.trim() && (
                    <div className="pt-2">
                      <span className="inline-block bg-[#C2A773] text-[#0C0C0E] font-bold px-4 py-2 rounded-lg text-xs">
                        Open Goltree
                      </span>
                    </div>
                  )}
                  <div className="pt-3 border-t border-[#26262E] text-[10px] text-[#8D8A82]">
                    Goltree Multi-Asset Trading Platform · goltree.com
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================
       * TAB 2: LIVE SITE-WIDE POPUP / PROMO MODAL BUILDER
       * ================================================================ */}
      {tab === 'POPUP' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm">
            {/* Master Toggle Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08]">
              <div>
                <div className="text-xs font-bold flex items-center gap-2">
                  Master Live Popup Switch
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      popup.enabled
                        ? 'bg-[#4DA37E]/15 text-[#4DA37E]'
                        : 'bg-zinc-200 dark:bg-white/[0.08] text-zinc-500'
                    }`}
                  >
                    {popup.enabled ? 'LIVE' : 'OFF'}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-500">
                  Publishes instantaneously to <code className="font-mono">popup.active</code> via{' '}
                  <code className="font-mono">/api/cms/public</code>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPopup((p) => ({ ...p, enabled: !p.enabled }))}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  popup.enabled ? 'bg-[#4DA37E]' : 'bg-zinc-300 dark:bg-zinc-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    popup.enabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                  Badge Label
                </label>
                <input
                  type="text"
                  value={popup.badge}
                  onChange={(e) => setPopup((p) => ({ ...p, badge: e.target.value }))}
                  placeholder="LIMITED OFFER"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                  Accent Tone
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['gold', 'emerald', 'crimson', 'slate'] as const).map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => setPopup((p) => ({ ...p, tone }))}
                      className={`h-9 rounded-xl border text-[11px] font-bold capitalize transition-all ${
                        popup.tone === tone
                          ? 'border-[#C2A773] bg-[#C2A773]/15 text-zinc-900 dark:text-white'
                          : 'border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-[#0C0C0E] text-zinc-500'
                      }`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                Popup Headline
              </label>
              <input
                type="text"
                value={popup.title}
                onChange={(e) => setPopup((p) => ({ ...p, title: e.target.value }))}
                placeholder="50% Welcome Deposit Bonus Live Now"
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                Body Copy
              </label>
              <textarea
                rows={3}
                value={popup.body}
                onChange={(e) => setPopup((p) => ({ ...p, body: e.target.value }))}
                placeholder="Short high-conversion message displayed in the floating obsidian card…"
                className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                  CTA Button Label
                </label>
                <input
                  type="text"
                  value={popup.ctaLabel}
                  onChange={(e) => setPopup((p) => ({ ...p, ctaLabel: e.target.value }))}
                  placeholder="Claim Bonus"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                  CTA Destination Link
                </label>
                <input
                  type="text"
                  value={popup.ctaHref}
                  onChange={(e) => setPopup((p) => ({ ...p, ctaHref: e.target.value }))}
                  placeholder="/pa/payments/deposit"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs outline-none focus:border-[#C2A773]"
                />
              </div>
            </div>

            {/* Placement Checkboxes */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-zinc-500">
                Display Surfaces
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { key: 'public', label: 'Public Landing', sub: 'goltree.com' },
                    { key: 'dashboard', label: 'Client Dashboard', sub: 'dash.goltree.com' },
                    { key: 'terminal', label: 'Web Terminal', sub: 'tv.goltree.com' },
                  ] as const
                ).map((pl) => (
                  <label
                    key={pl.key}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                      popup.places[pl.key]
                        ? 'bg-[#C2A773]/10 border-[#C2A773]/50'
                        : 'bg-zinc-50 dark:bg-[#0C0C0E] border-zinc-200 dark:border-white/[0.08]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={popup.places[pl.key]}
                      onChange={(e) =>
                        setPopup((p) => ({
                          ...p,
                          places: { ...p.places, [pl.key]: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 rounded accent-[#C2A773]"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{pl.label}</div>
                      <div className="text-[10px] font-mono text-zinc-500 truncate">{pl.sub}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={savingPopup}
                onClick={() => void publishPopup(false)}
                className="h-9 px-4 rounded-xl border border-zinc-200 dark:border-white/[0.1] text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:border-[#C9626A]/50 hover:text-[#C9626A] transition-colors disabled:opacity-50"
              >
                Turn Off Popup
              </button>
              <button
                type="button"
                disabled={savingPopup}
                onClick={() => void publishPopup()}
                className="goltree-gold-btn h-10 px-5 rounded-xl text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {savingPopup ? 'Publishing…' : 'Publish Live Popup'}
              </button>
            </div>
          </div>

          {/* Live Visual Preview of SitePopupBanner */}
          <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 flex flex-col space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold">Live Glass Modal Preview</h2>
                <p className="text-[11px] text-zinc-500">
                  Exact <code className="font-mono">&lt;SitePopupBanner /&gt;</code> appearance
                </p>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  popup.enabled
                    ? 'bg-[#4DA37E]/15 text-[#4DA37E]'
                    : 'bg-zinc-200 dark:bg-white/[0.08] text-zinc-500'
                }`}
              >
                {popup.enabled ? 'Visible to Users' : 'Hidden (Draft)'}
              </span>
            </div>

            <div className="flex-1 rounded-2xl bg-[radial-gradient(circle_at_top_right,#C2A77322,transparent_55%),#09090B] border border-white/[0.08] p-5 flex flex-col justify-end min-h-[290px]">
              <div className="ml-auto w-full max-w-sm rounded-2xl border border-[#2A2A32] bg-[#141418]/95 backdrop-blur-xl shadow-2xl p-4 text-[#F4F3EF]">
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${popupAccentClass}`}
                  >
                    <Sparkles className="w-3 h-3" />
                    {popup.badge || 'Goltree Update'}
                  </span>
                  <span className="rounded-lg p-1 text-zinc-400">
                    <X className="w-4 h-4" />
                  </span>
                </div>
                <h3 className="mt-2.5 text-sm font-semibold text-white leading-snug">
                  {popup.title || 'Popup Headline'}
                </h3>
                <p className="mt-1 text-xs text-zinc-300 leading-relaxed">
                  {popup.body || 'Popup message copy appears here.'}
                </p>
                {popup.ctaLabel && popup.ctaHref && (
                  <div className="mt-3 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#C2A773] px-3.5 py-2 text-xs font-semibold text-[#0C0C0E]">
                      {popup.ctaLabel}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                    <span className="rounded-xl px-3 py-2 text-xs font-medium text-zinc-400">
                      Later
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. OFFERS & PROMOS WORKSPACE ('offers')
 * ============================================================================ */
const OFFER_TEMPLATES: Omit<PromoOffer, 'id'>[] = [
  {
    code: 'GOLTREE50',
    title: '50% Welcome Deposit Bonus',
    description: 'Boost your initial real trading equity by 50% up to $5,000 on your first funded deposit.',
    bonusPct: 50,
    maxBonusUsd: 5000,
    minDepositUsd: 100,
    active: true,
    expiresAt: '',
  },
  {
    code: 'VIP20CASH',
    title: 'VIP 20% Cashback',
    description: 'Institutional traders receive 20% spread cashback & deposit credit up to $10,000.',
    bonusPct: 20,
    maxBonusUsd: 10000,
    minDepositUsd: 1000,
    active: true,
    expiresAt: '',
  },
  {
    code: 'CRYPTOZERO',
    title: 'Zero-Fee Crypto Promo',
    description: 'Zero deposit processing fees plus a 15% margin boost on USDT TRC20 & ERC20 funding.',
    bonusPct: 15,
    maxBonusUsd: 2500,
    minDepositUsd: 50,
    active: true,
    expiresAt: '',
  },
];

export function OffersAndPromosWorkspace({
  settings,
  onRefresh,
  onFlash,
}: {
  settings: Record<string, unknown>;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [offers, setOffers] = useState<PromoOffer[]>(() =>
    parseOffers(settings['offers.campaigns'])
  );
  const [loadedFromApi, setLoadedFromApi] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [bonusPct, setBonusPct] = useState('50');
  const [maxBonusUsd, setMaxBonusUsd] = useState('5000');
  const [minDepositUsd, setMinDepositUsd] = useState('100');
  const [expiresAt, setExpiresAt] = useState('');
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!loadedFromApi && settings['offers.campaigns']) {
      setOffers(parseOffers(settings['offers.campaigns']));
      setLoadedFromApi(true);
    }
  }, [settings, loadedFromApi]);

  useEffect(() => {
    let alive = true;
    apiFetch<{ settings?: Record<string, unknown> }>('/api/admin/settings')
      .then((res) => {
        if (!alive || !res.settings) return;
        if (Array.isArray(res.settings['offers.campaigns'])) {
          setOffers(parseOffers(res.settings['offers.campaigns']));
          setLoadedFromApi(true);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const persistOffers = async (next: PromoOffer[], message: string) => {
    setSaving(true);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'POST',
        body: JSON.stringify({ settings: { 'offers.campaigns': next } }),
      });
      setOffers(next);
      onFlash(message, 'ok');
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to save offers.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setCode('');
    setTitle('');
    setDescription('');
    setBonusPct('50');
    setMaxBonusUsd('5000');
    setMinDepositUsd('100');
    setExpiresAt('');
    setActive(true);
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanCode || !title.trim()) {
      onFlash('Promo code and campaign title are required.', 'err');
      return;
    }

    const entry: PromoOffer = {
      id: editingId || `offer-${Date.now()}`,
      code: cleanCode,
      title: title.trim(),
      description: description.trim(),
      bonusPct: Math.max(0, Number(bonusPct) || 0),
      maxBonusUsd: Math.max(0, Number(maxBonusUsd) || 0),
      minDepositUsd: Math.max(0, Number(minDepositUsd) || 0),
      expiresAt: expiresAt.trim() || undefined,
      active,
    };

    const next = editingId
      ? offers.map((o) => (o.id === editingId ? entry : o))
      : [entry, ...offers];

    await persistOffers(
      next,
      editingId ? `Updated campaign ${entry.code}.` : `Created live campaign ${entry.code}.`
    );
    resetForm();
  };

  const applyTemplate = async (tpl: Omit<PromoOffer, 'id'>) => {
    const exists = offers.some((o) => o.code === tpl.code);
    const entry: PromoOffer = {
      ...tpl,
      id: `offer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code: exists ? `${tpl.code}${Math.floor(10 + Math.random() * 89)}` : tpl.code,
    };
    await persistOffers([entry, ...offers], `Added preset campaign ${entry.code}.`);
  };

  const startEdit = (o: PromoOffer) => {
    setEditingId(o.id);
    setCode(o.code);
    setTitle(o.title);
    setDescription(o.description);
    setBonusPct(String(o.bonusPct));
    setMaxBonusUsd(String(o.maxBonusUsd));
    setMinDepositUsd(String(o.minDepositUsd));
    setExpiresAt(o.expiresAt || '');
    setActive(o.active);
  };

  const activeCount = offers.filter((o) => o.active).length;
  const maxBonusCap = offers.reduce((m, o) => Math.max(m, o.maxBonusUsd), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Offers &amp; Promo Campaigns</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Launch deposit bonuses, VIP rebates, and promo codes synced live to Postgres settings and public client pages.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="px-3 py-1.5 rounded-xl bg-[#4DA37E]/15 text-[#4DA37E] font-bold">
            {activeCount} Active
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-[#C2A773]/15 text-[#9A8050] dark:text-[#C2A773] font-bold">
            Max Cap ${maxBonusCap.toLocaleString()}
          </span>
        </div>
      </div>

      {/* 1-Click Preset Templates */}
      <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-[#C2A773]/25 p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#C2A773]" />
            1-Click Campaign Templates
          </div>
          <span className="text-[11px] text-zinc-500">Instantly publishes to offers.campaigns</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {OFFER_TEMPLATES.map((tpl) => (
            <button
              key={tpl.code}
              type="button"
              disabled={saving}
              onClick={() => void applyTemplate(tpl)}
              className="p-3.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08] hover:border-[#C2A773] text-left transition-all group disabled:opacity-50"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-md bg-[#C2A773]/15 text-[#9A8050] dark:text-[#C2A773] font-mono text-[10px] font-bold">
                  {tpl.code}
                </span>
                <span className="text-[11px] font-bold text-[#4DA37E] group-hover:translate-x-0.5 transition-transform">
                  + Launch
                </span>
              </div>
              <div className="text-xs font-bold mt-2">{tpl.title}</div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                {tpl.bonusPct}% up to ${tpl.maxBonusUsd.toLocaleString()} · Min ${tpl.minDepositUsd}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Builder Form + Live Campaigns List */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <form
          onSubmit={handleSaveCampaign}
          className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-3.5 shadow-sm h-fit"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Gift className="w-4 h-4 text-[#C2A773]" />
              {editingId ? 'Edit Campaign' : 'Create Deposit Promo'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                Promo Code
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="GOLTREE50"
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs uppercase outline-none focus:border-[#C2A773]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                Expires At (optional)
              </label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs outline-none focus:border-[#C2A773]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
              Campaign Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="50% Welcome Deposit Bonus"
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Shown on deposit & promo banners…"
              className="w-full p-2.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773]"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                Bonus (%)
              </label>
              <input
                type="number"
                min="0"
                max="500"
                value={bonusPct}
                onChange={(e) => setBonusPct(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs outline-none focus:border-[#C2A773]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                Max Bonus ($)
              </label>
              <input
                type="number"
                min="0"
                value={maxBonusUsd}
                onChange={(e) => setMaxBonusUsd(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs outline-none focus:border-[#C2A773]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                Min Dep ($)
              </label>
              <input
                type="number"
                min="0"
                value={minDepositUsd}
                onChange={(e) => setMinDepositUsd(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs outline-none focus:border-[#C2A773]"
              />
            </div>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08] cursor-pointer">
            <span className="text-xs font-semibold">Campaign Active Immediately</span>
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4 rounded accent-[#C2A773]"
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="goltree-gold-btn w-full h-10 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            {saving
              ? 'Saving…'
              : editingId
              ? 'Save Campaign Changes'
              : 'Create & Publish Campaign'}
          </button>
        </form>

        {/* Active & Paused Campaigns Grid */}
        <div className="xl:col-span-7 space-y-3">
          {offers.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-12 text-center space-y-2">
              <Tag className="w-8 h-8 text-[#C2A773]/60 mx-auto" />
              <div className="text-sm font-bold">No Promo Campaigns Yet</div>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                Click any 1-click preset template above or create a custom deposit bonus campaign on the left.
              </p>
            </div>
          ) : (
            offers.map((offer) => (
              <div
                key={offer.id}
                className={`rounded-2xl bg-white dark:bg-[#141418] border p-4 sm:p-5 shadow-sm transition-all ${
                  offer.active
                    ? 'border-[#C2A773]/35'
                    : 'border-zinc-200 dark:border-white/[0.08] opacity-75'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#C2A773]/18 border border-[#C2A773]/35 font-mono text-xs font-bold text-[#9A8050] dark:text-[#E2C37E]">
                        <Tag className="w-3 h-3" />
                        {offer.code}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          offer.active
                            ? 'bg-[#4DA37E]/15 text-[#4DA37E]'
                            : 'bg-zinc-200 dark:bg-white/[0.08] text-zinc-500'
                        }`}
                      >
                        {offer.active ? 'LIVE' : 'PAUSED'}
                      </span>
                      {offer.expiresAt && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-zinc-500">
                          <Calendar className="w-3 h-3" /> Exp {offer.expiresAt}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold">{offer.title}</h3>
                    {offer.description && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                        {offer.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono">
                      <span className="px-2.5 py-1 rounded-lg bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.06] text-[#4DA37E] font-bold inline-flex items-center gap-1">
                        <Percent className="w-3 h-3" />
                        {offer.bonusPct}% Bonus
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.06]">
                        Max <b>${offer.maxBonusUsd.toLocaleString()}</b>
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.06]">
                        Min Dep <b>${offer.minDepositUsd.toLocaleString()}</b>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={saving}
                      title={offer.active ? 'Pause offer' : 'Activate offer'}
                      onClick={() =>
                        void persistOffers(
                          offers.map((x) =>
                            x.id === offer.id ? { ...x, active: !x.active } : x
                          ),
                          `${offer.code} ${offer.active ? 'paused' : 'activated'}.`
                        )
                      }
                      className={`relative inline-flex h-6 w-10 items-center rounded-full transition-colors ${
                        offer.active ? 'bg-[#4DA37E]' : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          offer.active ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      title="Copy code"
                      onClick={() => {
                        navigator.clipboard?.writeText(offer.code).catch(() => {});
                        onFlash(`Copied promo code ${offer.code}.`, 'ok');
                      }}
                      className="h-8 w-8 rounded-lg bg-zinc-100 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center hover:border-[#C2A773]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Edit campaign"
                      onClick={() => startEdit(offer)}
                      className="h-8 w-8 rounded-lg bg-zinc-100 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center hover:border-[#C2A773]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      title="Delete campaign"
                      onClick={() =>
                        void persistOffers(
                          offers.filter((x) => x.id !== offer.id),
                          `Deleted campaign ${offer.code}.`
                        )
                      }
                      className="h-8 w-8 rounded-lg bg-[#C9626A]/10 border border-[#C9626A]/25 text-[#C9626A] flex items-center justify-center hover:bg-[#C9626A] hover:text-white transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. SYSTEM & TELEMETRY WORKSPACE ('system')
 * ============================================================================ */
export function SystemTelemetryWorkspace({
  analytics,
  security,
  adminEmail,
  syncing = false,
  onRefresh,
  onFlash,
}: {
  analytics: AdminAnalyticsPayload | null;
  security?: AdminSecurityStatus;
  adminEmail?: string;
  syncing?: boolean;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [testEmail, setTestEmail] = useState(adminEmail || '');
  const [sendingTest, setSendingTest] = useState(false);
  const [testReceipt, setTestReceipt] = useState<{ to: string; at: string } | null>(null);
  const [urls, setUrls] = useState(() => getAppUrls(''));

  useEffect(() => {
    setUrls(getAppUrls());
  }, []);

  useEffect(() => {
    if (!testEmail && adminEmail) setTestEmail(adminEmail);
  }, [adminEmail, testEmail]);

  const health = analytics?.systemHealth;
  const tc = health?.tableCounts;

  const totalDbRows = tc
    ? Object.values(tc).reduce((s, v) => s + (typeof v === 'number' ? v : 0), 0)
    : 0;

  const heapPct =
    health && health.memoryRssMb > 0
      ? Math.min(100, Math.round((health.heapUsedMb / health.memoryRssMb) * 100))
      : 0;

  const handleTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail.trim()) {
      onFlash('Enter a destination email address.', 'err');
      return;
    }
    setSendingTest(true);
    try {
      const res = await apiFetch<{ ok: boolean; sentTo: string }>('/api/admin/comms', {
        method: 'POST',
        body: JSON.stringify({
          action: 'TEST_EMAIL',
          email: testEmail.trim(),
        }),
      });
      setTestReceipt({
        to: res.sentTo,
        at: new Date().toISOString().slice(11, 19) + ' UTC',
      });
      onFlash(`Live Resend test email delivered to ${res.sentTo}.`, 'ok');
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Test email delivery failed.', 'err');
    } finally {
      setSendingTest(false);
    }
  };

  const serviceNodes = [
    {
      domain: 'goltree.com',
      role: 'Public Landing & CMS',
      desc: 'Marketing storefront, dynamic CMS content, legal & offers feed',
      href: urls.landing,
      icon: Globe,
      badge: 'EDGE WEB',
      accent: 'text-[#C2A773] bg-[#C2A773]/15',
    },
    {
      domain: 'dash.goltree.com',
      role: 'Client Personal Area',
      desc: 'Trader wallets, deposits/withdrawals, KYC uploads, IB portal',
      href: urls.dashboard,
      icon: Monitor,
      badge: 'CLIENT APP',
      accent: 'text-[#4DA37E] bg-[#4DA37E]/15',
    },
    {
      domain: 'tv.goltree.com',
      role: 'Web Trading Terminal',
      desc: 'Dedicated real-time execution terminal, charts & live quotes',
      href: urls.terminal,
      icon: Terminal,
      badge: 'EXECUTION',
      accent: 'text-[#5E88C7] bg-[#5E88C7]/15',
    },
    {
      domain: 'admin.goltree.com',
      role: 'Admin Command Center',
      desc: 'Current container — dealing desk, treasury, KYC & telemetry',
      href: urls.admin,
      icon: ShieldCheck,
      badge: 'CURRENT NODE',
      accent: 'text-[#C2A773] bg-[#C2A773]/20',
    },
  ];

  const tableCards: {
    key: keyof NonNullable<typeof tc>;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    tone?: string;
  }[] = [
    { key: 'users', label: 'Users', icon: Users, tone: 'text-[#C2A773]' },
    { key: 'accounts', label: 'Trading Accounts', icon: Layers },
    { key: 'openPositions', label: 'Open Positions', icon: Activity, tone: 'text-[#4DA37E]' },
    { key: 'closedPositions', label: 'Closed Trades', icon: CheckCircle2 },
    { key: 'pendingOrders', label: 'Pending Orders', icon: Clock, tone: 'text-[#C2A773]' },
    { key: 'transactions', label: 'Transactions', icon: Database },
    { key: 'instruments', label: 'Instruments', icon: Zap, tone: 'text-[#4DA37E]' },
    { key: 'sessions', label: 'Total Sessions', icon: Server },
    { key: 'activeSessions', label: 'Active Sessions', icon: Activity, tone: 'text-[#4DA37E]' },
    { key: 'kycDocuments', label: 'KYC Documents', icon: ShieldCheck },
    { key: 'supportTickets', label: 'Support Tickets', icon: Ticket },
    { key: 'openTickets', label: 'Open Tickets', icon: Ticket, tone: 'text-[#C9626A]' },
    { key: 'notifications', label: 'Notifications', icon: Bell },
    { key: 'auditLogs', label: 'Audit Logs', icon: HardDrive },
    { key: 'activeApiKeys', label: 'Active API Keys', icon: Key, tone: 'text-[#C2A773]' },
    { key: 'referralCommissions', label: 'IB Commissions', icon: Gift },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">System &amp; Telemetry</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Live container runtime diagnostics, multi-subdomain topology, 16-table PostgreSQL inspector, and Resend email testing.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onRefresh()}
          className="goltree-gold-btn h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          Refresh Telemetry
        </button>
      </div>

      {/* 6 Live Runtime Telemetry Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-4 space-y-1.5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="font-semibold">Node.js Runtime</span>
            <Cpu className="w-4 h-4 text-[#C2A773]" />
          </div>
          <div className="text-xl font-mono font-bold">{health?.nodeVersion || '—'}</div>
          <div className="text-[11px] text-zinc-500">Next.js Production Server Engine</div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-4 space-y-1.5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="font-semibold">Server Uptime</span>
            <Clock className="w-4 h-4 text-[#4DA37E]" />
          </div>
          <div className="text-xl font-mono font-bold text-[#4DA37E]">
            {health ? formatUptime(health.uptimeSeconds) : '—'}
          </div>
          <div className="text-[11px] font-mono text-zinc-500">
            {health ? `${health.uptimeSeconds.toLocaleString()} seconds continuous` : 'Syncing…'}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-4 space-y-2 shadow-sm">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="font-semibold">Memory RSS / Heap</span>
            <HardDrive className="w-4 h-4 text-[#C2A773]" />
          </div>
          <div className="text-xl font-mono font-bold">
            {health ? `${health.memoryRssMb} MB` : '—'}{' '}
            <span className="text-xs font-normal text-zinc-500">
              / {health ? `${health.heapUsedMb} MB heap` : '—'}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-[#0C0C0E] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#9A8050] to-[#C2A773]"
              style={{ width: `${heapPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-4 space-y-1.5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="font-semibold">Service Container Role</span>
            <Server className="w-4 h-4 text-[#C2A773]" />
          </div>
          <div className="text-xl font-mono font-bold uppercase text-[#C2A773]">
            {health?.serviceRole || 'web'}
          </div>
          <div className="text-[11px] text-zinc-500">Railway Multi-Service Topology</div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-4 space-y-1.5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="font-semibold">Resend Email Engine</span>
            <Mail className="w-4 h-4 text-[#4DA37E]" />
          </div>
          <div
            className={`text-xl font-bold ${
              health?.resendConfigured ? 'text-[#4DA37E]' : 'text-amber-500'
            }`}
          >
            {health ? (health.resendConfigured ? 'OPERATIONAL' : 'NOT CONFIGURED') : '—'}
          </div>
          <div className="text-[11px] font-mono text-zinc-500 truncate">
            From: {health?.emailFrom || '—'}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-4 space-y-1.5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="font-semibold">Cloudflare Zero Trust</span>
            {health?.cfAccessConfigured ? (
              <ShieldCheck className="w-4 h-4 text-[#4DA37E]" />
            ) : (
              <Lock className="w-4 h-4 text-[#C2A773]" />
            )}
          </div>
          <div
            className={`text-xl font-bold ${
              health?.cfAccessConfigured ? 'text-[#4DA37E]' : 'text-[#C2A773]'
            }`}
          >
            {health ? (health.cfAccessConfigured ? 'ENFORCED' : 'SESSION MODE') : '—'}
          </div>
          <div className="text-[11px] font-mono text-zinc-500 truncate">
            {security?.cfAccessTeamDomain || 'RS256 Access JWT Ready'}
          </div>
        </div>
      </div>

      {/* Multi-Subdomain Service Architecture Map */}
      <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#C2A773]" />
              Multi-Subdomain Service Architecture Map
            </h2>
            <p className="text-[11px] text-zinc-500">
              Isolated Goltree production surfaces with instant cross-service launch links
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {serviceNodes.map((node) => {
            const Icon = node.icon;
            return (
              <div
                key={node.domain}
                className="rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08] p-4 flex flex-col justify-between gap-3 hover:border-[#C2A773]/50 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`h-8 w-8 rounded-lg flex items-center justify-center ${node.accent}`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-zinc-200/70 dark:bg-white/[0.06] text-[9px] font-mono font-bold text-zinc-600 dark:text-zinc-300">
                      {node.badge}
                    </span>
                  </div>
                  <div>
                    <div className="font-mono text-xs font-bold text-[#9A8050] dark:text-[#C2A773]">
                      {node.domain}
                    </div>
                    <div className="text-xs font-bold mt-0.5">{node.role}</div>
                    <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">{node.desc}</p>
                  </div>
                </div>
                <a
                  href={node.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-lg bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.1] hover:border-[#C2A773] text-[11px] font-bold inline-flex items-center justify-between transition-colors"
                >
                  <span>Launch Surface</span>
                  <ExternalLink className="w-3 h-3 text-[#C2A773]" />
                </a>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live PostgreSQL Database Inspector (16-card live record counts grid) */}
      <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Database className="w-4 h-4 text-[#C2A773]" />
              Live PostgreSQL Database Inspector (16 Metrics)
            </h2>
            <p className="text-[11px] text-zinc-500">
              Real-time Prisma row counts across every core brokerage table
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#C2A773]/15 text-[#9A8050] dark:text-[#C2A773] font-mono text-[11px] font-bold">
            {totalDbRows.toLocaleString()} Total Tracked Records
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
          {tableCards.map((card) => {
            const Icon = card.icon;
            const val = tc ? tc[card.key] : null;
            return (
              <div
                key={card.key}
                className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.06] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <Icon className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span className="text-[9px] font-mono uppercase text-zinc-400 truncate">
                    PG
                  </span>
                </div>
                <div
                  className={`text-lg font-mono font-bold tabular-nums ${
                    card.tone || 'text-zinc-900 dark:text-white'
                  }`}
                >
                  {val !== null ? val.toLocaleString() : '—'}
                </div>
                <div className="text-[10px] font-semibold text-zinc-500 truncate" title={card.label}>
                  {card.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 1-Click Resend Email Deliverability Tester */}
      <form
        onSubmit={handleTestEmail}
        className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-[#C2A773]/30 p-5 space-y-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#C2A773]" />
              1-Click Resend Email Deliverability Tester
            </h2>
            <p className="text-[11px] text-zinc-500">
              Dispatch a live branded diagnostic email via <code className="font-mono">POST /api/admin/comms</code> to verify DNS, SPF/DKIM, and Resend API health
            </p>
          </div>
          {testReceipt && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#4DA37E]/15 text-[#4DA37E] text-[11px] font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Sent to {testReceipt.to} · {testReceipt.at}
            </span>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="email"
            required
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="recipient@goltree.com"
            className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs font-mono outline-none focus:border-[#C2A773]"
          />
          <button
            type="submit"
            disabled={sendingTest}
            className="goltree-gold-btn h-10 px-5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {sendingTest ? 'Dispatching…' : 'Send Live Test Email'}
          </button>
        </div>
      </form>
    </div>
  );
}
