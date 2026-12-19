'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Cpu,
  Globe,
  Layers,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { InstrumentIcon } from '@/components/InstrumentIcon';
import { Badge, Button, Card, IconBadge } from '@/components/ui/AppleUI';
import { getAppUrls } from '@/lib/urls';

interface LandingCmsClient {
  announceEnabled: boolean;
  announceText: string;
  announceCtaText: string;
  announceCtaHref: string;
  heroBadge: string;
  heroTitle: string;
  heroHighlight: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  stat1Value: string;
  stat1Label: string;
  stat2Value: string;
  stat2Label: string;
  stat3Value: string;
  stat3Label: string;
  stat4Value: string;
  stat4Label: string;
  showTicker: boolean;
  showTerminalShowcase: boolean;
  showAccountTiers: boolean;
  showLiveMarkets: boolean;
  showFeatures: boolean;
  supportEmail: string;
  companyName: string;
  companyAddress: string;
  riskDisclaimer: string;
  socialTwitter: string;
  socialTelegram: string;
  socialInstagram: string;
}

interface LiveQuote {
  symbol: string;
  name: string;
  category: string;
  digits: number;
  bid: number;
  ask: number;
  mid: number;
  spread: number;
  changePct: number;
  marketOpen: boolean;
}

const DEFAULT_CMS: LandingCmsClient = {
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

const TICKER_SYMBOLS = ['XAUUSD', 'BTCUSD', 'ETHUSD', 'EURUSD', 'GBPUSD', 'US500', 'USTEC', 'NVDA'] as const;

const MARKET_CATEGORIES = [
  { id: 'ALL', label: 'All' },
  { id: 'FOREX', label: 'Forex' },
  { id: 'METALS', label: 'Metals' },
  { id: 'CRYPTO', label: 'Crypto' },
  { id: 'INDICES', label: 'Indices' },
  { id: 'STOCKS', label: 'Stocks' },
  { id: 'ENERGIES', label: 'Energies' },
] as const;

const ACCOUNT_TIERS = [
  {
    id: 'STANDARD',
    name: 'Standard',
    tag: 'All-in-One',
    minDeposit: '$10',
    spread: 'From 0.2 pips',
    commission: 'No commission',
    leverage: 'Up to 1:2000',
    featured: false,
    icon: Layers,
    tone: 'blue' as const,
    perks: ['Zero trading commission', 'All 32 global instruments', 'Swap-free option available', 'Instant demo & live switching'],
  },
  {
    id: 'RAW_SPREAD',
    name: 'Raw Spread',
    tag: 'Most Popular',
    minDeposit: '$200',
    spread: 'From 0.0 pips',
    commission: '$3.50 / lot',
    leverage: 'Up to 1:2000',
    featured: true,
    icon: Zap,
    tone: 'amber' as const,
    perks: ['Ultra-tight institutional raw feed', 'Fixed transparent $3.50/lot fee', 'Engineered for scalping & EAs', 'Sub-18ms Equinix execution'],
  },
  {
    id: 'ZERO',
    name: 'Zero',
    tag: 'Precision',
    minDeposit: '$200',
    spread: '0.0 pips*',
    commission: '$4.00 / lot',
    leverage: 'Up to 1:2000',
    featured: false,
    icon: Activity,
    tone: 'emerald' as const,
    perks: ['0.0 spread on top 30 instruments', 'Zero spread markup on majors', 'Ideal for high-frequency entries', 'Deep multi-bank order book'],
  },
  {
    id: 'PRO',
    name: 'Pro',
    tag: 'Zero Fee',
    minDeposit: '$200',
    spread: 'From 0.1 pips',
    commission: 'No commission',
    leverage: 'Up to 1:2000',
    featured: false,
    icon: Sparkles,
    tone: 'violet' as const,
    perks: ['Instant market execution', 'Tight spreads, zero commission', 'Priority 24/7 account desk', 'Negative balance protection'],
  },
];

const INSTITUTIONAL_FEATURES = [
  {
    title: 'Sub-18ms Execution Engine',
    desc: 'Orders route directly across low-latency matching infrastructure with deterministic fills and zero dealing-desk intervention.',
    icon: Zap,
    tone: 'amber' as const,
  },
  {
    title: 'Deep Multi-Tier Liquidity',
    desc: 'Aggregated institutional pricing on Forex, Spot Gold, Crypto, Indices, and US Equities for tight spreads during peak volatility.',
    icon: Globe,
    tone: 'blue' as const,
  },
  {
    title: '24/7 Instant Withdrawals',
    desc: 'Automated treasury rails process USDT, bank card, and local payouts around the clock without manual desk delays.',
    icon: Wallet,
    tone: 'emerald' as const,
  },
  {
    title: 'TradingView Pro Terminal',
    desc: 'Full browser workspace with synchronized multi-timeframe charts, one-click order tickets, and real-time P&L telemetry.',
    icon: Cpu,
    tone: 'violet' as const,
  },
  {
    title: 'Segregated Client Custody',
    desc: 'Client funds are held in segregated tier-1 accounts protected by negative balance guardrails and hardware-grade 2FA.',
    icon: ShieldCheck,
    tone: 'cyan' as const,
  },
  {
    title: 'Precision Risk Architecture',
    desc: 'Configure stop-loss, take-profit, margin alerts, and account leverage per strategy across unlimited live and demo accounts.',
    icon: Lock,
    tone: 'rose' as const,
  },
];

function formatPrice(value: number, digits: number): string {
  if (!Number.isFinite(value)) return '—';
  const d = Math.max(0, Math.min(digits, 5));
  if (Math.abs(value) >= 1000) {
    return value.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  return value.toFixed(d);
}

function formatSpread(spread: number, digits: number): string {
  if (!Number.isFinite(spread)) return '—';
  if (digits >= 4) {
    return `${(spread * 10000).toFixed(1)} pips`;
  }
  if (digits === 3) {
    return `${(spread * 100).toFixed(1)} pips`;
  }
  return spread.toFixed(Math.min(digits, 2));
}

export default function HomePage() {
  const [urls, setUrls] = useState(() => getAppUrls(''));
  const [cms, setCms] = useState<LandingCmsClient>(DEFAULT_CMS);
  const [quotes, setQuotes] = useState<LiveQuote[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setUrls(getAppUrls(window.location.host));
  }, []);

  // Load live Admin CMS configuration
  useEffect(() => {
    let active = true;
    fetch('/api/cms/public', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.cms) {
          setCms((prev) => ({ ...prev, ...data.cms }));
        }
      })
      .catch(() => {
        /* keep default CMS */
      });
    return () => {
      active = false;
    };
  }, []);

  // Poll live real-time market quotes
  useEffect(() => {
    let active = true;
    const loadQuotes = async () => {
      try {
        const res = await fetch('/api/market/quotes?accountType=STANDARD', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data?.quotes)) {
          setQuotes(data.quotes as LiveQuote[]);
        }
      } catch {
        /* ignore transient poll error */
      }
    };
    void loadQuotes();
    const timer = setInterval(loadQuotes, 4500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const tickerQuotes = useMemo(() => {
    const bySymbol = new Map(quotes.map((q) => [q.symbol, q]));
    return TICKER_SYMBOLS.map((sym) => {
      const found = bySymbol.get(sym);
      if (found) return found;
      return {
        symbol: sym,
        name: sym,
        category: sym === 'XAUUSD' ? 'METALS' : sym.endsWith('USD') && sym.length === 6 ? 'FOREX' : 'INDICES',
        digits: sym === 'EURUSD' || sym === 'GBPUSD' ? 5 : 2,
        bid: 0,
        ask: 0,
        mid: 0,
        spread: 0,
        changePct: 0,
        marketOpen: true,
      };
    });
  }, [quotes]);

  const filteredQuotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quotes.filter((item) => {
      if (activeCategory !== 'ALL' && item.category !== activeCategory) return false;
      if (q && !item.symbol.toLowerCase().includes(q) && !item.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [quotes, activeCategory, searchQuery]);

  const resolveAnnounceHref = (href: string) => {
    if (href === '/register') return urls.register;
    if (href === '/login') return urls.login;
    if (href === '/webtrading') return urls.terminal;
    return href || urls.register;
  };

  const heroStats = [
    { value: cms.stat1Value, label: cms.stat1Label },
    { value: cms.stat2Value, label: cms.stat2Label },
    { value: cms.stat3Value, label: cms.stat3Label },
    { value: cms.stat4Value, label: cms.stat4Label },
  ];

  return (
    <div className="min-h-screen bg-[#F2F1EE] dark:bg-[#0C0C0E] text-stone-900 dark:text-[#F1F0EC] overflow-x-clip hero-mesh">
      {/* 1. Optional CMS Announcement Bar */}
      {cms.announceEnabled && cms.announceText && (
        <div className="bg-[#9A8050]/15 dark:bg-[#9E8453]/14 border-b border-[#9E8453]/28 px-4 py-2 text-center">
          <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5 text-stone-800 dark:text-[#EAE7DF] font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-[#9E8453] dark:bg-[#D4BA87]" />
              <span>{cms.announceText}</span>
            </span>
            {cms.announceCtaText && (
              <Link
                href={resolveAnnounceHref(cms.announceCtaHref)}
                className="inline-flex items-center gap-1 font-bold text-[#7F6639] dark:text-[#D8BE88] hover:underline whitespace-nowrap"
              >
                <span>{cms.announceCtaText}</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            )}
          </div>
        </div>
      )}

      {/* 2. Floating Apple-Minimal Header */}
      <PublicHeader />

      <main>
        {/* 3. Apple-Minimal Matte Luxury Hero */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-12 sm:pt-20 pb-14 sm:pb-20">
          <div className="max-w-4xl mx-auto text-center space-y-6">
            {cms.heroBadge && (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FAF9F7]/90 dark:bg-[#141418]/90 border border-stone-300/80 dark:border-[#C2A773]/25 text-[11px] sm:text-xs font-semibold text-stone-700 dark:text-[#D8BE88] shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-[#4DA37E] animate-pulse shrink-0" />
                <span>{cms.heroBadge}</span>
              </div>
            )}

            <h1 className="text-4xl min-[400px]:text-5xl sm:text-6xl lg:text-[68px] font-bold tracking-[-0.035em] leading-[1.06] text-stone-900 dark:text-[#F5F4F0]">
              {cms.heroTitle}{' '}
              <span className="text-[#947A49] dark:text-[#C8AD79]">{cms.heroHighlight}</span>
            </h1>

            <p className="mx-auto max-w-2xl text-sm sm:text-base lg:text-lg text-stone-600 dark:text-[#A4A198] leading-relaxed">
              {cms.heroSubtitle}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
              <Link href={urls.register} className="w-full sm:w-auto">
                <Button variant="gold" size="lg" className="w-full sm:w-auto rounded-full px-7 py-3 text-sm">
                  <span>{cms.heroPrimaryCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link href={urls.terminal} className="w-full sm:w-auto">
                <Button
                  variant="secondary"
                  size="lg"
                  className="w-full sm:w-auto rounded-full px-7 py-3 text-sm"
                >
                  <Activity className="w-4 h-4 text-[#947A49] dark:text-[#C2A773]" />
                  <span>{cms.heroSecondaryCta}</span>
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-3 text-[11px] sm:text-xs text-stone-500 dark:text-[#8E8C84]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#9E8453] dark:text-[#C2A773]" />
                Segregated Client Custody
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#9E8453] dark:text-[#C2A773]" />
                24/7 Automated Payouts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#9E8453] dark:text-[#C2A773]" />
                Negative Balance Protection
              </span>
            </div>
          </div>

          {/* 4 Minimalist Metric Cards */}
          <div className="mt-12 sm:mt-16 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {heroStats.map((st, idx) => (
              <div
                key={`${st.label}-${idx}`}
                className="p-4 sm:p-6 rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.07] flex flex-col justify-between"
              >
                <div className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-stone-900 dark:text-[#F5F4F0]">
                  {st.value}
                </div>
                <div className="text-[11px] sm:text-xs font-medium text-stone-500 dark:text-[#98968F] mt-1.5">
                  {st.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Live Market Ticker Strip */}
        {cms.showTicker && (
          <section aria-label="Live market quotes" className="border-y border-stone-300/70 dark:border-white/[0.07] bg-[#FAF9F7]/75 dark:bg-[#111115]/85">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4">
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-0.5">
                {tickerQuotes.map((q) => {
                  const positive = q.changePct >= 0;
                  return (
                    <Link
                      key={q.symbol}
                      href={urls.terminalWith({ symbol: q.symbol })}
                      className="group shrink-0 min-w-[176px] sm:min-w-[188px] px-3.5 py-2.5 rounded-2xl bg-[#F2F1EE] dark:bg-[#16161B] border border-stone-300/70 dark:border-white/[0.07] hover:border-[#9E8453]/60 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <InstrumentIcon symbol={q.symbol} category={q.category} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-stone-900 dark:text-[#F1F0EC] group-hover:text-[#947A49] dark:group-hover:text-[#D4BA87] transition-colors">
                            {q.symbol}
                          </div>
                          <div className="text-xs font-mono font-semibold tabular-nums text-stone-700 dark:text-[#D5D2CA]">
                            {q.bid > 0 ? formatPrice(q.bid, q.digits) : 'Live'}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-mono font-semibold tabular-nums px-1.5 py-0.5 rounded-md ${
                          positive
                            ? 'bg-[#4DA37E]/14 text-[#347D5F] dark:text-[#6AB896]'
                            : 'bg-[#C9626A]/14 text-[#A1454D] dark:text-[#D98289]'
                        }`}
                      >
                        {positive ? '+' : ''}
                        {q.changePct.toFixed(2)}%
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 5. Framed Terminal Showcase */}
        {cms.showTerminalShowcase && (
          <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-24">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 sm:mb-10">
              <div className="max-w-2xl space-y-3">
                <Badge tone="amber">Goltree Web Terminal</Badge>
                <h2 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
                  Institutional charting,{' '}
                  <span className="text-[#947A49] dark:text-[#C8AD79]">engineered for zero friction.</span>
                </h2>
                <p className="text-sm sm:text-base text-stone-600 dark:text-[#98968F]">
                  Execute directly from TradingView Advanced Charts with depth-aware bid/ask controls, live margin telemetry, and instant multi-account switching.
                </p>
              </div>
              <Link href={urls.terminal} className="shrink-0">
                <Button variant="gold" size="md" className="rounded-full px-5">
                  <span>Launch Web Terminal</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>

            {/* Matte Obsidian Window Frame */}
            <div className="rounded-3xl bg-[#111115] border border-stone-300/80 dark:border-white/[0.09] shadow-[0_32px_70px_-30px_rgba(0,0,0,0.75)] overflow-hidden">
              {/* macOS-style minimal obsidian chrome */}
              <div className="px-4 sm:px-5 h-11 border-b border-white/[0.07] bg-[#16161C] flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                </div>
                <div className="px-3 py-1 rounded-full bg-[#0E0E12] border border-white/[0.06] text-[11px] font-mono text-[#A8A59D] truncate max-w-[65%]">
                  tv.goltree.com · Live Execution Terminal
                </div>
                <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-[#6AB896]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#4DA37E] animate-pulse" />
                  <span>Connected</span>
                </div>
              </div>

              {/* Preview Image */}
              <div className="relative bg-[#0C0C0E]">
                <img
                  src="/images/terminal-preview.png"
                  alt="Goltree Web Trading Terminal with live TradingView charts and one-click order ticket"
                  className="w-full h-auto block object-cover"
                />
              </div>

              {/* Matte Gold Callout Chips Strip */}
              <div className="px-4 sm:px-6 py-4 bg-[#141418] border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    'TradingView Advanced Charts',
                    '1-Click Buy / Sell Ticket',
                    '< 18ms Execution',
                    '32 Global Instruments',
                  ].map((chip) => (
                    <span
                      key={chip}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#9E8453]/14 border border-[#C2A773]/25 text-[11px] font-semibold text-[#D8BE88]"
                    >
                      <Check className="w-3 h-3" />
                      <span>{chip}</span>
                    </span>
                  ))}
                </div>
                <Link
                  href={urls.terminal}
                  className="text-xs font-semibold text-[#D8BE88] hover:text-white inline-flex items-center gap-1 transition-colors"
                >
                  <span>Open live workspace</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* 6. Four Account Tiers */}
        {cms.showAccountTiers && (
          <section className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-10">
              <div className="max-w-xl space-y-2.5">
                <Badge tone="neutral">Account Architecture</Badge>
                <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">
                  Four precision tiers.{' '}
                  <span className="text-[#947A49] dark:text-[#C8AD79]">One seamless portal.</span>
                </h2>
                <p className="text-sm sm:text-base text-stone-600 dark:text-[#98968F]">
                  Select raw spreads, zero-commission execution, or professional pricing — switch or open additional accounts in seconds.
                </p>
              </div>
              <Link
                href="/accounts"
                className="text-xs sm:text-sm font-semibold text-[#947A49] dark:text-[#C8AD79] hover:underline inline-flex items-center gap-1"
              >
                <span>Compare full specifications</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {ACCOUNT_TIERS.map((tier) => {
                const Icon = tier.icon;
                return (
                  <div
                    key={tier.id}
                    className={`rounded-2xl p-5 sm:p-6 flex flex-col justify-between transition-colors ${
                      tier.featured
                        ? 'bg-[#FAF9F7] dark:bg-[#17161B] border-2 border-[#9E8453]/70 dark:border-[#C2A773]/60 shadow-[0_16px_40px_-24px_rgba(158,132,83,0.45)]'
                        : 'bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.07]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <IconBadge tone={tier.tone} size="md">
                          <Icon className="w-4 h-4" />
                        </IconBadge>
                        <Badge tone={tier.featured ? 'amber' : 'neutral'}>{tier.tag}</Badge>
                      </div>

                      <div>
                        <h3 className="text-lg font-bold tracking-tight">{tier.name}</h3>
                        <div className="text-2xl font-bold tabular-nums text-[#947A49] dark:text-[#D4BA87] mt-1">
                          {tier.spread}
                        </div>
                        <div className="text-xs text-stone-500 dark:text-[#98968F] mt-0.5">
                          {tier.commission}
                        </div>
                      </div>

                      <div className="py-3 border-y border-stone-200/80 dark:border-white/[0.06] space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-stone-500 dark:text-[#98968F]">Min deposit</span>
                          <span className="font-semibold tabular-nums">{tier.minDeposit}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-stone-500 dark:text-[#98968F]">Max leverage</span>
                          <span className="font-semibold tabular-nums">{tier.leverage}</span>
                        </div>
                      </div>

                      <ul className="space-y-2">
                        {tier.perks.map((perk) => (
                          <li
                            key={perk}
                            className="flex items-start gap-2 text-xs text-stone-600 dark:text-[#B5B2AA]"
                          >
                            <Check className="w-3.5 h-3.5 text-[#9E8453] dark:text-[#C2A773] shrink-0 mt-0.5" />
                            <span>{perk}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link href={urls.register} className="block mt-6">
                      <Button
                        variant={tier.featured ? 'gold' : 'secondary'}
                        size="md"
                        className="w-full rounded-xl"
                      >
                        Open {tier.name}
                      </Button>
                    </Link>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 7. Interactive Live Markets Table */}
        {cms.showLiveMarkets && (
          <section className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-6">
              <div className="space-y-2">
                <Badge tone="green">Live Market Feed</Badge>
                <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">
                  Real-time spreads across{' '}
                  <span className="text-[#947A49] dark:text-[#C8AD79]">32 global instruments.</span>
                </h2>
              </div>

              <div className="relative w-full lg:w-64">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search symbol (e.g. XAUUSD)..."
                  aria-label="Search market instruments"
                  className="w-full pl-9 pr-3.5 py-2 rounded-xl text-xs sm:text-sm bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.08] text-stone-900 dark:text-[#F1F0EC] placeholder:text-stone-400 focus:outline-none focus:border-[#9E8453]"
                />
              </div>
            </div>

            {/* Category Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-4">
              {MARKET_CATEGORIES.map((cat) => {
                const active = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors border ${
                      active
                        ? 'goltree-gold-btn'
                        : 'bg-[#FAF9F7] dark:bg-[#141418] text-stone-600 dark:text-[#98968F] border-stone-300/70 dark:border-white/[0.07] hover:border-[#9E8453]/50 hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Table Card */}
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-stone-200/80 dark:border-white/[0.07] text-[10.5px] font-bold uppercase tracking-wider text-stone-500 dark:text-[#8E8C84]">
                      <th className="py-3.5 px-4 sm:px-5">Instrument</th>
                      <th className="py-3.5 px-3 sm:px-4 text-right">Bid</th>
                      <th className="py-3.5 px-3 sm:px-4 text-right hidden min-[460px]:table-cell">Ask</th>
                      <th className="py-3.5 px-3 sm:px-4 text-right hidden md:table-cell">Spread</th>
                      <th className="py-3.5 px-3 sm:px-4 text-right">24h</th>
                      <th className="py-3.5 px-4 sm:px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200/70 dark:divide-white/[0.05] text-xs sm:text-sm">
                    {filteredQuotes.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-stone-500 dark:text-[#98968F]">
                          {quotes.length === 0
                            ? 'Connecting to Goltree live liquidity feed...'
                            : 'No matching instruments found.'}
                        </td>
                      </tr>
                    ) : (
                      filteredQuotes.slice(0, 12).map((q) => {
                        const positive = q.changePct >= 0;
                        return (
                          <tr
                            key={q.symbol}
                            className="hover:bg-stone-200/45 dark:hover:bg-white/[0.025] transition-colors"
                          >
                            <td className="py-3.5 px-4 sm:px-5">
                              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                                <InstrumentIcon symbol={q.symbol} category={q.category} size="sm" />
                                <div className="min-w-0">
                                  <div className="font-bold text-stone-900 dark:text-[#F1F0EC] leading-tight">
                                    {q.symbol}
                                  </div>
                                  <div className="text-[11px] text-stone-500 dark:text-[#98968F] truncate max-w-[120px] sm:max-w-[220px]">
                                    {q.name}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-3 sm:px-4 text-right font-mono font-semibold tabular-nums text-stone-900 dark:text-[#F1F0EC]">
                              {formatPrice(q.bid, q.digits)}
                            </td>
                            <td className="py-3.5 px-3 sm:px-4 text-right font-mono font-semibold tabular-nums text-stone-700 dark:text-[#C4C1B8] hidden min-[460px]:table-cell">
                              {formatPrice(q.ask, q.digits)}
                            </td>
                            <td className="py-3.5 px-3 sm:px-4 text-right font-mono text-xs tabular-nums text-stone-500 dark:text-[#98968F] hidden md:table-cell">
                              {formatSpread(q.spread, q.digits)}
                            </td>
                            <td className="py-3.5 px-3 sm:px-4 text-right font-mono text-xs font-semibold tabular-nums">
                              <span
                                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full ${
                                  positive
                                    ? 'bg-[#4DA37E]/14 text-[#347D5F] dark:text-[#6AB896]'
                                    : 'bg-[#C9626A]/14 text-[#A1454D] dark:text-[#D98289]'
                                }`}
                              >
                                {positive ? (
                                  <TrendingUp className="w-3 h-3 hidden sm:inline" />
                                ) : (
                                  <TrendingDown className="w-3 h-3 hidden sm:inline" />
                                )}
                                {positive ? '+' : ''}
                                {q.changePct.toFixed(2)}%
                              </span>
                            </td>
                            <td className="py-3.5 px-4 sm:px-5 text-right">
                              <Link href={urls.terminalWith({ symbol: q.symbol })}>
                                <Button variant="outline" size="sm" className="rounded-full px-3">
                                  Trade
                                </Button>
                              </Link>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {filteredQuotes.length > 12 && (
                <div className="px-5 py-3 border-t border-stone-200/80 dark:border-white/[0.06] bg-stone-100/60 dark:bg-[#111115] flex items-center justify-between text-xs">
                  <span className="text-stone-500 dark:text-[#98968F]">
                    Showing 12 of {filteredQuotes.length} live instruments
                  </span>
                  <Link
                    href="/markets"
                    className="font-semibold text-[#947A49] dark:text-[#C8AD79] hover:underline inline-flex items-center gap-1"
                  >
                    <span>View all markets</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </Card>
          </section>
        )}

        {/* 8. Six Institutional Features Grid */}
        {cms.showFeatures && (
          <section className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
            <div className="max-w-2xl space-y-2.5 mb-8 sm:mb-10">
              <Badge tone="amber">Built for Serious Capital</Badge>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">
                Institutional craftsmanship,{' '}
                <span className="text-[#947A49] dark:text-[#C8AD79]">down to the millisecond.</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {INSTITUTIONAL_FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <Card key={feat.title} className="p-6 space-y-3.5">
                    <IconBadge tone={feat.tone} size="md">
                      <Icon className="w-5 h-5" />
                    </IconBadge>
                    <h3 className="text-base font-bold tracking-tight">{feat.title}</h3>
                    <p className="text-xs sm:text-sm text-stone-600 dark:text-[#98968F] leading-relaxed">
                      {feat.desc}
                    </p>
                  </Card>
                );
              })}
            </div>
          </section>
        )}

        {/* 9. Pre-Footer Matte Luxury CTA */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 pb-20">
          <div className="rounded-3xl goltree-gold-card p-8 sm:p-12 text-[#FAF9F6] flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/25 border border-white/15 text-[11px] font-semibold text-[#F1E2BE]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ready in under 60 seconds</span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
                Step onto a calmer, faster trading desk.
              </h2>
              <p className="text-sm sm:text-base text-[#FAF9F6]/85 leading-relaxed">
                Open a live or $10,000 demo account on Goltree and experience matte luxury execution across Forex, Gold, Crypto, and US Equities.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <Link href={urls.register} className="w-full sm:w-auto">
                <button
                  type="button"
                  className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#141418] text-[#E6CE97] border border-[#E6CE97]/30 hover:bg-[#1C1C22] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>{cms.heroPrimaryCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </Link>
              <Link href={urls.terminal} className="w-full sm:w-auto">
                <button
                  type="button"
                  className="w-full sm:w-auto px-6 py-3 rounded-full bg-white/15 hover:bg-white/22 text-white border border-white/20 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>{cms.heroSecondaryCta}</span>
                </button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* 10. CMS-Driven 5-Column Footer */}
      <footer className="border-t border-stone-300/70 dark:border-white/[0.07] bg-[#FAF9F7] dark:bg-[#0F0F13]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-14 pb-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-8 pb-12">
            {/* Column 1: Brand & Address (spans 2 cols on lg) */}
            <div className="lg:col-span-2 space-y-4">
              <Link href={urls.landing} className="inline-flex items-center gap-2.5 font-bold text-base">
                <img
                  src="/images/goltree-logo.png"
                  alt="Goltree"
                  className="h-8 w-8 rounded-xl object-contain bg-[#141418] p-1 border border-[#C2A773]/25"
                />
                <span className="text-stone-900 dark:text-[#F4F3EF]">
                  Gol<span className="text-[#947A49] dark:text-[#C2A773]">tree</span>
                </span>
              </Link>
              <div className="text-xs text-stone-600 dark:text-[#98968F] space-y-1 leading-relaxed">
                <div className="font-semibold text-stone-800 dark:text-[#D5D2CA]">{cms.companyName}</div>
                <div>{cms.companyAddress}</div>
                <div>
                  <a
                    href={`mailto:${cms.supportEmail}`}
                    className="text-[#947A49] dark:text-[#C8AD79] hover:underline"
                  >
                    {cms.supportEmail}
                  </a>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {cms.socialTwitter && (
                  <a
                    href={cms.socialTwitter}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1 rounded-full text-[11px] font-semibold bg-stone-200/75 dark:bg-white/[0.06] text-stone-700 dark:text-[#C4C1B8] hover:text-[#947A49] dark:hover:text-[#D4BA87] transition-colors"
                  >
                    X / Twitter
                  </a>
                )}
                {cms.socialTelegram && (
                  <a
                    href={cms.socialTelegram}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1 rounded-full text-[11px] font-semibold bg-stone-200/75 dark:bg-white/[0.06] text-stone-700 dark:text-[#C4C1B8] hover:text-[#947A49] dark:hover:text-[#D4BA87] transition-colors"
                  >
                    Telegram
                  </a>
                )}
                {cms.socialInstagram && (
                  <a
                    href={cms.socialInstagram}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1 rounded-full text-[11px] font-semibold bg-stone-200/75 dark:bg-white/[0.06] text-stone-700 dark:text-[#C4C1B8] hover:text-[#947A49] dark:hover:text-[#D4BA87] transition-colors"
                  >
                    Instagram
                  </a>
                )}
              </div>
            </div>

            {/* Column 2: Markets */}
            <div className="space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-[#8E8C84]">
                Markets
              </div>
              <ul className="space-y-2 text-xs text-stone-600 dark:text-[#A4A198]">
                <li>
                  <Link href="/markets?category=FOREX" className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Forex Majors
                  </Link>
                </li>
                <li>
                  <Link href="/markets?category=METALS" className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Gold &amp; Silver
                  </Link>
                </li>
                <li>
                  <Link href="/markets?category=CRYPTO" className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Crypto CFDs
                  </Link>
                </li>
                <li>
                  <Link href="/markets?category=INDICES" className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Global Indices
                  </Link>
                </li>
                <li>
                  <Link href="/markets?category=STOCKS" className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    US Equities
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 3: Platform */}
            <div className="space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-[#8E8C84]">
                Platform
              </div>
              <ul className="space-y-2 text-xs text-stone-600 dark:text-[#A4A198]">
                <li>
                  <Link href={urls.terminal} className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Web Terminal
                  </Link>
                </li>
                <li>
                  <Link href="/accounts" className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Account Tiers
                  </Link>
                </li>
                <li>
                  <Link href="/platforms" className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    MT4, MT5 &amp; API
                  </Link>
                </li>
                <li>
                  <Link href={urls.dashboard} className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Client Portal
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 4: Account */}
            <div className="space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-[#8E8C84]">
                Client Access
              </div>
              <ul className="space-y-2 text-xs text-stone-600 dark:text-[#A4A198]">
                <li>
                  <Link href={urls.register} className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Open Account
                  </Link>
                </li>
                <li>
                  <Link href={urls.login} className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link href={urls.deposit} className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Instant Deposit
                  </Link>
                </li>
                <li>
                  <Link href={urls.withdrawal} className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Withdrawals
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 5: Legal & Accessibility */}
            <div className="space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-[#8E8C84]">
                Compliance
              </div>
              <ul className="space-y-2 text-xs text-stone-600 dark:text-[#A4A198]">
                <li>
                  <Link href="/accessibility" className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Accessibility Statement
                  </Link>
                </li>
                <li>
                  <Link href="/legal" className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Legal &amp; Terms
                  </Link>
                </li>
                <li>
                  <Link href="/legal#risk" className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Risk Disclosure
                  </Link>
                </li>
                <li>
                  <Link href="/legal#privacy" className="hover:text-[#947A49] dark:hover:text-[#D4BA87]">
                    Privacy Policy
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Risk Disclaimer & Copyright */}
          <div className="pt-8 border-t border-stone-200/80 dark:border-white/[0.06] space-y-4">
            <p className="text-[11px] text-stone-500 dark:text-[#828078] leading-relaxed">
              <strong className="text-stone-700 dark:text-[#A9A69E]">Risk Warning:</strong>{' '}
              {cms.riskDisclaimer}
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-[#828078]">
              <span>
                © {new Date().getFullYear()} {cms.companyName}. All rights reserved.
              </span>
              <div className="flex items-center gap-4">
                <Link href="/accessibility" className="hover:text-[#947A49] dark:hover:text-[#C8AD79]">
                  Accessibility (Alt+A)
                </Link>
                <Link href="/legal" className="hover:text-[#947A49] dark:hover:text-[#C8AD79]">
                  Legal
                </Link>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
