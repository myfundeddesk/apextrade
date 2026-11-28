'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Lock,
  Server,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Badge, Button, Card, SegmentedControl } from '@/components/ui/AppleUI';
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
  { label: 'Crypto', value: 'CRYPTO' },
  { label: 'Metals', value: 'METALS' },
  { label: 'Indices', value: 'INDICES' },
  { label: 'Stocks', value: 'STOCKS' },
  { label: 'Energies', value: 'ENERGIES' },
];

const ACCOUNT_LIST = (Object.keys(ACCOUNT_TYPES) as AccountType[]).map((k) => ACCOUNT_TYPES[k]);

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

  const filteredQuotes = useMemo(() => {
    if (category === 'ALL') return quotes.slice(0, 16);
    return quotes.filter((q) => q.category === category);
  }, [quotes, category]);

  return (
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7]">
      <PublicHeader />

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-14 pb-10 sm:pt-20 sm:pb-14 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500 dark:text-zinc-400 mb-4">
          Multi-Asset Prime Brokerage
        </p>
        <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.05] max-w-3xl mx-auto">
          Precision trading. Built for clarity.
        </h1>
        <p className="mt-5 text-base sm:text-lg text-zinc-600 dark:text-zinc-400 max-w-2xl mx-auto leading-relaxed">
          Trade 32+ global instruments across Forex, Metals, Crypto, Indices, Energies, and US Equities with live exchange feeds, TradingView Advanced Charts, and segregated client custody.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/register">
            <Button size="lg">
              Create trading account
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
          <Link href="/webtrading">
            <Button variant="outline" size="lg">
              Open Web Terminal
            </Button>
          </Link>
        </div>

        {/* Key Specs Strip */}
        <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-4xl mx-auto text-left">
          {[
            { label: 'Raw Spreads', value: 'From 0.0 pips', sub: 'Zero & Raw Spread tiers' },
            { label: 'Max Leverage', value: 'Up to 1:2000', sub: 'Dynamic margin tiers' },
            { label: 'Execution', value: 'Live Order Book', sub: 'Server-side SL/TP & risk' },
            { label: 'Protection', value: 'Negative Balance', sub: 'Segregated client funds' },
          ].map((item) => (
            <Card key={item.label} className="p-4">
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">{item.label}</div>
              <div className="text-lg font-semibold tracking-tight mt-1 tabular-nums">{item.value}</div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">{item.sub}</div>
            </Card>
          ))}
        </div>
      </section>

      {/* Terminal Screenshot Preview (Replaces embedded TradingView chart on Landing Page) */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">ApexTrade Web Terminal</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Full TradingView Advanced Charting Library, live market depth, 1-click execution, and real-time margin tracking.
            </p>
          </div>
          <Link href="/webtrading">
            <Button variant="secondary" size="md">
              Launch Live Terminal
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>

        <Card className="overflow-hidden p-2 sm:p-3">
          <div className="rounded-xl overflow-hidden border border-black/[0.06] dark:border-white/[0.08] bg-black">
            <img
              src="/images/terminal-preview.png"
              alt="ApexTrade Web Trading Terminal with TradingView Advanced Chart"
              className="w-full h-auto block object-cover"
            />
          </div>
        </Card>
      </section>

      {/* Live Market Table */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">Live Instrument Quotes</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Real-time quotes from Binance and Yahoo Finance feeds. Click any symbol to open it in the Web Terminal.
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
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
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
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06] text-sm">
                {loading && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-zinc-500 text-xs">
                      Connecting to live market feed…
                    </td>
                  </tr>
                )}
                {!loading &&
                  filteredQuotes.map((q) => (
                    <tr key={q.symbol} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-zinc-900 dark:text-white">{q.symbol}</div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400">{q.name}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-zinc-500 dark:text-zinc-400">
                        {CATEGORY_LABEL[q.category] || q.category}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium">
                        {q.bid.toFixed(q.digits)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium">
                        {q.ask.toFixed(q.digits)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-zinc-500">
                        {q.spread.toFixed(q.digits)}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono tabular-nums text-xs font-medium ${
                          q.changePct >= 0
                            ? 'text-[#248A3D] dark:text-[#30D158]'
                            : 'text-[#D70015] dark:text-[#FF453A]'
                        }`}
                      >
                        {q.changePct >= 0 ? '+' : ''}
                        {q.changePct.toFixed(2)}%
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge tone={q.marketOpen ? 'green' : 'neutral'}>
                          {q.marketOpen ? 'Open' : 'Closed'}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <Link
                          href={`/webtrading?symbol=${q.symbol}`}
                          className="text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline"
                        >
                          Trade
                        </Link>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="mt-4 text-right">
          <Link href="/markets" className="text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline">
            View all 32 instruments and contract specifications →
          </Link>
        </div>
      </section>

      {/* Account Tiers */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
        <div className="mb-8">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">Trading Accounts</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Five institutional account types engineered for discretionary, algorithmic, and high-frequency strategies.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ACCOUNT_LIST.map((spec) => (
            <Card key={spec.id} className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">{spec.name}</h3>
                  <Badge tone={spec.group === 'Professional' ? 'blue' : 'neutral'}>
                    {spec.group}
                  </Badge>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">
                  {spec.description}
                </p>

                <div className="mt-5 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Minimum deposit</span>
                    <span className="font-semibold tabular-nums">
                      {formatUsdCents(spec.minDepositCents)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Spread multiplier</span>
                    <span className="font-semibold tabular-nums">
                      {spec.spreadMultiplier === 0 ? '0.0 raw' : `${spec.spreadMultiplier}x`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Commission (per side)</span>
                    <span className="font-semibold tabular-nums">
                      {spec.commissionPerLotCents === 0
                        ? 'No commission'
                        : `${formatUsdCents(spec.commissionPerLotCents)} / lot`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Maximum leverage</span>
                    <span className="font-semibold tabular-nums">1:{spec.maxLeverage}</span>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <Link href="/register">
                  <Button variant="secondary" className="w-full" size="md">
                    Open {spec.name}
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Infrastructure & Security Details */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-6">
            <Server className="w-5 h-5 text-zinc-700 dark:text-zinc-300 mb-3" />
            <h3 className="text-base font-semibold">Server-Side Risk Engine</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">
              Every market order, limit/stop order, stop-loss, take-profit, and margin stop-out is validated and executed atomically on the server against live exchange prices.
            </p>
            <ul className="mt-4 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300">
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#34C759]" /> 20% Stop-Out / 60% Margin Call</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#34C759]" /> Negative Balance Protection</li>
            </ul>
          </Card>

          <Card className="p-6">
            <Lock className="w-5 h-5 text-zinc-700 dark:text-zinc-300 mb-3" />
            <h3 className="text-base font-semibold">Hardware-Grade Security</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">
              Protect your Personal Area with TOTP Authenticator 2FA, custom anti-phishing codes, active session management, and scoped SHA-256 API keys.
            </p>
            <ul className="mt-4 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300">
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#34C759]" /> Bcrypt &amp; HttpOnly Session Auth</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#34C759]" /> Full KYC Document Verification</li>
            </ul>
          </Card>

          <Card className="p-6">
            <ShieldCheck className="w-5 h-5 text-zinc-700 dark:text-zinc-300 mb-3" />
            <h3 className="text-base font-semibold">Instant Treasury Rails</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">
              Keep idle funds protected off-margin in your USD Funding Wallet and transfer instantaneously to any Real trading account with zero internal fees.
            </p>
            <ul className="mt-4 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300">
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#34C759]" /> Stripe Cards, Crypto, UPI &amp; Wire</li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#34C759]" /> Full Audit &amp; Receipt Ledger</li>
            </ul>
          </Card>
        </div>
      </section>

      {/* Detailed Multi-Column Footer */}
      <footer className="mt-16 border-t border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#111113]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-8 pb-12 border-b border-black/[0.06] dark:border-white/[0.08]">
            <div className="col-span-2 sm:col-span-3 lg:col-span-2">
              <div className="flex items-center gap-2 font-semibold text-base">
                <span className="h-7 w-7 rounded-full bg-[#1D1D1F] dark:bg-[#F5F5F7] text-white dark:text-[#1D1D1F] flex items-center justify-center">
                  <TrendingUp className="w-3.5 h-3.5" />
                </span>
                <span>ApexTrade</span>
              </div>
              <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed max-w-xs">
                Multi-asset trading infrastructure engineered for transparent pricing, real-time risk management, and segregated client custody.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                <span className="px-2.5 py-1 rounded-full border border-black/[0.08] dark:border-white/[0.1]">PCI-DSS Level 1</span>
                <span className="px-2.5 py-1 rounded-full border border-black/[0.08] dark:border-white/[0.1]">ISO/IEC 27001</span>
              </div>
            </div>

            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-900 dark:text-white mb-3">Markets</h4>
              <ul className="space-y-2 text-xs text-zinc-500 dark:text-zinc-400">
                <li><Link href="/markets?category=FOREX" className="hover:text-zinc-900 dark:hover:text-white">Forex Pairs</Link></li>
                <li><Link href="/markets?category=METALS" className="hover:text-zinc-900 dark:hover:text-white">Gold &amp; Silver</Link></li>
                <li><Link href="/markets?category=CRYPTO" className="hover:text-zinc-900 dark:hover:text-white">Cryptocurrencies</Link></li>
                <li><Link href="/markets?category=INDICES" className="hover:text-zinc-900 dark:hover:text-white">Global Indices</Link></li>
                <li><Link href="/markets?category=STOCKS" className="hover:text-zinc-900 dark:hover:text-white">US Equities</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-900 dark:text-white mb-3">Accounts</h4>
              <ul className="space-y-2 text-xs text-zinc-500 dark:text-zinc-400">
                <li><Link href="/accounts" className="hover:text-zinc-900 dark:hover:text-white">Compare Tiers</Link></li>
                <li><Link href="/accounts#standard" className="hover:text-zinc-900 dark:hover:text-white">Standard &amp; Cent</Link></li>
                <li><Link href="/accounts#pro" className="hover:text-zinc-900 dark:hover:text-white">Pro, Raw &amp; Zero</Link></li>
                <li><Link href="/pa/tools/calculator" className="hover:text-zinc-900 dark:hover:text-white">Margin Calculator</Link></li>
                <li><Link href="/pa/benefits/conditions" className="hover:text-zinc-900 dark:hover:text-white">Trading Conditions</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-900 dark:text-white mb-3">Platforms</h4>
              <ul className="space-y-2 text-xs text-zinc-500 dark:text-zinc-400">
                <li><Link href="/webtrading" className="hover:text-zinc-900 dark:hover:text-white">Web Terminal</Link></li>
                <li><Link href="/platforms" className="hover:text-zinc-900 dark:hover:text-white">MT4 &amp; MT5 Desktop</Link></li>
                <li><Link href="/pa/trading/accounts" className="hover:text-zinc-900 dark:hover:text-white">Personal Area</Link></li>
                <li><Link href="/pa/insights/calendar" className="hover:text-zinc-900 dark:hover:text-white">Economic Calendar</Link></li>
                <li><Link href="/pa/insights/news" className="hover:text-zinc-900 dark:hover:text-white">Market News</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-900 dark:text-white mb-3">Legal &amp; Access</h4>
              <ul className="space-y-2 text-xs text-zinc-500 dark:text-zinc-400">
                <li><Link href="/login" className="hover:text-zinc-900 dark:hover:text-white">Client Sign In</Link></li>
                <li><Link href="/register" className="hover:text-zinc-900 dark:hover:text-white">Open Account</Link></li>
                <li><Link href="/legal#risk" className="hover:text-zinc-900 dark:hover:text-white">Risk Disclosure</Link></li>
                <li><Link href="/legal#privacy" className="hover:text-zinc-900 dark:hover:text-white">Privacy &amp; AML</Link></li>
                <li><Link href="/pa/support" className="hover:text-zinc-900 dark:hover:text-white">Support Center</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-8 space-y-3 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            <p>
              <strong>Risk Warning:</strong> Contracts for Difference (CFDs) and leveraged margin instruments are complex financial products and carry a high risk of losing money rapidly due to leverage. You should consider whether you understand how CFDs work and whether you can afford to take the high risk of losing your money.
            </p>
            <p>
              ApexTrade Markets Ltd maintains client funds in segregated Tier-1 accounts separate from corporate operational capital and provides Negative Balance Protection across all retail accounts.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-zinc-500">
              <span>© {new Date().getFullYear()} ApexTrade Markets Ltd. All rights reserved.</span>
              <span>support@apextrade.local</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
