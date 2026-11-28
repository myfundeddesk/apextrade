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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader
        title="Live Market Scanner"
        subtitle="Real-time bid/ask quotes, 24h ranges, and direct execution."
        actions={
          <div className="flex items-center gap-2">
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

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-6">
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
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter symbol or name..."
            className="w-full pl-9 pr-3.5 py-2 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-xs text-zinc-900 dark:text-white focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <Card className="p-4 mb-6 border-[#FF3B30]/30">
          <p className="text-sm text-[#D70015] dark:text-[#FF453A]">{error}</p>
        </Card>
      )}

      <Card className="overflow-hidden">
        {loading && quotes.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Loading live market quotes...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
            No instruments match your filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <th className="py-3 px-4">Instrument</th>
                  <th className="py-3 px-4 text-right">Bid</th>
                  <th className="py-3 px-4 text-right">Ask</th>
                  <th className="py-3 px-4 text-right">24h High / Low</th>
                  <th className="py-3 px-4 text-right">24h Change</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07] text-sm">
                {filtered.map((q) => (
                  <tr
                    key={q.symbol}
                    className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-zinc-900 dark:text-white text-xs">
                          {q.symbol}
                        </span>
                        <Badge tone={q.marketOpen ? 'neutral' : 'amber'}>
                          {q.category}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {q.name}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs font-medium text-zinc-900 dark:text-white tabular-nums">
                      {q.bid.toFixed(q.digits)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs font-medium text-zinc-900 dark:text-white tabular-nums">
                      {q.ask.toFixed(q.digits)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums whitespace-nowrap">
                      {q.high !== null && q.low !== null
                        ? `${q.high.toFixed(q.digits)} / ${q.low.toFixed(q.digits)}`
                        : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Badge tone={q.changePct >= 0 ? 'green' : 'red'}>
                        {q.changePct >= 0 ? '+' : ''}
                        {q.changePct.toFixed(2)}%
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {lastUpdated && (
        <p className="text-[11px] text-zinc-400 mt-3 text-right tabular-nums">
          Last updated {new Date(lastUpdated).toLocaleTimeString()}
        </p>
      )}
    </div>
  );
}
