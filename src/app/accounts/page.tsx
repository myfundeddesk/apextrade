'use client';

import React from 'react';
import Link from 'next/link';
import { formatUsdCents } from '@/lib/client-api';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Badge, Button, Card } from '@/components/ui/AppleUI';
import { ACCOUNT_TYPES, CATEGORY_LABEL, CATEGORY_MAX_LEVERAGE, type AccountType, type InstrumentCategory } from '@/lib/types';

const ACCOUNT_LIST = (Object.keys(ACCOUNT_TYPES) as AccountType[]).map((k) => ACCOUNT_TYPES[k]);

export default function PublicAccountsPage() {
  return (
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7]">
      <PublicHeader />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-12 space-y-10">
        <div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">Trading Account Specifications</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-2">
            Compare spreads, commissions, minimum deposits, and leverage limits across every account tier.
          </p>
        </div>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[11px] uppercase tracking-wider text-zinc-500">
                  <th className="py-3.5 px-5">Account Tier</th>
                  <th className="py-3.5 px-4">Group</th>
                  <th className="py-3.5 px-4">Min Deposit</th>
                  <th className="py-3.5 px-4">Spread Multiplier</th>
                  <th className="py-3.5 px-4">Commission / Side</th>
                  <th className="py-3.5 px-4">Max Leverage</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {ACCOUNT_LIST.map((spec) => (
                  <tr key={spec.id} id={spec.group === 'Standard' ? 'standard' : 'pro'}>
                    <td className="py-4 px-5">
                      <div className="font-semibold">{spec.name}</div>
                      <div className="text-xs text-zinc-500 mt-0.5">{spec.description}</div>
                    </td>
                    <td className="py-4 px-4">
                      <Badge tone={spec.group === 'Professional' ? 'blue' : 'neutral'}>{spec.group}</Badge>
                    </td>
                    <td className="py-4 px-4 tabular-nums font-medium">{formatUsdCents(spec.minDepositCents)}</td>
                    <td className="py-4 px-4 tabular-nums">
                      {spec.spreadMultiplier === 0 ? '0.0 (Raw)' : `${spec.spreadMultiplier}x`}
                    </td>
                    <td className="py-4 px-4 tabular-nums">
                      {spec.commissionPerLotCents === 0 ? 'None' : `${formatUsdCents(spec.commissionPerLotCents)} / lot`}
                    </td>
                    <td className="py-4 px-4 tabular-nums">1:{spec.maxLeverage}</td>
                    <td className="py-4 px-5 text-right">
                      <Link href="/register">
                        <Button size="sm" variant="secondary">Open</Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">Maximum Leverage by Asset Class</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {(Object.keys(CATEGORY_MAX_LEVERAGE) as InstrumentCategory[]).map((cat) => (
              <div key={cat} className="p-3.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04]">
                <div className="text-xs text-zinc-500">{CATEGORY_LABEL[cat]}</div>
                <div className="text-base font-semibold tabular-nums mt-1">1:{CATEGORY_MAX_LEVERAGE[cat]}</div>
              </div>
            ))}
          </div>
        </Card>
      </main>
    </div>
  );
}
