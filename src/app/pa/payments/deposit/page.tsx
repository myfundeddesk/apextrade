'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Landmark,
  RefreshCw,
  ShieldCheck,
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
import { TX_METHOD_LABEL } from '@/lib/types';

interface PaymentMethod {
  id: string;
  name: string;
  kind: 'CARD' | 'CRYPTO' | 'BANK' | 'UPI' | string;
  depositEnabled: boolean;
  withdrawEnabled: boolean;
  minCents: number;
  maxCents: number;
  feePercent: number;
  processingTime: string;
  instructions: string;
  receiveDetails: Record<string, string>;
}

interface TradingAccount {
  id: string;
  number: number;
  type: string;
  mode: 'REAL' | 'DEMO';
  status: string;
  balanceCents: number;
  nickname: string | null;
}

interface MeResponse {
  user: { id: string; email: string; kycStatus: string } | null;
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

export default function DepositPage() {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [stripeConfigured, setStripeConfigured] = useState(false);
  const [accounts, setAccounts] = useState<TradingAccount[]>([]);
  const [walletCents, setWalletCents] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelledNotice, setCancelledNotice] = useState(false);

  const [selected, setSelected] = useState<PaymentMethod | null>(null);
  const [targetType, setTargetType] = useState<'WALLET' | 'ACCOUNT'>('WALLET');
  const [targetId, setTargetId] = useState('');
  const [amountUsd, setAmountUsd] = useState('100');
  const [externalRef, setExternalRef] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successRef, setSuccessRef] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mRes, aRes, meRes] = await Promise.all([
        apiFetch<{ methods: PaymentMethod[]; stripeConfigured: boolean }>('/api/payments/methods'),
        apiFetch<{ accounts: TradingAccount[] }>('/api/accounts'),
        apiFetch<MeResponse>('/api/auth/me'),
      ]);
      setMethods((mRes.methods || []).filter((m) => m.depositEnabled));
      setStripeConfigured(Boolean(mRes.stripeConfigured));
      const realAccs = (aRes.accounts || []).filter(
        (a) => a.mode === 'REAL' && a.status === 'ACTIVE'
      );
      setAccounts(realAccs);
      if (realAccs.length > 0) setTargetId(realAccs[0].id);
      setWalletCents(meRes.wallet?.balanceCents ?? 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load deposit methods.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('deposit') === 'cancelled') {
        setCancelledNotice(true);
      }
    }
  }, [load]);

  const openMethod = (m: PaymentMethod) => {
    setSelected(m);
    setFormError('');
    setSuccessRef(null);
    setExternalRef('');
    setNotes('');
    const defaultUsd = Math.max(100, Math.ceil(m.minCents / 100));
    setAmountUsd(String(defaultUsd));
  };

  const copyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      /* ignore clipboard error */
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setFormError('');

    const parsedAmount = Number(amountUsd);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Enter a valid positive USD amount.');
      return;
    }
    if (targetType === 'ACCOUNT' && !targetId) {
      setFormError('Select a destination real trading account.');
      return;
    }
    if (selected.id !== 'STRIPE_CARD' && !externalRef.trim()) {
      setFormError('Please enter your Transaction Hash / UTR / Wire Reference.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{
        checkoutUrl?: string;
        transaction?: { reference: string };
      }>('/api/payments/deposit', {
        method: 'POST',
        body: JSON.stringify({
          methodId: selected.id,
          amountUsd: parsedAmount,
          targetType,
          targetId: targetType === 'ACCOUNT' ? targetId : undefined,
          externalRef: selected.id === 'STRIPE_CARD' ? undefined : externalRef.trim(),
          notes: notes.trim() || undefined,
        }),
      });

      if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
        return;
      }

      setSuccessRef(res.transaction?.reference || 'Submitted');
      setExternalRef('');
      setNotes('');
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Deposit submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const parsedAmount = Number(amountUsd) || 0;
  const estimatedFee = selected ? (parsedAmount * selected.feePercent) / 100 : 0;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader
        title="Deposit Funds"
        subtitle="Fund your Funding Wallet or directly credit a Real trading account."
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

      {cancelledNotice && (
        <Card className="p-4 mb-6 border-[#FF9500]/30">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              Card checkout was cancelled. No funds were charged.
            </p>
            <Button variant="ghost" size="sm" onClick={() => setCancelledNotice(false)}>
              Dismiss
            </Button>
          </div>
        </Card>
      )}

      {error && (
        <Card className="p-4 mb-6 border-[#FF3B30]/30">
          <p className="text-sm text-[#D70015] dark:text-[#FF453A]">{error}</p>
        </Card>
      )}

      {/* Wallet summary strip */}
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
          <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <ShieldCheck className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
            <span>Segregated client accounts · {accounts.length} active real account{accounts.length === 1 ? '' : 's'}</span>
          </div>
        </div>
      </Card>

      {/* Methods Grid */}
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
            No deposit methods are currently enabled.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {methods.map((m) => {
            const isStripe = m.id === 'STRIPE_CARD';
            return (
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
                    {isStripe && !stripeConfigured ? 'Unavailable' : 'Deposit'}
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Deposit Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? TX_METHOD_LABEL[selected.id] || selected.name : 'Deposit'}
        subtitle={
          selected
            ? `${selected.processingTime} · ${
                selected.feePercent === 0 ? 'No fee' : `${selected.feePercent}% fee`
              }`
            : undefined
        }
      >
        {selected && (
          <form onSubmit={handleSubmit} className="space-y-5">
            {successRef && (
              <div className="p-4 rounded-xl bg-[#34C759]/10 border border-[#34C759]/25 space-y-2">
                <p className="text-sm font-semibold text-[#248A3D] dark:text-[#30D158]">
                  Deposit Submitted ({successRef})
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-300">
                  Your deposit request is pending verification. You can track its status in Transaction History.
                </p>
                <Link
                  href="/pa/payments/history"
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-900 dark:text-white underline"
                >
                  View in History <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            )}

            {formError && (
              <div className="p-3.5 rounded-xl bg-[#FF3B30]/10 border border-[#FF3B30]/25 text-xs text-[#D70015] dark:text-[#FF453A]">
                {formError}
              </div>
            )}

            {/* Destination */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Destination
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetType('WALLET')}
                  className={`px-3 py-2.5 rounded-xl border text-left text-xs font-medium transition-colors ${
                    targetType === 'WALLET'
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
                  onClick={() => setTargetType('ACCOUNT')}
                  className={`px-3 py-2.5 rounded-xl border text-left text-xs font-medium transition-colors disabled:opacity-40 ${
                    targetType === 'ACCOUNT'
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

              {targetType === 'ACCOUNT' && accounts.length > 0 && (
                <select
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="w-full mt-2 px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:outline-none"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      #{acc.number} · {acc.type} ({formatUsdCents(acc.balanceCents)})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Amount */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Amount (USD)
                </label>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {formatUsdCents(selected.minCents)} – {formatUsdCents(selected.maxCents)}
                </span>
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
              <div className="flex flex-wrap gap-1.5">
                {[50, 100, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmountUsd(String(preset))}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-black/[0.05] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.09] dark:hover:bg-white/[0.14]"
                  >
                    ${preset}
                  </button>
                ))}
              </div>
              {selected.feePercent > 0 && (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                  Estimated fee ({selected.feePercent}%): ${estimatedFee.toFixed(2)}
                </p>
              )}
            </div>

            {/* Receive Details & Instructions */}
            {Object.keys(selected.receiveDetails || {}).length > 0 && (
              <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] space-y-2.5">
                <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                  Payment Destination Details
                </p>
                {Object.entries(selected.receiveDetails).map(([key, val]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 text-xs py-1 border-b last:border-b-0 border-black/[0.05] dark:border-white/[0.06]"
                  >
                    <span className="text-zinc-500 dark:text-zinc-400 capitalize">{key}</span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-zinc-900 dark:text-white truncate max-w-[200px]">
                        {String(val)}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(key, String(val))}
                        className="p-1 rounded-md hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-zinc-500"
                        title="Copy"
                      >
                        {copiedKey === key ? (
                          <Check className="w-3.5 h-3.5 text-[#34C759]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {selected.instructions && (
              <div className="p-3.5 rounded-xl border border-black/[0.08] dark:border-white/[0.1] text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {selected.instructions}
              </div>
            )}

            {/* Non-Stripe Reference */}
            {selected.id !== 'STRIPE_CARD' ? (
              <>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Transaction Hash / UTR / Wire Reference *
                  </label>
                  <input
                    type="text"
                    value={externalRef}
                    onChange={(e) => setExternalRef(e.target.value)}
                    placeholder="e.g. 0x9f2a... or UTR123456789"
                    maxLength={160}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:outline-none"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Notes (optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Sender name or network note"
                    maxLength={240}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:outline-none"
                  />
                </div>
              </>
            ) : !stripeConfigured ? (
              <div className="p-3.5 rounded-xl bg-[#FF9500]/10 border border-[#FF9500]/25 text-xs text-[#B25000] dark:text-[#FF9F0A]">
                Stripe card checkout is not configured on this server. Please select Crypto, UPI, or Bank Transfer.
              </div>
            ) : null}

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button variant="secondary" onClick={() => setSelected(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting || (selected.id === 'STRIPE_CARD' && !stripeConfigured)}
              >
                {submitting
                  ? 'Processing...'
                  : selected.id === 'STRIPE_CARD'
                  ? 'Continue to Checkout'
                  : 'Submit Deposit'}
              </Button>
            </div>
          </form>
        )}
      </Drawer>
    </div>
  );
}
