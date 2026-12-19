'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { Activity, ArrowUpRight, RefreshCw, Search } from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  SegmentedControl,
} from '@/components/ui/AppleUI';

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
  high: number | null;
  low: number | null;
  marketOpen: boolean;
  updatedAt: number;
}

type CategoryFilter =
  | 'ALL'
  | 'FOREX'
  | 'METALS'
  | 'CRYPTO'
  | 'INDICES'
  | 'STOCKS'
  | 'ENERGIES';

export default function MarketScannerPage() {
  const [quotes, setQuotes] = useState<LiveQuote[]>([]);
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch<{ quotes: LiveQuote[]; ts: number }>(
        '/api/market/quotes'
      );
      setQuotes(res.quotes || []);
      setLastUpdated(res.ts || Date.now());
      setError('');
    } catch (e) {
      if (!silent) {
        setError(e instanceof Error ? e.message : 'Failed to load live quotes.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(false);
    const id = setInterval(() => {
      load(true);
    }, 3000);
    return () => clearInterval(id);
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotes.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.symbol.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q)
      );
    });
  }, [quotes, category, search]);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Live Market Scanner"
        subtitle="Real-time bid/ask quotes, 24h ranges, and direct execution."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="green">
              <Activity className="w-3 h-3" />
              Live · 3s
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => load(false)}
              disabled={loading}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        }
      />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="overflow-x-auto pb-1">
          <SegmentedControl<CategoryFilter>
            value={category}
            onChange={setCategory}
            options={[
              { label: 'All', value: 'ALL' },
              { label: 'Forex', value: 'FOREX' },
              { label: 'Metals', value: 'METALS' },
              { label: 'Crypto', value: 'CRYPTO' },
              { label: 'Indices', value: 'INDICES' },
              { label: 'Stocks', value: 'STOCKS' },
              { label: 'Energies', value: 'ENERGIES' },
            ]}
          />
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter symbol or name..."
            className="w-full h-10 pl-9 pr-3.5 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.09] text-xs text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
          />
        </div>
      </div>

      {error && (
        <Card className="p-4 border-[#C9626A]/35 bg-[#C9626A]/10">
          <p className="text-sm text-[#A1454D] dark:text-[#D98289]">{error}</p>
        </Card>
      )}

      <Card className="overflow-hidden">
        {loading && quotes.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500 dark:text-[#98968F]">
            Loading live market quotes...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-stone-500 dark:text-[#98968F]">
            No instruments match your filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-stone-200/80 dark:border-white/[0.07] bg-stone-200/40 dark:bg-[#1A1A20]/60 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                  <th className="py-3 px-4">Instrument</th>
                  <th className="py-3 px-4 text-right">Bid</th>
                  <th className="py-3 px-4 text-right">Ask</th>
                  <th className="py-3 px-4 text-right">24h High / Low</th>
                  <th className="py-3 px-4 text-right">24h Change</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/70 dark:divide-white/[0.06] text-sm">
                {filtered.map((q) => {
                  const digits = typeof q.digits === 'number' ? q.digits : 2;
                  const bid = Number.isFinite(q.bid) ? q.bid : 0;
                  const ask = Number.isFinite(q.ask) ? q.ask : 0;
                  const chg = Number.isFinite(q.changePct) ? q.changePct : 0;
                  return (
                    <tr
                      key={q.symbol}
                      className="hover:bg-stone-200/35 dark:hover:bg-white/[0.025] transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-stone-900 dark:text-[#F1F0EC] text-xs">
                            {q.symbol}
                          </span>
                          <Badge tone={q.marketOpen ? 'neutral' : 'amber'}>
                            {q.category}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-stone-500 dark:text-[#98968F] mt-0.5">
                          {q.name}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs font-medium text-stone-900 dark:text-[#F1F0EC] tabular-nums">
                        {bid.toFixed(digits)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs font-medium text-stone-900 dark:text-[#F1F0EC] tabular-nums">
                        {ask.toFixed(digits)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-stone-500 dark:text-[#98968F] tabular-nums whitespace-nowrap">
                        {q.high !== null && q.low !== null
                          ? `${q.high.toFixed(digits)} / ${q.low.toFixed(digits)}`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Badge tone={chg >= 0 ? 'green' : 'red'}>
                          {chg >= 0 ? '+' : ''}
                          {chg.toFixed(2)}%
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Link href={`/webtrading?symbol=${encodeURIComponent(q.symbol)}`}>
                          <Button variant="outline" size="sm">
                            Trade <ArrowUpRight className="w-3 h-3" />
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {lastUpdated && (
        <p className="text-[11px] text-stone-400 dark:text-[#98968F] text-right tabular-nums">
          Last updated {new Date(lastUpdated).toLocaleTimeString()}
        </p>
      )}
    </div>
  );
}
