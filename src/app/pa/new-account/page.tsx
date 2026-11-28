'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Coins,
  Crown,
  Flame,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import {
  Badge,
  Button,
  Card,
  IconBadge,
  PageHeader,
  SegmentedControl,
  type IconTone,
} from '@/components/ui/AppleUI';
import {
  ACCOUNT_TYPES,
  LEVERAGE_OPTIONS,
  type AccountMode,
  type AccountType,
} from '@/lib/types';

const ACCOUNT_TYPE_LIST = Object.values(ACCOUNT_TYPES);

function getTierVisual(id: AccountType): {
  tone: IconTone;
  ring: string;
  accentBar: string;
  badgeTone: 'blue' | 'cyan' | 'violet' | 'amber' | 'green';
  icon: React.ReactNode;
  tag?: string;
} {
  switch (id) {
    case 'PRO':
      return {
        tone: 'violet',
        ring: 'border-violet-500 ring-2 ring-violet-500/20',
        accentBar: 'from-violet-500 to-purple-500',
        badgeTone: 'violet',
        icon: <Crown className="w-5 h-5" />,
        tag: 'Zero Commission',
      };
    case 'RAW_SPREAD':
      return {
        tone: 'amber',
        ring: 'border-amber-500 ring-2 ring-amber-500/20',
        accentBar: 'from-amber-400 to-orange-500',
        badgeTone: 'amber',
        icon: <Flame className="w-5 h-5" />,
        tag: 'Raw Spreads',
      };
    case 'ZERO':
      return {
        tone: 'emerald',
        ring: 'border-emerald-500 ring-2 ring-emerald-500/20',
        accentBar: 'from-emerald-500 to-teal-500',
        badgeTone: 'green',
        icon: <Zap className="w-5 h-5" />,
        tag: '0.0 Pips',
      };
    case 'STANDARD_CENT':
      return {
        tone: 'cyan',
        ring: 'border-cyan-500 ring-2 ring-cyan-500/20',
        accentBar: 'from-cyan-500 to-sky-500',
        badgeTone: 'cyan',
        icon: <Coins className="w-5 h-5" />,
        tag: 'Cent Lots',
      };
    default:
      return {
        tone: 'blue',
        ring: 'border-blue-500 ring-2 ring-blue-500/20',
        accentBar: 'from-blue-500 to-indigo-500',
        badgeTone: 'blue',
        icon: <Shield className="w-5 h-5" />,
        tag: 'Most Popular',
      };
  }
}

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
  const selectedVisual = getTierVisual(selectedType);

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
            ? 'Step 1 of 2 · Choose an account tier tailored to your trading strategy.'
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
      <div className="flex items-center gap-2 text-xs font-semibold">
        <span
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border transition-colors ${
            step === 1
              ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-transparent shadow-sm shadow-emerald-500/25'
              : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25'
          }`}
        >
          {step > 1 && <Check className="w-3.5 h-3.5" />}
          1. Account tier
        </span>
        <span className="h-px w-8 bg-slate-300 dark:bg-slate-700" />
        <span
          className={`px-3.5 py-1.5 rounded-full border transition-colors ${
            step === 2
              ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-transparent shadow-sm shadow-emerald-500/25'
              : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
          }`}
        >
          2. Configuration
        </span>
      </div>

      {step === 1 ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3.5">
            {ACCOUNT_TYPE_LIST.map((item) => {
              const active = selectedType === item.id;
              const vis = getTierVisual(item.id);
              return (
                <Card
                  key={item.id}
                  onClick={() => setSelectedType(item.id)}
                  className={`p-5 relative overflow-hidden transition-all ${
                    active ? vis.ring : ''
                  }`}
                >
                  {active && (
                    <div
                      className={`absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b ${vis.accentBar}`}
                    />
                  )}

                  <div className="flex items-start justify-between gap-4 pl-1">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <IconBadge tone={vis.tone} size="lg">
                        {vis.icon}
                      </IconBadge>
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-bold text-slate-900 dark:text-white">
                            {item.name}
                          </h2>
                          <Badge tone={item.group === 'Professional' ? 'violet' : 'blue'}>
                            {item.group}
                          </Badge>
                          {vis.tag && <Badge tone={vis.badgeTone}>{vis.tag}</Badge>}
                          {item.displayUnit === 'USC' && <Badge tone="cyan">USC</Badge>}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <div
                      className={`h-6 w-6 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                        active
                          ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 mt-4 pt-3.5 pl-1 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Min deposit</p>
                      <p className="font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                        {formatUsdCents(item.minDepositCents)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Commission</p>
                      <p
                        className={`font-bold mt-0.5 tabular-nums ${
                          item.commissionPerLotCents === 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {item.commissionPerLotCents === 0
                          ? 'No commission'
                          : `${formatUsdCents(item.commissionPerLotCents)} / lot`}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Max leverage</p>
                      <p className="font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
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
              Continue to Configuration
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      ) : (
        <Card className="p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <IconBadge tone={selectedVisual.tone} size="md">
                  {selectedVisual.icon}
                </IconBadge>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Selected account tier</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {spec.name}
                    </p>
                    <Badge tone={selectedVisual.badgeTone}>{spec.group}</Badge>
                  </div>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={() => setStep(1)}>
                Change
              </Button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                Account mode
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <SegmentedControl
                  value={mode}
                  onChange={setMode}
                  options={[
                    { label: 'Demo (Virtual)', value: 'DEMO' },
                    { label: 'Real (Live)', value: 'REAL' },
                  ]}
                />
                <Badge tone={mode === 'REAL' ? 'green' : 'blue'}>
                  {mode === 'REAL' ? 'Live market execution' : 'Risk-free practice'}
                </Badge>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Max leverage
              </label>
              <select
                value={leverage}
                onChange={(e) => setLeverage(Number(e.target.value))}
                className="w-full h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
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
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Starting balance (USD)
                </label>
                <input
                  type="number"
                  min={10}
                  max={1000000}
                  step="1"
                  value={startingBalanceUsd}
                  onChange={(e) => setStartingBalanceUsd(e.target.value)}
                  className="w-full h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  required
                />
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {[1000, 5000, 10000, 50000, 100000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setStartingBalanceUsd(String(preset))}
                      className="px-3 py-1 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-colors"
                    >
                      ${preset.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Nickname (optional)
              </label>
              <input
                type="text"
                maxLength={40}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g. Swing Majors"
                className="w-full h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            {error && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
            )}

            <div className="flex items-center justify-between pt-2">
              <Button variant="outline" size="md" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
              <Button
                type="submit"
                variant={mode === 'REAL' ? 'primary' : 'blue'}
                size="lg"
                disabled={submitting}
              >
                <Sparkles className="w-4 h-4" />
                {submitting ? 'Creating…' : `Create ${mode === 'REAL' ? 'Real' : 'Demo'} Account`}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
