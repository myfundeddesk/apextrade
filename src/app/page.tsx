'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Building2,
  Camera,
  Check,
  ChevronDown,
  Coins,
  Cpu,
  Download,
  Fingerprint,
  Globe,
  Layers,
  Lock,
  QrCode,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { TerminalPreviewImage } from '@/components/TerminalPreviewImage';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { InstrumentIcon } from '@/components/InstrumentIcon';
import { Badge, Button, Card, IconBadge } from '@/components/ui/AppleUI';
import { getAppUrls } from '@/lib/urls';
import { ACCOUNT_TYPES, type AccountType } from '@/lib/types';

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
  high?: number | null;
  low?: number | null;
  marketOpen: boolean;
}

interface CandlePoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

const DEFAULT_CMS: LandingCmsClient = {
  announceEnabled: true,
  announceText: 'Raw 0.0-pip spreads, instant UPI / QR & USDT funding, and Goltree Mobile v2.3.0 now live.',
  announceCtaText: 'Open Account',
  announceCtaHref: '/register',
  heroBadge: 'Institutional Multi-Asset Execution · 0.0 Pip Raw Spreads',
  heroTitle: 'Trade Global Markets with',
  heroHighlight: 'Institutional Precision.',
  heroSubtitle:
    'Access Forex, Gold, Crypto, Indices, and US Equities on Goltree. Engineered with ultra-low latency liquidity, TradingView Advanced Charts, instant UPI & crypto funding, and segregated client custody.',
  heroPrimaryCta: 'Start Trading',
  heroSecondaryCta: 'Launch Terminal',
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

const SPOTLIGHT_SYMBOLS = [
  { symbol: 'EURUSD', short: 'EUR / USD', category: 'FOREX', digits: 5 },
  { symbol: 'XAUUSD', short: 'Spot Gold', category: 'METALS', digits: 2 },
  { symbol: 'BTCUSD', short: 'Bitcoin', category: 'CRYPTO', digits: 2 },
  { symbol: 'US500', short: 'S&P 500', category: 'INDICES', digits: 2 },
  { symbol: 'USTEC', short: 'Nasdaq 100', category: 'INDICES', digits: 2 },
] as const;

const TICKER_SYMBOLS = ['EURUSD', 'XAUUSD', 'BTCUSD', 'US500', 'USTEC', 'USOIL', 'GBPUSD', 'ETHUSD'] as const;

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
    id: 'STANDARD' as AccountType,
    name: 'Standard',
    group: 'Standard' as const,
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
    id: 'RAW_SPREAD' as AccountType,
    name: 'Raw Spread',
    group: 'Professional' as const,
    tag: 'Most Popular',
    minDeposit: '$200',
    spread: 'From 0.0 pips',
    commission: '$3.50 / lot',
    leverage: 'Up to 1:2000',
    featured: true,
    icon: Zap,
    tone: 'indigo' as const,
    perks: ['Ultra-tight institutional raw feed', 'Fixed transparent $3.50/lot fee', 'Engineered for scalping & EAs', 'Sub-18ms matching execution'],
  },
  {
    id: 'ZERO' as AccountType,
    name: 'Zero',
    group: 'Professional' as const,
    tag: 'Precision',
    minDeposit: '$200',
    spread: '0.0 pips*',
    commission: '$4.00 / lot',
    leverage: 'Up to 1:2000',
    featured: false,
    icon: Activity,
    tone: 'emerald' as const,
    perks: ['0.0 spread multiplier on feed', 'Zero spread markup on majors', 'Ideal for high-frequency entries', 'Deep multi-bank order book'],
  },
  {
    id: 'PRO' as AccountType,
    name: 'Pro',
    group: 'Professional' as const,
    tag: 'Zero Fee',
    minDeposit: '$200',
    spread: 'From 0.1 pips',
    commission: 'No commission',
    leverage: 'Up to 1:2000',
    featured: false,
    icon: Sparkles,
    tone: 'violet' as const,
    perks: ['Instant market execution', '0.6x tight spreads, $0 commission', 'Priority 24/7 account desk', 'Negative balance protection'],
  },
];

const FUNDING_RAILS = [
  {
    title: 'UPI & Instant QR',
    speed: 'Instant · 0% Fee',
    desc: 'Scan verified UPI QR codes at checkout with instant automated wallet settlement and INR-to-USD conversion.',
    icon: QrCode,
    tone: 'blue' as const,
  },
  {
    title: 'Crypto & Stablecoins',
    speed: '24/7 · Automated',
    desc: 'Deposit and withdraw USDT (TRC20 / ERC20) and Bitcoin around the clock with on-chain tracking.',
    icon: Coins,
    tone: 'indigo' as const,
  },
  {
    title: 'Bank Transfer & Cards',
    speed: 'Global · Segregated',
    desc: 'Direct local bank rails, international SWIFT/SEPA wire, and instant Visa/Mastercard deposits.',
    icon: Building2,
    tone: 'emerald' as const,
  },
  {
    title: 'Instant Internal Transfers',
    speed: '< 1 sec · $0 Fee',
    desc: 'Move funds between your Funding Wallet and any live Standard, Raw Spread, Zero, or Pro trading account immediately.',
    icon: ArrowLeftRight,
    tone: 'cyan' as const,
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    title: 'Open your account',
    desc: 'Register in under 60 seconds and launch a live wallet or $10,000 practice demo with customizable leverage.',
  },
  {
    num: '02',
    title: 'Fund via UPI, QR, Crypto or Bank',
    desc: 'Deposit via instant UPI QR, USDT (TRC20/ERC20), Bitcoin, bank transfer, or card with automated crediting.',
  },
  {
    num: '03',
    title: 'Trade & withdraw 24/7',
    desc: 'Execute across 32 live markets from the TradingView web terminal or v2.3.0 mobile app, and withdraw anytime.',
  },
];

const INSTITUTIONAL_FEATURES = [
  {
    title: 'Sub-18ms Execution Engine',
    desc: 'Orders route directly across low-latency matching infrastructure with deterministic fills and zero dealing-desk intervention.',
    icon: Zap,
    tone: 'blue' as const,
  },
  {
    title: 'Deep Multi-Tier Liquidity',
    desc: 'Live bid/ask order-book feeds on Forex, Spot Gold, Crypto, Indices, and US Equities for tight spreads during peak volatility.',
    icon: Globe,
    tone: 'indigo' as const,
  },
  {
    title: '24/7 Instant Withdrawals',
    desc: 'Automated treasury rails process UPI, USDT, bank card, and local payouts around the clock without manual desk delays.',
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
    desc: 'Client funds are held separately with 60% margin call alerts, 20% automated stop-out, and negative balance protection.',
    icon: ShieldCheck,
    tone: 'cyan' as const,
  },
  {
    title: 'Precision Risk Architecture',
    desc: 'Configure stop-loss, take-profit, pending limits/stops, and account leverage per strategy across unlimited accounts.',
    icon: Lock,
    tone: 'rose' as const,
  },
];

const LANDING_FAQS = [
  {
    q: 'How fast can I start trading on Goltree?',
    a: 'Account creation takes under 60 seconds. You can immediately practice on a $10,000 demo account or fund a live Standard account starting from $10.',
  },
  {
    q: 'What deposit and withdrawal methods are supported?',
    a: 'Goltree supports Instant UPI & QR, USDT (TRC20 & ERC20), Bitcoin, Bank Transfer, and Bank Cards. Internal transfers between your wallet and trading accounts settle instantly.',
  },
  {
    q: 'What are the margin call and stop-out levels?',
    a: 'Margin call alerts trigger at 60% margin level and automated stop-out triggers at 20%, closing the largest losing position first. Negative Balance Protection ensures accounts never fall below zero.',
  },
  {
    q: 'Can I trade from Android and iPhone?',
    a: 'Yes. Download the signed Android APK v2.3.0 directly from goltree.com/download (SHA-256 verified), follow the iOS v2.3.0 guide for iPhone & iPad, or launch the responsive web terminal from any browser.',
  },
  {
    q: 'Where can I inspect full leverage caps and contract specifications?',
    a: 'Every account multiplier, asset-class leverage cap, contract size, lot step, and worked margin example is published transparently in the Trading Rules.',
    href: '/rules',
    hrefLabel: 'Open Trading Rules',
  },
];

function AndroidSvg({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.523 15.3414a.668.668 0 0 1-.668-.668c0-.368.3-.668.668-.668s.668.3.668.668-.3.668-.668.668m-11.046 0a.668.668 0 0 1-.668-.668c0-.368.3-.668.668-.668s.668.3.668.668-.3.668-.668.668m11.29-6.017 1.337-2.316a.278.278 0 0 0-.102-.38.279.279 0 0 0-.38.102l-1.353 2.345a8.18 8.18 0 0 0-3.269-.678c-1.178 0-2.288.241-3.269.678L9.378 6.73a.279.279 0 0 0-.38-.102.278.278 0 0 0-.102.38l1.337 2.316C7.89 10.606 6.265 13.063 6 15.925h12c-.265-2.862-1.89-5.319-4.233-6.601Z" />
      <path d="M4.5 15.925h15v1.3a.775.775 0 0 1-.775.775H5.275A.775.775 0 0 1 4.5 17.225v-1.3Z" opacity="0.35" />
    </svg>
  );
}

function AppleSvg({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16.365 12.695c-.02-2.063 1.685-3.058 1.762-3.105-.962-1.406-2.458-1.598-2.99-1.62-1.272-.129-2.482.748-3.128.748-.645 0-1.643-.729-2.701-.71-1.39.02-2.671.808-3.388 2.053-1.445 2.507-.37 6.22 1.038 8.255.688.996 1.509 2.114 2.587 2.073 1.037-.041 1.43-.67 2.683-.67 1.253 0 1.608.67 2.705.65 1.118-.02 1.826-1.016 2.51-2.015.792-1.157 1.118-2.277 1.137-2.335-.025-.012-2.195-.843-2.216-3.324ZM14.312 6.63c.572-.693.957-1.656.851-2.618-.824.033-1.822.549-2.413 1.242-.53.612-.994 1.593-.868 2.536.918.071 1.858-.467 2.43-1.16Z" />
    </svg>
  );
}

function formatPrice(value: number | null | undefined, digits: number): string {
  if (value == null || !Number.isFinite(value) || value <= 0) return '—';
  const d = Math.max(0, Math.min(digits, 5));
  if (Math.abs(value) >= 1000) {
    return value.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  return value.toFixed(d);
}

function formatSpread(spread: number, digits: number): string {
  if (!Number.isFinite(spread)) return '—';
  if (digits >= 4) return `${(spread * 10000).toFixed(1)} pips`;
  if (digits === 3) return `${(spread * 100).toFixed(1)} pips`;
  return spread.toFixed(Math.min(digits, 2));
}

function rangePercent(low: number | null | undefined, high: number | null | undefined, price: number): number {
  if (low == null || high == null || !Number.isFinite(low) || !Number.isFinite(high) || high <= low) {
    return 50;
  }
  return Math.max(4, Math.min(96, ((price - low) / (high - low)) * 100));
}

export default function HomePage() {
  const [urls, setUrls] = useState(() => getAppUrls(''));
  const [cms, setCms] = useState<LandingCmsClient>(DEFAULT_CMS);
  const [quotes, setQuotes] = useState<LiveQuote[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'ALL' | 'Standard' | 'Professional'>('ALL');

  // Interactive Hero Spotlight State
  const [spotlightSymbol, setSpotlightSymbol] = useState<string>('XAUUSD');
  const [candlesBySymbol, setCandlesBySymbol] = useState<Record<string, CandlePoint[]>>({});
  const [candleLoading, setCandleLoading] = useState(false);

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

  // Fetch real intraday candles for active spotlight tab
  useEffect(() => {
    let active = true;
    const fetchCandles = async () => {
      setCandleLoading(true);
      try {
        const res = await fetch(
          `/api/market/candles?symbol=${encodeURIComponent(spotlightSymbol)}&tf=15m`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { candles?: CandlePoint[] };
        if (active && Array.isArray(data?.candles) && data.candles.length > 1) {
          setCandlesBySymbol((prev) => ({ ...prev, [spotlightSymbol]: data.candles!.slice(-72) }));
        }
      } catch {
        /* keep previous state */
      } finally {
        if (active) setCandleLoading(false);
      }
    };
    void fetchCandles();
    return () => {
      active = false;
    };
  }, [spotlightSymbol]);

  const quoteBySymbol = useMemo(() => new Map(quotes.map((q) => [q.symbol, q])), [quotes]);

  const spotlightMeta = useMemo(
    () => SPOTLIGHT_SYMBOLS.find((s) => s.symbol === spotlightSymbol) ?? SPOTLIGHT_SYMBOLS[0],
    [spotlightSymbol]
  );

  const spotlightQuote = quoteBySymbol.get(spotlightSymbol);
  const spotlightCandles = candlesBySymbol[spotlightSymbol] ?? [];

  // Derive SVG path & intraday Open/High/Low from real candles + quote
  const spotlightStats = useMemo(() => {
    const firstOpen = spotlightCandles.length > 0 ? spotlightCandles[0].open : null;
    const lastClose = spotlightCandles.length > 0 ? spotlightCandles[spotlightCandles.length - 1].close : null;
    const candleHigh = spotlightCandles.length > 0 ? Math.max(...spotlightCandles.map((c) => c.high)) : null;
    const candleLow = spotlightCandles.length > 0 ? Math.min(...spotlightCandles.map((c) => c.low)) : null;

    const currentPx = spotlightQuote?.mid || spotlightQuote?.bid || lastClose || 0;
    const highPx = spotlightQuote?.high ?? candleHigh;
    const lowPx = spotlightQuote?.low ?? candleLow;
    const openPx = firstOpen;
    const chgPct =
      spotlightQuote && Number.isFinite(spotlightQuote.changePct)
        ? spotlightQuote.changePct
        : firstOpen && lastClose && firstOpen > 0
        ? ((lastClose - firstOpen) / firstOpen) * 100
        : 0;

    const isPositive = chgPct >= 0;

    let linePath = '';
    let areaPath = '';
    let endX = 392;
    let endY = 80;

    if (spotlightCandles.length > 1) {
      const closes = spotlightCandles.map((c) => c.close);
      const minVal = Math.min(...closes);
      const maxVal = Math.max(...closes);
      const pad = (maxVal - minVal) * 0.14 || minVal * 0.002 || 1;
      const yMin = minVal - pad;
      const yMax = maxVal + pad;
      const w = 400;
      const h = 150;
      const pts = closes.map((val, i) => {
        const x = (i / (closes.length - 1)) * w;
        const y = h - ((val - yMin) / (yMax - yMin)) * h;
        return { x, y };
      });
      linePath = pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ');
      areaPath = `${linePath} L ${w} ${h} L 0 ${h} Z`;
      const last = pts[pts.length - 1];
      endX = last.x;
      endY = last.y;
    }

    return {
      currentPx,
      openPx,
      highPx,
      lowPx,
      chgPct,
      isPositive,
      linePath,
      areaPath,
      endX,
      endY,
      rangePos: rangePercent(lowPx, highPx, currentPx),
    };
  }, [spotlightCandles, spotlightQuote]);

  const tickerQuotes = useMemo(() => {
    return TICKER_SYMBOLS.map((sym) => {
      const found = quoteBySymbol.get(sym);
      if (found) return found;
      return {
        symbol: sym,
        name: sym,
        category:
          sym === 'XAUUSD'
            ? 'METALS'
            : sym === 'USOIL'
            ? 'ENERGIES'
            : sym === 'BTCUSD' || sym === 'ETHUSD'
            ? 'CRYPTO'
            : sym.endsWith('USD') && sym.length === 6
            ? 'FOREX'
            : 'INDICES',
        digits: sym === 'EURUSD' || sym === 'GBPUSD' ? 5 : 2,
        bid: 0,
        ask: 0,
        mid: 0,
        spread: 0,
        changePct: 0,
        high: null,
        low: null,
        marketOpen: true,
      };
    });
  }, [quoteBySymbol]);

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

  // Market Mood / Breadth computation
  const breadth = useMemo(() => {
    const total = quotes.length;
    if (total === 0) {
      return { up: 0, down: 0, flat: 0, openCount: 0, upPct: 50, downPct: 50, avgMove: 0, mood: 'Connecting' };
    }
    let up = 0;
    let down = 0;
    let flat = 0;
    let openCount = 0;
    let moveSum = 0;
    for (const q of quotes) {
      if (q.marketOpen) openCount++;
      moveSum += q.changePct;
      if (q.changePct > 0.01) up++;
      else if (q.changePct < -0.01) down++;
      else flat++;
    }
    const activeTotal = up + down || 1;
    const upPct = Math.round((up / activeTotal) * 100);
    const downPct = 100 - upPct;
    const avgMove = moveSum / total;
    const mood =
      up > down * 1.25 ? 'Risk-On / Bullish' : down > up * 1.25 ? 'Defensive / Bearish' : 'Balanced';
    return { up, down, flat, openCount, upPct, downPct, avgMove, mood };
  }, [quotes]);

  const visibleTiers = useMemo(() => {
    if (tierFilter === 'ALL') return ACCOUNT_TIERS;
    return ACCOUNT_TIERS.filter((t) => t.group === tierFilter);
  }, [tierFilter]);

  const allAccountSpecs = useMemo(() => (Object.keys(ACCOUNT_TYPES) as AccountType[]).map((k) => ACCOUNT_TYPES[k]), []);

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

  const feedLive = quotes.length > 0;

  return (
    <div className="min-h-screen bg-[#F3F1EC] dark:bg-[#0A0A0C] text-[#171614] dark:text-[#F4F2EC] overflow-x-clip">
      {/* 1. Optional CMS Announcement Bar */}
      {cms.announceEnabled && cms.announceText && (
        <div className="bg-[#947840]/[0.07] dark:bg-[#C8AC70]/[0.12] border-b border-[#E2DDD2] dark:border-white/[0.075] px-4 py-2 text-center">
          <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#171614] dark:text-[#EAE6DC] font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-[#947840] dark:bg-[#C8AC70]" />
              <span>{cms.announceText}</span>
            </span>
            {cms.announceCtaText && (
              <Link
                href={resolveAnnounceHref(cms.announceCtaHref)}
                className="inline-flex items-center gap-1 font-semibold text-[#745B2B] dark:text-[#D8BE86] hover:underline whitespace-nowrap"
              >
                <span>{cms.announceCtaText}</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            )}
          </div>
        </div>
      )}

      {/* 2. Floating Pill Header */}
      <PublicHeader />

      <main id="main">
        {/* 3. Editorial Hero Split Grid with Subtle Architectural Mesh */}
        <section className="hero-mesh border-b border-[#E2DDD2] dark:border-white/[0.075]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-10 sm:pt-16 pb-14 sm:pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-[1.12fr_0.88fr] gap-8 lg:gap-12 items-center">
              {/* Left Copy */}
              <div className="space-y-6">
                {cms.heroBadge && (
                  <p className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-bold uppercase tracking-[0.12em] text-[#947840] dark:text-[#D8BE86]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#089981] shrink-0" />
                    <span>{cms.heroBadge}</span>
                  </p>
                )}

                <h1 className="font-display text-[36px] min-[400px]:text-[44px] sm:text-5xl lg:text-[56px] font-bold tracking-[-0.032em] leading-[1.06] text-[#171614] dark:text-[#F4F2EC]">
                  {cms.heroTitle}{' '}
                  <span className="text-[#947840] dark:text-[#D8BE86]">{cms.heroHighlight}</span>
                </h1>

                <p className="max-w-xl text-sm sm:text-base text-[#5F5B52] dark:text-[#9E9A90] leading-relaxed">
                  {cms.heroSubtitle}
                </p>

                {/* CTAs */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link href={urls.register} className="w-full min-[420px]:w-auto">
                    <Button variant="primary" size="lg" className="w-full min-[420px]:w-auto rounded-full px-6 text-sm">
                      <span>{cms.heroPrimaryCta}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                  <Link href={urls.terminal} className="w-full min-[420px]:w-auto">
                    <Button variant="outline" size="lg" className="w-full min-[420px]:w-auto rounded-full px-6 text-sm bg-[#FCFBFA] dark:bg-[#131317]">
                      <Activity className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                      <span>{cms.heroSecondaryCta}</span>
                    </Button>
                  </Link>
                  <Link
                    href="/download"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-[#5F5B52] dark:text-[#CFC8B8] hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors"
                  >
                    <Smartphone className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" />
                    <span>App v2.3.0</span>
                    <ArrowUpRight className="w-3 h-3 opacity-70" />
                  </Link>
                </div>

                {/* 4 Compact Hero Facts Strip */}
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-[#E2DDD2] dark:border-white/[0.075]">
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                      Spreads
                    </dt>
                    <dd className="text-sm font-bold font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC] mt-0.5">
                      From 0.0 pips
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                      Max leverage
                    </dt>
                    <dd className="text-sm font-bold font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC] mt-0.5">
                      Up to 1:2000
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                      Min deposit
                    </dt>
                    <dd className="text-sm font-bold font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC] mt-0.5">
                      From $10
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                      Instruments
                    </dt>
                    <dd className="text-sm font-bold font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC] mt-0.5">
                      {quotes.length > 0 ? `${quotes.length} live` : '32 live'}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Right: Interactive Live Market Spotlight Card */}
              <aside
                aria-labelledby="spotlight-heading"
                className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] shadow-[0_12px_36px_-14px_rgba(23,22,20,0.09)] dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)] p-5 sm:p-6 space-y-4"
              >
                {/* Head */}
                <div className="flex items-center justify-between gap-2">
                  <h2 id="spotlight-heading" className="font-display text-sm font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
                    Live market
                  </h2>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5F5B52] dark:text-[#9E9A90]">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        feedLive ? 'bg-[#089981]' : 'bg-[#947840] animate-pulse'
                      }`}
                    />
                    <span>{feedLive ? 'Live feed' : 'Connecting'}</span>
                  </span>
                </div>

                {/* Instrument Tabs */}
                <div
                  role="group"
                  aria-label="Spotlight instrument"
                  className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
                >
                  {SPOTLIGHT_SYMBOLS.map((tab) => {
                    const active = spotlightSymbol === tab.symbol;
                    return (
                      <button
                        key={tab.symbol}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSpotlightSymbol(tab.symbol)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors border cursor-pointer ${
                          active
                            ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] border-[#947840] dark:border-[#C8AC70]'
                            : 'bg-[#F3F1EC] dark:bg-[#1A1A20] border-[#E2DDD2] dark:border-white/[0.075] text-[#5F5B52] dark:text-[#9E9A90] hover:border-[#947840]/45 hover:text-[#171614] dark:hover:text-white'
                        }`}
                      >
                        {tab.symbol}
                      </button>
                    );
                  })}
                </div>

                {/* Quote Header */}
                <div className="flex items-end justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <InstrumentIcon
                      symbol={spotlightMeta.symbol}
                      category={spotlightMeta.category}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-[#6F6B61] dark:text-[#9E9A90] truncate">
                        {spotlightQuote?.name || spotlightMeta.short} · {spotlightMeta.category}
                      </div>
                      <div className="text-2xl sm:text-[28px] font-bold font-mono tabular-nums tracking-tight leading-tight text-[#171614] dark:text-[#F4F2EC]">
                        {formatPrice(spotlightStats.currentPx, spotlightQuote?.digits ?? spotlightMeta.digits)}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-mono font-bold tabular-nums ${
                      spotlightStats.isPositive
                        ? 'bg-[#089981]/12 text-[#067663] dark:text-[#10B981]'
                        : 'bg-[#E11D48]/12 text-[#BE123C] dark:text-[#FB7185]'
                    }`}
                  >
                    {spotlightStats.isPositive ? '+' : ''}
                    {spotlightStats.chgPct.toFixed(2)}%
                  </span>
                </div>

                {/* SVG Intraday Area Sparkline (Real /api/market/candles data) */}
                <div className="relative h-[156px] w-full rounded-xl bg-[#F3F1EC] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-white/[0.075] overflow-hidden">
                  {spotlightStats.linePath ? (
                    <svg
                      viewBox="0 0 400 150"
                      preserveAspectRatio="none"
                      role="img"
                      aria-label={`${spotlightSymbol} 15-minute intraday price chart`}
                      className="w-full h-full block"
                    >
                      <defs>
                        <linearGradient id={`spot-grad-${spotlightSymbol}`} x1="0" y1="0" x2="0" y2="1">
                          <stop
                            offset="0%"
                            stopColor={spotlightStats.isPositive ? '#089981' : '#E11D48'}
                            stopOpacity="0.22"
                          />
                          <stop
                            offset="100%"
                            stopColor={spotlightStats.isPositive ? '#089981' : '#E11D48'}
                            stopOpacity="0.01"
                          />
                        </linearGradient>
                      </defs>
                      <line x1="0" y1="37.5" x2="400" y2="37.5" stroke="currentColor" className="text-[#CFC8B8]/50 dark:text-white/[0.08]" strokeDasharray="3 4" />
                      <line x1="0" y1="75" x2="400" y2="75" stroke="currentColor" className="text-[#CFC8B8]/50 dark:text-white/[0.08]" strokeDasharray="3 4" />
                      <line x1="0" y1="112.5" x2="400" y2="112.5" stroke="currentColor" className="text-[#CFC8B8]/50 dark:text-white/[0.08]" strokeDasharray="3 4" />
                      <path d={spotlightStats.areaPath} fill={`url(#spot-grad-${spotlightSymbol})`} />
                      <path
                        d={spotlightStats.linePath}
                        fill="none"
                        stroke={spotlightStats.isPositive ? '#089981' : '#E11D48'}
                        strokeWidth="2.2"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                      />
                      <circle
                        cx={spotlightStats.endX}
                        cy={spotlightStats.endY}
                        r="3.5"
                        fill={spotlightStats.isPositive ? '#089981' : '#E11D48'}
                      />
                    </svg>
                  ) : (
                    <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 text-xs text-[#6F6B61] dark:text-[#9E9A90]">
                      <Activity className="w-4 h-4 text-[#947840] animate-pulse" />
                      <span>{candleLoading ? `Loading ${spotlightSymbol} candles…` : 'Awaiting live candles…'}</span>
                    </div>
                  )}
                  <span className="absolute top-2.5 left-3 px-2 py-0.5 rounded-md bg-[#FCFBFA]/85 dark:bg-[#131317]/85 border border-[#E2DDD2] dark:border-white/[0.075] text-[10px] font-mono font-semibold text-[#5F5B52] dark:text-[#9E9A90]">
                    15m · Live Feed
                  </span>
                </div>

                {/* Open / Day Low / Day High + Range Indicator */}
                <div className="space-y-2.5">
                  <div className="h-1.5 w-full rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] relative overflow-visible">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#947840]/50 to-[#947840] dark:from-[#C8AC70]/50 dark:to-[#C8AC70]"
                      style={{ width: `${spotlightStats.rangePos}%` }}
                    />
                    <span
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3 w-3 rounded-full bg-[#FCFBFA] dark:bg-[#0B0B0E] border-2 border-[#947840] dark:border-[#C8AC70] shadow"
                      style={{ left: `${spotlightStats.rangePos}%` }}
                    />
                  </div>
                  <dl className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <dt className="text-[10.5px] text-[#6F6B61] dark:text-[#9E9A90]">Open</dt>
                      <dd className="font-mono font-semibold tabular-nums text-[#171614] dark:text-[#F4F2EC]">
                        {formatPrice(spotlightStats.openPx, spotlightQuote?.digits ?? spotlightMeta.digits)}
                      </dd>
                    </div>
                    <div className="text-center">
                      <dt className="text-[10.5px] text-[#6F6B61] dark:text-[#9E9A90]">Day low</dt>
                      <dd className="font-mono font-semibold tabular-nums text-[#171614] dark:text-[#F4F2EC]">
                        {formatPrice(spotlightStats.lowPx, spotlightQuote?.digits ?? spotlightMeta.digits)}
                      </dd>
                    </div>
                    <div className="text-right">
                      <dt className="text-[10.5px] text-[#6F6B61] dark:text-[#9E9A90]">Day high</dt>
                      <dd className="font-mono font-semibold tabular-nums text-[#171614] dark:text-[#F4F2EC]">
                        {formatPrice(spotlightStats.highPx, spotlightQuote?.digits ?? spotlightMeta.digits)}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* 1-Click Trade Action */}
                <Link href={urls.terminalWith({ symbol: spotlightSymbol })} className="block pt-1">
                  <Button variant="primary" size="md" className="w-full rounded-xl justify-between px-4">
                    <span>Trade {spotlightSymbol} on TradingView</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </Button>
                </Link>
              </aside>
            </div>
          </div>
        </section>

        {/* 4. Live Multi-Asset Market Ticker Bar */}
        {cms.showTicker && (
          <section
            aria-label="Live market quotes"
            className="border-b border-[#E2DDD2] dark:border-white/[0.075] bg-[#FCFBFA] dark:bg-[#0F0F12]"
          >
            <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4">
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-0.5">
                {tickerQuotes.map((q) => {
                  const positive = q.changePct >= 0;
                  return (
                    <Link
                      key={q.symbol}
                      href={urls.terminalWith({ symbol: q.symbol })}
                      className="group shrink-0 min-w-[182px] sm:min-w-[196px] px-3.5 py-2.5 rounded-xl bg-[#F3F1EC] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] hover:border-[#947840]/55 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <InstrumentIcon symbol={q.symbol} category={q.category} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#171614] dark:text-[#F4F2EC] group-hover:text-[#806633] dark:group-hover:text-[#D8BE86] transition-colors">
                            {q.symbol}
                          </div>
                          <div className="text-xs font-mono font-semibold tabular-nums text-[#5F5B52] dark:text-[#CFC8B8]">
                            {q.bid > 0 ? formatPrice(q.bid, q.digits) : 'Live'}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-mono font-semibold tabular-nums px-1.5 py-0.5 rounded-md ${
                          positive
                            ? 'bg-[#089981]/12 text-[#067663] dark:text-[#10B981]'
                            : 'bg-[#E11D48]/12 text-[#BE123C] dark:text-[#FB7185]'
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

        {/* 5. 4-Tile Institutional Metrics Band */}
        <section aria-label="Platform metrics" className="mx-auto max-w-6xl px-4 sm:px-6 pt-12 sm:pt-14 pb-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {heroStats.map((st, idx) => (
              <div
                key={`${st.label}-${idx}`}
                className="p-4 sm:p-6 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] shadow-[0_1px_2px_rgba(23,22,20,0.05)] flex flex-col justify-between"
              >
                <div className="font-display text-2xl sm:text-3xl font-bold tracking-tight font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC]">
                  {st.value}
                </div>
                <div className="text-[11px] sm:text-xs font-medium text-[#6F6B61] dark:text-[#9E9A90] mt-1.5">
                  {st.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Transparent Account Tiers Picker + Expandable Full Comparison Table */}
        {cms.showAccountTiers && (
          <section id="accounts" className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div className="max-w-xl space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#947840] dark:text-[#D8BE86]">
                  Account Architecture
                </p>
                <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
                  Four precision tiers.{' '}
                  <span className="text-[#947840] dark:text-[#D8BE86]">One seamless portal.</span>
                </h2>
                <p className="text-sm sm:text-base text-[#5F5B52] dark:text-[#9E9A90]">
                  Select raw spreads, zero-commission execution, or professional pricing — switch or open additional accounts in seconds.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] self-start md:self-auto">
                {(['ALL', 'Standard', 'Professional'] as const).map((group) => {
                  const active = tierFilter === group;
                  return (
                    <button
                      key={group}
                      type="button"
                      onClick={() => setTierFilter(group)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] shadow-sm'
                          : 'text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-white'
                      }`}
                    >
                      {group === 'ALL' ? 'All Tiers' : group}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className={`grid grid-cols-1 gap-4 ${
                visibleTiers.length === 1
                  ? 'sm:max-w-sm'
                  : visibleTiers.length === 3
                  ? 'sm:grid-cols-2 lg:grid-cols-3'
                  : 'sm:grid-cols-2 lg:grid-cols-4'
              }`}
            >
              {visibleTiers.map((tier) => {
                const Icon = tier.icon;
                return (
                  <div
                    key={tier.id}
                    className={`rounded-2xl p-5 sm:p-6 flex flex-col justify-between transition-colors ${
                      tier.featured
                        ? 'bg-[#FCFBFA] dark:bg-[#131317] border-2 border-[#947840] dark:border-[#C8AC70] shadow-[0_12px_32px_-16px_rgba(200,172,112,0.28)]'
                        : 'bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] shadow-[0_1px_2px_rgba(23,22,20,0.05)]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <IconBadge tone={tier.tone} size="md">
                          <Icon className="w-4 h-4" />
                        </IconBadge>
                        <Badge tone={tier.featured ? 'blue' : 'neutral'}>{tier.tag}</Badge>
                      </div>

                      <div>
                        <h3 className="font-display text-lg font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
                          {tier.name}
                        </h3>
                        <div className="text-2xl font-bold font-mono tabular-nums text-[#947840] dark:text-[#D8BE86] mt-1">
                          {tier.spread}
                        </div>
                        <div className="text-xs text-[#6F6B61] dark:text-[#9E9A90] mt-0.5">
                          {tier.commission}
                        </div>
                      </div>

                      <div className="py-3 border-y border-[#E2DDD2] dark:border-white/[0.075] space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[#6F6B61] dark:text-[#9E9A90]">Min deposit</span>
                          <span className="font-semibold font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC]">
                            {tier.minDeposit}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#6F6B61] dark:text-[#9E9A90]">Max leverage</span>
                          <span className="font-semibold font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC]">
                            {tier.leverage}
                          </span>
                        </div>
                      </div>

                      <ul className="space-y-2">
                        {tier.perks.map((perk) => (
                          <li
                            key={perk}
                            className="flex items-start gap-2 text-xs text-[#5F5B52] dark:text-[#CFC8B8]"
                          >
                            <Check className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86] shrink-0 mt-0.5" />
                            <span>{perk}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link href={urls.register} className="block mt-6">
                      <Button
                        variant={tier.featured ? 'primary' : 'secondary'}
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

            {/* Expandable Full Comparison Table */}
            <details className="mt-6 group rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] shadow-[0_1px_2px_rgba(23,22,20,0.05)] overflow-hidden">
              <summary className="cursor-pointer list-none px-5 py-4 flex items-center justify-between gap-3 text-sm font-semibold text-[#171614] dark:text-[#F4F2EC] hover:bg-[#F3F1EC] dark:hover:bg-[#1A1A20] transition-colors">
                <span>Compare all 5 account specifications side-by-side</span>
                <ChevronDown className="w-4 h-4 text-[#947840] dark:text-[#D8BE86] transition-transform duration-200 group-open:rotate-180 shrink-0" />
              </summary>
              <div className="border-t border-[#E2DDD2] dark:border-white/[0.075] overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#F3F1EC] dark:bg-[#1A1A20] border-b border-[#E2DDD2] dark:border-white/[0.075] text-[10.5px] font-bold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                      <th className="py-3 px-5">Account</th>
                      <th className="py-3 px-4">Group</th>
                      <th className="py-3 px-4">Min Deposit</th>
                      <th className="py-3 px-4">Spread Multiplier</th>
                      <th className="py-3 px-4">Commission / Side</th>
                      <th className="py-3 px-4">Max Leverage</th>
                      <th className="py-3 px-5 text-right">Unit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2DDD2] dark:divide-white/[0.075]">
                    {allAccountSpecs.map((spec) => (
                      <tr key={spec.id} className="hover:bg-[#F3F1EC]/70 dark:hover:bg-[#1A1A20]/60">
                        <td className="py-3 px-5 font-bold text-[#171614] dark:text-[#F4F2EC]">{spec.name}</td>
                        <td className="py-3 px-4 text-[#5F5B52] dark:text-[#9E9A90]">{spec.group}</td>
                        <td className="py-3 px-4 font-mono tabular-nums">${(spec.minDepositCents / 100).toFixed(0)}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[#067663] dark:text-[#10B981] font-semibold">
                          {spec.spreadMultiplier === 0 ? '0.0 (Raw)' : `${spec.spreadMultiplier}x`}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums">
                          {spec.commissionPerLotCents === 0 ? '$0' : `$${(spec.commissionPerLotCents / 100).toFixed(2)} / lot`}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[#745B2B] dark:text-[#D8BE86] font-semibold">
                          1:{spec.maxLeverage}
                        </td>
                        <td className="py-3 px-5 text-right font-mono text-[#6F6B61] dark:text-[#9E9A90]">{spec.displayUnit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-5 py-3 border-t border-[#E2DDD2] dark:border-white/[0.075] bg-[#F7F5F0] dark:bg-[#0F0F12] text-xs text-[#6F6B61] dark:text-[#9E9A90] flex flex-wrap items-center justify-between gap-2">
                <span>Margin call 60% · Automated stop-out 20% · Negative balance protection enabled.</span>
                <Link href="/rules" className="font-semibold text-[#745B2B] dark:text-[#D8BE86] hover:underline">
                  Full Trading Rules →
                </Link>
              </div>
            </details>
          </section>
        )}

        {/* 7. Live Markets Table + Market Mood / Breadth Card (White Band) */}
        {cms.showLiveMarkets && (
          <section id="markets" className="border-y border-[#E2DDD2] dark:border-white/[0.075] bg-[#FCFBFA] dark:bg-[#0F0F12]">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-6">
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#947840] dark:text-[#D8BE86]">
                    Live Market Feed
                  </p>
                  <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
                    Real-time spreads across{' '}
                    <span className="text-[#947840] dark:text-[#D8BE86]">32 global instruments.</span>
                  </h2>
                </div>

                <div className="relative w-full lg:w-64">
                  <Search className="w-4 h-4 text-[#6F6B61] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search symbol (e.g. XAUUSD)..."
                    aria-label="Search market instruments"
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl text-xs sm:text-sm bg-[#F3F1EC] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] text-[#171614] dark:text-[#F4F2EC] placeholder:text-[#9E9A90] focus:outline-none focus:border-[#947840] focus:ring-2 focus:ring-[#947840]/15"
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
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors border cursor-pointer ${
                        active
                          ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] border-[#947840] dark:border-[#C8AC70]'
                          : 'bg-[#F3F1EC] dark:bg-[#131317] text-[#5F5B52] dark:text-[#9E9A90] border-[#E2DDD2] dark:border-white/[0.075] hover:border-[#947840]/45 hover:text-[#171614] dark:hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5 items-start">
                {/* Left: Table Card */}
                <Card className="overflow-hidden min-w-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F7F5F0] dark:bg-[#1A1A20]/70 border-b border-[#E2DDD2] dark:border-white/[0.075] text-[10.5px] font-bold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                          <th className="py-3.5 px-4 sm:px-5">Instrument</th>
                          <th className="py-3.5 px-3 text-right">Bid</th>
                          <th className="py-3.5 px-3 text-right hidden min-[480px]:table-cell">Ask</th>
                          <th className="py-3.5 px-3 text-right hidden md:table-cell">Spread</th>
                          <th className="py-3.5 px-3 text-center hidden xl:table-cell">Day Range</th>
                          <th className="py-3.5 px-3 text-right">24h</th>
                          <th className="py-3.5 px-4 sm:px-5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2DDD2] dark:divide-white/[0.075] text-xs sm:text-sm">
                        {filteredQuotes.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-10 text-center text-[#6F6B61] dark:text-[#9E9A90]">
                              {quotes.length === 0
                                ? 'Connecting to Goltree live liquidity feed...'
                                : 'No matching instruments found.'}
                            </td>
                          </tr>
                        ) : (
                          filteredQuotes.slice(0, 12).map((q) => {
                            const positive = q.changePct >= 0;
                            const posPct = rangePercent(q.low, q.high, q.mid || q.bid);
                            return (
                              <tr
                                key={q.symbol}
                                className="hover:bg-[#F3F1EC]/80 dark:hover:bg-[#1A1A20]/50 transition-colors"
                              >
                                <td className="py-3.5 px-4 sm:px-5">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <InstrumentIcon symbol={q.symbol} category={q.category} size="sm" />
                                    <div className="min-w-0">
                                      <div className="font-bold text-[#171614] dark:text-[#F4F2EC] leading-tight">
                                        {q.symbol}
                                      </div>
                                      <div className="text-[11px] text-[#6F6B61] dark:text-[#9E9A90] truncate max-w-[115px] sm:max-w-[180px]">
                                        {q.name}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3.5 px-3 text-right font-mono font-semibold tabular-nums text-[#171614] dark:text-[#F4F2EC]">
                                  {formatPrice(q.bid, q.digits)}
                                </td>
                                <td className="py-3.5 px-3 text-right font-mono font-semibold tabular-nums text-[#5F5B52] dark:text-[#CFC8B8] hidden min-[480px]:table-cell">
                                  {formatPrice(q.ask, q.digits)}
                                </td>
                                <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums text-[#6F6B61] dark:text-[#9E9A90] hidden md:table-cell">
                                  {formatSpread(q.spread, q.digits)}
                                </td>
                                <td className="py-3.5 px-3 hidden xl:table-cell">
                                  {q.low != null && q.high != null && q.high > q.low ? (
                                    <div className="w-24 mx-auto space-y-1">
                                      <div className="h-1 w-full rounded-full bg-[#EFECE4] dark:bg-white/[0.08] relative">
                                        <span
                                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2 w-2 rounded-full bg-[#947840] dark:bg-[#C8AC70]"
                                          style={{ left: `${posPct}%` }}
                                        />
                                      </div>
                                      <div className="flex justify-between text-[9.5px] font-mono text-[#6F6B61] tabular-nums">
                                        <span>{formatPrice(q.low, q.digits)}</span>
                                        <span>{formatPrice(q.high, q.digits)}</span>
                                      </div>
                                    </div>
                                  ) : (
                                    <span className="block text-center text-xs text-[#9E9A90]">—</span>
                                  )}
                                </td>
                                <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold tabular-nums">
                                  <span
                                    className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full ${
                                      positive
                                        ? 'bg-[#089981]/12 text-[#067663] dark:text-[#10B981]'
                                        : 'bg-[#E11D48]/12 text-[#BE123C] dark:text-[#FB7185]'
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
                                    <Button variant="outline" size="sm" className="rounded-full px-3 min-h-[34px]">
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
                    <div className="px-5 py-3 border-t border-[#E2DDD2] dark:border-white/[0.075] bg-[#F7F5F0] dark:bg-[#131317] flex items-center justify-between text-xs">
                      <span className="text-[#6F6B61] dark:text-[#9E9A90]">
                        Showing 12 of {filteredQuotes.length} live instruments
                      </span>
                      <Link
                        href="/markets"
                        className="font-semibold text-[#745B2B] dark:text-[#D8BE86] hover:underline inline-flex items-center gap-1"
                      >
                        <span>View all markets</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}
                </Card>

                {/* Right: Market Mood / Breadth Card */}
                <Card className="p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
                      Market mood
                    </h3>
                    <Badge
                      tone={
                        breadth.mood.includes('Bullish')
                          ? 'green'
                          : breadth.mood.includes('Bearish')
                          ? 'red'
                          : 'blue'
                      }
                    >
                      {breadth.mood}
                    </Badge>
                  </div>

                  {/* Dual Progress Bar */}
                  <div className="space-y-2.5">
                    <div
                      aria-hidden="true"
                      className="h-2.5 w-full rounded-full overflow-hidden flex bg-[#EFECE4] dark:bg-[#1A1A20]"
                    >
                      <span
                        className="h-full bg-[#089981] transition-all duration-500"
                        style={{ width: `${breadth.upPct}%` }}
                      />
                      <span
                        className="h-full bg-[#E11D48] transition-all duration-500"
                        style={{ width: `${breadth.downPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#5F5B52] dark:text-[#9E9A90]">
                        <strong className="font-mono text-[#067663] dark:text-[#10B981]">{breadth.up}</strong>{' '}
                        rising ({breadth.upPct}%)
                      </span>
                      <span className="text-[#5F5B52] dark:text-[#9E9A90]">
                        <strong className="font-mono text-[#BE123C] dark:text-[#FB7185]">{breadth.down}</strong>{' '}
                        falling ({breadth.downPct}%)
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-[#5F5B52] dark:text-[#9E9A90] leading-relaxed">
                    Across {quotes.length || 32} global Forex, Gold, Crypto, Index, Energy, and US Equity feeds. Average 24h move{' '}
                    <strong className="font-mono text-[#171614] dark:text-[#F4F2EC] tabular-nums">
                      {quotes.length > 0 ? `${breadth.avgMove >= 0 ? '+' : ''}${breadth.avgMove.toFixed(2)}%` : '—'}
                    </strong>
                    .
                  </p>

                  <div className="pt-4 border-t border-[#E2DDD2] dark:border-white/[0.075] grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075]">
                      <div className="text-[10.5px] text-[#6F6B61] dark:text-[#9E9A90]">Open now</div>
                      <div className="text-lg font-bold font-mono tabular-nums text-[#171614] dark:text-[#F4F2EC] mt-0.5">
                        {quotes.length > 0 ? breadth.openCount : '—'}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075]">
                      <div className="text-[10.5px] text-[#6F6B61] dark:text-[#9E9A90]">Feed status</div>
                      <div className="text-sm font-bold text-[#067663] dark:text-[#10B981] mt-1 inline-flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#089981]" />
                        {feedLive ? 'Healthy' : 'Syncing'}
                      </div>
                    </div>
                  </div>

                  <div className="pt-1 flex items-center justify-between text-xs">
                    <Link href="/status" className="font-semibold text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#806633] dark:hover:text-[#D8BE86]">
                      System status
                    </Link>
                    <Link href="/markets" className="font-semibold text-[#745B2B] dark:text-[#D8BE86] hover:underline">
                      All markets →
                    </Link>
                  </div>
                </Card>
              </div>
            </div>
          </section>
        )}

        {/* 8. Instant UPI / QR / Crypto / Bank Funding Callout */}
        <section id="funding" className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#947840] dark:text-[#D8BE86]">
                Automated Treasury Rails
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
                Instant UPI, QR, Crypto &amp;{' '}
                <span className="text-[#947840] dark:text-[#D8BE86]">Bank funding.</span>
              </h2>
              <p className="text-sm sm:text-base text-[#5F5B52] dark:text-[#9E9A90]">
                Zero deposit fees across local and digital rails. Move capital from your Funding Wallet into any trading account in under a second.
              </p>
            </div>
            <Link href={urls.register} className="shrink-0">
              <Button variant="outline" size="md" className="rounded-full bg-[#FCFBFA] dark:bg-[#131317]">
                <span>Fund Your Account</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FUNDING_RAILS.map((rail) => {
              const Icon = rail.icon;
              return (
                <Card key={rail.title} className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <IconBadge tone={rail.tone} size="md">
                        <Icon className="w-5 h-5" />
                      </IconBadge>
                      <span className="text-[10.5px] font-mono font-semibold text-[#745B2B] dark:text-[#D8BE86] bg-[#947840]/10 dark:bg-[#C8AC70]/15 px-2 py-0.5 rounded-full">
                        {rail.speed}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
                      {rail.title}
                    </h3>
                    <p className="text-xs text-[#5F5B52] dark:text-[#9E9A90] leading-relaxed">
                      {rail.desc}
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* 9. 3-Step How It Works (White Band) */}
        <section className="border-y border-[#E2DDD2] dark:border-white/[0.075] bg-[#FCFBFA] dark:bg-[#0F0F12]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div className="space-y-2.5 max-w-xl">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#947840] dark:text-[#D8BE86]">
                  How It Works
                </p>
                <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
                  From sign-up to your{' '}
                  <span className="text-[#947840] dark:text-[#D8BE86]">first live trade.</span>
                </h2>
              </div>
              <Link
                href="/how-it-works"
                className="text-xs sm:text-sm font-semibold text-[#745B2B] dark:text-[#D8BE86] hover:underline inline-flex items-center gap-1"
              >
                <span>Explore full 4-step walkthrough</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {HOW_IT_WORKS_STEPS.map((step) => (
                <li
                  key={step.num}
                  className="rounded-2xl bg-[#F3F1EC] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] p-6 space-y-3"
                >
                  <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-full bg-[#947840]/10 dark:bg-[#C8AC70]/15 border border-[#947840]/20 text-xs font-mono font-bold text-[#745B2B] dark:text-[#D8BE86]">
                    {step.num}
                  </span>
                  <h3 className="font-display text-lg font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5F5B52] dark:text-[#9E9A90] leading-relaxed">
                    {step.desc}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 10. Six Institutional Features Grid */}
        {cms.showFeatures && (
          <section className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
            <div className="max-w-2xl space-y-2.5 mb-8 sm:mb-10">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#947840] dark:text-[#D8BE86]">
                Built for Serious Capital
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
                Institutional execution,{' '}
                <span className="text-[#947840] dark:text-[#D8BE86]">down to the millisecond.</span>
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
                    <h3 className="font-display text-base font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
                      {feat.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5F5B52] dark:text-[#9E9A90] leading-relaxed">
                      {feat.desc}
                    </p>
                  </Card>
                );
              })}
            </div>
          </section>
        )}

        {/* 11. Framed Web Terminal Showcase (White Band) */}
        {cms.showTerminalShowcase && (
          <section className="border-y border-[#E2DDD2] dark:border-white/[0.075] bg-[#FCFBFA] dark:bg-[#0F0F12]">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 sm:mb-10">
                <div className="max-w-2xl space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#947840] dark:text-[#D8BE86]">
                    Goltree Web Terminal
                  </p>
                  <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight leading-tight text-[#171614] dark:text-[#F4F2EC]">
                    TradingView charting,{' '}
                    <span className="text-[#947840] dark:text-[#D8BE86]">engineered for zero friction.</span>
                  </h2>
                  <p className="text-sm sm:text-base text-[#5F5B52] dark:text-[#9E9A90]">
                    Execute directly from TradingView Advanced Charts with depth-aware bid/ask controls, live margin telemetry, and instant multi-account switching.
                  </p>
                </div>
                <Link href={urls.terminal} className="shrink-0">
                  <Button variant="primary" size="md" className="rounded-full px-5">
                    <span>Launch Web Terminal</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>

              <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.09] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.22)] dark:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.65)] overflow-hidden transition-colors">
                <div className="px-4 sm:px-5 h-11 border-b border-[#E2DDD2] dark:border-white/[0.075] bg-[#F3F1EC] dark:bg-[#1A1A20] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#171614]/15 dark:bg-white/20" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#171614]/15 dark:bg-white/20" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#171614]/15 dark:bg-white/20" />
                  </div>
                  <div className="px-3 py-1 rounded-full bg-[#FCFBFA] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-white/[0.08] text-[11px] font-mono text-[#5F5B52] dark:text-[#9E9A90] truncate max-w-[65%]">
                    tv.goltree.com · Live Execution Terminal
                  </div>
                  <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-[#067663] dark:text-[#34D399]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                    <span>Connected</span>
                  </div>
                </div>

                <div className="relative bg-[#FCFBFA] dark:bg-[#0A0A0C]">
                  <TerminalPreviewImage
                    alt="Goltree Web Trading Terminal with TradingView Advanced Charts v34.0.0 and live tick-by-tick execution"
                    className="w-full h-auto block object-cover"
                  />
                </div>

                <div className="px-4 sm:px-6 py-4 bg-[#F3F1EC] dark:bg-[#1A1A20] border-t border-[#E2DDD2] dark:border-white/[0.075] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      'TradingView v34.0 Advanced Charts',
                      '1–8 Multi-Chart Layouts & Sync',
                      'Live Tick-by-Tick Feed',
                      'Bid / Ask + Bar Replay',
                    ].map((chip) => (
                      <span
                        key={chip}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#947840]/12 dark:bg-[#C8AC70]/12 border border-[#947840]/28 dark:border-[#C8AC70]/28 text-[11px] font-semibold text-[#745B2B] dark:text-[#D8BE86]"
                      >
                        <Check className="w-3 h-3" />
                        <span>{chip}</span>
                      </span>
                    ))}
                  </div>
                  <Link
                    href={urls.terminal}
                    className="text-xs font-semibold text-[#745B2B] dark:text-[#D8BE86] hover:text-[#171614] dark:hover:text-[#F4F2EC] inline-flex items-center gap-1 transition-colors"
                  >
                    <span>Open live workspace</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 12. Native Android v2.3.0 & iOS Mobile App Band */}
        <section id="mobile-app" className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
          <div className="rounded-3xl goltree-gold-card p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-8 items-center">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C8AC70]/14 border border-[#C8AC70]/30 text-[11px] font-semibold text-[#D8BE86]">
                <Smartphone className="w-3.5 h-3.5" />
                <span>Goltree Mobile · v2.3.0 Native Release</span>
              </div>

              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight leading-tight text-[#F4F2EC]">
                Carry the entire trading desk in{' '}
                <span className="text-[#D8BE86]">your pocket.</span>
              </h2>

              <p className="text-sm sm:text-base text-[#9E9A90] leading-relaxed max-w-xl">
                Monitor live quotes, execute trades on TradingView mobile charts, fund via UPI QR or USDT, upload KYC documents from your camera, and receive instant push alerts for fills and margin calls.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                {[
                  { icon: Fingerprint, label: 'Biometric & Face ID' },
                  { icon: Bell, label: 'Push Trade Alerts' },
                  { icon: Camera, label: 'Camera KYC Upload' },
                  { icon: Activity, label: 'Live TV Charts' },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.09] space-y-1.5"
                    >
                      <Icon className="w-4 h-4 text-[#D8BE86]" />
                      <div className="text-[11px] font-semibold text-[#EAE6DC] leading-snug">
                        {item.label}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="/downloads/Goltree-v2.3.0.apk"
                  download="Goltree-v2.3.0.apk"
                  className="inline-flex items-center gap-3 px-5 py-3 rounded-xl bg-gradient-to-br from-[#C8AC70] to-[#A5884D] hover:from-[#D8BE86] hover:to-[#B59758] text-[#0B0B0E] font-semibold text-sm transition-all shadow-[0_6px_18px_-6px_rgba(200,172,112,0.45)]"
                >
                  <AndroidSvg className="w-5 h-5" />
                  <span className="text-left leading-tight">
                    <span className="block text-[10px] uppercase tracking-wider text-[#0B0B0E]/75 font-semibold">Direct APK · v2.3.0</span>
                    <span className="block text-sm font-bold">Download Android</span>
                  </span>
                </a>

                <Link
                  href="/download#ios"
                  className="inline-flex items-center gap-3 px-5 py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-[#C8AC70]/25 text-[#F4F2EC] transition-colors"
                >
                  <AppleSvg className="w-5 h-5" />
                  <span className="text-left leading-tight">
                    <span className="block text-[10px] uppercase tracking-wider text-[#9E9A90]">iPhone &amp; iPad</span>
                    <span className="block text-sm font-bold">iOS Install Guide</span>
                  </span>
                </Link>
              </div>
            </div>

            {/* Right: QR & Checksum Preview Card */}
            <div className="rounded-2xl bg-[#111114]/90 border border-white/[0.09] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#F4F2EC]">Verified Distribution</div>
                  <div className="text-[11px] text-[#9E9A90] font-mono">com.goltree.app · signed</div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#10B981]/15 border border-[#10B981]/30 text-[10.5px] font-semibold text-[#34D399]">
                  SHA-256 OK
                </span>
              </div>

              <div className="space-y-2.5 text-xs border-y border-white/[0.08] py-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#9E9A90]">Android package</span>
                  <span className="font-mono text-[#D8BE86]">Goltree-v2.3.0.apk</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#9E9A90]">Release build</span>
                  <span className="font-mono text-[#EAE6DC]">v2.3.0 (Signed)</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#9E9A90]">iOS support</span>
                  <span className="font-mono text-[#EAE6DC]">v2.3.0 (.ipa / PWA)</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#9E9A90]">Theme sync</span>
                  <span className="text-[#34D399] font-semibold">Light &amp; Dark Native</span>
                </div>
              </div>

              <Link href="/download" className="block">
                <button
                  type="button"
                  className="w-full h-11 rounded-xl bg-white/[0.06] hover:bg-[#C8AC70]/16 border border-white/[0.12] hover:border-[#C8AC70]/45 text-xs font-semibold text-[#F4F2EC] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#D8BE86]" />
                  <span>Open Download Center &amp; QR Code</span>
                </button>
              </Link>
            </div>
          </div>
        </section>

        {/* 13. Split FAQ Accordion (Before you start) */}
        <section className="border-t border-[#E2DDD2] dark:border-white/[0.075] bg-[#FCFBFA] dark:bg-[#0F0F12]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-[0.85fr_1.15fr] gap-8 lg:gap-12 items-start">
              <div className="space-y-3 lg:sticky lg:top-24">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#947840] dark:text-[#D8BE86]">
                  Questions
                </p>
                <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
                  Before you{' '}
                  <span className="text-[#947840] dark:text-[#D8BE86]">start.</span>
                </h2>
                <p className="text-sm text-[#5F5B52] dark:text-[#9E9A90] leading-relaxed">
                  Straight answers on spreads, leverage, instant UPI &amp; crypto funding, mobile apps, and risk guardrails.
                </p>
                <div className="pt-2">
                  <Link
                    href="/faq"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#745B2B] dark:text-[#D8BE86] hover:underline"
                  >
                    <span>Browse all FAQs</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              <div className="divide-y divide-[#E2DDD2] dark:divide-white/[0.075] rounded-2xl bg-[#F3F1EC] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] overflow-hidden">
                {LANDING_FAQS.map((item) => (
                  <details key={item.q} className="group">
                    <summary className="cursor-pointer list-none px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-sm font-semibold text-[#171614] dark:text-[#F4F2EC] hover:bg-[#FCFBFA]/70 dark:hover:bg-[#1A1A20] transition-colors">
                      <span>{item.q}</span>
                      <ChevronDown className="w-4 h-4 text-[#947840] dark:text-[#D8BE86] transition-transform duration-200 group-open:rotate-180 shrink-0" />
                    </summary>
                    <div className="px-5 sm:px-6 pb-5 text-xs sm:text-sm text-[#5F5B52] dark:text-[#9E9A90] leading-relaxed">
                      <p>{item.a}</p>
                      {item.href && (
                        <Link
                          href={item.href}
                          className="inline-flex items-center gap-1 mt-2 font-semibold text-[#745B2B] dark:text-[#D8BE86] hover:underline"
                        >
                          <span>{item.hrefLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 14. Pre-Footer Matte Obsidian & Champagne-Gold Editorial CTA */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
          <div className="rounded-3xl bg-gradient-to-br from-[#231E15] via-[#161411] to-[#0D0D10] p-8 sm:p-12 text-[#F4F2EC] border border-[#C8AC70]/30 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)] flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C8AC70]/14 border border-[#C8AC70]/30 text-[11px] font-semibold text-[#D8BE86]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ready in under 60 seconds</span>
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight leading-tight text-[#F4F2EC]">
                Ready when you are.
              </h2>
              <p className="text-sm sm:text-base text-[#C8C3B7] leading-relaxed">
                Open a live or $10,000 demo account on Goltree and experience institutional-grade execution across Forex, Gold, Crypto, and US Equities.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <Link href={urls.register} className="w-full sm:w-auto">
                <button
                  type="button"
                  className="w-full sm:w-auto px-6 py-3 rounded-full bg-gradient-to-br from-[#C8AC70] to-[#A5884D] hover:from-[#D8BE86] hover:to-[#B59758] text-[#0B0B0E] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all shadow-[0_6px_18px_-6px_rgba(200,172,112,0.45)] cursor-pointer"
                >
                  <span>{cms.heroPrimaryCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </Link>
              <Link href="/rules" className="w-full sm:w-auto">
                <button
                  type="button"
                  className="w-full sm:w-auto px-6 py-3 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[#F4F2EC] border border-[#C8AC70]/28 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Trading Rules</span>
                </button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* 15. Reusable Footer with App Downloads + Newsletter + Cookie Banner */}
      <PublicFooter cms={cms} />
    </div>
  );
}
