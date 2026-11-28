'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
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
  PageHeader,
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

function MethodIcon({ kind }: { kind: string }) {
  switch (kind) {
    case 'CARD':
      return <CreditCard className="w-5 h-5" />;
    case 'CRYPTO':
      return <Wallet className="w-5 h-5" />;
    case 'UPI':
      return <Smartphone className="w-5 h-5" />;
    default:
      return <Landmark className="w-5 h-5" />;
  }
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
      if (realAccs.length > 0 && !sourceId) setSourceId(realAccs[0].id);
      setWalletCents(meRes.wallet?.balanceCents ?? 0);
      setKycStatus(meRes.user?.kycStatus ?? 'NONE');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load withdrawal options.');
    } finally {
      setLoading(false);
    }
  }, [sourceId]);

  useEffect(() => {
    load();
  }, [load]);

  const openMethod = (m: PaymentMethod) => {
    setSelected(m);
    setFormError('');
    setSuccessRef(null);
    setDestination('');
    setAmountUsd(String(Math.max(10, Math.ceil(m.minCents / 100))));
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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader
        title="Withdraw Funds"
        subtitle="Request a payout from your Funding Wallet or Real trading account."
        actions={
          <div className="flex items-center gap-2">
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
        <Card className="p-4 mb-6 border-[#FF9500]/35">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#FF9500] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                  Identity verification required
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                  Your KYC status is currently <span className="font-medium">{kycStatus}</span>. Complete verification to unlock withdrawals.
                </p>
              </div>
            </div>
            <Link href="/pa/settings/verification">
              <Button size="sm">Verify Identity</Button>
            </Link>
          </div>
        </Card>
      )}

      {error && (
        <Card className="p-4 mb-6 border-[#FF3B30]/30">
          <p className="text-sm text-[#D70015] dark:text-[#FF453A]">{error}</p>
        </Card>
      )}

      <Card className="p-5 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center text-zinc-900 dark:text-white">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Funding Wallet Balance
              </p>
              <p className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-white tabular-nums">
                {formatUsdCents(walletCents)}
              </p>
            </div>
          </div>
          <Badge tone={kycStatus === 'APPROVED' ? 'green' : 'amber'}>
            KYC: {kycStatus}
          </Badge>
        </div>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-5 h-36 animate-pulse">
              <div className="h-4 w-32 bg-black/[0.06] dark:bg-white/[0.08] rounded mb-3" />
              <div className="h-3 w-48 bg-black/[0.04] dark:bg-white/[0.05] rounded" />
            </Card>
          ))}
        </div>
      ) : methods.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No withdrawal methods are currently enabled.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {methods.map((m) => (
            <Card
              key={m.id}
              onClick={() => openMethod(m)}
              className="p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center text-zinc-900 dark:text-white shrink-0">
                    <MethodIcon kind={m.kind} />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-zinc-900 dark:text-white">
                      {TX_METHOD_LABEL[m.id] || m.name}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {m.processingTime}
                    </p>
                  </div>
                </div>
                <Badge tone={m.feePercent === 0 ? 'green' : 'neutral'}>
                  {m.feePercent === 0 ? '0% Fee' : `${m.feePercent}% Fee`}
                </Badge>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-black/[0.06] dark:border-white/[0.08] text-xs">
                <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                  Limits: {formatUsdCents(m.minCents)} – {formatUsdCents(m.maxCents)}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-zinc-900 dark:text-white">
                  Withdraw <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Card>
          ))}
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
              <div className="p-4 rounded-xl bg-[#34C759]/10 border border-[#34C759]/25 space-y-2">
                <p className="text-sm font-semibold text-[#248A3D] dark:text-[#30D158]">
                  Withdrawal Requested ({successRef})
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-300">
                  Your funds have been reserved and your payout is awaiting review.
                </p>
                <Link
                  href="/pa/payments/history"
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-900 dark:text-white underline"
                >
                  Track in History <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            )}

            {formError && (
              <div className="p-3.5 rounded-xl bg-[#FF3B30]/10 border border-[#FF3B30]/25 text-xs text-[#D70015] dark:text-[#FF453A]">
                {formError}
              </div>
            )}

            {/* Source */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Source
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSourceType('WALLET')}
                  className={`px-3 py-2.5 rounded-xl border text-left text-xs font-medium transition-colors ${
                    sourceType === 'WALLET'
                      ? 'border-zinc-900 dark:border-white bg-black/[0.04] dark:bg-white/[0.08] text-zinc-900 dark:text-white'
                      : 'border-black/[0.08] dark:border-white/[0.1] text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <div>Funding Wallet</div>
                  <div className="text-[11px] opacity-70 tabular-nums mt-0.5">
                    {formatUsdCents(walletCents)}
                  </div>
                </button>
                <button
                  type="button"
                  disabled={accounts.length === 0}
                  onClick={() => setSourceType('ACCOUNT')}
                  className={`px-3 py-2.5 rounded-xl border text-left text-xs font-medium transition-colors disabled:opacity-40 ${
                    sourceType === 'ACCOUNT'
                      ? 'border-zinc-900 dark:border-white bg-black/[0.04] dark:bg-white/[0.08] text-zinc-900 dark:text-white'
                      : 'border-black/[0.08] dark:border-white/[0.1] text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <div>Trading Account</div>
                  <div className="text-[11px] opacity-70 mt-0.5">
                    {accounts.length} Real available
                  </div>
                </button>
              </div>

              {sourceType === 'ACCOUNT' && accounts.length > 0 && (
                <select
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="w-full mt-2 px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:outline-none"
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
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-zinc-600 dark:text-zinc-400">
                  Amount (USD)
                </label>
                <button
                  type="button"
                  onClick={() => setAmountUsd((availableCents / 100).toFixed(2))}
                  className="text-zinc-900 dark:text-white font-medium hover:underline tabular-nums"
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
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white tabular-nums focus:outline-none"
                required
              />
              <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                <span>
                  Limits: {formatUsdCents(selected.minCents)} – {formatUsdCents(selected.maxCents)}
                </span>
                <span>
                  Fee: ${feeAmount.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Destination */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Destination {selected.kind === 'CRYPTO' ? 'Wallet Address' : selected.kind === 'UPI' ? 'UPI ID' : 'Account / IBAN'} *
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
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:outline-none"
                required
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button variant="secondary" onClick={() => setSelected(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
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
