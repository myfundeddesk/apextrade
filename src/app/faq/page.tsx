'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronDown, HelpCircle, Search } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { Badge, Button, Card, IconBadge } from '@/components/ui/AppleUI';

type FaqCategory =
  | 'All'
  | 'Getting Started'
  | 'Trading & Execution'
  | 'Accounts & Leverage'
  | 'Deposits & Withdrawals'
  | 'Security & KYC'
  | 'Mobile Apps';

interface FaqItem {
  category: Exclude<FaqCategory, 'All'>;
  q: string;
  a: string;
  link?: { href: string; label: string };
}

const FAQ_CATEGORIES: FaqCategory[] = [
  'All',
  'Getting Started',
  'Trading & Execution',
  'Accounts & Leverage',
  'Deposits & Withdrawals',
  'Security & KYC',
  'Mobile Apps',
];

const FAQ_ITEMS: FaqItem[] = [
  {
    category: 'Getting Started',
    q: 'How long does it take to open a Goltree account?',
    a: 'Registration takes under 60 seconds. Verify your email address and you can immediately launch a $10,000 practice demo account or open a live trading account starting from $10.',
  },
  {
    category: 'Getting Started',
    q: 'Can I practice before depositing real funds?',
    a: 'Yes. Every client can create Demo accounts with virtual capital, live market quotes, and full TradingView execution inside the Client Portal with zero risk.',
    link: { href: '/how-it-works', label: 'See how Goltree works' },
  },
  {
    category: 'Getting Started',
    q: 'How do goltree.com, dash.goltree.com, and tv.goltree.com connect?',
    a: 'Your single Goltree sign-in and Light/Dark theme preference sync seamlessly across the public site (goltree.com), Client Portal (dash.goltree.com), and dedicated Web Terminal (tv.goltree.com).',
  },
  {
    category: 'Trading & Execution',
    q: 'What instruments can I trade on Goltree?',
    a: 'Goltree offers 32 global CFD instruments across Forex majors & crosses, Spot Gold (XAUUSD) & Silver (XAGUSD), WTI Crude Oil (USOIL), US Indices (US500, USTEC, US30), US Equities (AAPL, MSFT, NVDA, TSLA, AMZN, META), and 24/7 Cryptocurrencies.',
    link: { href: '/markets', label: 'Browse live markets' },
  },
  {
    category: 'Trading & Execution',
    q: 'What order types are supported in the terminal?',
    a: 'You can place Market Buy/Sell orders with one click as well as Pending Limit and Stop orders with optional Stop-Loss and Take-Profit levels executed automatically by our server-side risk engine.',
  },
  {
    category: 'Trading & Execution',
    q: 'Can I trade when a market is closed?',
    a: 'No. Our price feed continuously monitors quote age per instrument. When an underlying session is closed or stale (e.g., Forex weekends or outside US equities hours), execution is paused cleanly to protect against bad fills. Crypto and PAXG-priced XAUUSD trade 24/7.',
  },
  {
    category: 'Accounts & Leverage',
    q: 'What account tiers does Goltree offer?',
    a: 'We offer five transparent account types: Standard ($10 min, 1x spread, $0 commission), Standard Cent ($10 min, USC unit), Pro ($200 min, 0.6x spread, $0 commission), Raw Spread ($200 min, 0.15x spread, $3.50/lot), and Zero ($200 min, 0.0x spread, $4.00/lot).',
    link: { href: '/accounts', label: 'Compare all accounts' },
  },
  {
    category: 'Accounts & Leverage',
    q: 'What is the maximum leverage by asset class?',
    a: 'Account leverage can be configured up to 1:2000, automatically capped per asset class: Forex 1:2000, Metals 1:2000, Energies 1:200, Indices 1:200, Crypto 1:200, and Stocks 1:20.',
    link: { href: '/rules', label: 'Read Trading Rules & Examples' },
  },
  {
    category: 'Accounts & Leverage',
    q: 'How do Margin Call and Stop-Out work?',
    a: 'Margin Level equals (Equity ÷ Used Margin) × 100. A Margin Call alert triggers at 60%, and automated Stop-Out triggers at 20%, closing the most unprofitable open position first until margin level recovers. Negative Balance Protection guarantees your balance cannot fall below zero.',
  },
  {
    category: 'Deposits & Withdrawals',
    q: 'Which payment methods are supported for funding?',
    a: 'You can deposit via Bank Card (Stripe), USDT (TRC20), USDT (ERC20), Bitcoin (BTC), Bank Transfer, and UPI. Internal transfers between your Funding Wallet and trading accounts settle instantaneously.',
  },
  {
    category: 'Deposits & Withdrawals',
    q: 'How fast are withdrawals processed?',
    a: 'Approved withdrawal requests are processed 24/7 over automated treasury rails for crypto wallets and banking partners. KYC verification must be approved prior to external withdrawals.',
  },
  {
    category: 'Deposits & Withdrawals',
    q: 'Is there any fee for transferring between my own accounts?',
    a: 'No. Internal transfers between your Goltree Funding Wallet and any of your Live trading accounts are $0 fee and settle immediately.',
  },
  {
    category: 'Security & KYC',
    q: 'Why is KYC verification required?',
    a: 'Identity verification protects client funds, enforces Know Your Customer (KYC) and Anti-Money Laundering (AML) standards, and unlocks external withdrawals and peer transfers.',
  },
  {
    category: 'Security & KYC',
    q: 'How are my documents and login protected?',
    a: 'All KYC documents are stored in encrypted private storage accessible solely to authorized compliance reviewers. Client accounts support TOTP Two-Factor Authentication (2FA), active session revocation, and API key scoping.',
    link: { href: '/legal', label: 'Security & Compliance' },
  },
  {
    category: 'Mobile Apps',
    q: 'How do I download the Goltree Android app?',
    a: 'Download the signed Goltree-v1.0.0.apk (1.5 MB) directly from our Download Center or scan the live QR code on your phone. Verify integrity anytime against the published SHA-256 fingerprint.',
    link: { href: '/download', label: 'Open Download Center' },
  },
  {
    category: 'Mobile Apps',
    q: 'How do I install Goltree on iPhone or iPad (iOS)?',
    a: 'Visit goltree.com/download#ios to access our latest macOS GitHub Actions .ipa artifact and step-by-step instructions for AltStore, Sideloadly, or TestFlight. You can also add the web app to your Home Screen via Safari.',
    link: { href: '/download#ios', label: 'View iOS Guide' },
  },
];

export default function FaqPage() {
  const [category, setCategory] = useState<FaqCategory>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (
        q &&
        !item.q.toLowerCase().includes(q) &&
        !item.a.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [category, query]);

  return (
    <div className="min-h-screen bg-[#F2F1EE] dark:bg-[#0C0C0E] text-stone-900 dark:text-[#F1F0EC] overflow-x-clip hero-mesh">
      <PublicHeader />

      {/* Hero */}
      <section className="border-b border-stone-300/65 dark:border-white/[0.065]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 py-12 sm:py-16 space-y-5">
          <div className="flex items-start gap-4">
            <IconBadge tone="amber" size="lg">
              <HelpCircle className="w-6 h-6" />
            </IconBadge>
            <div className="space-y-2">
              <Badge tone="neutral">Help Center · {FAQ_ITEMS.length} Answers</Badge>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
                Frequently Asked{' '}
                <span className="text-[#947A49] dark:text-[#C8AD79]">Questions.</span>
              </h1>
              <p className="text-sm sm:text-base text-stone-600 dark:text-[#A4A198] max-w-2xl">
                Search clear answers on account setup, TradingView execution, leverage rules, funding rails, KYC security, and Android/iOS mobile apps.
              </p>
            </div>
          </div>

          {/* Search Input */}
          <div className="relative max-w-xl">
            <Search className="w-4 h-4 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions (e.g. leverage, APK, USDT, stop-out)..."
              aria-label="Search frequently asked questions"
              className="w-full h-12 pl-11 pr-4 rounded-2xl text-sm bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.1] text-stone-900 dark:text-[#F1F0EC] placeholder:text-stone-400 focus:outline-none focus:border-[#9E8453]"
            />
          </div>

          {/* Category Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {FAQ_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                    active
                      ? 'goltree-gold-btn'
                      : 'bg-[#FAF9F7] dark:bg-[#141418] border-stone-300/75 dark:border-white/[0.08] text-stone-600 dark:text-[#A4A198] hover:border-[#9E8453]/55 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-8">
        {filtered.length === 0 ? (
          <Card className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-stone-700 dark:text-[#D5D2CA]">
              No matching questions found for &ldquo;{query}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('All');
              }}
              className="text-xs font-semibold text-[#856D41] dark:text-[#D4BA87] hover:underline"
            >
              Clear search &amp; filters
            </button>
          </Card>
        ) : (
          <div className="divide-y divide-stone-300/75 dark:divide-white/[0.08] rounded-2xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/75 dark:border-white/[0.075] overflow-hidden">
            {filtered.map((item) => (
              <details key={item.q} className="group">
                <summary className="cursor-pointer list-none px-5 sm:px-6 py-4 sm:py-5 flex items-start justify-between gap-4 hover:bg-stone-200/40 dark:hover:bg-white/[0.025] transition-colors">
                  <div className="space-y-1.5 min-w-0">
                    <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#947A49] dark:text-[#C8AD79]">
                      {item.category}
                    </span>
                    <div className="text-sm sm:text-[15px] font-semibold text-stone-900 dark:text-[#F1F0EC]">
                      {item.q}
                    </div>
                  </div>
                  <ChevronDown className="w-4 h-4 text-[#947A49] dark:text-[#C2A773] transition-transform duration-200 group-open:rotate-180 shrink-0 mt-1" />
                </summary>
                <div className="px-5 sm:px-6 pb-5 text-xs sm:text-sm text-stone-600 dark:text-[#A4A198] leading-relaxed space-y-2">
                  <p>{item.a}</p>
                  {item.link && (
                    <Link
                      href={item.link.href}
                      className="inline-flex items-center gap-1 font-semibold text-[#856D41] dark:text-[#D4BA87] hover:underline"
                    >
                      <span>{item.link.label}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </details>
            ))}
          </div>
        )}

        {/* Still Have Questions CTA */}
        <Card className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold">Still need an answer?</h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-[#98968F]">
              Reach our support desk directly or open a tracked ticket inside the Client Portal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link href="/rules">
              <Button variant="secondary" size="md" className="rounded-full px-5">
                Trading Rules
              </Button>
            </Link>
            <Link href="/contact">
              <Button variant="gold" size="md" className="rounded-full px-5">
                Contact Support
              </Button>
            </Link>
          </div>
        </Card>
      </main>

      <PublicFooter />
    </div>
  );
}
