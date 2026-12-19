'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  Bitcoin,
  Check,
  Coins,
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
  IconBadge,
  PageHeader,
  type IconTone,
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
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Deposit Funds"
        subtitle="Fund your Funding Wallet or directly credit a Real trading account."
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

      {cancelledNotice && (
        <Card className="p-4 border-amber-500/35 bg-amber-500/5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
              Card checkout was cancelled. No funds were charged.
            </p>
            <Button variant="ghost" size="sm" onClick={() => setCancelledNotice(false)}>
              Dismiss
            </Button>
          </div>
        </Card>
      )}

      {error && (
        <Card className="p-4 border-rose-500/30 bg-rose-500/5">
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
        </Card>
      )}

      {/* Wallet summary strip */}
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
          <div className="flex items-center gap-2 text-xs font-medium text-stone-600 dark:text-[#C4C1B8]">
            <IconBadge tone="emerald" size="xs">
              <ShieldCheck className="w-3.5 h-3.5" />
            </IconBadge>
            <span>
              Segregated client accounts · {accounts.length} active real account
              {accounts.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </Card>

      {/* Methods Grid */}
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
            No deposit methods are currently enabled.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {methods.map((m) => {
            const isStripe = m.id === 'STRIPE_CARD';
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
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-2">
                <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                  Deposit Submitted ({successRef})
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Your deposit request is pending verification. You can track its status in Transaction History.
                </p>
                <Link
                  href="/pa/payments/history"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 underline"
                >
                  View in History <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            )}

            {formError && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs font-medium text-rose-600 dark:text-rose-400">
                {formError}
              </div>
            )}

            {/* Destination */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-stone-600 dark:text-[#98968F]">
                Destination
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetType('WALLET')}
                  className={`px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all ${
                    targetType === 'WALLET'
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
                  onClick={() => setTargetType('ACCOUNT')}
                  className={`px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all disabled:opacity-40 ${
                    targetType === 'ACCOUNT'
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

              {targetType === 'ACCOUNT' && accounts.length > 0 && (
                <select
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="w-full mt-2 h-11 px-3.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.09] text-sm text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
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
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-stone-600 dark:text-[#98968F]">
                  Amount (USD)
                </label>
                <span className="text-[11px] text-stone-500 dark:text-[#98968F] tabular-nums">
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
                className="w-full h-11 px-3.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.09] text-sm text-stone-900 dark:text-[#F1F0EC] tabular-nums focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
                required
              />
              <div className="flex flex-wrap gap-1.5">
                {[50, 100, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmountUsd(String(preset))}
                    className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-[#9A8050]/12 text-[#856D41] dark:text-[#C2A773] hover:bg-[#9A8050]/20 border border-[#9A8050]/25 transition-colors"
                  >
                    ${preset}
                  </button>
                ))}
              </div>
              {selected.feePercent > 0 && (
                <p className="text-[11px] text-stone-500 dark:text-[#98968F] tabular-nums">
                  Estimated fee ({selected.feePercent}%): ${estimatedFee.toFixed(2)}
                </p>
              )}
            </div>

            {/* Receive Details & Instructions */}
            {Object.entries(selected.receiveDetails || {}).filter(
              ([, val]) => val !== null && val !== undefined && String(val).trim() !== ''
            ).length > 0 && (
              <div className="p-4 rounded-xl bg-stone-200/50 dark:bg-[#1A1A20] border border-stone-300/70 dark:border-white/[0.08] space-y-2.5">
                <p className="text-xs font-bold text-stone-900 dark:text-[#F1F0EC]">
                  Payment Destination Details
                </p>
                {Object.entries(selected.receiveDetails)
                  .filter(([, val]) => val !== null && val !== undefined && String(val).trim() !== '')
                  .map(([key, val]) => {
                    const label = key
                      .replace(/([A-Z])/g, ' $1')
                      .replace(/_/g, ' ')
                      .trim();
                    return (
                      <div
                        key={key}
                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-xs py-1.5 border-b last:border-b-0 border-stone-300/60 dark:border-white/[0.07]"
                      >
                        <span className="text-stone-500 dark:text-[#98968F] capitalize shrink-0">
                          {label}
                        </span>
                        <div className="flex items-center justify-between sm:justify-end gap-2 min-w-0">
                          <span className="font-mono text-stone-900 dark:text-[#F1F0EC] break-all">
                            {String(val)}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText(key, String(val))}
                            className="p-1.5 rounded-lg hover:bg-stone-300/60 dark:hover:bg-white/[0.08] text-stone-500 dark:text-[#98968F] shrink-0"
                            title="Copy"
                          >
                            {copiedKey === key ? (
                              <Check className="w-3.5 h-3.5 text-[#4DA37E]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}

            {selected.instructions && (
              <div className="p-3.5 rounded-xl bg-[#9A8050]/10 border border-[#9A8050]/25 text-xs text-stone-700 dark:text-[#D5D2CA] leading-relaxed">
                {selected.instructions}
              </div>
            )}

            {/* Non-Stripe Reference */}
            {selected.id !== 'STRIPE_CARD' ? (
              <>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-stone-600 dark:text-[#98968F]">
                    Transaction Hash / UTR / Wire Reference *
                  </label>
                  <input
                    type="text"
                    value={externalRef}
                    onChange={(e) => setExternalRef(e.target.value)}
                    placeholder="e.g. 0x9f2a... or UTR123456789"
                    maxLength={160}
                    className="w-full h-11 px-3.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.09] text-sm text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-stone-600 dark:text-[#98968F]">
                    Notes (optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Sender name or network note"
                    maxLength={240}
                    className="w-full h-11 px-3.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.09] text-sm text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
                  />
                </div>
              </>
            ) : !stripeConfigured ? (
              <div className="p-3.5 rounded-xl bg-[#9A8050]/12 border border-[#9A8050]/30 text-xs font-medium text-[#856D41] dark:text-[#C2A773]">
                Stripe card checkout is not configured on this server. Please select Crypto, UPI, or Bank Transfer.
              </div>
            ) : null}

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button variant="secondary" onClick={() => setSelected(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="gold"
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
