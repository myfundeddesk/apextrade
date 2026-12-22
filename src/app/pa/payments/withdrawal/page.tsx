'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bitcoin,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  CreditCard,
  ExternalLink,
  Landmark,
  Lock,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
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
  receiveDetails?: Record<string, string>;
  sortOrder?: number;
}

interface TradingAccount {
  id: string;
  number: number;
  type: string;
  mode: 'REAL' | 'DEMO';
  status: string;
  balanceCents: number;
  nickname?: string | null;
  metrics?: { freeMarginCents: number };
}

interface MeResponse {
  user: { id: string; email: string; kycStatus: KycStatus } | null;
  wallet?: { balanceCents: number; currency: string };
}

interface WithdrawalReceipt {
  reference: string;
  methodName: string;
  isUpi: boolean;
  amountUsd: number;
  feeUsd: number;
  netUsd: number;
  inrEstimate?: number;
  fxRate?: number;
  sourceLabel: string;
  destination: string;
}

const WITHDRAW_CHIPS = [50, 100, 250, 500, 1000];

const METHOD_PRIORITY: Record<string, number> = {
  UPI: 0,
  CRYPTO_USDT_TRC20: 1,
  CRYPTO_USDT_ERC20: 2,
  CRYPTO_BTC: 3,
  BANK_WIRE: 4,
  BANK_TRANSFER: 5,
  STRIPE_CARD: 6,
};

function sortWithdrawMethods(list: PaymentMethod[]): PaymentMethod[] {
  return [...list].sort((a, b) => {
    const pa =
      a.kind === 'UPI' || a.id === 'UPI'
        ? 0
        : (METHOD_PRIORITY[a.id] ?? 10 + (a.sortOrder ?? 99));
    const pb =
      b.kind === 'UPI' || b.id === 'UPI'
        ? 0
        : (METHOD_PRIORITY[b.id] ?? 10 + (b.sortOrder ?? 99));
    return pa - pb;
  });
}

function formatUsd(amount: number): string {
  return (
    '$' +
    amount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

function formatInr(amount: number): string {
  return (
    '₹' +
    amount.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

function getMethodMeta(method: PaymentMethod) {
  if (method.id === 'UPI' || method.kind === 'UPI') {
    return {
      shortName: 'UPI Payout',
      subLabel: 'Instant INR to GPay / PhonePe / Paytm',
      icon: <Smartphone className="w-5 h-5" />,
      badgeBg: 'bg-[#947840]/12 text-[#947840] dark:bg-[#C8AC70]/15 dark:text-[#D8BE86]',
    };
  }
  if (method.id === 'CRYPTO_USDT_TRC20') {
    return {
      shortName: 'USDT (TRC20)',
      subLabel: 'TRON Network',
      icon: <Coins className="w-5 h-5" />,
      badgeBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
    };
  }
  if (method.id === 'CRYPTO_USDT_ERC20') {
    return {
      shortName: 'USDT (ERC20)',
      subLabel: 'Ethereum Mainnet',
      icon: <Coins className="w-5 h-5" />,
      badgeBg: 'bg-[#947840]/12 text-[#806633] dark:bg-[#C8AC70]/15 dark:text-[#D8BE86]',
    };
  }
  if (method.id === 'CRYPTO_BTC' || method.kind === 'CRYPTO') {
    return {
      shortName: method.id === 'CRYPTO_BTC' ? 'Bitcoin (BTC)' : method.name,
      subLabel: method.receiveDetails?.network || 'Crypto Wallet',
      icon: <Bitcoin className="w-5 h-5" />,
      badgeBg: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    };
  }
  if (method.id === 'STRIPE_CARD' || method.kind === 'CARD') {
    return {
      shortName: 'Bank Card Refund',
      subLabel: 'Visa / Mastercard',
      icon: <CreditCard className="w-5 h-5" />,
      badgeBg: 'bg-[#7C689E]/12 text-[#7C689E] dark:bg-[#B8A5D8]/15 dark:text-[#B8A5D8]',
    };
  }
  return {
    shortName: 'Bank Wire',
    subLabel: 'IBAN / SWIFT / IMPS',
    icon: <Landmark className="w-5 h-5" />,
    badgeBg: 'bg-[#EFECE4] text-[#5F5B52] dark:bg-[#1A1A20] dark:text-[#A6A298]',
  };
}

export default function WithdrawalPage() {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [accounts, setAccounts] = useState<TradingAccount[]>([]);
  const [walletCents, setWalletCents] = useState(0);
  const [kycStatus, setKycStatus] = useState<KycStatus>('NONE');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedId, setSelectedId] = useState<string>('');
  const [sourceType, setSourceType] = useState<'WALLET' | 'ACCOUNT'>('WALLET');
  const [sourceId, setSourceId] = useState('');
  const [amountUsd, setAmountUsd] = useState('50');

  // Rail-specific destination fields
  const [upiIdInput, setUpiIdInput] = useState('');
  const [upiHolderName, setUpiHolderName] = useState('');
  const [genericDestination, setGenericDestination] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [receipt, setReceipt] = useState<WithdrawalReceipt | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mRes, aRes, meRes] = await Promise.all([
        apiFetch<{ methods: PaymentMethod[] }>('/api/payments/methods'),
        apiFetch<{ accounts: TradingAccount[] }>('/api/accounts'),
        apiFetch<MeResponse>('/api/auth/me'),
      ]);
      const enabled = sortWithdrawMethods((mRes.methods || []).filter((m) => m.withdrawEnabled));
      setMethods(enabled);
      setSelectedId((prev) => {
        if (prev && enabled.some((m) => m.id === prev)) return prev;
        return enabled[0]?.id || '';
      });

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

  const selected = useMemo(
    () => methods.find((m) => m.id === selectedId) || methods[0] || null,
    [methods, selectedId]
  );

  const selectMethod = (m: PaymentMethod) => {
    setSelectedId(m.id);
    setFormError('');
    setReceipt(null);
    const minUsd = Math.ceil(m.minCents / 100);
    const maxUsd = Math.floor(m.maxCents / 100);
    const cur = Number(amountUsd);
    if (!Number.isFinite(cur) || cur < minUsd || cur > maxUsd) {
      setAmountUsd(String(Math.min(maxUsd || minUsd, Math.max(50, minUsd))));
    }
  };

  const selectedAccount = accounts.find((a) => a.id === sourceId);
  const availableCents =
    sourceType === 'WALLET'
      ? walletCents
      : (selectedAccount?.metrics?.freeMarginCents ?? selectedAccount?.balanceCents ?? 0);

  const sourceLabel =
    sourceType === 'ACCOUNT' && selectedAccount
      ? `Trading Account #${selectedAccount.number} (${selectedAccount.type})`
      : 'Funding Wallet (USD)';

  const isUpi = Boolean(selected && (selected.id === 'UPI' || selected.kind === 'UPI'));
  const isCrypto = Boolean(selected && selected.kind === 'CRYPTO');

  const usdInrRate = useMemo(() => {
    const r = Number(selected?.receiveDetails?.usdInrRate);
    return Number.isFinite(r) && r > 0 ? r : 84.5;
  }, [selected]);

  const parsedAmount = useMemo(() => {
    const n = Number(amountUsd);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [amountUsd]);

  const feeUsd = selected ? Number(((parsedAmount * selected.feePercent) / 100).toFixed(2)) : 0;
  const netUsd = Math.max(0, Number((parsedAmount - feeUsd).toFixed(2)));
  const inrEstimate = Number((netUsd * usdInrRate).toFixed(2));

  const minUsd = selected ? selected.minCents / 100 : 10;
  const maxUsd = selected ? selected.maxCents / 100 : 50000;

  const resolvedDestination = isUpi
    ? upiHolderName.trim()
      ? `${upiIdInput.trim()} (${upiHolderName.trim()})`
      : upiIdInput.trim()
    : genericDestination.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setFormError('');

    if (kycStatus !== 'APPROVED') {
      setFormError('Identity verification (KYC) must be approved before withdrawing.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Enter a valid positive USD amount.');
      return;
    }
    if (parsedAmount < minUsd || parsedAmount > maxUsd) {
      setFormError(`Withdrawal must be between ${formatUsd(minUsd)} and ${formatUsd(maxUsd)}.`);
      return;
    }
    if (Math.round(parsedAmount * 100) > availableCents) {
      setFormError(`Insufficient available balance (${formatUsdCents(availableCents)}).`);
      return;
    }
    if (sourceType === 'ACCOUNT' && !sourceId) {
      setFormError('Select a source Real trading account.');
      return;
    }
    if (isUpi) {
      const cleanUpi = upiIdInput.trim();
      if (!cleanUpi.includes('@') || cleanUpi.length < 5) {
        setFormError('Enter a valid destination UPI ID (e.g. name@okaxis or 9876543210@ybl).');
        return;
      }
      if (upiHolderName.trim().length < 2) {
        setFormError('Enter the bank account holder name registered on this UPI ID.');
        return;
      }
    } else if (resolvedDestination.length < 4) {
      setFormError('Enter a valid receiving wallet address, IBAN, or bank account detail.');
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
            destination: resolvedDestination,
          }),
        }
      );

      setReceipt({
        reference: res.transaction?.reference || 'WDR-SUBMITTED',
        methodName: TX_METHOD_LABEL[selected.id] || selected.name,
        isUpi,
        amountUsd: parsedAmount,
        feeUsd,
        netUsd,
        inrEstimate: isUpi ? inrEstimate : undefined,
        fxRate: isUpi ? usdInrRate : undefined,
        sourceLabel,
        destination: resolvedDestination,
      });

      setUpiIdInput('');
      setUpiHolderName('');
      setGenericDestination('');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('goltree:notify-now'));
      }
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Withdrawal submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyReference = async (ref: string) => {
    try {
      await navigator.clipboard.writeText(ref);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#947840]/12 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] text-[11px] font-semibold tracking-wide uppercase mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            Goltree Payout Desk
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
            Withdraw Funds
          </h1>
          <p className="text-sm text-[#5F5B52] dark:text-[#78746B] mt-1">
            Request fast payouts to your verified UPI ID, Crypto wallet, or Bank account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/pa/payments/history"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] text-[#171614] dark:text-[#F4F2EC] hover:border-[#947840] dark:hover:border-[#C8AC70] hover:text-[#947840] dark:hover:text-[#D8BE86] transition-colors"
          >
            Transaction History
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F3F1EC] dark:bg-[#1A1A20]/90 border border-[#E2DDD2] dark:border-[#32323D] text-[#5F5B52] dark:text-[#F4F2EC] hover:border-[#947840]/60 dark:hover:border-[#C8AC70]/60 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KYC Warning Banner */}
      {!loading && kycStatus !== 'APPROVED' && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-xl bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#171614] dark:text-white">
                Identity verification required for payouts
              </p>
              <p className="text-xs text-[#5F5B52] dark:text-[#A6A298] mt-0.5">
                Your KYC status is currently{' '}
                <span className="font-mono font-semibold">{kycStatus}</span>. Complete verification to unlock instant withdrawals.
              </p>
            </div>
          </div>
          <Link
            href="/pa/settings/verification"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#947840] dark:bg-[#C8AC70] hover:bg-[#806633] dark:hover:bg-[#D8BE86] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-semibold shrink-0 transition-colors"
          >
            Verify Identity
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-sm font-medium text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Wallet Strip */}
      <div className="relative overflow-hidden rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] shadow-[0_1px_2px_rgba(10,10,12,0.04)] p-4 sm:p-5">
        <div className="absolute inset-x-0 top-0 h-[3px] bg-[#947840] dark:bg-[#C8AC70]" />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-xl bg-[#947840]/10 dark:bg-[#C8AC70]/15 border border-[#947840]/20 dark:border-[#C8AC70]/20 flex items-center justify-center text-[#947840] dark:text-[#D8BE86]">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#7C776D] dark:text-[#78746B]">
                Funding Wallet Balance
              </p>
              <p className="text-2xl font-bold tracking-tight text-[#171614] dark:text-white font-mono tabular-nums">
                {formatUsdCents(walletCents)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${
                kycStatus === 'APPROVED'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25'
                  : kycStatus === 'REJECTED'
                    ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/25'
                    : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              KYC: {kycStatus}
            </span>
          </div>
        </div>
      </div>

      {/* Receipt View */}
      {receipt ? (
        <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] shadow-[0_8px_24px_rgba(10,10,12,0.06)] overflow-hidden">
          <div className="bg-[#947840]/10 dark:bg-[#C8AC70]/12 border-b border-[#E2DDD2] dark:border-[#C8AC70]/25 px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="h-11 w-11 rounded-2xl bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-[#171614] dark:text-white">
                    Withdrawal Request Submitted
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-300/70">
                    <Clock className="w-3 h-3" />
                    Pending Review
                  </span>
                </div>
                <p className="text-xs text-[#5F5B52] dark:text-[#A6A298] mt-1">
                  Funds have been reserved from your balance and queued for Goltree treasury dispatch.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyReference(receipt.reference)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#32323D] text-xs font-mono font-bold text-[#171614] dark:text-white hover:border-[#947840] dark:hover:border-[#C8AC70] shrink-0"
            >
              {receipt.reference}
              {copiedRef ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#7C776D]" />
              )}
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div className="divide-y divide-[#E2DDD2] dark:divide-[#24242C] text-sm">
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[#7C776D] dark:text-[#78746B]">Reference</span>
                <span className="font-mono font-bold text-[#171614] dark:text-white">
                  {receipt.reference}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[#7C776D] dark:text-[#78746B]">Payout Method</span>
                <span className="font-semibold text-[#171614] dark:text-white">
                  {receipt.methodName}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[#7C776D] dark:text-[#78746B]">Source</span>
                <span className="font-semibold text-[#171614] dark:text-white">
                  {receipt.sourceLabel}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[#7C776D] dark:text-[#78746B]">Withdrawal Amount</span>
                <span className="font-mono font-bold text-[#171614] dark:text-white tabular-nums">
                  {formatUsd(receipt.amountUsd)} USD
                </span>
              </div>
              {receipt.isUpi && receipt.inrEstimate !== undefined && (
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-[#7C776D] dark:text-[#78746B]">Estimated INR Payout</span>
                  <span className="font-mono font-bold text-[#947840] dark:text-[#D8BE86] tabular-nums">
                    ≈ {formatInr(receipt.inrEstimate)} INR
                  </span>
                </div>
              )}
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[#7C776D] dark:text-[#78746B]">Destination</span>
                <span className="font-mono font-semibold text-[#171614] dark:text-white break-all text-right">
                  {receipt.destination}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/pa/payments/history"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#947840] dark:bg-[#C8AC70] hover:bg-[#806633] dark:hover:bg-[#D8BE86] text-[#FCFBFA] dark:text-[#0B0B0E] text-sm font-semibold transition-colors"
              >
                Track in Payment History
                <ExternalLink className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-[#32323D] text-sm font-semibold text-[#171614] dark:text-white hover:border-[#947840] dark:hover:border-[#C8AC70] transition-colors"
              >
                <ArrowUpRight className="w-4 h-4" />
                New Withdrawal
              </button>
            </div>
          </div>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            <div className="h-40 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] animate-pulse" />
            <div className="h-64 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] animate-pulse" />
          </div>
          <div className="lg:col-span-4">
            <div className="h-72 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] animate-pulse" />
          </div>
        </div>
      ) : methods.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C]">
          <p className="text-sm text-[#5F5B52] dark:text-[#78746B]">
            No withdrawal rails are currently enabled.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN */}
          <div className="lg:col-span-8 space-y-5">
            {/* Payout Rail Selector */}
            <section className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] p-5 space-y-3.5 shadow-[0_1px_2px_rgba(10,10,12,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#171614] dark:text-white">
                  Select Payout Method
                </h2>
                <span className="text-xs text-[#7C776D] dark:text-[#78746B]">
                  {methods.length} rail{methods.length === 1 ? '' : 's'} enabled
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {methods.map((m) => {
                  const meta = getMethodMeta(m);
                  const active = selected?.id === m.id;
                  const methodIsUpi = m.id === 'UPI' || m.kind === 'UPI';
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => selectMethod(m)}
                      className={`relative text-left p-4 rounded-xl border transition-all cursor-pointer ${
                        active
                          ? 'border-[#947840] dark:border-[#C8AC70] bg-[#947840]/[0.04] dark:bg-[#C8AC70]/[0.08] ring-2 ring-[#947840]/15 dark:ring-[#C8AC70]/15'
                          : 'border-[#E2DDD2] dark:border-[#24242C] bg-[#F3F1EC]/55 dark:bg-[#0E0E12]/60 hover:border-[#947840]/50 dark:hover:border-[#C8AC70]/50'
                      }`}
                    >
                      {methodIsUpi && (
                        <span className="absolute -top-2.5 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-[10px] font-bold tracking-wide shadow-sm">
                          <Sparkles className="w-2.5 h-2.5" />
                          Fastest INR Payout
                        </span>
                      )}
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${meta.badgeBg}`}
                          >
                            {meta.icon}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#171614] dark:text-white truncate">
                              {meta.shortName}
                            </p>
                            <p className="text-[11px] text-[#7C776D] dark:text-[#78746B] truncate mt-0.5">
                              {meta.subLabel}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            m.feePercent === 0
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400 border border-emerald-200/70'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 border border-amber-200/70'
                          }`}
                        >
                          {m.feePercent === 0 ? '0% Fee' : `${m.feePercent}% Fee`}
                        </span>
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-[#E2DDD2]/80 dark:border-[#24242C]/90 flex items-center justify-between text-[11px] text-[#7C776D] dark:text-[#78746B]">
                        <span>{m.processingTime}</span>
                        <span className="font-mono tabular-nums">
                          {formatUsdCents(m.minCents)}–{formatUsdCents(m.maxCents)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {selected && (
              <>
                {/* Source & Amount */}
                <section className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] p-5 sm:p-6 space-y-5 shadow-[0_1px_2px_rgba(10,10,12,0.04)]">
                  <div className="flex items-center gap-2.5">
                    <span className="h-6 w-6 rounded-full bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold inline-flex items-center justify-center shrink-0">
                      1
                    </span>
                    <h2 className="text-base font-bold text-[#171614] dark:text-white">
                      Source Balance &amp; Amount
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSourceType('WALLET')}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                        sourceType === 'WALLET'
                          ? 'border-[#947840] dark:border-[#C8AC70] bg-[#947840]/[0.05] dark:bg-[#C8AC70]/10 ring-2 ring-[#947840]/15 dark:ring-[#C8AC70]/15'
                          : 'border-[#E2DDD2] dark:border-[#24242C] bg-[#F3F1EC]/60 dark:bg-[#0E0E12]/60 hover:border-[#947840]/50 dark:hover:border-[#C8AC70]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#171614] dark:text-white">
                          Funding Wallet
                        </span>
                        <Wallet className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                      </div>
                      <p className="text-xs text-[#7C776D] dark:text-[#78746B] font-mono tabular-nums mt-1">
                        Available: {formatUsdCents(walletCents)}
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={accounts.length === 0}
                      onClick={() => setSourceType('ACCOUNT')}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        sourceType === 'ACCOUNT'
                          ? 'border-[#947840] dark:border-[#C8AC70] bg-[#947840]/[0.05] dark:bg-[#C8AC70]/10 ring-2 ring-[#947840]/15 dark:ring-[#C8AC70]/15'
                          : 'border-[#E2DDD2] dark:border-[#24242C] bg-[#F3F1EC]/60 dark:bg-[#0E0E12]/60 hover:border-[#947840]/50 dark:hover:border-[#C8AC70]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#171614] dark:text-white">
                          Real Trading Account
                        </span>
                        <Building2 className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                      </div>
                      <p className="text-xs text-[#7C776D] dark:text-[#78746B] mt-1">
                        {accounts.length > 0
                          ? `${accounts.length} active Real account${accounts.length === 1 ? '' : 's'}`
                          : 'No active Real accounts'}
                      </p>
                    </button>
                  </div>

                  {sourceType === 'ACCOUNT' && accounts.length > 0 && (
                    <select
                      value={sourceId}
                      onChange={(e) => setSourceId(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#32323D] text-sm font-medium text-[#171614] dark:text-[#F4F2EC] focus:outline-none focus:border-[#947840] dark:focus:border-[#C8AC70] focus:ring-2 focus:ring-[#947840]/20 dark:focus:ring-[#C8AC70]/20"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          #{acc.number} · {acc.type} — Free Margin:{' '}
                          {formatUsdCents(acc.metrics?.freeMarginCents ?? acc.balanceCents)}
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label
                        htmlFor="withdraw-amount-usd"
                        className="font-semibold text-[#5F5B52] dark:text-[#A6A298]"
                      >
                        Withdrawal Amount (USD)
                      </label>
                      <button
                        type="button"
                        onClick={() => setAmountUsd((availableCents / 100).toFixed(2))}
                        className="text-[#947840] dark:text-[#D8BE86] font-semibold font-mono tabular-nums hover:underline cursor-pointer"
                      >
                        Max Available: {formatUsdCents(availableCents)}
                      </button>
                    </div>

                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base font-bold font-mono text-[#7C776D]">
                        $
                      </span>
                      <input
                        id="withdraw-amount-usd"
                        type="number"
                        step="0.01"
                        min={minUsd}
                        max={maxUsd}
                        value={amountUsd}
                        onChange={(e) => setAmountUsd(e.target.value)}
                        className="w-full h-12 pl-9 pr-16 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#32323D] text-lg font-bold font-mono tabular-nums text-[#171614] dark:text-white focus:outline-none focus:border-[#947840] dark:focus:border-[#C8AC70] focus:ring-2 focus:ring-[#947840]/20 dark:focus:ring-[#C8AC70]/20"
                        required
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#7C776D]">
                        USD
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {WITHDRAW_CHIPS.filter((amt) => amt >= minUsd && amt <= maxUsd).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setAmountUsd(String(preset))}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold font-mono tabular-nums transition-all cursor-pointer border ${
                            parsedAmount === preset
                              ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] border-[#947840] dark:border-[#C8AC70]'
                              : 'bg-[#F3F1EC] dark:bg-[#0E0E12] text-[#171614] dark:text-[#F4F2EC] border-[#E2DDD2] dark:border-[#32323D] hover:border-[#947840] dark:hover:border-[#C8AC70]'
                          }`}
                        >
                          ${preset}
                        </button>
                      ))}
                    </div>

                    {isUpi && (
                      <div className="p-3.5 rounded-xl bg-[#947840]/[0.06] dark:bg-[#C8AC70]/10 border border-[#947840]/20 dark:border-[#C8AC70]/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div className="text-xs text-[#5F5B52] dark:text-[#A6A298]">
                          <span className="font-semibold text-[#171614] dark:text-white">
                            Live INR Payout Estimate:
                          </span>{' '}
                          <span className="font-mono tabular-nums">{formatUsd(netUsd)} USD</span> ×{' '}
                          <span className="font-mono tabular-nums">₹{usdInrRate.toFixed(2)}</span>
                        </div>
                        <span className="text-base font-bold font-mono tabular-nums text-[#947840] dark:text-[#D8BE86]">
                          ≈ {formatInr(inrEstimate)} INR
                        </span>
                      </div>
                    )}
                  </div>
                </section>

                {/* Destination Details */}
                <section className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(10,10,12,0.04)]">
                  <div className="flex items-center gap-2.5">
                    <span className="h-6 w-6 rounded-full bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold inline-flex items-center justify-center shrink-0">
                      2
                    </span>
                    <h2 className="text-base font-bold text-[#171614] dark:text-white">
                      {isUpi
                        ? 'Destination UPI Details'
                        : isCrypto
                          ? 'Receiving Wallet Address'
                          : 'Destination Bank Account'}
                    </h2>
                  </div>

                  {isUpi ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="withdraw-upi-id"
                          className="block text-xs font-semibold text-[#5F5B52] dark:text-[#A6A298]"
                        >
                          Destination UPI ID *
                        </label>
                        <input
                          id="withdraw-upi-id"
                          type="text"
                          value={upiIdInput}
                          onChange={(e) => setUpiIdInput(e.target.value)}
                          placeholder="e.g. yourname@okaxis"
                          maxLength={100}
                          className="w-full h-11 px-3.5 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#32323D] text-sm font-mono text-[#171614] dark:text-white focus:outline-none focus:border-[#947840] dark:focus:border-[#C8AC70] focus:ring-2 focus:ring-[#947840]/20 dark:focus:ring-[#C8AC70]/20"
                          required
                        />
                        <p className="text-[11px] text-[#7C776D] dark:text-[#78746B]">
                          GPay, PhonePe, Paytm, or bank VPA in your own name.
                        </p>
                      </div>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="withdraw-upi-holder"
                          className="block text-xs font-semibold text-[#5F5B52] dark:text-[#A6A298]"
                        >
                          Account Holder Name *
                        </label>
                        <input
                          id="withdraw-upi-holder"
                          type="text"
                          value={upiHolderName}
                          onChange={(e) => setUpiHolderName(e.target.value)}
                          placeholder="Full name as per KYC & bank"
                          maxLength={80}
                          className="w-full h-11 px-3.5 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#32323D] text-sm text-[#171614] dark:text-white focus:outline-none focus:border-[#947840] dark:focus:border-[#C8AC70] focus:ring-2 focus:ring-[#947840]/20 dark:focus:ring-[#C8AC70]/20"
                          required
                        />
                        <p className="text-[11px] text-[#7C776D] dark:text-[#78746B]">
                          Must match your verified Goltree profile name.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="withdraw-dest-generic"
                        className="block text-xs font-semibold text-[#5F5B52] dark:text-[#A6A298]"
                      >
                        {isCrypto
                          ? `${selected.receiveDetails?.network || selected.name} Wallet Address *`
                          : 'IBAN / Account Number, Bank Name & SWIFT/IFSC *'}
                      </label>
                      <input
                        id="withdraw-dest-generic"
                        type="text"
                        value={genericDestination}
                        onChange={(e) => setGenericDestination(e.target.value)}
                        placeholder={
                          isCrypto
                            ? 'Enter exact receiving wallet address'
                            : 'e.g. Account Holder · IBAN / Acc# · SWIFT/IFSC'
                        }
                        maxLength={200}
                        className="w-full h-11 px-3.5 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#32323D] text-sm font-mono text-[#171614] dark:text-white focus:outline-none focus:border-[#947840] dark:focus:border-[#C8AC70] focus:ring-2 focus:ring-[#947840]/20 dark:focus:ring-[#C8AC70]/20"
                        required
                      />
                    </div>
                  )}
                </section>
              </>
            )}
          </div>

          {/* RIGHT COLUMN: Sticky Withdrawal Summary */}
          <aside className="lg:col-span-4 lg:sticky lg:top-6">
            <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] shadow-[0_8px_24px_rgba(10,10,12,0.06)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2DDD2] dark:border-[#24242C]">
                <h2 className="text-base font-bold text-[#171614] dark:text-white">
                  Payout Summary
                </h2>
                {selected && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#947840]/12 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] text-[11px] font-bold">
                    {getMethodMeta(selected).shortName}
                  </span>
                )}
              </div>

              <dl className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#7C776D] dark:text-[#78746B]">Source</dt>
                  <dd className="font-semibold text-[#171614] dark:text-white text-right">
                    {sourceLabel}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#7C776D] dark:text-[#78746B]">Requested Amount</dt>
                  <dd className="font-mono font-semibold text-[#171614] dark:text-white tabular-nums">
                    {formatUsd(parsedAmount)} USD
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#7C776D] dark:text-[#78746B]">Processing Fee</dt>
                  <dd className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {feeUsd === 0 ? '$0.00 (Free)' : formatUsd(feeUsd)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#7C776D] dark:text-[#78746B]">Processing Time</dt>
                  <dd className="font-semibold text-[#5F5B52] dark:text-[#A6A298]">
                    {selected?.processingTime || '—'}
                  </dd>
                </div>
              </dl>

              <div className="pt-3.5 border-t border-[#E2DDD2] dark:border-[#24242C] space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#7C776D] dark:text-[#78746B]">
                    You Receive
                  </span>
                  <span className="text-2xl font-bold font-mono tabular-nums text-[#947840] dark:text-[#D8BE86]">
                    {formatUsd(netUsd)}
                  </span>
                </div>
                {isUpi && (
                  <p className="text-right text-xs font-mono font-semibold text-[#7C776D] dark:text-[#78746B] tabular-nums">
                    ≈ {formatInr(inrEstimate)} INR
                  </p>
                )}
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || kycStatus !== 'APPROVED' || !selected}
                className="w-full py-3.5 px-4 rounded-xl bg-[#947840] dark:bg-[#C8AC70] hover:bg-[#806633] dark:hover:bg-[#D8BE86] active:scale-[0.99] text-[#FCFBFA] dark:text-[#0B0B0E] text-sm font-semibold shadow-sm transition-all disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
              >
                {submitting
                  ? 'Submitting Payout Request...'
                  : isUpi
                    ? 'Request UPI Payout'
                    : 'Request Withdrawal'}
              </button>

              <p className="text-[11px] text-center text-[#7C776D] dark:text-[#78746B] leading-relaxed">
                If a withdrawal is rejected for any compliance reason, 100% of the reserved amount is refunded immediately to your balance.
              </p>
            </div>
          </aside>
        </form>
      )}
    </div>
  );
}
