'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Clock,
  Scale,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { Badge, Button, Card, IconBadge } from '@/components/ui/AppleUI';
import {
  ACCOUNT_TYPES,
  CATEGORY_LABEL,
  CATEGORY_MAX_LEVERAGE,
  type AccountType,
  type InstrumentCategory,
} from '@/lib/types';
import { INSTRUMENTS } from '@/lib/market/instruments';
import { getAppUrls } from '@/lib/urls';

const WORKED_EXAMPLES = [
  {
    title: 'EURUSD · 1.00 Lot Buy',
    tag: 'Forex Major',
    inputs: 'Account Leverage 1:500 · Contract 100,000 EUR · Entry 1.10000',
    steps: [
      'Notional Value = 1.00 × 100,000 × 1.10000 = $110,000',
      'Effective Leverage = min(500, 2000) = 1:500',
      'Required Margin = $110,000 ÷ 500 = $220.00',
      'Move of +50 pips (+0.00500) → Gross P/L = +$500.00',
    ],
    note: 'On Raw Spread ($3.50/lot per side), round-trip commission is $7.00.',
  },
  {
    title: 'XAUUSD · 0.50 Lot Buy',
    tag: 'Spot Gold',
    inputs: 'Account Leverage 1:200 · Contract 100 oz · Entry $2,600.00',
    steps: [
      'Notional Value = 0.50 × 100 × $2,600.00 = $130,000',
      'Effective Leverage = min(200, 2000) = 1:200',
      'Required Margin = $130,000 ÷ 200 = $650.00',
      'Move of +$12.00/oz → Gross P/L = 0.50 × 100 × $12 = +$600.00',
    ],
    note: 'Priced 24/7 from live PAXG/USDT institutional order-book feed.',
  },
  {
    title: 'BTCUSD · 0.25 Lot Stop-Out',
    tag: 'Risk Example',
    inputs: 'Balance $500 · Account Leverage 1:500 (capped at 1:200) · Entry $90,000',
    steps: [
      'Effective Leverage = min(500, 200 Crypto cap) = 1:200',
      'Notional Value = 0.25 × 1 × $90,000 = $22,500',
      'Required Margin = $22,500 ÷ 200 = $112.50',
      'Margin Call (60%) when Equity drops to $67.50 · Stop-Out (20%) at $22.50',
    ],
    note: 'Automated stop-out closes the largest losing position first; balance cannot go below $0.',
  },
];

export default function RulesPage() {
  const [urls, setUrls] = useState(() => getAppUrls(''));
  const [catFilter, setCatFilter] = useState<'ALL' | InstrumentCategory>('ALL');
  const [query, setQuery] = useState('');

  useEffect(() => {
    setUrls(getAppUrls(window.location.host));
  }, []);

  const accountList = useMemo(() => (Object.keys(ACCOUNT_TYPES) as AccountType[]).map((k) => ACCOUNT_TYPES[k]), []);
  const categories = useMemo(() => Object.keys(CATEGORY_MAX_LEVERAGE) as InstrumentCategory[], []);

  const filteredInstruments = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INSTRUMENTS.filter((inst) => {
      if (catFilter !== 'ALL' && inst.category !== catFilter) return false;
      if (q && !inst.symbol.toLowerCase().includes(q) && !inst.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [catFilter, query]);

  return (
    <div className="min-h-screen bg-[#F2F1EE] dark:bg-[#0C0C0E] text-stone-900 dark:text-[#F1F0EC] overflow-x-clip hero-mesh">
      <PublicHeader />

      {/* Hero */}
      <section className="border-b border-stone-300/65 dark:border-white/[0.065]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="amber">Trading Conditions &amp; Rulebook</Badge>
                <Badge tone="green">20% Stop-Out</Badge>
                <Badge tone="neutral">Negative Balance Protection</Badge>
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
                Clear rules, real formulas,{' '}
                <span className="text-[#947A49] dark:text-[#C8AD79]">zero hidden markups.</span>
              </h1>
              <p className="text-sm sm:text-base text-stone-600 dark:text-[#A4A198] leading-relaxed">
                Exact account spread multipliers, commissions, asset-class leverage caps, margin &amp; stop-out math, execution rules, and contract specifications directly reflecting the Goltree engine.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link href={urls.paPath('/pa/tools/calculator')}>
                <Button variant="secondary" size="md" className="rounded-full px-5">
                  <Calculator className="w-4 h-4 text-[#947A49] dark:text-[#C2A773]" />
                  <span>Margin Calculator</span>
                </Button>
              </Link>
              <Link href={urls.register}>
                <Button variant="gold" size="md" className="rounded-full px-5">
                  <span>Open Account</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-12 space-y-12">
        {/* 1. Account Specifications Matrix */}
        <section id="accounts" className="space-y-4">
          <div className="space-y-1">
            <Badge tone="neutral">Section 01</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Account Spread &amp; Commission Matrix
            </h2>
          </div>
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-stone-100/80 dark:bg-[#1A1A20]/80 border-b border-stone-200/80 dark:border-white/[0.065] text-[10.5px] font-bold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                    <th className="py-3.5 px-5">Account Tier</th>
                    <th className="py-3.5 px-4">Group</th>
                    <th className="py-3.5 px-4">Min Deposit</th>
                    <th className="py-3.5 px-4">Spread Multiplier</th>
                    <th className="py-3.5 px-4">Commission / Side</th>
                    <th className="py-3.5 px-4">Max Leverage</th>
                    <th className="py-3.5 px-5 text-right">Balance Unit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200/70 dark:divide-white/[0.055]">
                  {accountList.map((spec) => (
                    <tr key={spec.id} className="hover:bg-stone-200/35 dark:hover:bg-white/[0.025]">
                      <td className="py-3.5 px-5">
                        <div className="font-bold text-stone-900 dark:text-[#F1F0EC]">{spec.name}</div>
                        <div className="text-[11px] text-stone-500 dark:text-[#98968F]">{spec.description}</div>
                      </td>
                      <td className="py-3.5 px-4 text-stone-600 dark:text-[#A4A198]">{spec.group}</td>
                      <td className="py-3.5 px-4 font-mono tabular-nums font-semibold">
                        ${(spec.minDepositCents / 100).toFixed(0)}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-[#347D5F] dark:text-[#6AB896]">
                        {spec.spreadMultiplier === 0 ? '0.0 (Raw)' : `${spec.spreadMultiplier}x`}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums">
                        {spec.commissionPerLotCents === 0
                          ? '$0'
                          : `$${(spec.commissionPerLotCents / 100).toFixed(2)} / lot`}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-[#856D41] dark:text-[#D4BA87]">
                        1:{spec.maxLeverage}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-stone-600 dark:text-[#A4A198]">
                        {spec.displayUnit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </section>

        {/* 2. Leverage Caps by Asset Class */}
        <section id="leverage" className="space-y-4">
          <div className="space-y-1">
            <Badge tone="neutral">Section 02</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Maximum Leverage Caps by Asset Class
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-[#98968F]">
              Effective leverage is always <code className="font-mono text-[#856D41] dark:text-[#D4BA87]">min(accountLeverage, categoryMaxLeverage)</code>.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {categories.map((cat) => (
              <Card key={cat} className="p-4 sm:p-5 space-y-1.5">
                <div className="text-xs font-medium text-stone-500 dark:text-[#98968F]">
                  {CATEGORY_LABEL[cat]}
                </div>
                <div className="text-2xl font-extrabold font-mono tabular-nums text-stone-900 dark:text-[#F5F4F0]">
                  1:{CATEGORY_MAX_LEVERAGE[cat]}
                </div>
                <div className="text-[10.5px] text-stone-400 dark:text-[#7E7C74]">Max cap</div>
              </Card>
            ))}
          </div>
        </section>

        {/* 3. Margin & Stop-Out Formulas */}
        <section id="margin" className="space-y-4">
          <div className="space-y-1">
            <Badge tone="neutral">Section 03</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Margin, Equity &amp; Stop-Out Formulas
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <IconBadge tone="amber" size="md">
                  <Scale className="w-5 h-5" />
                </IconBadge>
                <h3 className="text-base font-bold">Core Engine Equations</h3>
              </div>
              <dl className="space-y-3 text-xs sm:text-sm">
                <div className="p-3 rounded-xl bg-stone-100/80 dark:bg-[#191920] border border-stone-200/70 dark:border-white/[0.06]">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-[#8E8C84]">
                    Required Margin
                  </dt>
                  <dd className="font-mono font-semibold text-stone-900 dark:text-[#F1F0EC] mt-1">
                    (Lots × Contract Size × Price) ÷ Effective Leverage
                  </dd>
                </div>
                <div className="p-3 rounded-xl bg-stone-100/80 dark:bg-[#191920] border border-stone-200/70 dark:border-white/[0.06]">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-[#8E8C84]">
                    Equity &amp; Free Margin
                  </dt>
                  <dd className="font-mono font-semibold text-stone-900 dark:text-[#F1F0EC] mt-1">
                    Equity = Balance + Floating P/L · Free = Equity − Used Margin
                  </dd>
                </div>
                <div className="p-3 rounded-xl bg-stone-100/80 dark:bg-[#191920] border border-stone-200/70 dark:border-white/[0.06]">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-[#8E8C84]">
                    Margin Level (%)
                  </dt>
                  <dd className="font-mono font-semibold text-stone-900 dark:text-[#F1F0EC] mt-1">
                    (Equity ÷ Used Margin) × 100
                  </dd>
                </div>
              </dl>
            </Card>

            <Card className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <IconBadge tone="emerald" size="md">
                  <ShieldCheck className="w-5 h-5" />
                </IconBadge>
                <h3 className="text-base font-bold">Risk Guardrails &amp; Execution Policy</h3>
              </div>
              <ul className="space-y-3 text-xs sm:text-sm text-stone-600 dark:text-[#A4A198] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-[#C2A773] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-stone-900 dark:text-[#F1F0EC]">60% Margin Call Alert:</strong> Notifies you by portal and push when equity falls close to used margin.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-[#C9626A] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-stone-900 dark:text-[#F1F0EC]">20% Automated Stop-Out:</strong> Closes open positions starting from the largest unrealized loss until margin level exceeds 20%.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#4DA37E] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-stone-900 dark:text-[#F1F0EC]">Live Quote Freshness Check:</strong> Orders are accepted exclusively while the underlying feed is active and fresh. Closed sessions cannot fill.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#6A8AB8] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-stone-900 dark:text-[#F1F0EC]">Negative Balance Protection:</strong> Real trading accounts are protected against falling below $0.00 on sharp market gaps.
                  </span>
                </li>
              </ul>
            </Card>
          </div>
        </section>

        {/* 4. Worked Examples */}
        <section id="examples" className="space-y-4">
          <div className="space-y-1">
            <Badge tone="amber">Section 04</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Worked Examples</h2>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {WORKED_EXAMPLES.map((ex) => (
              <Card key={ex.title} className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold">{ex.title}</h3>
                    <Badge tone="neutral">{ex.tag}</Badge>
                  </div>
                  <p className="text-[11px] font-mono text-[#856D41] dark:text-[#D4BA87] bg-[#9E8453]/10 border border-[#9E8453]/20 rounded-lg px-3 py-2">
                    {ex.inputs}
                  </p>
                  <ol className="space-y-2 text-xs font-mono text-stone-700 dark:text-[#D5D2CA] leading-relaxed">
                    {ex.steps.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-[#947A49] dark:text-[#C8AD79] shrink-0">{idx + 1}.</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <p className="pt-3 border-t border-stone-200/80 dark:border-white/[0.06] text-[11px] text-stone-500 dark:text-[#8E8C84]">
                  {ex.note}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* 5. Instrument Contract Specifications Table */}
        <section id="specs" className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1">
              <Badge tone="neutral">Section 05</Badge>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Contract Specifications ({INSTRUMENTS.length} Instruments)
              </h2>
            </div>
            <div className="relative w-full md:w-64">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter symbol..."
                aria-label="Filter instrument specifications"
                className="w-full h-10 pl-9 pr-3 rounded-xl text-xs bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.08] focus:outline-none focus:border-[#9E8453]"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(['ALL', ...categories] as const).map((cat) => {
              const active = catFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                    active
                      ? 'goltree-gold-btn'
                      : 'bg-[#FAF9F7] dark:bg-[#141418] border-stone-300/75 dark:border-white/[0.08] text-stone-600 dark:text-[#A4A198]'
                  }`}
                >
                  {cat === 'ALL' ? 'All' : CATEGORY_LABEL[cat]}
                </button>
              );
            })}
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-stone-100/80 dark:bg-[#1A1A20]/80 border-b border-stone-200/80 dark:border-white/[0.065] text-[10.5px] font-bold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                    <th className="py-3 px-4">Symbol</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3 text-right">Contract Size</th>
                    <th className="py-3 px-3 text-right">Min / Max Lot</th>
                    <th className="py-3 px-3 text-right">Lot Step</th>
                    <th className="py-3 px-3 text-right">Max Lev</th>
                    <th className="py-3 px-4 hidden md:table-cell">Trading Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200/70 dark:divide-white/[0.05]">
                  {filteredInstruments.map((inst) => (
                    <tr key={inst.symbol} className="hover:bg-stone-200/35 dark:hover:bg-white/[0.025]">
                      <td className="py-3 px-4">
                        <div className="font-bold text-stone-900 dark:text-[#F1F0EC]">{inst.symbol}</div>
                        <div className="text-[10.5px] text-stone-500 dark:text-[#8E8C84] truncate max-w-[160px]">
                          {inst.name}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-stone-600 dark:text-[#A4A198]">
                        {CATEGORY_LABEL[inst.category]}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {inst.contractSize.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {inst.minLot} / {inst.maxLot}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">{inst.lotStep}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#856D41] dark:text-[#D4BA87]">
                        1:{CATEGORY_MAX_LEVERAGE[inst.category]}
                      </td>
                      <td className="py-3 px-4 text-stone-500 dark:text-[#8E8C84] hidden md:table-cell">
                        {inst.tradingHours}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500 dark:text-[#8E8C84]">
            <span>Standard Cent accounts divide effective contract size by 100 and display balances in US cents (USC).</span>
            <Link href="/legal" className="inline-flex items-center gap-1 font-semibold text-[#856D41] dark:text-[#D4BA87] hover:underline">
              <span>Full Legal &amp; Risk Disclosure</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
