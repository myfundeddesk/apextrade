'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Badge, Card, SegmentedControl } from '@/components/ui/AppleUI';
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
  { label: 'Crypto', value: 'CRYPTO' },
  { label: 'Metals', value: 'METALS' },
  { label: 'Indices', value: 'INDICES' },
  { label: 'Stocks', value: 'STOCKS' },
  { label: 'Energies', value: 'ENERGIES' },
];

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

  return (
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7]">
      <PublicHeader />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">All Market Instruments</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-2">
          Live quotes across all {quotes.length} supported instruments.
        </p>

        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="overflow-x-auto no-scrollbar">
            <SegmentedControl options={CATEGORIES} value={category} onChange={setCategory} />
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search symbol..."
              className="w-full h-9 pl-9 pr-3 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-xs outline-none"
            />
          </div>
        </div>

        <Card className="mt-6 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[11px] uppercase tracking-wider text-zinc-500">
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
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {filtered.map((q) => (
                  <tr key={q.symbol} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
                    <td className="py-3 px-5">
                      <div className="font-semibold">{q.symbol}</div>
                      <div className="text-xs text-zinc-500">{q.name}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-500">{CATEGORY_LABEL[q.category]}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{q.bid.toFixed(q.digits)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{q.ask.toFixed(q.digits)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-zinc-500">
                      {q.spread.toFixed(q.digits)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums text-xs ${
                        q.changePct >= 0 ? 'text-[#248A3D] dark:text-[#30D158]' : 'text-[#D70015] dark:text-[#FF453A]'
                      }`}
                    >
                      {q.changePct >= 0 ? '+' : ''}
                      {q.changePct.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4">
                      <Badge tone={q.marketOpen ? 'green' : 'neutral'}>
                        {q.marketOpen ? 'Open' : 'Closed'}
                      </Badge>
                    </td>
                    <td className="py-3 px-5 text-right">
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
      </main>
    </div>
  );
}

export default function MarketsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F5F7] dark:bg-black" />}>
      <MarketsInner />
    </Suspense>
  );
}
