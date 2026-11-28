'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Activity,
  BarChart3,
  Bitcoin,
  Coins,
  Flame,
  Globe,
  Search,
  TrendingUp,
} from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Badge, Button, Card, IconBadge, SegmentedControl, type IconTone } from '@/components/ui/AppleUI';
import { CATEGORY_LABEL, type InstrumentCategory } from '@/lib/types';

interface QuoteItem {
  symbol: string;
  name: string;
  category: InstrumentCategory;
  digits: number;
  bid: number;
  ask: number;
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
  { label: 'Energies', value: 'ENERGIES' },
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

function MarketsInner() {
  const params = useSearchParams();
  const initCat = (params.get('category') as 'ALL' | InstrumentCategory) || 'ALL';
  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [category, setCategory] = useState<'ALL' | InstrumentCategory>(initCat);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const load = async () => {
      const res = await apiFetch<{ quotes: QuoteItem[] }>('/api/market/quotes?accountType=STANDARD').catch(() => ({
        quotes: [],
      }));
      setQuotes(res.quotes || []);
    };
    void load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotes.filter((item) => {
      const catOk = category === 'ALL' || item.category === category;
      const qOk = !q || item.symbol.toLowerCase().includes(q) || item.name.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [quotes, category, search]);

  const openCount = useMemo(() => quotes.filter((q) => q.marketOpen).length, [quotes]);

  return (
    <div className="min-h-screen bg-[#F3F6FB] dark:bg-[#090D16] text-slate-900 dark:text-slate-50">
      <PublicHeader />

      <section className="hero-mesh border-b border-slate-200/70 dark:border-slate-800/80">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-12">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <IconBadge tone="blue" size="lg">
                <Globe className="w-6 h-6" />
              </IconBadge>
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <Badge tone="green">
                    <Activity className="w-3 h-3" /> {openCount} Open Markets
                  </Badge>
                  <Badge tone="blue">{quotes.length || 32} Instruments</Badge>
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  All Market Instruments
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                  Real-time Bid/Ask spreads across Forex, Gold &amp; Metals, Cryptocurrencies, Indices, Energies, and US Equities.
                </p>
              </div>
            </div>
            <Link href="/webtrading" className="shrink-0">
              <Button variant="gold" size="md">
                Open Web Terminal
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="overflow-x-auto no-scrollbar">
            <SegmentedControl options={CATEGORIES} value={category} onChange={setCategory} />
          </div>
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search symbol or name..."
              className="w-full h-10 pl-10 pr-4 rounded-full bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        <Card className="mt-6 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5">Symbol</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4 text-right">Bid</th>
                  <th className="py-3.5 px-4 text-right">Ask</th>
                  <th className="py-3.5 px-4 text-right">Spread</th>
                  <th className="py-3.5 px-4 text-right">24h</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                {filtered.map((q) => {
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
                        <Badge tone={style.badgeTone}>{CATEGORY_LABEL[q.category]}</Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold">
                        {q.bid.toFixed(q.digits)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold">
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
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                      No instruments match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </main>
    </div>
  );
}

export default function MarketsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F3F6FB] dark:bg-[#090D16]" />}>
      <MarketsInner />
    </Suspense>
  );
}
