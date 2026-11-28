'use client';

import React from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Bitcoin,
  Coins,
  Flame,
  Globe,
  Layers,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { formatUsdCents } from '@/lib/client-api';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Badge, Button, Card, IconBadge, type IconTone } from '@/components/ui/AppleUI';
import { ACCOUNT_TYPES, CATEGORY_LABEL, CATEGORY_MAX_LEVERAGE, type AccountType, type InstrumentCategory } from '@/lib/types';

const ACCOUNT_LIST = (Object.keys(ACCOUNT_TYPES) as AccountType[]).map((k) => ACCOUNT_TYPES[k]);

const TIER_META: Record<
  AccountType,
  { tone: IconTone; bar: string; badgeTone: 'blue' | 'cyan' | 'violet' | 'green' | 'amber'; icon: React.ComponentType<{ className?: string }> }
> = {
  STANDARD: { tone: 'blue', bar: 'from-blue-500 to-cyan-500', badgeTone: 'blue', icon: Layers },
  STANDARD_CENT: { tone: 'cyan', bar: 'from-cyan-500 to-teal-500', badgeTone: 'cyan', icon: Coins },
  PRO: { tone: 'violet', bar: 'from-violet-500 to-indigo-500', badgeTone: 'violet', icon: TrendingUp },
  RAW_SPREAD: { tone: 'emerald', bar: 'from-emerald-500 to-teal-500', badgeTone: 'green', icon: Zap },
  ZERO: { tone: 'amber', bar: 'from-amber-400 to-orange-500', badgeTone: 'amber', icon: Sparkles },
};

const LEVERAGE_META: Record<InstrumentCategory, { tone: IconTone; icon: React.ComponentType<{ className?: string }> }> = {
  FOREX: { tone: 'blue', icon: Globe },
  METALS: { tone: 'amber', icon: Coins },
  ENERGIES: { tone: 'rose', icon: Flame },
  INDICES: { tone: 'violet', icon: BarChart3 },
  CRYPTO: { tone: 'orange', icon: Bitcoin },
  STOCKS: { tone: 'cyan', icon: TrendingUp },
};

export default function PublicAccountsPage() {
  return (
    <div className="min-h-screen bg-[#F3F6FB] dark:bg-[#090D16] text-slate-900 dark:text-slate-50">
      <PublicHeader />

      <section className="hero-mesh border-b border-slate-200/70 dark:border-slate-800/80">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-12">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <IconBadge tone="violet" size="lg">
                <Layers className="w-6 h-6" />
              </IconBadge>
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <Badge tone="green">0.0 Pip Raw Spreads</Badge>
                  <Badge tone="amber">Up to 1:2000 Leverage</Badge>
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Trading Account Specifications
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                  Compare spreads, commissions, minimum deposits, and leverage limits across every Standard and Professional account tier.
                </p>
              </div>
            </div>
            <Link href="/register" className="shrink-0">
              <Button variant="gold" size="md">
                Open Free Account
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-10 space-y-10">
        {/* Highlight Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {ACCOUNT_LIST.map((spec) => {
            const meta = TIER_META[spec.id];
            const Icon = meta.icon;
            return (
              <Card key={spec.id} className="overflow-hidden flex flex-col justify-between">
                <div>
                  <div className={`h-1.5 w-full bg-gradient-to-r ${meta.bar}`} />
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <IconBadge tone={meta.tone} size="sm">
                        <Icon className="w-4 h-4" />
                      </IconBadge>
                      <Badge tone={meta.badgeTone}>{spec.group}</Badge>
                    </div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">{spec.name}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {spec.description}
                    </p>
                  </div>
                </div>
                <div className="px-4 pb-4 pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Min Deposit</span>
                    <span className="font-bold tabular-nums">{formatUsdCents(spec.minDepositCents)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Spread</span>
                    <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {spec.spreadMultiplier === 0 ? '0.0 Raw' : `${spec.spreadMultiplier}x`}
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Full Comparison Table */}
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Full Side-by-Side Comparison</h2>
            <Badge tone="blue">5 Account Types</Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5">Account Tier</th>
                  <th className="py-3.5 px-4">Group</th>
                  <th className="py-3.5 px-4">Min Deposit</th>
                  <th className="py-3.5 px-4">Spread Multiplier</th>
                  <th className="py-3.5 px-4">Commission / Side</th>
                  <th className="py-3.5 px-4">Max Leverage</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                {ACCOUNT_LIST.map((spec) => {
                  const meta = TIER_META[spec.id];
                  const Icon = meta.icon;
                  return (
                    <tr
                      key={spec.id}
                      id={spec.group === 'Standard' ? 'standard' : 'pro'}
                      className="hover:bg-emerald-500/[0.04] dark:hover:bg-emerald-400/[0.04] transition-colors"
                    >
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <IconBadge tone={meta.tone} size="sm">
                            <Icon className="w-4 h-4" />
                          </IconBadge>
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">{spec.name}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{spec.description}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <Badge tone={meta.badgeTone}>{spec.group}</Badge>
                      </td>
                      <td className="py-4 px-4 tabular-nums font-semibold">{formatUsdCents(spec.minDepositCents)}</td>
                      <td className="py-4 px-4 tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {spec.spreadMultiplier === 0 ? '0.0 (Raw)' : `${spec.spreadMultiplier}x`}
                      </td>
                      <td className="py-4 px-4 tabular-nums">
                        {spec.commissionPerLotCents === 0 ? 'None ($0)' : `${formatUsdCents(spec.commissionPerLotCents)} / lot`}
                      </td>
                      <td className="py-4 px-4 tabular-nums font-semibold text-blue-600 dark:text-blue-400">
                        1:{spec.maxLeverage}
                      </td>
                      <td className="py-4 px-5 text-right">
                        <Link href="/register">
                          <Button size="sm" variant="primary">Open</Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Maximum Leverage by Asset Class */}
        <Card className="p-6">
          <div className="flex items-center gap-3 mb-5">
            <IconBadge tone="emerald" size="md">
              <ShieldCheck className="w-5 h-5" />
            </IconBadge>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Maximum Leverage by Asset Class</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Dynamic margin protection automatically applies across all asset classes.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {(Object.keys(CATEGORY_MAX_LEVERAGE) as InstrumentCategory[]).map((cat) => {
              const meta = LEVERAGE_META[cat];
              const Icon = meta.icon;
              return (
                <div
                  key={cat}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 flex flex-col gap-2"
                >
                  <IconBadge tone={meta.tone} size="sm">
                    <Icon className="w-4 h-4" />
                  </IconBadge>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{CATEGORY_LABEL[cat]}</div>
                  <div className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                    1:{CATEGORY_MAX_LEVERAGE[cat]}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </main>
    </div>
  );
}
