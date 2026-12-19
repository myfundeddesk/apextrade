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
          <div className="px-6 py-10 text-sm text-stone-500 dark:text-[#98968F]">Loading live spreads…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[540px]">
              <thead className="border-b border-stone-200/80 dark:border-white/[0.07] bg-stone-200/40 dark:bg-[#1A1A20]/60 text-xs text-stone-500 dark:text-[#98968F]">
                <tr>
                  <th className="px-4 sm:px-6 py-3 font-medium">Instrument</th>
                  <th className="px-4 sm:px-6 py-3 font-medium">Standard Spread</th>
                  <th className="px-4 sm:px-6 py-3 font-medium">Pro Spread (40% tighter)</th>
                  <th className="px-4 sm:px-6 py-3 font-medium">Raw Spread (85% tighter)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/70 dark:divide-white/[0.06]">
                {standardQuotes.map((sq) => {
                  const digits = typeof sq.digits === 'number' ? sq.digits : 5;
                  const pq = proQuotes.find((q) => q.symbol === sq.symbol);
                  const rq = rawQuotes.find((q) => q.symbol === sq.symbol);
                  return (
                    <tr key={sq.symbol} className="hover:bg-stone-200/35 dark:hover:bg-white/[0.025]">
                      <td className="px-4 sm:px-6 py-3.5 font-medium text-stone-900 dark:text-[#F1F0EC]">{sq.symbol}</td>
                      <td className="px-4 sm:px-6 py-3.5 font-mono text-xs text-stone-600 dark:text-[#C4C1B8] tabular-nums">
                        {Number.isFinite(sq.spread) ? sq.spread.toFixed(digits) : '—'}
                      </td>
                      <td className="px-4 sm:px-6 py-3.5 font-mono text-xs text-stone-900 dark:text-[#F1F0EC] tabular-nums">
                        {pq && Number.isFinite(pq.spread) ? pq.spread.toFixed(digits) : '—'}
                      </td>
                      <td className="px-4 sm:px-6 py-3.5 font-mono text-xs text-[#347D5F] dark:text-[#6AB896] tabular-nums">
                        {rq && Number.isFinite(rq.spread) ? rq.spread.toFixed(digits) : '—'}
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
