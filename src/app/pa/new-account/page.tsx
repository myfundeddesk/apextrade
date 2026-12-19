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
        ring: 'border-[#9A8050] ring-2 ring-[#9A8050]/25',
        accentBar: 'bg-[#9A8050]',
        badgeTone: 'violet',
        icon: <Crown className="w-5 h-5" />,
        tag: 'Zero Commission',
      };
    case 'RAW_SPREAD':
      return {
        tone: 'amber',
        ring: 'border-[#9A8050] ring-2 ring-[#9A8050]/25',
        accentBar: 'bg-[#C2A773]',
        badgeTone: 'amber',
        icon: <Flame className="w-5 h-5" />,
        tag: 'Raw Spreads',
      };
    case 'ZERO':
      return {
        tone: 'emerald',
        ring: 'border-[#9A8050] ring-2 ring-[#9A8050]/25',
        accentBar: 'bg-[#9A8050]',
        badgeTone: 'green',
        icon: <Zap className="w-5 h-5" />,
        tag: '0.0 Pips',
      };
    case 'STANDARD_CENT':
      return {
        tone: 'cyan',
        ring: 'border-[#9A8050] ring-2 ring-[#9A8050]/25',
        accentBar: 'bg-[#C2A773]',
        badgeTone: 'cyan',
        icon: <Coins className="w-5 h-5" />,
        tag: 'Cent Lots',
      };
    default:
      return {
        tone: 'amber',
        ring: 'border-[#9A8050] ring-2 ring-[#9A8050]/25',
        accentBar: 'bg-[#9A8050]',
        badgeTone: 'amber',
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
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        <span
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border transition-colors ${
            step === 1
              ? 'goltree-gold-btn'
              : 'bg-[#9A8050]/14 text-[#856D41] dark:text-[#C2A773] border-[#9A8050]/30'
          }`}
        >
          {step > 1 && <Check className="w-3.5 h-3.5" />}
          1. Account tier
        </span>
        <span className="h-px w-6 sm:w-8 bg-stone-300 dark:bg-white/[0.12]" />
        <span
          className={`px-3.5 py-1.5 rounded-full border transition-colors ${
            step === 2
              ? 'goltree-gold-btn'
              : 'bg-[#FAF9F7] dark:bg-[#141418] text-stone-500 dark:text-[#98968F] border-stone-300/70 dark:border-white/[0.08]'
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
                  className={`p-4 sm:p-5 relative overflow-hidden transition-all ${
                    active ? vis.ring : ''
                  }`}
                >
                  {active && (
                    <div
                      className={`absolute inset-y-0 left-0 w-1.5 ${vis.accentBar}`}
                    />
                  )}

                  <div className="flex items-start justify-between gap-3 pl-1">
                    <div className="flex items-start gap-3 min-w-0">
                      <IconBadge tone={vis.tone} size="lg">
                        {vis.icon}
                      </IconBadge>
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <h2 className="text-base font-bold text-stone-900 dark:text-[#F1F0EC]">
                            {item.name}
                          </h2>
                          <Badge tone={item.group === 'Professional' ? 'violet' : 'amber'}>
                            {item.group}
                          </Badge>
                          {vis.tag && <Badge tone={vis.badgeTone}>{vis.tag}</Badge>}
                          {item.displayUnit === 'USC' && <Badge tone="cyan">USC</Badge>}
                        </div>
                        <p className="text-xs text-stone-500 dark:text-[#98968F]">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <div
                      className={`h-6 w-6 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                        active
                          ? 'bg-[#9A8050] border-[#9A8050] text-[#FAF9F6]'
                          : 'border-stone-300 dark:border-white/[0.18]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:gap-4 mt-4 pt-3.5 pl-1 border-t border-stone-200/80 dark:border-white/[0.06] text-xs">
                    <div>
                      <p className="text-stone-500 dark:text-[#98968F]">Min deposit</p>
                      <p className="font-bold text-stone-900 dark:text-[#F1F0EC] mt-0.5 tabular-nums">
                        {formatUsdCents(item.minDepositCents)}
                      </p>
                    </div>
                    <div>
                      <p className="text-stone-500 dark:text-[#98968F]">Commission</p>
                      <p
                        className={`font-bold mt-0.5 tabular-nums ${
                          item.commissionPerLotCents === 0
                            ? 'text-[#347D5F] dark:text-[#6AB896]'
                            : 'text-stone-900 dark:text-[#F1F0EC]'
                        }`}
                      >
                        {item.commissionPerLotCents === 0
                          ? 'Zero'
                          : `${formatUsdCents(item.commissionPerLotCents)} / lot`}
                      </p>
                    </div>
                    <div>
                      <p className="text-stone-500 dark:text-[#98968F]">Max leverage</p>
                      <p className="font-bold text-stone-900 dark:text-[#F1F0EC] mt-0.5 tabular-nums">
                        1:{item.maxLeverage}
                      </p>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="flex justify-end">
            <Button variant="primary" size="lg" className="w-full sm:w-auto min-h-[44px]" onClick={() => setStep(2)}>
              Continue to Configuration
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      ) : (
        <Card className="p-5 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-200/80 dark:border-white/[0.06]">
              <div className="flex items-center gap-3">
                <IconBadge tone={selectedVisual.tone} size="md">
                  {selectedVisual.icon}
                </IconBadge>
                <div>
                  <p className="text-xs text-stone-500 dark:text-[#98968F]">Selected account tier</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <p className="text-sm font-bold text-stone-900 dark:text-[#F1F0EC]">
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
              <label className="block text-xs font-semibold text-stone-600 dark:text-[#98968F] mb-2">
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
                <Badge tone={mode === 'REAL' ? 'green' : 'amber'}>
                  {mode === 'REAL' ? 'Live market execution' : 'Risk-free practice'}
                </Badge>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 dark:text-[#98968F] mb-1.5">
                Max leverage
              </label>
              <select
                value={leverage}
                onChange={(e) => setLeverage(Number(e.target.value))}
                className="w-full h-11 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.09] px-3.5 text-sm text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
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
                <label className="block text-xs font-semibold text-stone-600 dark:text-[#98968F] mb-1.5">
                  Starting balance (USD)
                </label>
                <input
                  type="number"
                  min={10}
                  max={1000000}
                  step="1"
                  value={startingBalanceUsd}
                  onChange={(e) => setStartingBalanceUsd(e.target.value)}
                  className="w-full h-11 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.09] px-3.5 text-sm text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
                  required
                />
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {[1000, 5000, 10000, 50000, 100000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setStartingBalanceUsd(String(preset))}
                      className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-[#9A8050]/12 text-[#856D41] dark:text-[#C2A773] hover:bg-[#9A8050]/20 border border-[#9A8050]/25 transition-colors"
                    >
                      ${preset.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-600 dark:text-[#98968F] mb-1.5">
                Nickname (optional)
              </label>
              <input
                type="text"
                maxLength={40}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g. Swing Majors"
                className="w-full h-11 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.09] px-3.5 text-sm text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-[#C9626A]/35 bg-[#C9626A]/10 px-3.5 py-2.5 text-xs font-medium text-[#A1454D] dark:text-[#D98289]">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button variant="outline" size="md" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="min-h-[44px]"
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
