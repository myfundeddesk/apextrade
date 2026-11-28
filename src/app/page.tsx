'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bitcoin,
  Check,
  Code2,
  Coins,
  Flame,
  Globe,
  Headphones,
  Landmark,
  Layers,
  LineChart,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Badge, Button, Card, IconBadge, SegmentedControl, type IconTone } from '@/components/ui/AppleUI';
import { ACCOUNT_TYPES, CATEGORY_LABEL, type AccountType, type InstrumentCategory } from '@/lib/types';

interface QuoteItem {
  symbol: string;
  name: string;
  category: InstrumentCategory;
  digits: number;
  bid: number;
  ask: number;
  mid: number;
  spread: number;
  changePct: number;
  high: number | null;
  low: number | null;
  marketOpen: boolean;
}

const CATEGORIES: { label: string; value: 'ALL' | InstrumentCategory }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'Forex', value: 'FOREX' },
  { label: 'Metals', value: 'METALS' },
  { label: 'Crypto', value: 'CRYPTO' },
  { label: 'Indices', value: 'INDICES' },
  { label: 'Stocks', value: 'STOCKS' },
];

const FEATURED_TIERS: {
  id: AccountType;
  tone: IconTone;
  accentBar: string;
  badgeText?: string;
  badgeTone: 'blue' | 'green' | 'amber' | 'violet';
  buttonVariant: 'primary' | 'gold' | 'blue' | 'secondary';
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'STANDARD',
    tone: 'blue',
    accentBar: 'from-blue-500 via-cyan-500 to-teal-400',
    badgeText: 'All-In-One',
    badgeTone: 'blue',
    buttonVariant: 'blue',
    icon: Layers,
  },
  {
    id: 'RAW_SPREAD',
    tone: 'emerald',
    accentBar: 'from-emerald-500 via-teal-500 to-cyan-500',
    badgeText: 'Most Popular',
    badgeTone: 'green',
    buttonVariant: 'primary',
    icon: Zap,
  },
  {
    id: 'ZERO',
    tone: 'amber',
    accentBar: 'from-amber-400 via-yellow-400 to-orange-500',
    badgeText: '0.0 Pips',
    badgeTone: 'amber',
    buttonVariant: 'gold',
    icon: Sparkles,
  },
  {
    id: 'PRO',
    tone: 'violet',
    accentBar: 'from-violet-500 via-purple-500 to-indigo-500',
    badgeText: 'Instant Exec',
    badgeTone: 'violet',
    buttonVariant: 'secondary',
    icon: TrendingUp,
  },
];

const CATEGORY_STYLE: Record<
  InstrumentCategory,
  { badgeTone: 'blue' | 'amber' | 'violet' | 'cyan' | 'red'; iconTone: IconTone; icon: React.ComponentType<{ className?: string }> }
> = {
  FOREX: { badgeTone: 'blue', iconTone: 'blue', icon: Globe },
  METALS: { badgeTone: 'amber', iconTone: 'amber', icon: Coins },
  CRYPTO: { badgeTone: 'amber', iconTone: 'orange', icon: Bitcoin },
  INDICES: { badgeTone: 'violet', iconTone: 'violet', icon: BarChart3 },
  STOCKS: { badgeTone: 'cyan', iconTone: 'cyan', icon: TrendingUp },
  ENERGIES: { badgeTone: 'red', iconTone: 'rose', icon: Flame },
};

const TRUST_STATS = [
  {
    label: 'Monthly Volume',
    value: '$4.8T+',
    sub: 'Institutional liquidity depth',
    tone: 'emerald' as IconTone,
    icon: TrendingUp,
  },
  {
    label: 'Avg Execution',
    value: '0.01s',
    sub: 'Sub-millisecond matching',
    tone: 'amber' as IconTone,
    icon: Zap,
  },
  {
    label: 'Platform Uptime',
    value: '99.98%',
    sub: 'Redundant global nodes',
    tone: 'blue' as IconTone,
    icon: Activity,
  },
  {
    label: 'Instant Withdrawals',
    value: '24/7',
    sub: 'Automated zero-fee rails',
    tone: 'violet' as IconTone,
    icon: ShieldCheck,
  },
];

const WHY_FEATURES = [
  {
    title: 'Instant Withdrawals',
    desc: 'Automated 24/7 payouts to cards, crypto wallets, UPI, and bank rails with zero internal broker fees.',
    tone: 'emerald' as IconTone,
    icon: Zap,
    points: ['98% processed in under 1 minute', 'Off-margin USD Funding Wallet'],
  },
  {
    title: 'Negative Balance Protection',
    desc: 'Server-side risk engine enforces 20% stop-out and guarantees your balance never drops below zero.',
    tone: 'blue' as IconTone,
    icon: ShieldCheck,
    points: ['Real-time SL/TP execution', 'Protected against market gaps'],
  },
  {
    title: 'Segregated Tier-1 Liquidity',
    desc: 'Client funds are ring-fenced in Tier-1 institutional accounts separate from corporate operating capital.',
    tone: 'amber' as IconTone,
    icon: Landmark,
    points: ['Deep multi-bank order books', 'Full audit & receipt ledger'],
  },
  {
    title: 'TradingView Native Terminal',
    desc: 'Trade directly on TradingView Advanced Charts with 100+ indicators, drawing suites, and 1-click scalping.',
    tone: 'violet' as IconTone,
    icon: LineChart,
    points: ['Zero-lag SSE market stream', 'Live margin & PnL telemetry'],
  },
  {
    title: '24/7 Multilingual Support',
    desc: 'Dedicated trading specialists available around the clock via live ticket desk and priority account managers.',
    tone: 'cyan' as IconTone,
    icon: Headphones,
    points: ['Fast human escalation', 'Dedicated VIP & Partner desk'],
  },
  {
    title: 'REST API & Algorithmic Access',
    desc: 'Generate scoped SHA-256 API keys with IP allowlisting for automated bots, telemetry, and MT4/MT5 workflows.',
    tone: 'rose' as IconTone,
    icon: Code2,
    points: ['Webhooks & SSE price feeds', 'TOTP 2FA & anti-phishing code'],
  },
];

export default function LandingPage() {
  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [category, setCategory] = useState<'ALL' | InstrumentCategory>('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiFetch<{ quotes: QuoteItem[] }>('/api/market/quotes?accountType=STANDARD');
        if (active) {
          setQuotes(res.quotes || []);
          setLoading(false);
        }
      } catch {
        if (active) setLoading(false);
      }
    };
    void load();
    const timer = setInterval(load, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const tickerQuotes = useMemo(() => {
    const preferred = ['EURUSD', 'XAUUSD', 'BTCUSD', 'ETHUSD', 'US500', 'GBPUSD', 'NVDA', 'USTEC'];
    const map = new Map(quotes.map((q) => [q.symbol, q]));
    const picked = preferred.map((s) => map.get(s)).filter(Boolean) as QuoteItem[];
    return picked.length >= 4 ? picked : quotes.slice(0, 8);
  }, [quotes]);

  const filteredQuotes = useMemo(() => {
    if (category === 'ALL') return quotes.slice(0, 14);
    return quotes.filter((q) => q.category === category);
  }, [quotes, category]);

  return (
    <div className="min-h-screen bg-[#F3F6FB] dark:bg-[#090D16] text-slate-900 dark:text-slate-50">
      <PublicHeader />

      {/* Vibrant Hero Section */}
      <section className="relative overflow-hidden hero-mesh pt-12 pb-12 sm:pt-18 sm:pb-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/85 dark:bg-slate-900/80 border border-emerald-500/25 shadow-sm backdrop-blur-md mb-6">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] sm:text-xs font-semibold tracking-wide text-slate-800 dark:text-slate-200">
              Regulated Multi-Asset Execution &bull; 0.0 Pip Raw Spreads
            </span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06] max-w-4xl mx-auto text-slate-900 dark:text-white">
            Trade Global Markets with{' '}
            <span className="bg-gradient-to-r from-emerald-500 via-cyan-500 to-blue-600 dark:from-emerald-400 dark:via-cyan-400 dark:to-blue-400 bg-clip-text text-transparent">
              Institutional Speed
            </span>
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Access 32+ global markets across Forex, Gold, Crypto, Indices, and US Equities with raw spreads from 0.0 pips, TradingView Advanced Charts, and 24/7 instant withdrawals.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/register">
              <Button variant="gold" size="lg" className="px-7 py-3 text-sm">
                Open Free Account
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Link href="/webtrading">
              <Button variant="primary" size="lg" className="px-7 py-3 text-sm">
                Launch Web Terminal
                <ArrowUpRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>

          {/* Live Trust Stats Strip */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 max-w-5xl mx-auto text-left">
            {TRUST_STATS.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.label}
                  className="p-4 sm:p-5 hover:border-emerald-500/35 dark:hover:border-emerald-400/35 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {item.label}
                      </div>
                      <div className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1 tabular-nums text-slate-900 dark:text-white">
                        {item.value}
                      </div>
                    </div>
                    <IconBadge tone={item.tone} size="md">
                      <Icon className="w-5 h-5" />
                    </IconBadge>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">{item.sub}</div>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live Market Ticker Strip */}
      <section className="border-y border-slate-200/80 dark:border-slate-800/90 bg-white/80 dark:bg-[#0D1320]/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-2 pr-3 border-r border-slate-200 dark:border-slate-800 shrink-0">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Live Feed
              </span>
            </div>

            {loading && tickerQuotes.length === 0 && (
              <span className="text-xs text-slate-500 dark:text-slate-400">Connecting to real-time quotes…</span>
            )}

            {tickerQuotes.map((q) => {
              const style = CATEGORY_STYLE[q.category] || CATEGORY_STYLE.FOREX;
              const positive = q.changePct >= 0;
              return (
                <Link
                  key={q.symbol}
                  href={`/webtrading?symbol=${q.symbol}`}
                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 hover:bg-emerald-500/10 dark:hover:bg-emerald-500/15 border border-slate-200/70 dark:border-slate-700/70 transition-colors shrink-0"
                >
                  <Badge tone={style.badgeTone}>{CATEGORY_LABEL[q.category]}</Badge>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{q.symbol}</span>
                  <span className="text-xs font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                    {q.bid.toFixed(q.digits)}
                  </span>
                  <span
                    className={`text-[11px] font-mono tabular-nums font-bold ${
                      positive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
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

      {/* Framed Web Terminal Showcase */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-2 mb-2">
              <IconBadge tone="emerald" size="xs">
                <LineChart className="w-3.5 h-3.5" />
              </IconBadge>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Next-Gen Execution Workspace
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              ApexTrade Web Terminal
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 max-w-2xl">
              Full TradingView Advanced Charting Library, live market depth, 1-click scalping ticket, and real-time margin telemetry — right in your browser.
            </p>
          </div>
          <Link href="/webtrading" className="shrink-0">
            <Button variant="primary" size="md">
              Launch Live Terminal
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>

        {/* Colorful Floating Callout Pills */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/12 text-blue-700 dark:text-blue-300 border border-blue-500/20">
            <LineChart className="w-3.5 h-3.5" /> TradingView Advanced Charts
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
            <Zap className="w-3.5 h-3.5" /> 1-Click Scalper
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/14 text-amber-700 dark:text-amber-300 border border-amber-500/25">
            <Activity className="w-3.5 h-3.5" /> Zero-Lag SSE Feed
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-violet-500/12 text-violet-700 dark:text-violet-300 border border-violet-500/20">
            <ShieldCheck className="w-3.5 h-3.5" /> Server-Side SL/TP &amp; Risk
          </span>
        </div>

        {/* Sleek macOS / Trading Window Frame */}
        <div className="rounded-2xl p-[1.5px] bg-gradient-to-r from-emerald-500/40 via-blue-500/40 to-amber-400/40 shadow-2xl shadow-slate-900/10 dark:shadow-black/60">
          <div className="rounded-[15px] overflow-hidden bg-slate-950 border border-slate-800/80">
            {/* Window Top Bar */}
            <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900/95 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-rose-500" />
                <span className="h-3 w-3 rounded-full bg-amber-400" />
                <span className="h-3 w-3 rounded-full bg-emerald-500" />
                <span className="ml-2 hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-800 text-[11px] font-mono text-slate-300">
                  trade.apextrade.io/webtrading
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  SSE Live
                </span>
                <Link
                  href="/webtrading"
                  className="text-amber-400 hover:text-amber-300 transition-colors hidden sm:inline"
                >
                  Open Fullscreen &rarr;
                </Link>
              </div>
            </div>

            {/* Preview Image */}
            <div className="relative bg-black">
              <img
                src="/images/terminal-preview.png"
                alt="ApexTrade Web Trading Terminal with TradingView Advanced Chart"
                className="w-full h-auto block object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4-Tier Account Specifications Grid */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 mb-2">
              <IconBadge tone="violet" size="xs">
                <Layers className="w-3.5 h-3.5" />
              </IconBadge>
              <span className="text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                Tailored Execution Tiers
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Choose Your Trading Account
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
              Engineered for discretionary, scalping, algorithmic, and institutional traders.
            </p>
          </div>
          <Link href="/accounts" className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline">
            Compare all 5 account tiers &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURED_TIERS.map((tier) => {
            const spec = ACCOUNT_TYPES[tier.id];
            const Icon = tier.icon;
            return (
              <Card
                key={spec.id}
                className="overflow-hidden flex flex-col justify-between hover:border-emerald-500/40 dark:hover:border-emerald-400/40 transition-all"
              >
                <div>
                  <div className={`h-1.5 w-full bg-gradient-to-r ${tier.accentBar}`} />
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <IconBadge tone={tier.tone} size="md">
                        <Icon className="w-5 h-5" />
                      </IconBadge>
                      {tier.badgeText && <Badge tone={tier.badgeTone}>{tier.badgeText}</Badge>}
                    </div>

                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{spec.name}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 min-h-[32px] leading-relaxed">
                      {spec.description}
                    </p>

                    <div className="mt-4 pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Min Deposit</span>
                        <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                          {formatUsdCents(spec.minDepositCents)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Spread</span>
                        <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                          {spec.spreadMultiplier === 0
                            ? 'From 0.0 pips'
                            : spec.spreadMultiplier <= 0.2
                            ? 'From 0.1 pips'
                            : `${spec.spreadMultiplier}x std`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Commission</span>
                        <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                          {spec.commissionPerLotCents === 0
                            ? 'Zero ($0)'
                            : `${formatUsdCents(spec.commissionPerLotCents)} / lot`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Max Leverage</span>
                        <span className="font-bold tabular-nums text-blue-600 dark:text-blue-400">
                          1:{spec.maxLeverage}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-1">
                  <Link href="/register" className="block">
                    <Button variant={tier.buttonVariant} className="w-full" size="md">
                      Open Account
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Interactive Live Markets Table */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-2 mb-2">
              <IconBadge tone="blue" size="xs">
                <Globe className="w-3.5 h-3.5" />
              </IconBadge>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Real-Time Market Pricing
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Live Instrument Quotes
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Streaming Bid/Ask spreads from live exchange feeds. Launch any instrument directly in the Web Terminal.
            </p>
          </div>
          <div className="overflow-x-auto no-scrollbar">
            <SegmentedControl options={CATEGORIES} value={category} onChange={setCategory} />
          </div>
        </div>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5">Instrument</th>
                  <th className="py-3.5 px-4">Asset Class</th>
                  <th className="py-3.5 px-4 text-right">Bid</th>
                  <th className="py-3.5 px-4 text-right">Ask</th>
                  <th className="py-3.5 px-4 text-right">Spread</th>
                  <th className="py-3.5 px-4 text-right">24h Change</th>
                  <th className="py-3.5 px-4">Session</th>
                  <th className="py-3.5 px-5 text-right">Trade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80 text-sm">
                {loading && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-500 text-xs">
                      Connecting to live market feed…
                    </td>
                  </tr>
                )}
                {!loading &&
                  filteredQuotes.map((q) => {
                    const style = CATEGORY_STYLE[q.category] || CATEGORY_STYLE.FOREX;
                    const Icon = style.icon;
                    const positive = q.changePct >= 0;
                    return (
                      <tr
                        key={q.symbol}
                        className="hover:bg-emerald-500/[0.04] dark:hover:bg-emerald-400/[0.04] transition-colors"
                      >
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <IconBadge tone={style.iconTone} size="sm">
                              <Icon className="w-4 h-4" />
                            </IconBadge>
                            <div>
                              <div className="font-bold text-slate-900 dark:text-white">{q.symbol}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">{q.name}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge tone={style.badgeTone}>{CATEGORY_LABEL[q.category] || q.category}</Badge>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {q.bid.toFixed(q.digits)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {q.ask.toFixed(q.digits)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                          {q.spread.toFixed(q.digits)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-mono tabular-nums font-semibold ${
                              positive
                                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                                : 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {positive ? '+' : ''}
                            {q.changePct.toFixed(2)}%
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge tone={q.marketOpen ? 'green' : 'neutral'}>
                            {q.marketOpen ? 'Open' : 'Closed'}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <Link href={`/webtrading?symbol=${q.symbol}`}>
                            <Button variant="primary" size="sm">
                              Trade
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="mt-4 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">
            Showing {filteredQuotes.length} of {quotes.length || 32} live instruments
          </span>
          <Link href="/markets" className="font-semibold text-blue-600 dark:text-blue-400 hover:underline">
            Explore all 32 instruments &amp; contract specs &rarr;
          </Link>
        </div>
      </section>

      {/* Why Traders Choose ApexTrade — 6-Card Feature Grid */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 mb-2">
            <IconBadge tone="amber" size="xs">
              <Sparkles className="w-3.5 h-3.5" />
            </IconBadge>
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Built for Serious Traders
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Why Traders Choose ApexTrade
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
            Institutional execution quality paired with transparent treasury rails and hardware-grade account protection.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {WHY_FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <Card
                key={feat.title}
                className="p-6 hover:border-emerald-500/35 dark:hover:border-emerald-400/35 transition-all"
              >
                <IconBadge tone={feat.tone} size="lg" className="mb-4">
                  <Icon className="w-5 h-5" />
                </IconBadge>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{feat.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  {feat.desc}
                </p>
                <ul className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {feat.points.map((pt) => (
                    <li key={pt} className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Vibrant CTA Banner */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-4 pb-8">
        <div className="rounded-3xl p-8 sm:p-12 bg-gradient-to-br from-slate-900 via-[#0F1B33] to-emerald-950 text-white border border-emerald-500/25 shadow-2xl relative overflow-hidden">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-xl">
              <Badge tone="amber">Includes $10,000 Free Demo Account</Badge>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-3">
                Ready to experience 0.0 pip execution?
              </h2>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                Open your ApexTrade account in under 60 seconds. Practice risk-free on Demo or fund your Real wallet instantly.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link href="/register">
                <Button variant="gold" size="lg">
                  Open Free Account
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link href="/webtrading">
                <Button variant="primary" size="lg">
                  Launch Terminal
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Award-Winning 6-Column Footer */}
      <footer className="mt-12 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1320]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-8 pb-12 border-b border-slate-200/80 dark:border-slate-800">
            {/* Brand Column */}
            <div className="col-span-2 sm:col-span-3 lg:col-span-1">
              <div className="flex items-center gap-2.5 font-bold text-base">
                <span className="h-8 w-8 rounded-xl brand-gradient text-white flex items-center justify-center shadow-sm shadow-emerald-500/30">
                  <TrendingUp className="w-4 h-4" />
                </span>
                <span className="text-slate-900 dark:text-white">
                  Apex<span className="text-emerald-600 dark:text-emerald-400">Trade</span>
                </span>
              </div>
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Multi-asset brokerage built for transparent raw spreads, real-time risk control, and segregated Tier-1 custody.
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                <Badge tone="green">PCI-DSS L1</Badge>
                <Badge tone="blue">ISO 27001</Badge>
              </div>
            </div>

            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-3">
                Markets
              </h4>
              <ul className="space-y-2 text-xs text-slate-500 dark:text-slate-400">
                <li><Link href="/markets?category=FOREX" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Forex Pairs</Link></li>
                <li><Link href="/markets?category=METALS" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Gold &amp; Metals</Link></li>
                <li><Link href="/markets?category=CRYPTO" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Cryptocurrencies</Link></li>
                <li><Link href="/markets?category=INDICES" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Global Indices</Link></li>
                <li><Link href="/markets?category=STOCKS" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">US Equities</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-3">
                Accounts
              </h4>
              <ul className="space-y-2 text-xs text-slate-500 dark:text-slate-400">
                <li><Link href="/accounts" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Compare Tiers</Link></li>
                <li><Link href="/accounts#standard" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Standard &amp; Cent</Link></li>
                <li><Link href="/accounts#pro" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Raw, Zero &amp; Pro</Link></li>
                <li><Link href="/pa/tools/calculator" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Margin Calculator</Link></li>
                <li><Link href="/pa/benefits/conditions" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Trading Conditions</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-3">
                Platforms
              </h4>
              <ul className="space-y-2 text-xs text-slate-500 dark:text-slate-400">
                <li><Link href="/webtrading" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Web Terminal</Link></li>
                <li><Link href="/platforms" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">MT4 &amp; MT5 Desktop</Link></li>
                <li><Link href="/pa/settings/api" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">REST &amp; SSE API</Link></li>
                <li><Link href="/pa/insights/calendar" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Economic Calendar</Link></li>
                <li><Link href="/pa/insights/news" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Market News</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-3">
                Company
              </h4>
              <ul className="space-y-2 text-xs text-slate-500 dark:text-slate-400">
                <li><Link href="/pa/trading/accounts" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Personal Area</Link></li>
                <li><Link href="/pa/partner" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Partner Program</Link></li>
                <li><Link href="/pa/support" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Support Center</Link></li>
                <li><Link href="/login" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Client Sign In</Link></li>
                <li><Link href="/register" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Open Account</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-3">
                Legal &amp; Risk
              </h4>
              <ul className="space-y-2 text-xs text-slate-500 dark:text-slate-400">
                <li><Link href="/legal#risk" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Risk Disclosure</Link></li>
                <li><Link href="/legal#privacy" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Privacy &amp; AML</Link></li>
                <li><Link href="/legal#security" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">Security &amp; Custody</Link></li>
                <li><Link href="/pa/settings/security" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">2FA &amp; Protection</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-8 space-y-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            <p>
              <strong className="text-slate-700 dark:text-slate-300">Risk Disclosure:</strong> Contracts for Difference (CFDs) and leveraged margin instruments are complex financial products and carry a high risk of losing money rapidly due to leverage. Consider whether you understand how CFDs work and whether you can afford to take the high risk of losing your money.
            </p>
            <p>
              ApexTrade Markets Ltd maintains client funds in segregated Tier-1 accounts separate from corporate operational capital and provides Negative Balance Protection across all retail accounts.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
              <span>&copy; {new Date().getFullYear()} ApexTrade Markets Ltd. All rights reserved.</span>
              <span className="font-medium text-emerald-600 dark:text-emerald-400">support@apextrade.local</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
