'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { Badge, Button, Card, PageHeader, SegmentedControl } from '@/components/ui/AppleUI';
import {
  ACCOUNT_TYPES,
  LEVERAGE_OPTIONS,
  type AccountMode,
  type AccountType,
} from '@/lib/types';

const ACCOUNT_TYPE_LIST = Object.values(ACCOUNT_TYPES);

export default function NewAccountPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);

  const [selectedType, setSelectedType] = useState<AccountType>('STANDARD');
  const [mode, setMode] = useState<AccountMode>('DEMO');
  const [leverage, setLeverage] = useState<number>(500);
  const [nickname, setNickname] = useState('');
  const [startingBalanceUsd, setStartingBalanceUsd] = useState('10000');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const spec = ACCOUNT_TYPES[selectedType];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedDemo = Number(startingBalanceUsd);
    if (mode === 'DEMO' && (!Number.isFinite(parsedDemo) || parsedDemo < 10 || parsedDemo > 1_000_000)) {
      setError('Starting demo balance must be between $10 and $1,000,000.');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/api/accounts', {
        method: 'POST',
        body: JSON.stringify({
          type: selectedType,
          mode,
          leverage,
          nickname: nickname.trim() || undefined,
          ...(mode === 'DEMO' ? { startingBalanceUsd: parsedDemo } : {}),
        }),
      });
      router.push('/pa/trading/accounts');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create account.');
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <PageHeader
        title="Open new account"
        subtitle={
          step === 1
            ? 'Step 1 of 2 · Choose an account type tailored to your trading style.'
            : `Step 2 of 2 · Configure your ${spec.name} account.`
        }
        actions={
          <Link href="/pa/trading/accounts">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to accounts
            </Button>
          </Link>
        }
      />

      {/* Step Indicator */}
      <div className="flex items-center gap-2 text-xs font-medium">
        <span
          className={`px-3 py-1 rounded-full border ${
            step === 1
              ? 'bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F] border-transparent'
              : 'bg-white dark:bg-[#1C1C1E] text-zinc-600 dark:text-zinc-400 border-black/[0.08] dark:border-white/[0.1]'
          }`}
        >
          1. Account type
        </span>
        <span className="h-px w-6 bg-black/[0.12] dark:bg-white/[0.15]" />
        <span
          className={`px-3 py-1 rounded-full border ${
            step === 2
              ? 'bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F] border-transparent'
              : 'bg-white dark:bg-[#1C1C1E] text-zinc-600 dark:text-zinc-400 border-black/[0.08] dark:border-white/[0.1]'
          }`}
        >
          2. Configuration
        </span>
      </div>

      {step === 1 ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3">
            {ACCOUNT_TYPE_LIST.map((item) => {
              const active = selectedType === item.id;
              return (
                <Card
                  key={item.id}
                  onClick={() => setSelectedType(item.id)}
                  className={`p-5 transition-colors ${
                    active
                      ? 'border-zinc-900 dark:border-white ring-1 ring-zinc-900 dark:ring-white'
                      : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                          {item.name}
                        </h2>
                        <Badge tone={item.group === 'Professional' ? 'blue' : 'neutral'}>
                          {item.group}
                        </Badge>
                        {item.displayUnit === 'USC' && <Badge tone="neutral">USC</Badge>}
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {item.description}
                      </p>
                    </div>

                    <div
                      className={`h-5 w-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                        active
                          ? 'bg-[#1D1D1F] dark:bg-white border-transparent text-white dark:text-[#1D1D1F]'
                          : 'border-black/20 dark:border-white/25'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 mt-4 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] text-xs">
                    <div>
                      <p className="text-zinc-500 dark:text-zinc-400">Min deposit</p>
                      <p className="font-semibold text-zinc-900 dark:text-white mt-0.5 tabular-nums">
                        {formatUsdCents(item.minDepositCents)}
                      </p>
                    </div>
                    <div>
                      <p className="text-zinc-500 dark:text-zinc-400">Commission</p>
                      <p className="font-semibold text-zinc-900 dark:text-white mt-0.5 tabular-nums">
                        {item.commissionPerLotCents === 0
                          ? 'No commission'
                          : `${formatUsdCents(item.commissionPerLotCents)} / lot`}
                      </p>
                    </div>
                    <div>
                      <p className="text-zinc-500 dark:text-zinc-400">Max leverage</p>
                      <p className="font-semibold text-zinc-900 dark:text-white mt-0.5 tabular-nums">
                        1:{item.maxLeverage}
                      </p>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="flex justify-end">
            <Button variant="primary" size="lg" onClick={() => setStep(2)}>
              Continue
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      ) : (
        <Card className="p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Selected account type</p>
                <p className="text-sm font-semibold text-zinc-900 dark:text-white mt-0.5">
                  {spec.name} ({spec.group})
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setStep(1)}>
                Change
              </Button>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">
                Account mode
              </label>
              <SegmentedControl
                value={mode}
                onChange={setMode}
                options={[
                  { label: 'Demo', value: 'DEMO' },
                  { label: 'Real', value: 'REAL' },
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Max leverage
              </label>
              <select
                value={leverage}
                onChange={(e) => setLeverage(Number(e.target.value))}
                className="w-full h-10 rounded-xl bg-[#F5F5F7] dark:bg-black border border-black/[0.1] dark:border-white/[0.12] px-3.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-black/30 dark:focus:border-white/30"
              >
                {LEVERAGE_OPTIONS.map((lev) => (
                  <option key={lev} value={lev}>
                    1:{lev}
                  </option>
                ))}
              </select>
            </div>

            {mode === 'DEMO' && (
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Starting balance (USD)
                </label>
                <input
                  type="number"
                  min={10}
                  max={1000000}
                  step="1"
                  value={startingBalanceUsd}
                  onChange={(e) => setStartingBalanceUsd(e.target.value)}
                  className="w-full h-10 rounded-xl bg-[#F5F5F7] dark:bg-black border border-black/[0.1] dark:border-white/[0.12] px-3.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-black/30 dark:focus:border-white/30"
                  required
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[1000, 5000, 10000, 50000, 100000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setStartingBalanceUsd(String(preset))}
                      className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-black/[0.05] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.1] dark:hover:bg-white/[0.14]"
                    >
                      ${preset.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Nickname (optional)
              </label>
              <input
                type="text"
                maxLength={40}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g. Swing Majors"
                className="w-full h-10 rounded-xl bg-[#F5F5F7] dark:bg-black border border-black/[0.1] dark:border-white/[0.12] px-3.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-black/30 dark:focus:border-white/30"
              />
            </div>

            {error && (
              <p className="text-xs text-[#FF3B30] dark:text-[#FF453A]">{error}</p>
            )}

            <div className="flex items-center justify-between pt-2">
              <Button variant="outline" size="md" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
              <Button type="submit" variant="primary" size="lg" disabled={submitting}>
                {submitting ? 'Creating…' : 'Create account'}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
