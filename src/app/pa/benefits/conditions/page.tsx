'use client';

import React, { useEffect, useState } from 'react';
import { Clock, Layers } from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { ACCOUNT_TYPES, CATEGORY_LABEL, CATEGORY_MAX_LEVERAGE, type InstrumentCategory } from '@/lib/types';
import { Badge, Card, PageHeader } from '@/components/ui/AppleUI';

interface InstrumentRow {
  symbol: string;
  name: string;
  category: InstrumentCategory;
  contractSize: number;
  minLot: number;
  maxLot: number;
  tradingHours: string;
}

interface QuoteRow {
  symbol: string;
  marketOpen: boolean;
}

export default function TradingConditionsPage() {
  const [instruments, setInstruments] = useState<InstrumentRow[]>([]);
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ instruments: InstrumentRow[]; quotes: QuoteRow[] }>('/api/market/quotes')
      .then((res) => {
        setInstruments(res.instruments || []);
        setQuotes(res.quotes || []);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load instruments.'))
      .finally(() => setLoading(false));
  }, []);

  const openMap = new Map(quotes.map((q) => [q.symbol, q.marketOpen]));

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Trading Conditions"
        subtitle="Account specifications, leverage caps, and live market trading hours."
      />

      {error && (
        <Card className="p-4 border-[#C9626A]/35 bg-[#C9626A]/10">
          <p className="text-sm text-[#A1454D] dark:text-[#D98289]">{error}</p>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-stone-200/70 dark:border-white/[0.06] flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#9A8050] dark:text-[#C2A773]" />
          <h2 className="text-base font-semibold text-stone-900 dark:text-[#F1F0EC]">
            Account Type Specifications
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[640px]">
            <thead className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs text-zinc-500 dark:text-zinc-400">
              <tr>
                <th className="px-6 py-3 font-medium">Account</th>
                <th className="px-6 py-3 font-medium">Tier</th>
                <th className="px-6 py-3 font-medium">Min Deposit</th>
                <th className="px-6 py-3 font-medium">Spread Factor</th>
                <th className="px-6 py-3 font-medium">Commission / Lot</th>
                <th className="px-6 py-3 font-medium">Max Leverage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {Object.values(ACCOUNT_TYPES).map((t) => (
                <tr key={t.id} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                  <td className="px-6 py-3.5">
                    <p className="font-medium text-zinc-900 dark:text-white">{t.name}</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{t.description}</p>
                  </td>
                  <td className="px-6 py-3.5">
                    <Badge tone={t.group === 'Professional' ? 'blue' : 'neutral'}>{t.group}</Badge>
                  </td>
                  <td className="px-6 py-3.5 tabular-nums text-zinc-900 dark:text-white">
                    {formatUsdCents(t.minDepositCents)}
                  </td>
                  <td className="px-6 py-3.5 tabular-nums text-zinc-700 dark:text-zinc-300">
                    {t.spreadMultiplier === 0 ? '0.0x (Raw Zero)' : `${t.spreadMultiplier}x`}
                  </td>
                  <td className="px-6 py-3.5 tabular-nums text-zinc-700 dark:text-zinc-300">
                    {t.commissionPerLotCents === 0 ? 'None' : `${formatUsdCents(t.commissionPerLotCents)} / side`}
                  </td>
                  <td className="px-6 py-3.5 tabular-nums text-zinc-900 dark:text-white">
                    1:{t.maxLeverage}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-zinc-500" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
              Instrument Trading Hours & Limits
            </h2>
          </div>
          <span className="text-xs text-zinc-500">{instruments.length} instruments</span>
        </div>

        {loading ? (
          <div className="px-6 py-10 text-sm text-stone-500 dark:text-[#98968F]">Loading instruments…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[700px]">
              <thead className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className="px-6 py-3 font-medium">Symbol</th>
                  <th className="px-6 py-3 font-medium">Category</th>
                  <th className="px-6 py-3 font-medium">Contract Size</th>
                  <th className="px-6 py-3 font-medium">Lot Range</th>
                  <th className="px-6 py-3 font-medium">Max Leverage</th>
                  <th className="px-6 py-3 font-medium">Trading Hours</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {instruments.map((inst) => {
                  const isOpen = openMap.get(inst.symbol);
                  return (
                    <tr key={inst.symbol} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                      <td className="px-6 py-3.5">
                        <p className="font-medium text-zinc-900 dark:text-white">{inst.symbol}</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">{inst.name}</p>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-zinc-600 dark:text-zinc-300">
                        {CATEGORY_LABEL[inst.category] || inst.category}
                      </td>
                      <td className="px-6 py-3.5 tabular-nums text-zinc-700 dark:text-zinc-300">
                        {inst.contractSize.toLocaleString()}
                      </td>
                      <td className="px-6 py-3.5 tabular-nums text-xs text-zinc-600 dark:text-zinc-300">
                        {inst.minLot} – {inst.maxLot}
                      </td>
                      <td className="px-6 py-3.5 tabular-nums text-zinc-900 dark:text-white">
                        1:{CATEGORY_MAX_LEVERAGE[inst.category] ?? 200}
                      </td>
                      <td className="px-6 py-3.5 text-xs text-zinc-500 dark:text-zinc-400">
                        {inst.tradingHours}
                      </td>
                      <td className="px-6 py-3.5">
                        <Badge tone={isOpen ? 'green' : 'neutral'}>
                          {isOpen ? 'Open' : 'Closed'}
                        </Badge>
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
