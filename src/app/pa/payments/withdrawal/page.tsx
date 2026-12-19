'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Bitcoin,
  Coins,
  CreditCard,
  ExternalLink,
  Landmark,
  RefreshCw,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import {
  Badge,
  Button,
  Card,
  Drawer,
  IconBadge,
  PageHeader,
  type IconTone,
} from '@/components/ui/AppleUI';
import { TX_METHOD_LABEL, type KycStatus } from '@/lib/types';

interface PaymentMethod {
  id: string;
  name: string;
  kind: string;
  depositEnabled: boolean;
  withdrawEnabled: boolean;
  minCents: number;
  maxCents: number;
  feePercent: number;
  processingTime: string;
  instructions?: string;
}

interface TradingAccount {
  id: string;
  number: number;
  type: string;
  mode: 'REAL' | 'DEMO';
  status: string;
  balanceCents: number;
  metrics?: { freeMarginCents: number };
}

interface MeResponse {
  user: { id: string; email: string; kycStatus: KycStatus } | null;
  wallet?: { balanceCents: number; currency: string };
}

function getMethodVisual(method: PaymentMethod): {
  tone: IconTone;
  ring: string;
  accent: string;
  icon: React.ReactNode;
} {
  if (method.id === 'STRIPE_CARD' || method.kind === 'CARD') {
    return {
      tone: 'indigo',
      ring: 'hover:border-indigo-500/60 hover:ring-2 hover:ring-indigo-500/15',
      accent: 'text-indigo-600 dark:text-indigo-400',
      icon: <CreditCard className="w-5 h-5" />,
    };
  }
  if (method.id === 'CRYPTO_BTC') {
    return {
      tone: 'orange',
      ring: 'hover:border-orange-500/60 hover:ring-2 hover:ring-orange-500/15',
      accent: 'text-orange-600 dark:text-orange-400',
      icon: <Bitcoin className="w-5 h-5" />,
    };
  }
  if (method.id === 'CRYPTO_USDT_ERC20') {
    return {
      tone: 'cyan',
      ring: 'hover:border-cyan-500/60 hover:ring-2 hover:ring-cyan-500/15',
      accent: 'text-cyan-600 dark:text-cyan-400',
      icon: <Coins className="w-5 h-5" />,
    };
  }
  if (method.id === 'CRYPTO_USDT_TRC20' || method.kind === 'CRYPTO') {
    return {
      tone: 'emerald',
      ring: 'hover:border-emerald-500/60 hover:ring-2 hover:ring-emerald-500/15',
      accent: 'text-emerald-600 dark:text-emerald-400',
      icon: <Coins className="w-5 h-5" />,
    };
  }
  if (method.id === 'UPI' || method.kind === 'UPI') {
    return {
      tone: 'violet',
      ring: 'hover:border-violet-500/60 hover:ring-2 hover:ring-violet-500/15',
      accent: 'text-violet-600 dark:text-violet-400',
      icon: <Smartphone className="w-5 h-5" />,
    };
  }
  return {
    tone: 'blue',
    ring: 'hover:border-blue-500/60 hover:ring-2 hover:ring-blue-500/15',
    accent: 'text-blue-600 dark:text-blue-400',
    icon: <Landmark className="w-5 h-5" />,
  };
}

export default function WithdrawalPage() {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [accounts, setAccounts] = useState<TradingAccount[]>([]);
  const [walletCents, setWalletCents] = useState(0);
  const [kycStatus, setKycStatus] = useState<KycStatus>('NONE');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selected, setSelected] = useState<PaymentMethod | null>(null);
  const [sourceType, setSourceType] = useState<'WALLET' | 'ACCOUNT'>('WALLET');
  const [sourceId, setSourceId] = useState('');
  const [amountUsd, setAmountUsd] = useState('50');
  const [destination, setDestination] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successRef, setSuccessRef] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mRes, aRes, meRes] = await Promise.all([
        apiFetch<{ methods: PaymentMethod[] }>('/api/payments/methods'),
        apiFetch<{ accounts: TradingAccount[] }>('/api/accounts'),
        apiFetch<MeResponse>('/api/auth/me'),
      ]);
      setMethods((mRes.methods || []).filter((m) => m.withdrawEnabled));
      const realAccs = (aRes.accounts || []).filter(
        (a) => a.mode === 'REAL' && a.status === 'ACTIVE'
      );
      setAccounts(realAccs);
      setSourceId((prev) => prev || realAccs[0]?.id || '');
      setWalletCents(meRes.wallet?.balanceCents ?? 0);
      setKycStatus(meRes.user?.kycStatus ?? 'NONE');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load withdrawal options.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openMethod = (m: PaymentMethod) => {
    setSelected(m);
    setFormError('');
    setSuccessRef(null);
    setDestination('');
    const minUsd = Math.ceil(m.minCents / 100);
    const maxUsd = Math.floor(m.maxCents / 100);
    setAmountUsd(String(Math.min(maxUsd || minUsd, Math.max(10, minUsd))));
  };

  const selectedAccount = accounts.find((a) => a.id === sourceId);
  const availableCents =
    sourceType === 'WALLET'
      ? walletCents
      : selectedAccount?.metrics?.freeMarginCents ?? selectedAccount?.balanceCents ?? 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setFormError('');

    if (kycStatus !== 'APPROVED') {
      setFormError('Identity verification (KYC) must be approved before withdrawing.');
      return;
    }

    const parsedAmount = Number(amountUsd);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Enter a valid positive USD amount.');
      return;
    }
    if (sourceType === 'ACCOUNT' && !sourceId) {
      setFormError('Select a source real trading account.');
      return;
    }
    if (destination.trim().length < 4) {
      setFormError('Enter a valid destination address, UPI ID, or IBAN.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ transaction?: { reference: string } }>(
        '/api/payments/withdraw',
        {
          method: 'POST',
          body: JSON.stringify({
            methodId: selected.id,
            amountUsd: parsedAmount,
            sourceType,
            sourceId: sourceType === 'ACCOUNT' ? sourceId : undefined,
            destination: destination.trim(),
          }),
        }
      );
      setSuccessRef(res.transaction?.reference || 'Submitted');
      setDestination('');
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Withdrawal failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const parsedAmount = Number(amountUsd) || 0;
  const feeAmount = selected ? (parsedAmount * selected.feePercent) / 100 : 0;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Withdraw Funds"
        subtitle="Request a payout from your Funding Wallet or Real trading account."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/pa/payments/history">
              <Button variant="outline" size="sm">
                Transaction History
              </Button>
            </Link>
            <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        }
      />

      {!loading && kycStatus !== 'APPROVED' && (
        <Card className="p-4 border-amber-500/35 bg-amber-500/5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <IconBadge tone="amber" size="sm">
                <AlertTriangle className="w-4 h-4" />
              </IconBadge>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Identity verification required
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Your KYC status is currently <span className="font-semibold">{kycStatus}</span>. Complete verification to unlock withdrawals.
                </p>
              </div>
            </div>
            <Link href="/pa/settings/verification">
              <Button variant="gold" size="sm">
                Verify Identity
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {error && (
        <Card className="p-4 border-rose-500/30 bg-rose-500/5">
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
        </Card>
      )}

      <Card className="p-5 relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-0.5 bg-[#9A8050]" />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <IconBadge tone="amber" size="lg">
              <Wallet className="w-5 h-5" />
            </IconBadge>
            <div>
              <p className="text-xs font-medium text-stone-500 dark:text-[#98968F]">
                Funding Wallet Balance
              </p>
              <p className="text-2xl font-bold tracking-tight text-stone-900 dark:text-[#F1F0EC] tabular-nums">
                {formatUsdCents(walletCents)}
              </p>
            </div>
          </div>
          <Badge tone={kycStatus === 'APPROVED' ? 'green' : kycStatus === 'REJECTED' ? 'red' : 'amber'}>
            KYC: {kycStatus}
          </Badge>
        </div>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-5 h-36 animate-pulse">
              <div className="h-4 w-32 bg-stone-200 dark:bg-[#1A1A20] rounded mb-3" />
              <div className="h-3 w-48 bg-stone-200/70 dark:bg-[#1A1A20]/70 rounded" />
            </Card>
          ))}
        </div>
      ) : methods.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-sm text-stone-500 dark:text-[#98968F]">
            No withdrawal methods are currently enabled.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {methods.map((m) => {
            const vis = getMethodVisual(m);
            const isSelected = selected?.id === m.id;
            return (
              <Card
                key={m.id}
                onClick={() => openMethod(m)}
                className={`p-5 flex flex-col justify-between gap-4 transition-all ${vis.ring} ${
                  isSelected ? 'ring-2 ring-[#9A8050] border-[#9A8050]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <IconBadge tone={vis.tone} size="lg">
                      {vis.icon}
                    </IconBadge>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-stone-900 dark:text-[#F1F0EC] truncate">
                        {TX_METHOD_LABEL[m.id] || m.name}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-[#98968F] mt-0.5">
                        {m.processingTime}
                      </p>
                    </div>
                  </div>
                  <Badge tone={m.feePercent === 0 ? 'green' : 'amber'}>
                    {m.feePercent === 0 ? '0% Fee' : `${m.feePercent}% Fee`}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-stone-200/70 dark:border-white/[0.06] text-xs">
                  <span className="text-stone-500 dark:text-[#98968F] tabular-nums">
                    Limits: {formatUsdCents(m.minCents)} – {formatUsdCents(m.maxCents)}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold shrink-0 text-[#9A8050] dark:text-[#C2A773]">
                    Withdraw <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Withdraw via ${TX_METHOD_LABEL[selected.id] || selected.name}` : 'Withdraw'}
        subtitle={selected ? selected.processingTime : undefined}
      >
        {selected && (
          <form onSubmit={handleSubmit} className="space-y-5">
            {successRef && (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-2">
                <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                  Withdrawal Requested ({successRef})
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Your funds have been reserved and your payout is awaiting review.
                </p>
                <Link
                  href="/pa/payments/history"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 underline"
                >
                  Track in History <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            )}

            {formError && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs font-medium text-rose-600 dark:text-rose-400">
                {formError}
              </div>
            )}

            {/* Source */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-stone-600 dark:text-[#98968F]">
                Source
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSourceType('WALLET')}
                  className={`px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all ${
                    sourceType === 'WALLET'
                      ? 'border-[#9A8050] ring-2 ring-[#9A8050]/20 bg-[#9A8050]/10 text-stone-900 dark:text-[#F1F0EC]'
                      : 'border-stone-300/80 dark:border-white/[0.09] text-stone-600 dark:text-[#98968F]'
                  }`}
                >
                  <div>Funding Wallet</div>
                  <div className="text-[11px] opacity-75 tabular-nums mt-0.5">
                    {formatUsdCents(walletCents)}
                  </div>
                </button>
                <button
                  type="button"
                  disabled={accounts.length === 0}
                  onClick={() => setSourceType('ACCOUNT')}
                  className={`px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all disabled:opacity-40 ${
                    sourceType === 'ACCOUNT'
                      ? 'border-[#9A8050] ring-2 ring-[#9A8050]/20 bg-[#9A8050]/10 text-stone-900 dark:text-[#F1F0EC]'
                      : 'border-stone-300/80 dark:border-white/[0.09] text-stone-600 dark:text-[#98968F]'
                  }`}
                >
                  <div>Trading Account</div>
                  <div className="text-[11px] opacity-75 mt-0.5">
                    {accounts.length} Real available
                  </div>
                </button>
              </div>

              {sourceType === 'ACCOUNT' && accounts.length > 0 && (
                <select
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="w-full mt-2 h-11 px-3.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.09] text-sm text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      #{acc.number} · {acc.type} (Avail:{' '}
                      {formatUsdCents(acc.metrics?.freeMarginCents ?? acc.balanceCents)})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Amount */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs gap-2">
                <label className="font-semibold text-stone-600 dark:text-[#98968F]">
                  Amount (USD)
                </label>
                <button
                  type="button"
                  onClick={() => setAmountUsd((availableCents / 100).toFixed(2))}
                  className="text-[#9A8050] dark:text-[#C2A773] font-semibold hover:underline tabular-nums"
                >
                  Available: {formatUsdCents(availableCents)}
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                min={selected.minCents / 100}
                max={selected.maxCents / 100}
                value={amountUsd}
                onChange={(e) => setAmountUsd(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.09] text-sm text-stone-900 dark:text-[#F1F0EC] tabular-nums focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
                required
              />
              <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-[#98968F] tabular-nums">
                <span>
                  Limits: {formatUsdCents(selected.minCents)} – {formatUsdCents(selected.maxCents)}
                </span>
                <span>Fee: ${feeAmount.toFixed(2)}</span>
              </div>
            </div>

            {selected.instructions && (
              <div className="p-3.5 rounded-xl bg-[#9A8050]/10 border border-[#9A8050]/25 text-xs text-stone-700 dark:text-[#D5D2CA] leading-relaxed">
                {selected.instructions}
              </div>
            )}

            {/* Destination */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-stone-600 dark:text-[#98968F]">
                Destination{' '}
                {selected.kind === 'CRYPTO'
                  ? 'Wallet Address'
                  : selected.kind === 'UPI'
                  ? 'UPI ID'
                  : 'Account / IBAN'}{' '}
                *
              </label>
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder={
                  selected.kind === 'CRYPTO'
                    ? 'Enter receiving address'
                    : selected.kind === 'UPI'
                    ? 'name@upi'
                    : 'IBAN / Account & Routing'
                }
                maxLength={200}
                className="w-full h-11 px-3.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.09] text-sm text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
                required
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button variant="secondary" onClick={() => setSelected(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={submitting || kycStatus !== 'APPROVED'}
              >
                {submitting ? 'Submitting...' : 'Request Withdrawal'}
              </Button>
            </div>
          </form>
        )}
      </Drawer>
    </div>
  );
}
