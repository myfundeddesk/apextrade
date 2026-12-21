'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Accessibility,
  BarChart3,
  Check,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Languages,
  LayoutTemplate,
  Lock,
  Megaphone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
} from 'lucide-react';
import type { AccessibilityConfig, LandingCmsConfig } from '@/lib/cms';
import { apiFetch } from '@/lib/client-api';
import { getAppUrls } from '@/lib/urls';
import type { AdminPaymentMethod } from './types';
import { PaymentSettingsWorkspace } from './TreasuryAndKyc';

interface LanguageOption {
  readonly code: string;
  readonly name: string;
  readonly native: string;
}

interface PublicCmsResponse {
  cms?: Partial<LandingCmsConfig>;
  a11y?: Partial<AccessibilityConfig>;
  availableLanguages?: readonly LanguageOption[];
}

const FALLBACK_LANGUAGES: readonly LanguageOption[] = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা' },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்' },
  { code: 'te', name: 'Telugu', native: 'తెలుగు' },
  { code: 'mr', name: 'Marathi', native: 'मराठी' },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'ur', name: 'Urdu', native: 'اردو' },
  { code: 'ar', name: 'Arabic', native: 'العربية' },
  { code: 'es', name: 'Spanish', native: 'Español' },
  { code: 'fr', name: 'French', native: 'Français' },
  { code: 'de', name: 'German', native: 'Deutsch' },
  { code: 'zh-CN', name: 'Chinese', native: '中文' },
  { code: 'ja', name: 'Japanese', native: '日本語' },
];

const FALLBACK_CMS: LandingCmsConfig = {
  announceEnabled: true,
  announceText: 'Zero-commission Raw Spread accounts & 24/7 instant USDT/Card funding now live.',
  announceCtaText: 'Open Account',
  announceCtaHref: '/register',
  heroBadge: 'Institutional Multi-Asset Execution · 0.0 Pip Raw Spreads',
  heroTitle: 'Trade Global Markets with',
  heroHighlight: 'Precision & Matte Luxury.',
  heroSubtitle:
    'Access Forex, Gold, Crypto, Indices, and US Equities on Goltree. Powered by ultra-low latency liquidity, TradingView Advanced Charts, instant withdrawals, and segregated client custody.',
  heroPrimaryCta: 'Start Trading',
  heroSecondaryCta: 'Launch Web Terminal',
  stat1Value: '$4.8T+',
  stat1Label: 'Monthly Liquidity Depth',
  stat2Value: '0.0 pips',
  stat2Label: 'Raw & Zero Spreads',
  stat3Value: '< 18ms',
  stat3Label: 'Avg Order Execution',
  stat4Value: '24 / 7',
  stat4Label: 'Instant Withdrawals',
  showTicker: true,
  showTerminalShowcase: true,
  showAccountTiers: true,
  showLiveMarkets: true,
  showFeatures: true,
  supportEmail: 'support@goltree.com',
  companyName: 'Goltree Markets Ltd',
  companyAddress: '14 Bishopsgate, London EC2N 4BQ, United Kingdom',
  riskDisclaimer:
    'CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage. You should consider whether you understand how CFDs work and whether you can afford to take the high risk of losing your money.',
  socialTwitter: 'https://x.com/goltree',
  socialTelegram: 'https://t.me/goltree',
  socialInstagram: 'https://instagram.com/goltree',
};

const FALLBACK_A11Y: AccessibilityConfig = {
  enabled: true,
  places: {
    public: true,
    app: true,
    terminal: false,
    admin: true,
  },
  position: 'left',
  offsetPx: 84,
  features: {
    translate: true,
    readAloud: true,
    textSize: true,
    lineHeight: true,
    letterSpacing: true,
    dyslexiaFont: true,
    highContrast: true,
    readingGuide: true,
    bigCursor: true,
    highlightLinks: true,
    pauseAnimations: true,
    colorFilters: true,
    profiles: true,
  },
  languages: ['en', 'hi', 'bn', 'ta', 'te', 'mr', 'gu', 'ar', 'es', 'fr', 'de', 'zh-CN'],
  statement:
    'Goltree is committed to making trading, account management, and market analytics accessible to every trader, including people with low vision, dyslexia, color blindness, motor impairments, or who prefer trading in their native language.',
  contactEmail: 'accessibility@goltree.com',
};

const cardCls =
  'rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200/90 dark:border-white/[0.08] p-5 sm:p-6 shadow-sm space-y-4';
const inputCls =
  'w-full h-10 px-3.5 rounded-xl bg-white dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-xs text-zinc-900 dark:text-[#F4F2EC] placeholder:text-zinc-400 outline-none focus:border-[#947840] dark:focus:border-[#C8AC70] focus:ring-2 focus:ring-[#947840]/20 dark:focus:ring-[#C8AC70]/20 transition-all';
const textareaCls =
  'w-full p-3.5 rounded-xl bg-white dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-xs text-zinc-900 dark:text-[#F4F2EC] placeholder:text-zinc-400 outline-none focus:border-[#947840] dark:focus:border-[#C8AC70] focus:ring-2 focus:ring-[#947840]/20 dark:focus:ring-[#C8AC70]/20 transition-all leading-relaxed';
const labelCls = 'block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1.5';
const primaryBtnCls =
  'goltree-gold-btn h-10 px-5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#947840]/60 dark:focus-visible:ring-[#C8AC70]/60 disabled:opacity-50 disabled:pointer-events-none';
const secondaryBtnCls =
  'h-10 px-4 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-[#FCFBFA] dark:bg-[#131317] text-zinc-700 dark:text-zinc-200 hover:border-[#947840]/60 dark:hover:border-[#C8AC70]/60 hover:bg-zinc-50 dark:hover:bg-white/[0.04] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#947840]/50 dark:focus-visible:ring-[#C8AC70]/50';

function MatteSwitch({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={`relative shrink-0 inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#947840]/60 dark:focus-visible:ring-[#C8AC70]/60 ${
        checked ? 'bg-[#947840] dark:bg-[#C8AC70]' : 'bg-zinc-300 dark:bg-zinc-700'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

/* ============================================================================
 * 1. WEBSITE & LANDING CMS WORKSPACE
 * ============================================================================ */
export function WebsiteCmsWorkspace({
  paymentMethods,
  onRefresh,
  onFlash,
}: {
  paymentMethods?: AdminPaymentMethod[];
  onRefresh?: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [cmsTab, setCmsTab] = useState<'SITE' | 'PAYMENT'>('SITE');
  const [form, setForm] = useState<LandingCmsConfig>(FALLBACK_CMS);
  const [savedSnapshot, setSavedSnapshot] = useState<LandingCmsConfig>(FALLBACK_CMS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [liveSiteUrl, setLiveSiteUrl] = useState('/');

  useEffect(() => {
    setLiveSiteUrl(getAppUrls().landing);
  }, []);

  const loadPublicCms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<PublicCmsResponse>('/api/cms/public');
      const merged: LandingCmsConfig = { ...FALLBACK_CMS, ...(res.cms || {}) };
      setForm(merged);
      setSavedSnapshot(merged);
    } catch {
      setForm(FALLBACK_CMS);
      setSavedSnapshot(FALLBACK_CMS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPublicCms();
  }, [loadPublicCms]);

  const patch = <K extends keyof LandingCmsConfig>(key: K, val: LandingCmsConfig[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: LandingCmsConfig = {
        ...form,
        announceText: form.announceText.trim(),
        announceCtaText: form.announceCtaText.trim(),
        announceCtaHref: form.announceCtaHref.trim() || '/register',
        heroBadge: form.heroBadge.trim(),
        heroTitle: form.heroTitle.trim(),
        heroHighlight: form.heroHighlight.trim(),
        heroSubtitle: form.heroSubtitle.trim(),
        heroPrimaryCta: form.heroPrimaryCta.trim(),
        heroSecondaryCta: form.heroSecondaryCta.trim(),
        companyName: form.companyName.trim(),
        supportEmail: form.supportEmail.trim(),
        companyAddress: form.companyAddress.trim(),
        riskDisclaimer: form.riskDisclaimer.trim(),
        socialTwitter: form.socialTwitter.trim(),
        socialTelegram: form.socialTelegram.trim(),
        socialInstagram: form.socialInstagram.trim(),
      };
      await apiFetch('/api/admin/settings', {
        method: 'POST',
        body: JSON.stringify({ settings: { 'cms.landing': payload } }),
      });
      setForm(payload);
      setSavedSnapshot(payload);
      onFlash('Website & Landing CMS published — synced live to goltree.com.', 'ok');
      if (onRefresh) await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to save Website CMS.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const visibilityItems: {
    key: 'showTicker' | 'showTerminalShowcase' | 'showAccountTiers' | 'showLiveMarkets' | 'showFeatures';
    title: string;
    desc: string;
  }[] = [
    {
      key: 'showTicker',
      title: 'Show Live Ticker',
      desc: 'Scrolling real-time Bid/Ask market strip beneath the hero header.',
    },
    {
      key: 'showTerminalShowcase',
      title: 'Show Terminal Showcase',
      desc: 'Interactive WebTrading chart & execution preview showcase section.',
    },
    {
      key: 'showAccountTiers',
      title: 'Show Account Tiers',
      desc: 'Standard, Pro, Raw Spread, and Zero account comparison cards.',
    },
    {
      key: 'showLiveMarkets',
      title: 'Show Live Markets Table',
      desc: 'Live Forex, Gold, Crypto, Indices & Stocks spread table with icons.',
    },
    {
      key: 'showFeatures',
      title: 'Show Features Grid',
      desc: 'Institutional execution, custody, instant withdrawals & platform pillars.',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header + MFD Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#947840] dark:text-[#D8BE86] mb-1">
            <Globe className="w-3.5 h-3.5" />
            Live Website Studio
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Plans &amp; Website CMS</h1>
          <p className="text-xs text-[#7C776D] dark:text-[#A6A298] mt-1 max-w-2xl">
            Edit announcement bars, hero copy, trust metrics, visible landing sections, legal footer details, and live checkout payment / UPI QR settings.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={liveSiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={secondaryBtnCls}
          >
            <span>View Live Site</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" />
          </a>
          {cmsTab === 'SITE' && (
            <button
              type="button"
              onClick={() => void loadPublicCms()}
              disabled={loading}
              className={secondaryBtnCls}
              title="Reload from server"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#947840] dark:text-[#D8BE86]' : ''}`} />
              <span>Reload</span>
            </button>
          )}
        </div>
      </div>

      {paymentMethods && (
        <div className="ac-tabs">
          <button
            type="button"
            onClick={() => setCmsTab('SITE')}
            className={cmsTab === 'SITE' ? 'on' : ''}
          >
            Website &amp; Landing Texts
          </button>
          <button
            type="button"
            onClick={() => setCmsTab('PAYMENT')}
            className={cmsTab === 'PAYMENT' ? 'on' : ''}
          >
            Payment &amp; UPI QR Settings
          </button>
        </div>
      )}

      {cmsTab === 'PAYMENT' && paymentMethods ? (
        <PaymentSettingsWorkspace
          paymentMethods={paymentMethods}
          onRefresh={onRefresh || (async () => {})}
          onFlash={onFlash}
          embedded
        />
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="flex justify-end">
            <button type="submit" disabled={saving || loading} className={primaryBtnCls}>
              <Check className="w-4 h-4" />
              <span>{saving ? 'Publishing…' : 'Save & Publish Live'}</span>
            </button>
          </div>

      {loading ? (
        <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-12 flex items-center justify-center gap-3 text-xs text-zinc-500">
          <div className="h-5 w-5 rounded-full border-2 border-zinc-600 border-t-[#947840] dark:border-t-[#C8AC70] animate-spin" />
          <span>Loading live landing page content…</span>
        </div>
      ) : (
        <>
          {/* 1. Announcement Bar */}
          <section className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200/80 dark:border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-xl bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] border border-[#806633]/25 flex items-center justify-center">
                  <Megaphone className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold">Announcement Bar</h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Top promotional ribbon pinned above the landing navigation bar.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    form.announceEnabled
                      ? 'bg-[#089981]/15 text-[#089981]'
                      : 'bg-zinc-200 dark:bg-white/[0.08] text-zinc-500'
                  }`}
                >
                  {form.announceEnabled ? 'Visible' : 'Hidden'}
                </span>
                <MatteSwitch
                  checked={form.announceEnabled}
                  onChange={(v) => patch('announceEnabled', v)}
                  ariaLabel="Enable announcement bar"
                />
              </div>
            </div>

            {form.announceEnabled && (
              <div className="rounded-xl px-4 py-2.5 bg-zinc-900 dark:bg-[#0E0E12] border border-[#947840]/30 dark:border-[#C8AC70]/30 text-[11px] text-zinc-200 flex flex-wrap items-center justify-center gap-2.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#947840] dark:bg-[#C8AC70]" />
                <span className="truncate">{form.announceText || 'Announcement preview text…'}</span>
                {form.announceCtaText && (
                  <span className="px-2 py-0.5 rounded-md bg-[#947840]/20 dark:bg-[#C8AC70]/20 text-[#947840] dark:text-[#D8BE86] font-bold">
                    {form.announceCtaText} →
                  </span>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-6">
                <label className={labelCls}>Banner Text</label>
                <input
                  type="text"
                  value={form.announceText}
                  onChange={(e) => patch('announceText', e.target.value)}
                  placeholder="Zero-commission Raw Spread accounts now live…"
                  className={inputCls}
                />
              </div>
              <div className="md:col-span-3">
                <label className={labelCls}>CTA Label</label>
                <input
                  type="text"
                  value={form.announceCtaText}
                  onChange={(e) => patch('announceCtaText', e.target.value)}
                  placeholder="Open Account"
                  className={inputCls}
                />
              </div>
              <div className="md:col-span-3">
                <label className={labelCls}>CTA URL</label>
                <input
                  type="text"
                  value={form.announceCtaHref}
                  onChange={(e) => patch('announceCtaHref', e.target.value)}
                  placeholder="/register"
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>
          </section>

          {/* 2. Hero Section */}
          <section className={cardCls}>
            <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-200/80 dark:border-white/[0.06]">
              <span className="h-9 w-9 rounded-xl bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] border border-[#806633]/25 flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold">Hero Section</h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Above-the-fold headline, champagne-gold highlight, subtitle, and primary action buttons.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className={labelCls}>Eyebrow Badge</label>
                <input
                  type="text"
                  value={form.heroBadge}
                  onChange={(e) => patch('heroBadge', e.target.value)}
                  placeholder="Institutional Multi-Asset Execution · 0.0 Pip Raw Spreads"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Headline</label>
                <input
                  type="text"
                  value={form.heroTitle}
                  onChange={(e) => patch('heroTitle', e.target.value)}
                  placeholder="Trade Global Markets with"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Highlighted Gold Text</label>
                <input
                  type="text"
                  value={form.heroHighlight}
                  onChange={(e) => patch('heroHighlight', e.target.value)}
                  placeholder="Precision & Matte Luxury."
                  className={`${inputCls} text-[#947840] dark:text-[#D8BE86] font-semibold`}
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelCls}>Subtitle</label>
                <textarea
                  rows={3}
                  value={form.heroSubtitle}
                  onChange={(e) => patch('heroSubtitle', e.target.value)}
                  placeholder="Access Forex, Gold, Crypto, Indices, and US Equities on Goltree…"
                  className={textareaCls}
                />
              </div>
              <div>
                <label className={labelCls}>Primary CTA Label</label>
                <input
                  type="text"
                  value={form.heroPrimaryCta}
                  onChange={(e) => patch('heroPrimaryCta', e.target.value)}
                  placeholder="Start Trading"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Secondary CTA Label</label>
                <input
                  type="text"
                  value={form.heroSecondaryCta}
                  onChange={(e) => patch('heroSecondaryCta', e.target.value)}
                  placeholder="Launch Web Terminal"
                  className={inputCls}
                />
              </div>
            </div>
          </section>

          {/* 3. Trust Metrics Strip (4 Stats) */}
          <section className={cardCls}>
            <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-200/80 dark:border-white/[0.06]">
              <span className="h-9 w-9 rounded-xl bg-[#089981]/15 text-[#089981] border border-[#089981]/25 flex items-center justify-center">
                <BarChart3 className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold">Trust Metrics Strip (4 KPIs)</h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Four proof-point statistics displayed prominently in the hero trust ribbon.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {(
                [
                  { idx: 1, valKey: 'stat1Value', lblKey: 'stat1Label' },
                  { idx: 2, valKey: 'stat2Value', lblKey: 'stat2Label' },
                  { idx: 3, valKey: 'stat3Value', lblKey: 'stat3Label' },
                  { idx: 4, valKey: 'stat4Value', lblKey: 'stat4Label' },
                ] as const
              ).map((item) => (
                <div
                  key={item.idx}
                  className="p-3.5 rounded-xl bg-white dark:bg-[#0E0E12] border border-zinc-200/80 dark:border-white/[0.07] space-y-2.5"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#947840] dark:text-[#D8BE86]">
                    Stat #{item.idx}
                  </div>
                  <div>
                    <label className={labelCls}>Value</label>
                    <input
                      type="text"
                      value={form[item.valKey]}
                      onChange={(e) => patch(item.valKey, e.target.value)}
                      className={`${inputCls} font-mono font-bold`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Label</label>
                    <input
                      type="text"
                      value={form[item.lblKey]}
                      onChange={(e) => patch(item.lblKey, e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Section Visibility Switches */}
          <section className={cardCls}>
            <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-200/80 dark:border-white/[0.06]">
              <span className="h-9 w-9 rounded-xl bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] border border-[#806633]/25 flex items-center justify-center">
                <LayoutTemplate className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold">Section Visibility Switches</h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Show or hide individual landing page blocks without redeploying.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {visibilityItems.map((item) => {
                const enabled = form[item.key];
                return (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-3.5 p-3.5 rounded-xl bg-white dark:bg-[#0E0E12] border border-zinc-200/80 dark:border-white/[0.07]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86] shrink-0" />
                        <span>{item.title}</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                    <MatteSwitch
                      checked={enabled}
                      onChange={(v) => patch(item.key, v)}
                      ariaLabel={item.title}
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* 5. Brand, Legal & Social Footer */}
          <section className={cardCls}>
            <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-200/80 dark:border-white/[0.06]">
              <span className="h-9 w-9 rounded-xl bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] border border-[#806633]/25 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold">Brand, Legal &amp; Social Footer</h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Corporate entity details, support email, CFD risk disclosure, and social links.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Company Name</label>
                <input
                  type="text"
                  value={form.companyName}
                  onChange={(e) => patch('companyName', e.target.value)}
                  placeholder="Goltree Markets Ltd"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Support Email</label>
                <input
                  type="email"
                  value={form.supportEmail}
                  onChange={(e) => patch('supportEmail', e.target.value)}
                  placeholder="support@goltree.com"
                  className={inputCls}
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelCls}>Registered Address</label>
                <input
                  type="text"
                  value={form.companyAddress}
                  onChange={(e) => patch('companyAddress', e.target.value)}
                  placeholder="14 Bishopsgate, London EC2N 4BQ, United Kingdom"
                  className={inputCls}
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelCls}>Risk Disclaimer</label>
                <textarea
                  rows={4}
                  value={form.riskDisclaimer}
                  onChange={(e) => patch('riskDisclaimer', e.target.value)}
                  placeholder="CFDs are complex instruments and come with a high risk of losing money rapidly…"
                  className={textareaCls}
                />
              </div>
              <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Twitter / X URL</label>
                  <input
                    type="url"
                    value={form.socialTwitter}
                    onChange={(e) => patch('socialTwitter', e.target.value)}
                    placeholder="https://x.com/goltree"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Telegram URL</label>
                  <input
                    type="url"
                    value={form.socialTelegram}
                    onChange={(e) => patch('socialTelegram', e.target.value)}
                    placeholder="https://t.me/goltree"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Instagram URL</label>
                  <input
                    type="url"
                    value={form.socialInstagram}
                    onChange={(e) => patch('socialInstagram', e.target.value)}
                    placeholder="https://instagram.com/goltree"
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Bottom Save Bar */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setForm(savedSnapshot)}
              className={secondaryBtnCls}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Unsaved Changes</span>
            </button>
            <button type="submit" disabled={saving} className={primaryBtnCls}>
              <Check className="w-4 h-4" />
              <span>{saving ? 'Publishing…' : 'Save & Publish Website CMS'}</span>
            </button>
          </div>
        </>
      )}
        </form>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. ACCESSIBILITY & LANGUAGES ADMIN STUDIO
 *    Goltree Global Accessibility & Translation Controls
 * ============================================================================ */
const A11Y_PLACES: {
  key: keyof AccessibilityConfig['places'];
  title: string;
  desc: string;
}[] = [
  {
    key: 'public',
    title: 'Website / Landing',
    desc: 'Homepage, markets, pricing, accessibility statement, and every public page.',
  },
  {
    key: 'app',
    title: 'Client Dashboard',
    desc: 'Personal Area, accounts, wallets, deposits, withdrawals, KYC, and support.',
  },
  {
    key: 'terminal',
    title: 'Trading Terminal',
    desc: 'Off by default so the floating button and translation bar never obscure charts.',
  },
  {
    key: 'admin',
    title: 'Admin Console',
    desc: 'This admin command center, for you and your brokerage operations team.',
  },
];

const A11Y_FEATURES: {
  key: keyof AccessibilityConfig['features'];
  label: string;
  hint: string;
}[] = [
  { key: 'translate', label: 'Google Translation', hint: 'Instant multi-language page translation' },
  { key: 'readAloud', label: 'Read Aloud', hint: 'Click or select text to speak aloud' },
  { key: 'textSize', label: 'Text Size', hint: 'Scale typography up for comfortable reading' },
  { key: 'lineHeight', label: 'Line Height', hint: 'Increase vertical breathing room between lines' },
  { key: 'letterSpacing', label: 'Letter Spacing', hint: 'Widen tracking for clearer character shapes' },
  { key: 'dyslexiaFont', label: 'Dyslexia Font', hint: 'Switch to dyslexia-friendly readable lettering' },
  { key: 'highContrast', label: 'High Contrast', hint: 'Boost foreground/background contrast ratio' },
  { key: 'readingGuide', label: 'Reading Guide', hint: 'Horizontal focus ruler following pointer' },
  { key: 'bigCursor', label: 'Big Cursor', hint: 'Enlarged high-visibility pointer cursor' },
  { key: 'highlightLinks', label: 'Highlight Links', hint: 'Underline & emphasize clickable links' },
  { key: 'pauseAnimations', label: 'Pause Animations', hint: 'Stop motion, tickers, and transitions' },
  { key: 'colorFilters', label: 'Color Filters', hint: 'Grayscale & color-blindness friendly filters' },
  { key: 'profiles', label: '1-Tap Profiles', hint: 'Low Vision, Dyslexia, ADHD, Motor presets' },
];

export function AccessibilityWorkspace({
  onRefresh,
  onFlash,
}: {
  onRefresh?: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [form, setForm] = useState<AccessibilityConfig>(FALLBACK_A11Y);
  const [savedSnapshot, setSavedSnapshot] = useState<AccessibilityConfig>(FALLBACK_A11Y);
  const [languages, setLanguages] = useState<readonly LanguageOption[]>(FALLBACK_LANGUAGES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [a11yPageUrl, setA11yPageUrl] = useState('/accessibility');

  useEffect(() => {
    const landing = getAppUrls().landing;
    setA11yPageUrl(landing === '/' ? '/accessibility' : `${landing}/accessibility`);
  }, []);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<PublicCmsResponse>('/api/cms/public');
      if (res.availableLanguages && res.availableLanguages.length > 0) {
        setLanguages(res.availableLanguages);
      }
      const raw = res.a11y || {};
      const merged: AccessibilityConfig = {
        ...FALLBACK_A11Y,
        ...raw,
        places: { ...FALLBACK_A11Y.places, ...(raw.places || {}) },
        features: { ...FALLBACK_A11Y.features, ...(raw.features || {}) },
        languages:
          Array.isArray(raw.languages) && raw.languages.length > 0
            ? Array.from(new Set(['en', ...raw.languages]))
            : FALLBACK_A11Y.languages,
      };
      setForm(merged);
      setSavedSnapshot(merged);
    } catch {
      setForm(FALLBACK_A11Y);
      setSavedSnapshot(FALLBACK_A11Y);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const togglePlace = (key: keyof AccessibilityConfig['places']) => {
    setForm((prev) => ({
      ...prev,
      places: { ...prev.places, [key]: !prev.places[key] },
    }));
  };

  const toggleFeature = (key: keyof AccessibilityConfig['features']) => {
    setForm((prev) => ({
      ...prev,
      features: { ...prev.features, [key]: !prev.features[key] },
    }));
  };

  const setAllFeatures = (val: boolean) => {
    setForm((prev) => ({
      ...prev,
      features: {
        translate: val,
        readAloud: val,
        textSize: val,
        lineHeight: val,
        letterSpacing: val,
        dyslexiaFont: val,
        highContrast: val,
        readingGuide: val,
        bigCursor: val,
        highlightLinks: val,
        pauseAnimations: val,
        colorFilters: val,
        profiles: val,
      },
    }));
  };

  const toggleLanguage = (code: string) => {
    if (code === 'en') return; // English is always locked ON
    setForm((prev) => {
      const has = prev.languages.includes(code);
      const next = has
        ? prev.languages.filter((c) => c !== code)
        : [...prev.languages, code];
      return { ...prev, languages: Array.from(new Set(['en', ...next])) };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const clampedOffset = Math.min(400, Math.max(8, Math.round(Number(form.offsetPx) || 84)));
      const payload: AccessibilityConfig = {
        ...form,
        offsetPx: clampedOffset,
        languages: Array.from(new Set(['en', ...form.languages])),
        statement: form.statement.trim(),
        contactEmail: form.contactEmail.trim(),
      };
      await apiFetch('/api/admin/settings', {
        method: 'POST',
        body: JSON.stringify({ settings: { 'a11y.config': payload } }),
      });
      setForm(payload);
      setSavedSnapshot(payload);
      try {
        localStorage.removeItem('goltree_a11y_cfg');
        localStorage.removeItem('gt_a11y_cfg');
        window.dispatchEvent(new CustomEvent('goltree:a11y-updated', { detail: payload }));
      } catch {
        // ignore storage errors
      }
      onFlash('Accessibility & Language studio settings saved — active immediately.', 'ok');
      if (onRefresh) await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to save accessibility settings.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const activeFeaturesCount = Object.values(form.features).filter(Boolean).length;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#089981] mb-1">
            <Accessibility className="w-3.5 h-3.5" />
            Accessibility &amp; Multi-Language Studio
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Accessibility &amp; Languages</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-2xl">
            Configure the floating accessibility &amp; translation widget across goltree.com, Personal Area, WebTrading, and Admin Console. Traders open it via the floating button or{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-zinc-200/80 dark:bg-white/[0.08] font-mono text-[10px]">
              Alt + A
            </kbd>
            .
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={a11yPageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={secondaryBtnCls}
          >
            <span>Public Statement</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" />
          </a>
          <button
            type="button"
            onClick={() => void loadConfig()}
            disabled={loading}
            className={secondaryBtnCls}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#947840] dark:text-[#D8BE86]' : ''}`} />
            <span>Reload</span>
          </button>
          <button type="submit" disabled={saving || loading} className={primaryBtnCls}>
            <Check className="w-4 h-4" />
            <span>{saving ? 'Saving…' : 'Save All Settings'}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-12 flex items-center justify-center gap-3 text-xs text-zinc-500">
          <div className="h-5 w-5 rounded-full border-2 border-zinc-600 border-t-[#947840] dark:border-t-[#C8AC70] animate-spin" />
          <span>Loading accessibility configuration…</span>
        </div>
      ) : (
        <>
          {/* 1. Master Switch, Placement & Position */}
          <section className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200/80 dark:border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-xl bg-[#089981]/15 text-[#089981] border border-[#089981]/25 flex items-center justify-center">
                  <Accessibility className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <span>Accessibility &amp; Language Panel</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        form.enabled
                          ? 'bg-[#089981]/15 text-[#089981]'
                          : 'bg-[#E11D48]/15 text-[#E11D48]'
                      }`}
                    >
                      {form.enabled ? 'On' : 'Off'}
                    </span>
                  </h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Master switch, surface visibility, and floating trigger button placement.
                  </p>
                </div>
              </div>
              <MatteSwitch
                checked={form.enabled}
                onChange={(v) => setForm((p) => ({ ...p, enabled: v }))}
                ariaLabel="Toggle Accessibility & Language Panel"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-[#0E0E12] border border-zinc-200/80 dark:border-white/[0.07] text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              <strong className="text-zinc-900 dark:text-white">Master Switch:</strong> When switched
              Off, the floating accessibility button disappears everywhere and active overrides pause
              (traders&apos; saved preferences are preserved and return when re-enabled).
            </div>

            {/* Where it shows */}
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-2.5">
                Where it shows
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {A11Y_PLACES.map((place) => {
                  const checked = form.places[place.key];
                  return (
                    <label
                      key={place.key}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all select-none ${
                        checked
                          ? 'bg-[#947840]/[0.07] dark:bg-[#C8AC70]/[0.08] border-[#947840]/45 dark:border-[#C8AC70]/45'
                          : 'bg-white dark:bg-[#0E0E12] border-zinc-200/80 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.15]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePlace(place.key)}
                        className="mt-0.5 h-4 w-4 rounded accent-[#806633] shrink-0 cursor-pointer"
                      />
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-zinc-900 dark:text-white">
                          {place.title}
                        </span>
                        <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                          {place.desc}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Button Position & Offset */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className={labelCls}>Button Position</label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { val: 'left', label: 'Bottom Left' },
                      { val: 'right', label: 'Bottom Right' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, position: opt.val }))}
                      className={`h-10 rounded-xl text-xs font-bold border transition-all ${
                        form.position === opt.val
                          ? 'goltree-gold-btn'
                          : 'bg-white dark:bg-[#0E0E12] border-zinc-200 dark:border-white/[0.1] text-zinc-600 dark:text-zinc-400 hover:border-[#947840]/50 dark:hover:border-[#C8AC70]/50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className={labelCls}>Distance from Bottom (px)</label>
                <input
                  type="number"
                  min={8}
                  max={400}
                  value={form.offsetPx}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, offsetPx: Number(e.target.value) || 0 }))
                  }
                  className={`${inputCls} font-mono`}
                />
                <p className="text-[11px] text-zinc-500 mt-1">
                  Recommended 72–96 px. On mobile phones it sits cleanly above bottom navigation.
                </p>
              </div>
            </div>
          </section>

          {/* 2. Tools Traders Get */}
          <section className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200/80 dark:border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-xl bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] border border-[#806633]/25 flex items-center justify-center">
                  <Sliders className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold">
                    Tools Traders Get ({activeFeaturesCount} / {A11Y_FEATURES.length})
                  </h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Untick any control to hide it from the panel and stop it from applying.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAllFeatures(true)}
                  className="h-8 px-3 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#0E0E12] hover:border-[#947840] dark:hover:border-[#C8AC70] text-[11px] font-semibold transition-colors"
                >
                  Enable All
                </button>
                <button
                  type="button"
                  onClick={() => setAllFeatures(false)}
                  className="h-8 px-3 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#0E0E12] hover:border-[#E11D48] text-[11px] font-semibold transition-colors"
                >
                  Disable All
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {A11Y_FEATURES.map((feat) => {
                const checked = form.features[feat.key];
                return (
                  <label
                    key={feat.key}
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all select-none ${
                      checked
                        ? 'bg-[#947840]/[0.06] dark:bg-[#C8AC70]/[0.07] border-[#947840]/40 dark:border-[#C8AC70]/40'
                        : 'bg-white dark:bg-[#0E0E12] border-zinc-200/80 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.15]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFeature(feat.key)}
                      className="mt-0.5 h-4 w-4 rounded accent-[#806633] shrink-0 cursor-pointer"
                    />
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-zinc-900 dark:text-white">
                        {feat.label}
                      </span>
                      <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {feat.hint}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          {/* 3. Translation Languages (14 Selectable Pill Chips) */}
          <section className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200/80 dark:border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-xl bg-[#089981]/15 text-[#089981] border border-[#089981]/25 flex items-center justify-center">
                  <Languages className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold">
                    Translation Languages ({form.languages.length} / {languages.length} selected)
                  </h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    English is always locked ON. Tap any language pill to include or exclude it.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({ ...p, languages: languages.map((l) => l.code) }))
                  }
                  className="h-8 px-3 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#0E0E12] hover:border-[#947840] dark:hover:border-[#C8AC70] text-[11px] font-semibold transition-colors"
                >
                  Select All 14
                </button>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, languages: ['en'] }))}
                  className="h-8 px-3 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#0E0E12] hover:border-zinc-400 text-[11px] font-semibold transition-colors"
                >
                  English Only
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {languages.map((lang) => {
                const isEn = lang.code === 'en';
                const selected = isEn || form.languages.includes(lang.code);
                return (
                  <button
                    key={lang.code}
                    type="button"
                    disabled={isEn}
                    onClick={() => toggleLanguage(lang.code)}
                    aria-pressed={selected}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs transition-all duration-150 ${
                      isEn
                        ? 'bg-[#947840]/18 dark:bg-[#C8AC70]/18 border-[#947840]/55 dark:border-[#C8AC70]/55 text-zinc-900 dark:text-[#F4F2EC] cursor-default'
                        : selected
                        ? 'bg-[#947840] dark:bg-[#C8AC70] border-[#947840]/40 dark:border-[#C8AC70]/40 text-[#FAF9F6] shadow-xs active:scale-[0.98]'
                        : 'bg-white dark:bg-[#0E0E12] border-zinc-200 dark:border-white/[0.1] text-zinc-600 dark:text-zinc-400 hover:border-[#947840]/60 dark:hover:border-[#C8AC70]/60 hover:text-zinc-900 dark:hover:text-white active:scale-[0.98]'
                    }`}
                  >
                    {isEn ? (
                      <Lock className="w-3 h-3 text-[#947840] dark:text-[#D8BE86]" />
                    ) : selected ? (
                      <Check className="w-3 h-3" />
                    ) : null}
                    <span className="font-bold notranslate" translate="no">
                      {lang.native}
                    </span>
                    <span
                      className={`text-[11px] ${
                        selected && !isEn ? 'text-[#FAF9F6]/80' : 'text-zinc-400'
                      }`}
                    >
                      {lang.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Uses Google Website Translator loaded on demand only when a trader selects a non-English language.
            </p>
          </section>

          {/* 4. Public Accessibility Statement */}
          <section className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200/80 dark:border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-xl bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] border border-[#806633]/25 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold">Public Accessibility Statement</h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Published on <code className="font-mono text-[#947840] dark:text-[#D8BE86]">/accessibility</code> for regulatory &amp; trader transparency.
                  </p>
                </div>
              </div>
              <a
                href={a11yPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-[#947840] dark:text-[#D8BE86] hover:underline inline-flex items-center gap-1"
              >
                <span>Open /accessibility</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="space-y-4">
              <div>
                <label className={labelCls}>Accessibility Statement Copy</label>
                <textarea
                  rows={5}
                  value={form.statement}
                  onChange={(e) => setForm((p) => ({ ...p, statement: e.target.value }))}
                  placeholder="Describe your commitment to accessible trading and how traders can request accommodations…"
                  className={textareaCls}
                />
              </div>
              <div className="max-w-md">
                <label className={labelCls}>Accessibility Contact Email</label>
                <input
                  type="email"
                  value={form.contactEmail}
                  onChange={(e) => setForm((p) => ({ ...p, contactEmail: e.target.value }))}
                  placeholder="accessibility@goltree.com"
                  className={inputCls}
                />
              </div>
            </div>
          </section>

          {/* Bottom Save Bar */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setForm(savedSnapshot)}
              className={secondaryBtnCls}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Unsaved Changes</span>
            </button>
            <button type="submit" disabled={saving} className={primaryBtnCls}>
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving…' : 'Save Accessibility Settings'}</span>
            </button>
          </div>
        </>
      )}
    </form>
  );
}
