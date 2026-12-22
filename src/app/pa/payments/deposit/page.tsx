'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  Bitcoin,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  CreditCard,
  ExternalLink,
  Image as ImageIcon,
  Landmark,
  Lock,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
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
  sortOrder?: number;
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

interface DepositReceipt {
  reference: string;
  methodName: string;
  isUpi: boolean;
  amountUsd: number;
  feeUsd: number;
  netUsd: number;
  inrAmount?: number;
  fxRate?: number;
  externalRef: string;
  destinationLabel: string;
  screenshotDataUrl?: string | null;
}

const AMOUNT_CHIPS = [25, 50, 100, 250, 500, 1000, 5000];

const METHOD_PRIORITY: Record<string, number> = {
  UPI: 0,
  CRYPTO_USDT_TRC20: 1,
  CRYPTO_USDT_ERC20: 2,
  CRYPTO_BTC: 3,
  BANK_WIRE: 4,
  BANK_TRANSFER: 5,
  STRIPE_CARD: 6,
};

function sortDepositMethods(list: PaymentMethod[]): PaymentMethod[] {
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

function formatInr(amount: number): string {
  return (
    '₹' +
    amount.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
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

function getMethodMeta(method: PaymentMethod) {
  if (method.id === 'UPI' || method.kind === 'UPI') {
    return {
      shortName: 'UPI Instant',
      subLabel: 'GPay · PhonePe · Paytm · BHIM',
      icon: <Smartphone className="w-5 h-5" />,
      badgeBg: 'bg-[#947840]/12 text-[#947840] dark:bg-[#C8AC70]/15 dark:text-[#D8BE86]',
    };
  }
  if (method.id === 'CRYPTO_USDT_TRC20') {
    return {
      shortName: 'USDT (TRC20)',
      subLabel: 'TRON Network · Low Gas',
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
      subLabel: method.receiveDetails?.network || 'Blockchain Transfer',
      icon: <Bitcoin className="w-5 h-5" />,
      badgeBg: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    };
  }
  if (method.id === 'STRIPE_CARD' || method.kind === 'CARD') {
    return {
      shortName: 'Bank Card',
      subLabel: 'Visa · Mastercard · Stripe',
      icon: <CreditCard className="w-5 h-5" />,
      badgeBg: 'bg-[#7C689E]/12 text-[#7C689E] dark:bg-[#B8A5D8]/15 dark:text-[#B8A5D8]',
    };
  }
  return {
    shortName: 'Bank Wire',
    subLabel: 'SWIFT / SEPA / Domestic Wire',
    icon: <Landmark className="w-5 h-5" />,
    badgeBg: 'bg-[#EFECE4] text-[#5F5B52] dark:bg-[#1A1A20] dark:text-[#A6A298]',
  };
}

/** Compress & resize uploaded payment screenshot to max 900px and < 250KB data URL. */
async function compressScreenshotToDataUrl(file: File): Promise<{
  dataUrl: string;
  sizeKb: number;
}> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Please upload a PNG, JPG, or WebP screenshot.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Image is larger than 12 MB. Please select a smaller screenshot.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode image. Try another PNG or JPG file.'));
    el.src = rawDataUrl;
  });

  const maxSide = 900;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxSide || height > maxSide) {
    if (width >= height) {
      height = Math.round((height * maxSide) / width);
      width = maxSide;
    } else {
      width = Math.round((width * maxSide) / height);
      height = maxSide;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image compression is unavailable in this browser.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  // Prefer WebP if browser supports it, otherwise JPEG; keep under 250KB
  let mime: 'image/webp' | 'image/jpeg' = 'image/webp';
  let output = canvas.toDataURL(mime, 0.82);
  if (!output.startsWith('data:image/webp;base64,')) {
    mime = 'image/jpeg';
    output = canvas.toDataURL(mime, 0.82);
  }

  let quality = 0.72;
  while (output.length * 0.75 > 245 * 1024 && quality >= 0.35) {
    output = canvas.toDataURL(mime, quality);
    quality -= 0.12;
  }

  const approxBytes = Math.round((output.length - output.indexOf(',') - 1) * 0.75);
  return {
    dataUrl: output,
    sizeKb: Math.max(1, Math.round(approxBytes / 1024)),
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

  const [selectedId, setSelectedId] = useState<string>('');
  const [targetType, setTargetType] = useState<'WALLET' | 'ACCOUNT'>('WALLET');
  const [targetId, setTargetId] = useState('');
  const [amountUsd, setAmountUsd] = useState('100');
  const [externalRef, setExternalRef] = useState('');
  const [notes, setNotes] = useState('');
  const [consent, setConsent] = useState(false);

  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(null);
  const [screenshotName, setScreenshotName] = useState<string>('');
  const [screenshotKb, setScreenshotKb] = useState<number>(0);
  const [compressing, setCompressing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [receipt, setReceipt] = useState<DepositReceipt | null>(null);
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
      const enabled = sortDepositMethods((mRes.methods || []).filter((m) => m.depositEnabled));
      setMethods(enabled);
      setStripeConfigured(Boolean(mRes.stripeConfigured));

      setSelectedId((prev) => {
        if (prev && enabled.some((m) => m.id === prev)) return prev;
        return enabled[0]?.id || '';
      });

      const realAccs = (aRes.accounts || []).filter(
        (a) => a.mode === 'REAL' && a.status === 'ACTIVE'
      );
      setAccounts(realAccs);
      setTargetId((prev) => prev || realAccs[0]?.id || '');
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

  const selected = useMemo(
    () => methods.find((m) => m.id === selectedId) || methods[0] || null,
    [methods, selectedId]
  );

  const selectMethod = (m: PaymentMethod) => {
    setSelectedId(m.id);
    setFormError('');
    setReceipt(null);
    setExternalRef('');
    setNotes('');
    const currentAmt = Number(amountUsd);
    const minUsd = Math.ceil(m.minCents / 100);
    const maxUsd = Math.floor(m.maxCents / 100);
    if (!Number.isFinite(currentAmt) || currentAmt < minUsd || currentAmt > maxUsd) {
      setAmountUsd(String(Math.max(100, minUsd)));
    }
  };

  const copyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    setCompressing(true);
    try {
      const { dataUrl, sizeKb } = await compressScreenshotToDataUrl(file);
      setScreenshotDataUrl(dataUrl);
      setScreenshotName(file.name);
      setScreenshotKb(sizeKb);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to process screenshot.');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } finally {
      setCompressing(false);
    }
  };

  const clearScreenshot = () => {
    setScreenshotDataUrl(null);
    setScreenshotName('');
    setScreenshotKb(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const parsedAmount = useMemo(() => {
    const n = Number(amountUsd);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [amountUsd]);

  const isUpi = Boolean(selected && (selected.id === 'UPI' || selected.kind === 'UPI'));
  const isCrypto = Boolean(selected && selected.kind === 'CRYPTO');
  const isBank = Boolean(selected && selected.kind === 'BANK');
  const isStripe = Boolean(selected && selected.id === 'STRIPE_CARD');

  const upiId = selected?.receiveDetails?.upiId || 'goltree@okaxis';
  const upiName =
    selected?.receiveDetails?.upiName ||
    selected?.receiveDetails?.payeeName ||
    'Goltree Capital Markets';
  const customQrUrl = (selected?.receiveDetails?.qrImageUrl || '').trim();
  const usdInrRate = useMemo(() => {
    const r = Number(selected?.receiveDetails?.usdInrRate);
    return Number.isFinite(r) && r > 0 ? r : 84.5;
  }, [selected]);

  const inrAmount = useMemo(
    () => Number((parsedAmount * usdInrRate).toFixed(2)),
    [parsedAmount, usdInrRate]
  );

  const upiUri = useMemo(() => {
    const amt = Math.max(0, inrAmount).toFixed(2);
    return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiName)}&am=${amt}&cu=INR&tn=GOLTREE-DEP`;
  }, [upiId, upiName, inrAmount]);

  const upiQrSrc = useMemo(() => {
    if (customQrUrl) return customQrUrl;
    return `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data=${encodeURIComponent(upiUri)}`;
  }, [customQrUrl, upiUri]);

  const cryptoAddress = (selected?.receiveDetails?.address || '').trim();
  const cryptoNetwork = (selected?.receiveDetails?.network || '').trim();
  const cryptoQrSrc = useMemo(() => {
    if (!cryptoAddress) return '';
    return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(cryptoAddress)}`;
  }, [cryptoAddress]);

  const feeUsd = selected ? Number(((parsedAmount * selected.feePercent) / 100).toFixed(2)) : 0;
  const netUsd = Math.max(0, Number((parsedAmount - feeUsd).toFixed(2)));

  const selectedAccount = accounts.find((a) => a.id === targetId);
  const destinationLabel =
    targetType === 'ACCOUNT' && selectedAccount
      ? `Trading Account #${selectedAccount.number} (${selectedAccount.type})`
      : 'Funding Wallet (USD)';

  const minUsd = selected ? selected.minCents / 100 : 10;
  const maxUsd = selected ? selected.maxCents / 100 : 50000;
  const amountInRange = parsedAmount >= minUsd && parsedAmount <= maxUsd;
  const cleanedRef = externalRef.replace(/\s+/g, '');

  const missingSteps = useMemo(() => {
    const out: string[] = [];
    if (!selected) return ['select a payment rail'];
    if (!amountInRange) {
      out.push(`enter an amount between ${formatUsd(minUsd)} and ${formatUsd(maxUsd)}`);
    }
    if (targetType === 'ACCOUNT' && !targetId) {
      out.push('choose a trading account');
    }
    if (isUpi) {
      if (cleanedRef.length < 6) out.push('enter your 12-digit UTR number');
    } else if (!isStripe) {
      if (!externalRef.trim()) out.push(isCrypto ? 'enter your TxHash (TXID)' : 'enter your wire reference');
    }
    if (!consent) out.push('confirm the declaration box');
    return out;
  }, [
    selected,
    amountInRange,
    minUsd,
    maxUsd,
    targetType,
    targetId,
    isUpi,
    isStripe,
    isCrypto,
    cleanedRef,
    externalRef,
    consent,
  ]);

  const canSubmit =
    !submitting &&
    !compressing &&
    Boolean(selected) &&
    missingSteps.length === 0 &&
    !(isStripe && !stripeConfigured);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setFormError('');

    if (!amountInRange) {
      setFormError(`Amount must be between ${formatUsd(minUsd)} and ${formatUsd(maxUsd)}.`);
      return;
    }
    if (targetType === 'ACCOUNT' && !targetId) {
      setFormError('Select a destination Real trading account.');
      return;
    }
    if (isUpi && cleanedRef.length < 6) {
      setFormError('Enter your 12-digit UPI Reference Number (UTR / RRN) from your UPI app.');
      return;
    }
    if (!isStripe && !isUpi && !externalRef.trim()) {
      setFormError(
        isCrypto
          ? 'Enter the blockchain transaction hash (TXID).'
          : 'Enter your bank wire transfer reference.'
      );
      return;
    }
    if (!consent) {
      setFormError('Please tick the confirmation box to proceed.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        methodId: selected.id,
        amountUsd: parsedAmount,
        targetType,
        targetId: targetType === 'ACCOUNT' ? targetId : undefined,
        notes: notes.trim() || undefined,
      };
      if (!isStripe) {
        payload.externalRef = isUpi ? cleanedRef : externalRef.trim();
        if (screenshotDataUrl) {
          payload.screenshotDataUrl = screenshotDataUrl;
        }
      }
      if (isUpi) {
        payload.inrAmount = inrAmount;
        payload.fxRate = usdInrRate;
      }

      const res = await apiFetch<{
        checkoutUrl?: string;
        transaction?: { reference: string };
      }>('/api/payments/deposit', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
        return;
      }

      setReceipt({
        reference: res.transaction?.reference || 'DEP-SUBMITTED',
        methodName: TX_METHOD_LABEL[selected.id] || selected.name,
        isUpi,
        amountUsd: parsedAmount,
        feeUsd,
        netUsd,
        inrAmount: isUpi ? inrAmount : undefined,
        fxRate: isUpi ? usdInrRate : undefined,
        externalRef: isUpi ? cleanedRef : externalRef.trim(),
        destinationLabel,
        screenshotDataUrl,
      });

      setExternalRef('');
      setNotes('');
      setConsent(false);
      clearScreenshot();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('goltree:notify-now'));
      }
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Deposit submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#947840]/12 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] text-[11px] font-semibold tracking-wide uppercase mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            Goltree Treasury Desk
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
            Deposit Funds
          </h1>
          <p className="text-sm text-[#5F5B52] dark:text-[#78746B] mt-1">
            Fund your Funding Wallet or directly credit a Real trading account with 0% brokerage fee.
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

      {/* Notices */}
      {cancelledNotice && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30">
          <div className="flex items-center gap-2.5 text-sm font-medium text-amber-900 dark:text-amber-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            Card checkout was cancelled. No funds were charged.
          </div>
          <button
            type="button"
            onClick={() => setCancelledNotice(false)}
            className="text-xs font-semibold text-amber-800 dark:text-amber-300 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-sm font-medium text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Wallet Custody Strip */}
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

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#5F5B52] dark:text-[#A6A298]">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 text-emerald-700 dark:text-emerald-400 font-semibold">
              <Lock className="w-3.5 h-3.5" />
              Segregated Client Custody
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F3F1EC] dark:bg-[#1A1A20]/90 border border-[#E2DDD2] dark:border-[#32323D] font-medium tabular-nums">
              {accounts.length} Active Real Account{accounts.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </div>

      {/* Receipt Confirmation View */}
      {receipt ? (
        <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] shadow-[0_8px_24px_rgba(10,10,12,0.06)] overflow-hidden">
          <div className="bg-emerald-50/90 dark:bg-emerald-500/10 border-b border-emerald-200/80 dark:border-emerald-500/25 px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="h-11 w-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-[#171614] dark:text-white">
                    Deposit Submitted for Verification
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-300/70 dark:border-amber-500/30">
                    <Clock className="w-3 h-3" />
                    Pending Verification
                  </span>
                </div>
                <p className="text-xs text-[#5F5B52] dark:text-[#A6A298] mt-1">
                  Our treasury desk is verifying your reference. Your balance updates automatically once approved, and an email receipt has been sent.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyText('receipt-ref', receipt.reference)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#32323D] text-xs font-mono font-bold text-[#171614] dark:text-white hover:border-[#947840] dark:hover:border-[#C8AC70] shrink-0"
            >
              {receipt.reference}
              {copiedKey === 'receipt-ref' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#7C776D]" />
              )}
            </button>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-8 divide-y divide-[#E2DDD2] dark:divide-[#24242C] text-sm">
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[#7C776D] dark:text-[#78746B]">Reference ID</span>
                <span className="font-mono font-bold text-[#171614] dark:text-white">
                  {receipt.reference}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[#7C776D] dark:text-[#78746B]">Payment Rail</span>
                <span className="font-semibold text-[#171614] dark:text-white">
                  {receipt.methodName}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[#7C776D] dark:text-[#78746B]">Destination</span>
                <span className="font-semibold text-[#171614] dark:text-white">
                  {receipt.destinationLabel}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[#7C776D] dark:text-[#78746B]">Deposit Amount (USD)</span>
                <span className="font-mono font-bold text-[#171614] dark:text-white tabular-nums">
                  {formatUsd(receipt.amountUsd)} USD
                </span>
              </div>
              {receipt.isUpi && receipt.inrAmount !== undefined && (
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-[#7C776D] dark:text-[#78746B]">
                    INR Paid {receipt.fxRate ? `(1 USD = ₹${receipt.fxRate.toFixed(2)})` : ''}
                  </span>
                  <span className="font-mono font-bold text-[#947840] dark:text-[#D8BE86] tabular-nums">
                    {formatInr(receipt.inrAmount)} INR
                  </span>
                </div>
              )}
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[#7C776D] dark:text-[#78746B]">
                  {receipt.isUpi ? 'UPI Reference (UTR)' : 'Transaction Reference'}
                </span>
                <span className="font-mono font-semibold text-[#171614] dark:text-white break-all text-right">
                  {receipt.externalRef}
                </span>
              </div>
            </div>

            <div className="md:col-span-4 space-y-4">
              {receipt.screenshotDataUrl && (
                <div className="p-3 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#24242C] space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7C776D] dark:text-[#78746B]">
                    Attached Proof
                  </p>
                  <img
                    src={receipt.screenshotDataUrl}
                    alt="Uploaded payment proof"
                    className="w-full max-h-44 object-contain rounded-lg bg-white border border-[#E2DDD2]"
                  />
                </div>
              )}
              <div className="flex flex-col gap-2.5">
                <Link
                  href="/pa/payments/history"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#947840] dark:bg-[#C8AC70] hover:bg-[#806633] dark:hover:bg-[#D8BE86] text-[#FCFBFA] dark:text-[#0B0B0E] text-sm font-semibold transition-colors"
                >
                  Track in Payment History
                  <ExternalLink className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setReceipt(null)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] hover:bg-[#EAE6DC] dark:hover:bg-[#22222A] text-[#171614] dark:text-[#F4F2EC] border border-[#E2DDD2] dark:border-[#32323D] text-sm font-semibold transition-colors"
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  Make Another Deposit
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            <div className="h-40 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] animate-pulse" />
            <div className="h-72 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] animate-pulse" />
          </div>
          <div className="lg:col-span-4">
            <div className="h-80 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] animate-pulse" />
          </div>
        </div>
      ) : methods.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C]">
          <p className="text-sm text-[#5F5B52] dark:text-[#78746B]">
            No deposit rails are currently enabled. Please contact Goltree Support.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Rail Picker + 3-Step Payment Flow */}
          <div className="lg:col-span-8 space-y-5">
            {/* Rail Selector */}
            <section className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] p-5 space-y-3.5 shadow-[0_1px_2px_rgba(10,10,12,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#171614] dark:text-[#F4F2EC]">
                  Select Payment Rail
                </h2>
                <span className="text-xs text-[#7C776D] dark:text-[#78746B]">
                  {methods.length} verified rail{methods.length === 1 ? '' : 's'} available
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {methods.map((m) => {
                  const meta = getMethodMeta(m);
                  const active = selected?.id === m.id;
                  const methodIsUpi = m.id === 'UPI' || m.kind === 'UPI';
                  const stripeDisabled = m.id === 'STRIPE_CARD' && !stripeConfigured;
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
                          Recommended · Instant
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
                            stripeDisabled
                              ? 'bg-[#E6E2D7] text-[#5F5B52] dark:bg-[#1A1A20] dark:text-[#78746B]'
                              : m.feePercent === 0
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-500/25'
                                : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 border border-amber-200/70'
                          }`}
                        >
                          {stripeDisabled
                            ? 'Not Configured'
                            : m.feePercent === 0
                              ? '0% Fee'
                              : `${m.feePercent}% Fee`}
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
                {/* STEP 1: Destination & Amount */}
                <section className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] p-5 sm:p-6 space-y-5 shadow-[0_1px_2px_rgba(10,10,12,0.04)]">
                  <div className="flex items-center gap-2.5">
                    <span className="h-6 w-6 rounded-full bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold inline-flex items-center justify-center shrink-0">
                      1
                    </span>
                    <h2 className="text-base font-bold text-[#171614] dark:text-white">
                      Destination &amp; Deposit Amount
                    </h2>
                  </div>

                  {/* Destination toggle */}
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-[#5F5B52] dark:text-[#A6A298]">
                      Credit Funds To
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setTargetType('WALLET')}
                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                          targetType === 'WALLET'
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
                          Balance: {formatUsdCents(walletCents)}
                        </p>
                      </button>

                      <button
                        type="button"
                        disabled={accounts.length === 0}
                        onClick={() => setTargetType('ACCOUNT')}
                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          targetType === 'ACCOUNT'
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

                    {targetType === 'ACCOUNT' && accounts.length > 0 && (
                      <select
                        value={targetId}
                        onChange={(e) => setTargetId(e.target.value)}
                        className="w-full mt-2 h-11 px-3.5 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#32323D] text-sm font-medium text-[#171614] dark:text-[#F4F2EC] focus:outline-none focus:border-[#947840] dark:focus:border-[#C8AC70] focus:ring-2 focus:ring-[#947840]/20 dark:focus:ring-[#C8AC70]/20"
                      >
                        {accounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            #{acc.number} · {acc.type}
                            {acc.nickname ? ` (${acc.nickname})` : ''} — {formatUsdCents(acc.balanceCents)}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Amount input + Quick chips */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="deposit-amount-usd"
                        className="text-xs font-semibold text-[#5F5B52] dark:text-[#A6A298]"
                      >
                        Deposit Amount (USD)
                      </label>
                      <span className="text-[11px] font-mono tabular-nums text-[#7C776D] dark:text-[#78746B]">
                        Limit: {formatUsd(minUsd)} – {formatUsd(maxUsd)}
                      </span>
                    </div>

                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base font-bold font-mono text-[#7C776D]">
                        $
                      </span>
                      <input
                        id="deposit-amount-usd"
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
                      {AMOUNT_CHIPS.filter((amt) => amt >= minUsd && amt <= maxUsd).map((preset) => {
                        const chipActive = parsedAmount === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setAmountUsd(String(preset))}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold font-mono tabular-nums transition-all cursor-pointer border ${
                              chipActive
                                ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] border-[#947840] dark:border-[#C8AC70] shadow-sm'
                                : 'bg-[#F3F1EC] dark:bg-[#0E0E12] text-[#171614] dark:text-[#F4F2EC] border-[#E2DDD2] dark:border-[#32323D] hover:border-[#947840] dark:hover:border-[#C8AC70]'
                            }`}
                          >
                            ${preset.toLocaleString('en-US')}
                          </button>
                        );
                      })}
                    </div>

                    {/* Live USD -> INR Conversion Box for UPI */}
                    {isUpi && (
                      <div className="mt-3 p-3.5 rounded-xl bg-[#947840]/[0.06] dark:bg-[#C8AC70]/10 border border-[#947840]/20 dark:border-[#C8AC70]/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div className="text-xs text-[#5F5B52] dark:text-[#A6A298]">
                          <span className="font-semibold text-[#171614] dark:text-white">
                            Exact UPI Payable:
                          </span>{' '}
                          <span className="font-mono tabular-nums">{formatUsd(parsedAmount)} USD</span>{' '}
                          × <span className="font-mono tabular-nums">₹{usdInrRate.toFixed(2)}</span>
                        </div>
                        <div className="text-base font-bold font-mono tabular-nums text-[#947840] dark:text-[#D8BE86]">
                          {formatInr(inrAmount)} INR
                        </div>
                      </div>
                    )}
                  </div>
                </section>

                {/* STEP 2: Payment Rail Instructions & QR Code */}
                <section className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(10,10,12,0.04)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="h-6 w-6 rounded-full bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold inline-flex items-center justify-center shrink-0">
                        2
                      </span>
                      <h2 className="text-base font-bold text-[#171614] dark:text-white">
                        {isUpi
                          ? 'Scan & Pay via UPI'
                          : isCrypto
                            ? `Send ${selected.name}`
                            : isBank
                              ? 'Institutional Bank Wire Instructions'
                              : 'Secure Card Checkout'}
                      </h2>
                    </div>
                    <span className="text-xs font-medium text-[#7C776D] dark:text-[#78746B]">
                      Processing: {selected.processingTime}
                    </span>
                  </div>

                  {/* UPI QR CARD */}
                  {isUpi && (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center p-4 sm:p-5 rounded-2xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#24242C]">
                      <div className="md:col-span-5 flex flex-col items-center">
                        <div className="p-3 bg-white rounded-2xl border border-[#E2DDD2] shadow-sm">
                          <img
                            src={upiQrSrc}
                            alt="UPI QR code for Goltree deposit"
                            width={208}
                            height={208}
                            className="w-48 h-48 sm:w-52 sm:h-52 object-contain rounded-lg"
                          />
                        </div>
                        <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#7C776D] dark:text-[#78746B]">
                          <QrCode className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" />
                          {customQrUrl ? 'Verified Desk QR' : 'Dynamic NPCI Amount QR'}
                        </div>
                        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                          {['GPay', 'PhonePe', 'Paytm', 'BHIM'].map((app) => (
                            <span
                              key={app}
                              className="px-2 py-0.5 rounded-md bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#32323D] text-[10px] font-semibold text-[#5F5B52] dark:text-[#A6A298]"
                            >
                              {app}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="md:col-span-7 space-y-3">
                        <p className="text-xs text-[#5F5B52] dark:text-[#A6A298] leading-relaxed">
                          Scan the QR code with any UPI app and transfer the exact INR amount shown below.
                        </p>

                        {/* Exact INR Box */}
                        <div className="p-3 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-medium text-[#7C776D] dark:text-[#78746B]">
                              Exact Amount to Pay
                            </p>
                            <p className="text-xl font-bold font-mono tabular-nums text-[#947840] dark:text-[#D8BE86]">
                              {formatInr(inrAmount)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText('upi-amt', inrAmount.toFixed(2))}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-[#32323D] text-xs font-semibold text-[#171614] dark:text-[#F4F2EC] hover:border-[#947840] dark:hover:border-[#C8AC70] cursor-pointer"
                          >
                            {copiedKey === 'upi-amt' ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-[#7C776D]" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>

                        {/* UPI ID Box */}
                        <div className="p-3 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-[#7C776D] dark:text-[#78746B]">
                                Verified UPI ID
                              </p>
                              <p className="text-sm font-bold font-mono text-[#171614] dark:text-white break-all">
                                {upiId}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => copyText('upi-id', upiId)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#947840]/12 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] text-xs font-semibold hover:bg-[#947840]/20 dark:hover:bg-[#C8AC70]/20 shrink-0 cursor-pointer"
                            >
                              {copiedKey === 'upi-id' ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  Copy UPI ID
                                </>
                              )}
                            </button>
                          </div>
                          <p className="text-[11px] text-[#7C776D] dark:text-[#78746B]">
                            Beneficiary:{' '}
                            <span className="font-semibold text-[#171614] dark:text-[#F4F2EC]">
                              {upiName}
                            </span>
                          </p>
                        </div>

                        {/* Mobile UPI Deep-Link */}
                        <a
                          href={upiUri}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#171614] dark:bg-[#1A1A20] hover:bg-[#2A2824] dark:hover:bg-[#22222A] border border-transparent dark:border-[#C8AC70]/35 text-[#F4F2EC] text-xs font-semibold transition-colors"
                        >
                          <Smartphone className="w-4 h-4" />
                          Open UPI App (GPay / PhonePe / Paytm)
                        </a>
                      </div>
                    </div>
                  )}

                  {/* CRYPTO QR & ADDRESS CARD */}
                  {isCrypto && (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center p-4 sm:p-5 rounded-2xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#24242C]">
                      {cryptoQrSrc && (
                        <div className="md:col-span-4 flex flex-col items-center">
                          <div className="p-3 bg-white rounded-2xl border border-[#E2DDD2] shadow-sm">
                            <img
                              src={cryptoQrSrc}
                              alt={`${selected.name} deposit address QR`}
                              width={184}
                              height={184}
                              className="w-44 h-44 object-contain rounded-lg"
                            />
                          </div>
                          <span className="mt-2 text-[11px] font-semibold text-[#7C776D] dark:text-[#78746B]">
                            Scan Wallet QR
                          </span>
                        </div>
                      )}
                      <div className={`${cryptoQrSrc ? 'md:col-span-8' : 'md:col-span-12'} space-y-3`}>
                        {cryptoNetwork && (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Network: {cryptoNetwork} — Send ONLY on this network
                          </div>
                        )}
                        <div className="p-3.5 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] space-y-2">
                          <p className="text-[11px] font-medium text-[#7C776D] dark:text-[#78746B]">
                            Deposit Wallet Address
                          </p>
                          <p className="text-xs sm:text-sm font-mono font-bold text-[#171614] dark:text-white break-all">
                            {cryptoAddress || 'Address configured by admin'}
                          </p>
                          {cryptoAddress && (
                            <button
                              type="button"
                              onClick={() => copyText('crypto-addr', cryptoAddress)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#947840]/12 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] text-xs font-semibold hover:bg-[#947840]/20 dark:hover:bg-[#C8AC70]/20 cursor-pointer"
                            >
                              {copiedKey === 'crypto-addr' ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  Address Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  Copy Wallet Address
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* BANK WIRE DETAILS */}
                  {isBank && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#24242C] divide-y divide-[#E2DDD2] dark:divide-[#24242C]">
                      {Object.entries(selected.receiveDetails || {})
                        .filter(([k, val]) => k !== 'qrImageUrl' && String(val).trim() !== '')
                        .map(([key, val]) => {
                          const label = key
                            .replace(/([A-Z])/g, ' $1')
                            .replace(/_/g, ' ')
                            .trim();
                          return (
                            <div
                              key={key}
                              className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                            >
                              <span className="text-[#7C776D] dark:text-[#78746B] capitalize font-medium">
                                {label}
                              </span>
                              <div className="flex items-center justify-between sm:justify-end gap-2">
                                <span className="font-mono font-semibold text-[#171614] dark:text-white break-all">
                                  {String(val)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => copyText(`bank-${key}`, String(val))}
                                  className="p-1.5 rounded-lg bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#32323D] text-[#7C776D] hover:text-[#947840] dark:hover:text-[#D8BE86] hover:border-[#947840] dark:hover:border-[#C8AC70] shrink-0 cursor-pointer"
                                  title={`Copy ${label}`}
                                >
                                  {copiedKey === `bank-${key}` ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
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

                  {/* STRIPE CARD INFO */}
                  {isStripe && (
                    <div
                      className={`p-4 rounded-xl border text-xs leading-relaxed ${
                        stripeConfigured
                          ? 'bg-[#F3F1EC] dark:bg-[#0E0E12] border-[#E2DDD2] dark:border-[#24242C] text-[#5F5B52] dark:text-[#A6A298]'
                          : 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {stripeConfigured
                        ? 'You will be redirected to Stripe’s encrypted hosted checkout page to complete your Visa or Mastercard payment. Funds are credited automatically upon authorization.'
                        : 'Stripe card checkout is not enabled on this server. Please select UPI Instant, USDT (TRC20/ERC20), Bitcoin, or Bank Wire above.'}
                    </div>
                  )}

                  {selected.instructions && !isStripe && (
                    <p className="text-xs text-[#5F5B52] dark:text-[#78746B] bg-[#F3F1EC]/75 dark:bg-[#1A1A20]/60 border border-[#E2DDD2] dark:border-[#24242C] rounded-xl px-3.5 py-2.5 leading-relaxed">
                      {selected.instructions}
                    </p>
                  )}
                </section>

                {/* STEP 3: UTR / TxHash & Screenshot Proof */}
                {!isStripe && (
                  <section className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(10,10,12,0.04)]">
                    <div className="flex items-center gap-2.5">
                      <span className="h-6 w-6 rounded-full bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold inline-flex items-center justify-center shrink-0">
                        3
                      </span>
                      <h2 className="text-base font-bold text-[#171614] dark:text-white">
                        {isUpi
                          ? 'Submit UTR & Payment Proof'
                          : isCrypto
                            ? 'Submit Transaction Hash (TXID)'
                            : 'Submit Wire Reference & Receipt'}
                      </h2>
                    </div>

                    {/* Reference / UTR input */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="deposit-utr-input"
                          className="text-xs font-semibold text-[#5F5B52] dark:text-[#A6A298]"
                        >
                          {isUpi
                            ? 'UPI Reference Number (UTR / RRN) *'
                            : isCrypto
                              ? 'Blockchain Transaction Hash (TXID) *'
                              : 'Bank Wire / SWIFT Reference Number *'}
                        </label>
                        {isUpi && cleanedRef.length > 0 && (
                          <span
                            className={`text-[11px] font-mono tabular-nums font-semibold ${
                              cleanedRef.length >= 12
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-[#7C776D] dark:text-[#78746B]'
                            }`}
                          >
                            {cleanedRef.length} digits
                          </span>
                        )}
                      </div>
                      <input
                        id="deposit-utr-input"
                        type="text"
                        inputMode={isUpi ? 'numeric' : 'text'}
                        autoComplete="off"
                        value={externalRef}
                        onChange={(e) => setExternalRef(e.target.value)}
                        placeholder={
                          isUpi
                            ? 'e.g. 418712345678'
                            : isCrypto
                              ? 'e.g. 0x9f2a8c... or TRON tx hash'
                              : 'e.g. WIRE-2026-88412'
                        }
                        maxLength={isUpi ? 32 : 160}
                        className="w-full h-11 px-3.5 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#32323D] text-sm font-mono tabular-nums text-[#171614] dark:text-white focus:outline-none focus:border-[#947840] dark:focus:border-[#C8AC70] focus:ring-2 focus:ring-[#947840]/20 dark:focus:ring-[#C8AC70]/20"
                        required
                      />
                      <p className="text-[11px] text-[#7C776D] dark:text-[#78746B]">
                        {isUpi
                          ? 'Find the 12-digit UTR / RRN under payment details in GPay, PhonePe, Paytm, or your bank SMS.'
                          : isCrypto
                            ? 'Paste the full transaction hash from your wallet or block explorer.'
                            : 'Enter the wire transfer reference number provided by your bank.'}
                      </p>
                    </div>

                    {/* Screenshot Upload Dropzone */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#5F5B52] dark:text-[#A6A298]">
                        Payment Screenshot{' '}
                        <span className="font-normal text-[#7C776D]">(optional, speeds up verification)</span>
                      </label>

                      {!screenshotDataUrl ? (
                        <label className="flex flex-col sm:flex-row items-center justify-center gap-3 p-5 rounded-xl border-2 border-dashed border-[#E2DDD2] dark:border-[#32323D] bg-[#F3F1EC]/60 dark:bg-[#0E0E12]/60 hover:border-[#947840] dark:hover:border-[#C8AC70] hover:bg-[#947840]/[0.03] dark:hover:bg-[#C8AC70]/[0.03] transition-colors cursor-pointer">
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleFileChange}
                            className="sr-only"
                          />
                          <div className="h-10 w-10 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#32323D] flex items-center justify-center text-[#947840] dark:text-[#D8BE86]">
                            <Upload className="w-4 h-4" />
                          </div>
                          <div className="text-center sm:text-left">
                            <p className="text-xs font-semibold text-[#171614] dark:text-[#F4F2EC]">
                              {compressing
                                ? 'Optimizing screenshot...'
                                : 'Click to upload payment screenshot'}
                            </p>
                            <p className="text-[11px] text-[#7C776D] dark:text-[#78746B] mt-0.5">
                              PNG, JPG, or WebP · Automatically compressed under 250 KB
                            </p>
                          </div>
                        </label>
                      ) : (
                        <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#32323D]">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={screenshotDataUrl}
                              alt="Payment screenshot preview"
                              className="h-12 w-12 rounded-lg object-cover bg-white border border-[#E2DDD2] shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#171614] dark:text-white truncate flex items-center gap-1.5">
                                <ImageIcon className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86] shrink-0" />
                                {screenshotName || 'payment-proof.webp'}
                              </p>
                              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono tabular-nums mt-0.5">
                                Ready · {screenshotKb} KB
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={clearScreenshot}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Optional Note */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="deposit-notes"
                        className="block text-xs font-semibold text-[#5F5B52] dark:text-[#A6A298]"
                      >
                        Sender Note <span className="font-normal text-[#7C776D]">(optional)</span>
                      </label>
                      <input
                        id="deposit-notes"
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={
                          isUpi
                            ? 'Sender UPI app or account holder name'
                            : 'Optional desk note'
                        }
                        maxLength={240}
                        className="w-full h-11 px-3.5 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#32323D] text-sm text-[#171614] dark:text-white focus:outline-none focus:border-[#947840] dark:focus:border-[#C8AC70] focus:ring-2 focus:ring-[#947840]/20 dark:focus:ring-[#C8AC70]/20"
                      />
                    </div>
                  </section>
                )}
              </>
            )}
          </div>

          {/* RIGHT COLUMN: Sticky Deposit Summary */}
          <aside className="lg:col-span-4 lg:sticky lg:top-6">
            <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] shadow-[0_8px_24px_rgba(10,10,12,0.06)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2DDD2] dark:border-[#24242C]">
                <h2 className="text-base font-bold text-[#171614] dark:text-white">
                  Deposit Summary
                </h2>
                {selected && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#947840]/12 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] text-[11px] font-bold">
                    {getMethodMeta(selected).shortName}
                  </span>
                )}
              </div>

              <dl className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#7C776D] dark:text-[#78746B]">Destination</dt>
                  <dd className="font-semibold text-[#171614] dark:text-white text-right">
                    {destinationLabel}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#7C776D] dark:text-[#78746B]">Deposit Amount</dt>
                  <dd className="font-mono font-semibold text-[#171614] dark:text-white tabular-nums">
                    {formatUsd(parsedAmount)} USD
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#7C776D] dark:text-[#78746B]">Brokerage Fee</dt>
                  <dd className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {feeUsd === 0 ? '$0.00 (Free)' : `${formatUsd(feeUsd)} (${selected?.feePercent}%)`}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#7C776D] dark:text-[#78746B]">Net Credited</dt>
                  <dd className="font-mono font-bold text-[#171614] dark:text-white tabular-nums">
                    {formatUsd(netUsd)} USD
                  </dd>
                </div>
                {isUpi && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#7C776D] dark:text-[#78746B]">Desk FX Rate</dt>
                    <dd className="font-mono font-semibold text-[#5F5B52] dark:text-[#A6A298] tabular-nums">
                      1 USD = ₹{usdInrRate.toFixed(2)}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="pt-3.5 border-t border-[#E2DDD2] dark:border-[#24242C] flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#7C776D] dark:text-[#78746B]">
                  {isUpi ? 'Total Payable (INR)' : 'Total Payable'}
                </span>
                <span className="text-2xl font-bold font-mono tabular-nums text-[#947840] dark:text-[#D8BE86]">
                  {isUpi ? formatInr(inrAmount) : formatUsd(parsedAmount)}
                </span>
              </div>

              {/* Consent Checkbox */}
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#24242C] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#CFC8B8] text-[#947840] dark:text-[#D8BE86] focus:ring-[#947840] dark:focus:ring-[#C8AC70]"
                />
                <span className="text-[11px] leading-relaxed text-[#5F5B52] dark:text-[#A6A298]">
                  I confirm I sent these funds from a payment account in my own name and agree to Goltree&apos;s funding &amp; AML verification policy.
                </span>
              </label>

              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={!canSubmit}
                className="w-full py-3.5 px-4 rounded-xl bg-[#947840] dark:bg-[#C8AC70] hover:bg-[#806633] dark:hover:bg-[#D8BE86] active:scale-[0.99] text-[#FCFBFA] dark:text-[#0B0B0E] text-sm font-semibold shadow-sm transition-all disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
              >
                {submitting
                  ? 'Submitting to Treasury...'
                  : isStripe
                    ? 'Continue to Card Checkout'
                    : isUpi
                      ? 'I have paid — Submit UTR for Verification'
                      : isCrypto
                        ? 'Submit Crypto Deposit'
                        : 'Submit Wire Reference'}
              </button>

              {!canSubmit && !submitting && missingSteps.length > 0 && (
                <p className="text-[11px] text-center text-[#7C776D] dark:text-[#78746B]">
                  To continue: {missingSteps.join(', ')}.
                </p>
              )}

              <p className="text-[11px] text-center text-[#7C776D] dark:text-[#78746B] leading-relaxed pt-1">
                Every reference is verified by our treasury desk. You will receive an instant notification and email receipt once credited.
              </p>
            </div>
          </aside>
        </form>
      )}
    </div>
  );
}
