'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Percent } from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { ACCOUNT_TYPES } from '@/lib/types';
import { Badge, Button, Card, PageHeader } from '@/components/ui/AppleUI';

interface QuoteItem {
  symbol: string;
  digits: number;
  spread: number;
}

export default function CostSavingsPage() {
  const [standardQuotes, setStandardQuotes] = useState<QuoteItem[]>([]);
  const [proQuotes, setProQuotes] = useState<QuoteItem[]>([]);
  const [rawQuotes, setRawQuotes] = useState<QuoteItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<{ quotes: QuoteItem[] }>('/api/market/quotes?accountType=STANDARD'),
      apiFetch<{ quotes: QuoteItem[] }>('/api/market/quotes?accountType=PRO'),
      apiFetch<{ quotes: QuoteItem[] }>('/api/market/quotes?accountType=RAW_SPREAD'),
    ])
      .then(([s, p, r]) => {
        setStandardQuotes(s.quotes.slice(0, 8));
        setProQuotes(p.quotes);
        setRawQuotes(r.quotes);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Spread & Fee Savings"
        subtitle="Compare live spreads and commission structures across Standard and Professional tiers."
        actions={
          <Link href="/pa/tools/calculator">
            <Button variant="secondary" size="sm">
              Open Calculator
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[ACCOUNT_TYPES.STANDARD, ACCOUNT_TYPES.PRO, ACCOUNT_TYPES.RAW_SPREAD].map((tier) => (
          <Card key={tier.id} className="p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-white">{tier.name}</h2>
              <Badge tone={tier.group === 'Professional' ? 'blue' : 'neutral'}>{tier.group}</Badge>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{tier.description}</p>
            <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-500">Spread Multiplier</span>
                <span className="font-semibold text-zinc-900 dark:text-white">{tier.spreadMultiplier}x</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Commission / Lot</span>
                <span className="font-semibold text-zinc-900 dark:text-white">
                  {tier.commissionPerLotCents === 0 ? 'Zero' : formatUsdCents(tier.commissionPerLotCents)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Min Deposit</span>
                <span className="font-semibold text-zinc-900 dark:text-white">
                  {formatUsdCents(tier.minDepositCents)}
                </span>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center gap-2">
          <Percent className="w-4 h-4 text-zinc-500" />
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
            Live Spread Comparison
          </h2>
        </div>

        {loading ? (
          <div className="px-6 py-10 text-sm text-zinc-500">Loading live spreads…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className="px-6 py-3 font-medium">Instrument</th>
                  <th className="px-6 py-3 font-medium">Standard Spread</th>
                  <th className="px-6 py-3 font-medium">Pro Spread (40% tighter)</th>
                  <th className="px-6 py-3 font-medium">Raw Spread (85% tighter)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {standardQuotes.map((sq) => {
                  const pq = proQuotes.find((q) => q.symbol === sq.symbol);
                  const rq = rawQuotes.find((q) => q.symbol === sq.symbol);
                  return (
                    <tr key={sq.symbol} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                      <td className="px-6 py-3.5 font-medium text-zinc-900 dark:text-white">{sq.symbol}</td>
                      <td className="px-6 py-3.5 font-mono text-xs text-zinc-600 dark:text-zinc-300 tabular-nums">
                        {sq.spread.toFixed(sq.digits)}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs text-zinc-900 dark:text-white tabular-nums">
                        {pq ? pq.spread.toFixed(sq.digits) : '—'}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs text-[#248A3D] dark:text-[#30D158] tabular-nums">
                        {rq ? rq.spread.toFixed(sq.digits) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
