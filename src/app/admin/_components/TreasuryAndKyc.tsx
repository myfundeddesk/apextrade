'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Bitcoin,
  Building2,
  Check,
  Coins,
  CreditCard,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  Image as ImageIcon,
  Plus,
  QrCode,
  Save,
  Search,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import { TX_METHOD_LABEL } from '@/lib/types';
import type { AdminKycDoc, AdminPaymentMethod, AdminTx } from './types';
import {
  DangerReasonModal,
  exportCsv,
  type DangerModalConfig,
} from './FullControlModals';

type TxTabId =
  | 'TO_VERIFY'
  | 'DEPOSITS'
  | 'WITHDRAWALS'
  | 'APPROVED'
  | 'REJECTED'
  | 'ALL'
  | 'UPI_QR'
  | 'RAILS';

function parseRecord(raw?: string | Record<string, unknown> | null): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }
  return {};
}

function summarizeReceiveDetails(raw?: string | Record<string, unknown>): string | null {
  const obj = parseRecord(raw);
  const parts: string[] = [];
  if (obj.address) parts.push(`Addr: ${String(obj.address)}`);
  if (obj.network) parts.push(`Net: ${String(obj.network)}`);
  if (obj.upiId) parts.push(`UPI: ${String(obj.upiId)}`);
  if (obj.payeeName || obj.beneficiaryName) {
    parts.push(`Name: ${String(obj.payeeName || obj.beneficiaryName)}`);
  }
  if (obj.inrRate || obj.usdToInrRate) {
    parts.push(`₹${String(obj.inrRate || obj.usdToInrRate)}/USD`);
  }
  if (obj.bankName) parts.push(`Bank: ${String(obj.bankName)}`);
  if (obj.iban) parts.push(`IBAN: ${String(obj.iban)}`);
  if (obj.swift) parts.push(`SWIFT: ${String(obj.swift)}`);
  return parts.length > 0 ? parts.join(' · ') : null;
}

function extractProofInfo(tx: AdminTx): {
  utr: string | null;
  screenshotUrl: string | null;
  notes: string | null;
  inrAmount: number | null;
  destination: string | null;
} {
  const d = parseRecord(tx.details);
  const utrRaw =
    tx.externalRef ||
    (typeof d.utr === 'string' && d.utr) ||
    (typeof d.txHash === 'string' && d.txHash) ||
    (typeof d.reference === 'string' && d.reference) ||
    null;

  const screenshotRaw =
    (typeof d.screenshotDataUrl === 'string' && d.screenshotDataUrl) ||
    (typeof d.screenshotUrl === 'string' && d.screenshotUrl) ||
    (typeof d.proofUrl === 'string' && d.proofUrl) ||
    (typeof d.proofImage === 'string' && d.proofImage) ||
    null;

  const notesRaw =
    (typeof d.notes === 'string' && d.notes) ||
    (typeof d.note === 'string' && d.note) ||
    null;

  let inrAmount: number | null = null;
  if (typeof d.inrAmount === 'number' && Number.isFinite(d.inrAmount)) {
    inrAmount = d.inrAmount;
  } else if (typeof d.amountInr === 'number' && Number.isFinite(d.amountInr)) {
    inrAmount = d.amountInr;
  } else if (typeof d.inrRate === 'number' && Number.isFinite(d.inrRate)) {
    inrAmount = Math.round((tx.amountCents / 100) * d.inrRate);
  }

  let destination: string | null = null;
  if (d.accountNumber) {
    destination = `Account #${String(d.accountNumber)}`;
  } else if (typeof d.targetType === 'string') {
    destination = d.targetType === 'ACCOUNT' ? 'Trading Account' : 'Funding Wallet';
  } else if (typeof d.destination === 'string' && d.destination) {
    destination = d.destination;
  }

  return {
    utr: utrRaw ? String(utrRaw) : null,
    screenshotUrl: screenshotRaw ? String(screenshotRaw) : null,
    notes: notesRaw ? String(notesRaw) : null,
    inrAmount,
    destination,
  };
}

/**
 * Saves payment method details to POST /api/admin/payment-methods,
 * automatically falling back to POST /api/admin/full-control (UPDATE_PAYMENT_DETAILS)
 * if /api/admin/payment-methods is not mounted on the backend.
 */
async function savePaymentMethodLive(payload: {
  id: string;
  name?: string;
  depositEnabled?: boolean;
  withdrawEnabled?: boolean;
  minCents?: number;
  maxCents?: number;
  feePercent?: number;
  processingTime?: string;
  instructions?: string;
  receiveDetails?: Record<string, unknown>;
  reason?: string;
}): Promise<void> {
  const res = await fetch('/api/admin/payment-methods', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });

  if (res.ok) return;

  if (res.status === 404 || res.status === 405) {
    await apiFetch('/api/admin/full-control', {
      method: 'POST',
      body: JSON.stringify({
        action: 'UPDATE_PAYMENT_DETAILS',
        ...payload,
        reason: payload.reason || 'Admin payment & QR settings update',
      }),
    });
    return;
  }

  const errJson = await res.json().catch(() => ({}));
  throw new Error(
    (errJson as { error?: string; message?: string })?.error ||
      (errJson as { message?: string })?.message ||
      `Save failed (${res.status})`
  );
}

/* ============================================================================
 * SCREENSHOT PROOF LIGHTBOX MODAL
 * ============================================================================ */
function ProofLightboxModal({
  tx,
  onClose,
  onApprove,
  onReject,
  busy,
}: {
  tx: AdminTx | null;
  onClose: () => void;
  onApprove: (tx: AdminTx) => void;
  onReject: (tx: AdminTx) => void;
  busy: boolean;
}) {
  if (!tx) return null;
  const proof = extractProofInfo(tx);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Payment proof screenshot"
    >
      <div
        className="fixed inset-0 bg-[#050507]/80 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-2xl max-h-[92vh] overflow-hidden rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] shadow-2xl flex flex-col">
        <div className="px-5 py-3.5 border-b border-[#E2DDD2] dark:border-[#24242C] bg-[#F3F1EC] dark:bg-[#0E0E12] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#171614] dark:text-[#F4F2EC] truncate">
              Payment Proof · <span className="font-mono">{tx.reference}</span>
            </div>
            <div className="text-xs text-[#7C776D] dark:text-[#A6A298] truncate">
              {tx.user.firstName} {tx.user.lastName} ({tx.user.email}) ·{' '}
              <span className="font-mono font-semibold text-[#171614] dark:text-[#F4F2EC]">
                {formatUsdCents(tx.amountCents)}
              </span>
              {proof.inrAmount ? ` (₹${proof.inrAmount.toLocaleString('en-IN')})` : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close proof viewer"
            className="ac-icon-btn"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-[#24242C]">
              <div className="text-[11px] font-semibold text-[#7C776D]">Method</div>
              <div className="font-bold text-[#171614] dark:text-[#F4F2EC] mt-0.5">
                {TX_METHOD_LABEL[tx.method] || tx.method}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-[#24242C] sm:col-span-2">
              <div className="text-[11px] font-semibold text-[#7C776D]">UTR / TX Reference</div>
              <div className="font-mono font-bold text-[#947840] dark:text-[#D8BE86] mt-0.5 break-all">
                {proof.utr || '—'}
              </div>
            </div>
          </div>

          {proof.notes && (
            <div className="p-3 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-[#24242C] text-xs text-[#5F5B52] dark:text-[#A6A298]">
              <span className="font-semibold text-[#171614] dark:text-[#F4F2EC]">Client note:</span>{' '}
              {proof.notes}
            </div>
          )}

          {proof.screenshotUrl ? (
            <div className="rounded-xl border border-[#E2DDD2] dark:border-[#24242C] bg-[#F3F1EC] dark:bg-[#0E0E12] p-3 flex flex-col items-center">
              <img
                src={proof.screenshotUrl}
                alt={`Payment screenshot for ${tx.reference}`}
                className="max-h-[55vh] w-auto max-w-full rounded-lg object-contain shadow-sm"
              />
              <a
                href={proof.screenshotUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={`proof-${tx.reference}.png`}
                className="mt-3 text-xs font-semibold text-[#947840] dark:text-[#D8BE86] hover:underline inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Open / Download full image
              </a>
            </div>
          ) : (
            <div className="ac-empty">
              <b>No screenshot attached</b>
              Verify using the UTR / transaction hash above.
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[#E2DDD2] dark:border-[#24242C] bg-[#F3F1EC] dark:bg-[#0E0E12] flex items-center justify-between gap-2">
          <span className="text-xs text-[#7C776D]">
            Submitted {formatDateTime(tx.createdAt)}
          </span>
          <div className="flex items-center gap-2">
            {tx.status === 'PENDING' && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    onApprove(tx);
                    onClose();
                  }}
                  className="ac-btn primary sm"
                >
                  <Check className="w-3.5 h-3.5" /> Approve
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    onClose();
                    onReject(tx);
                  }}
                  className="ac-btn danger sm"
                >
                  <X className="w-3.5 h-3.5" /> Reject
                </button>
              </>
            )}
            <button type="button" onClick={onClose} className="ac-btn sm">
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * PAYMENT & UPI QR SETTINGS WORKSPACE
 * ============================================================================ */
export function PaymentSettingsWorkspace({
  paymentMethods,
  onRefresh,
  onFlash,
  embedded = false,
}: {
  paymentMethods: AdminPaymentMethod[];
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
  embedded?: boolean;
}) {
  const [liveMethods, setLiveMethods] = useState<AdminPaymentMethod[]>(paymentMethods);
  const [savingUpi, setSavingUpi] = useState(false);
  const [savingRail, setSavingRail] = useState(false);

  // Sync live payment methods from GET /api/admin/payment-methods if mounted, else keep overview prop
  useEffect(() => {
    setLiveMethods(paymentMethods);
  }, [paymentMethods]);

  const reloadPaymentMethods = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/payment-methods', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const json = (await res.json().catch(() => ({}))) as {
          methods?: AdminPaymentMethod[];
          paymentMethods?: AdminPaymentMethod[];
        };
        const arr = json.methods || json.paymentMethods;
        if (Array.isArray(arr) && arr.length > 0) {
          setLiveMethods(arr);
        }
      }
    } catch {
      // Fallback gracefully to paymentMethods prop
    }
  }, []);

  useEffect(() => {
    void reloadPaymentMethods();
  }, [reloadPaymentMethods]);

  // Locate UPI method
  const upiMethod = useMemo(
    () =>
      liveMethods.find((m) => m.id === 'UPI' || m.kind === 'UPI') || {
        id: 'UPI',
        name: 'UPI Instant Transfer',
        kind: 'UPI',
        depositEnabled: true,
        withdrawEnabled: true,
        minCents: 1000,
        maxCents: 200000,
        feePercent: 0,
        processingTime: 'Instant – 15 mins',
        instructions: 'Scan the QR code or pay to the UPI ID below and submit your 12-digit UTR reference.',
        receiveDetails: {
          upiId: 'goltree@okaxis',
          upiName: 'Goltree Capital Markets',
          payeeName: 'Goltree Capital Markets',
          usdInrRate: '84.50',
          usdToInrRate: '84.50',
        },
      },
    [liveMethods]
  );

  // UPI Form state
  const [upiId, setUpiId] = useState('goltree@okaxis');
  const [upiBeneficiary, setUpiBeneficiary] = useState('Goltree Capital Markets');
  const [upiRate, setUpiRate] = useState('84.50');
  const [upiQrImage, setUpiQrImage] = useState('');
  const [upiDepositEnabled, setUpiDepositEnabled] = useState(true);
  const [upiWithdrawEnabled, setUpiWithdrawEnabled] = useState(true);
  const [upiMinUsd, setUpiMinUsd] = useState('10');
  const [upiMaxUsd, setUpiMaxUsd] = useState('2000');
  const [upiFeePct, setUpiFeePct] = useState('0');
  const [upiEta, setUpiEta] = useState('Instant – 15 mins');
  const [upiInstructions, setUpiInstructions] = useState('');
  const [generatedQrDataUrl, setGeneratedQrDataUrl] = useState<string>('');

  useEffect(() => {
    const rd = parseRecord(upiMethod.receiveDetails);
    setUpiId(String(rd.upiId || rd.vpa || 'goltree@okaxis'));
    const rawBen = String(
      rd.upiName || rd.payeeName || rd.beneficiaryName || rd.accountName || 'Goltree Capital Markets'
    );
    setUpiBeneficiary(/apextrade/i.test(rawBen) ? 'Goltree Capital Markets' : rawBen);
    const rateVal = rd.usdInrRate ?? rd.usdToInrRate ?? rd.inrRate ?? rd.conversionRate ?? '84.50';
    setUpiRate(String(rateVal));
    setUpiQrImage(String(rd.qrImageUrl || rd.qrImage || rd.upiQrImage || ''));
    setUpiDepositEnabled(Boolean(upiMethod.depositEnabled));
    setUpiWithdrawEnabled(Boolean(upiMethod.withdrawEnabled));
    setUpiMinUsd(String(Math.round((upiMethod.minCents || 1000) / 100)));
    setUpiMaxUsd(String(Math.round((upiMethod.maxCents || 200000) / 100)));
    setUpiFeePct(String(upiMethod.feePercent ?? 0));
    setUpiEta(upiMethod.processingTime || 'Instant – 15 mins');
    setUpiInstructions(
      upiMethod.instructions ||
        'Scan the QR code or pay to the verified UPI ID and submit your 12-digit UTR number.'
    );
  }, [upiMethod]);

  // Generate live dynamic UPI QR preview for $100 whenever UPI ID / Name / Rate changes
  const previewInrAmount = useMemo(() => {
    const r = Number(upiRate);
    return Number.isFinite(r) && r > 0 ? Math.round(100 * r) : 8450;
  }, [upiRate]);

  useEffect(() => {
    let cancelled = false;
    const cleanVpa = upiId.trim() || 'goltree@okaxis';
    const cleanName = upiBeneficiary.trim() || 'Goltree Capital Markets';
    const upiUri = `upi://pay?pa=${encodeURIComponent(cleanVpa)}&pn=${encodeURIComponent(
      cleanName
    )}&am=${previewInrAmount}&cu=INR&tn=${encodeURIComponent('Goltree Deposit')}`;

    QRCode.toDataURL(upiUri, {
      width: 240,
      margin: 2,
      color: { dark: '#0A0A0C', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setGeneratedQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setGeneratedQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [upiId, upiBeneficiary, previewInrAmount]);

  const handleQrFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      onFlash('Please upload a PNG, JPG, or WebP QR image.', 'err');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onFlash('QR image must be under 2 MB.', 'err');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUpiQrImage(reader.result);
        onFlash('Custom QR image loaded — click "Save UPI Payment Details" to publish live.', 'ok');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upiId.trim()) {
      onFlash('UPI ID is required.', 'err');
      return;
    }
    setSavingUpi(true);
    try {
      const rateNum = Number(upiRate);
      const safeRate = Number.isFinite(rateNum) && rateNum > 0 ? rateNum : 84.5;
      const rateStr = String(safeRate);
      const cleanName = upiBeneficiary.trim() || 'Goltree Capital Markets';
      const receiveDetails: Record<string, string> = {
        upiId: upiId.trim(),
        upiName: cleanName,
        payeeName: cleanName,
        beneficiaryName: cleanName,
        usdInrRate: rateStr,
        usdToInrRate: rateStr,
        inrRate: rateStr,
        qrImageUrl: upiQrImage.trim(),
        qrImage: upiQrImage.trim(),
      };

      await savePaymentMethodLive({
        id: upiMethod.id,
        name: upiMethod.name || 'UPI Instant Transfer',
        depositEnabled: upiDepositEnabled,
        withdrawEnabled: upiWithdrawEnabled,
        minCents: Math.max(0, Math.round((Number(upiMinUsd) || 10) * 100)),
        maxCents: Math.max(100, Math.round((Number(upiMaxUsd) || 2000) * 100)),
        feePercent: Math.max(0, Math.min(50, Number(upiFeePct) || 0)),
        processingTime: upiEta.trim() || 'Instant – 15 mins',
        instructions: upiInstructions.trim(),
        receiveDetails,
        reason: 'Updated UPI ID, INR conversion rate, and QR code settings',
      });

      onFlash('UPI payment details & QR code saved live to checkout!', 'ok');
      await Promise.all([onRefresh(), reloadPaymentMethods()]);
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to save UPI settings.', 'err');
    } finally {
      setSavingUpi(false);
    }
  };

  // Non-UPI Rails (Crypto Wallets, Bank Wire, Stripe Card)
  const otherMethods = useMemo(
    () => liveMethods.filter((m) => m.id !== 'UPI' && m.kind !== 'UPI'),
    [liveMethods]
  );

  const [selectedRailId, setSelectedRailId] = useState<string>('');
  const activeRail = useMemo(() => {
    if (selectedRailId) {
      const found = otherMethods.find((m) => m.id === selectedRailId);
      if (found) return found;
    }
    return otherMethods[0] || null;
  }, [otherMethods, selectedRailId]);

  const [railDepOn, setRailDepOn] = useState(true);
  const [railWdrOn, setRailWdrOn] = useState(true);
  const [railMinUsd, setRailMinUsd] = useState('10');
  const [railMaxUsd, setRailMaxUsd] = useState('100000');
  const [railFeePct, setRailFeePct] = useState('0');
  const [railEta, setRailEta] = useState('');
  const [railInstructions, setRailInstructions] = useState('');
  // Structured fields for crypto / bank / card
  const [cryptoAddress, setCryptoAddress] = useState('');
  const [cryptoNetwork, setCryptoNetwork] = useState('');
  const [cryptoMemo, setCryptoMemo] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankIban, setBankIban] = useState('');
  const [bankSwift, setBankSwift] = useState('');
  const [bankRouting, setBankRouting] = useState('');
  const [cardProvider, setCardProvider] = useState('Stripe');

  useEffect(() => {
    if (!activeRail) return;
    const rd = parseRecord(activeRail.receiveDetails);
    setRailDepOn(Boolean(activeRail.depositEnabled));
    setRailWdrOn(Boolean(activeRail.withdrawEnabled));
    setRailMinUsd(String(Math.round((activeRail.minCents || 0) / 100)));
    setRailMaxUsd(String(Math.round((activeRail.maxCents || 100000) / 100)));
    setRailFeePct(String(activeRail.feePercent ?? 0));
    setRailEta(activeRail.processingTime || '');
    setRailInstructions(activeRail.instructions || '');
    setCryptoAddress(String(rd.address || ''));
    setCryptoNetwork(String(rd.network || ''));
    setCryptoMemo(String(rd.memo || rd.tag || ''));
    setBankName(String(rd.bankName || ''));
    setBankAccountName(String(rd.accountName || rd.beneficiaryName || ''));
    setBankIban(String(rd.iban || rd.accountNumber || ''));
    setBankSwift(String(rd.swift || rd.bic || ''));
    setBankRouting(String(rd.routing || rd.routingNumber || ''));
    setCardProvider(String(rd.provider || 'Stripe'));
  }, [activeRail]);

  const handleSaveOtherRail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRail) return;
    setSavingRail(true);
    try {
      let receiveDetails: Record<string, unknown> = {};
      if (activeRail.kind === 'CRYPTO') {
        receiveDetails = {
          network: cryptoNetwork.trim(),
          address: cryptoAddress.trim(),
          ...(cryptoMemo.trim() ? { memo: cryptoMemo.trim() } : {}),
        };
      } else if (activeRail.kind === 'BANK') {
        receiveDetails = {
          bankName: bankName.trim(),
          accountName: bankAccountName.trim(),
          iban: bankIban.trim(),
          swift: bankSwift.trim(),
          ...(bankRouting.trim() ? { routing: bankRouting.trim() } : {}),
        };
      } else {
        receiveDetails = { provider: cardProvider.trim() || 'Stripe' };
      }

      await savePaymentMethodLive({
        id: activeRail.id,
        name: activeRail.name,
        depositEnabled: railDepOn,
        withdrawEnabled: railWdrOn,
        minCents: Math.max(0, Math.round((Number(railMinUsd) || 0) * 100)),
        maxCents: Math.max(100, Math.round((Number(railMaxUsd) || 10000) * 100)),
        feePercent: Math.max(0, Math.min(50, Number(railFeePct) || 0)),
        processingTime: railEta.trim() || 'Instant',
        instructions: railInstructions.trim(),
        receiveDetails,
        reason: `Updated ${activeRail.name} receiving details and limits`,
      });

      onFlash(`Saved ${activeRail.name} live to PostgreSQL.`, 'ok');
      await Promise.all([onRefresh(), reloadPaymentMethods()]);
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to save payment method.', 'err');
    } finally {
      setSavingRail(false);
    }
  };

  const getShortRailLabel = (m: AdminPaymentMethod) => {
    if (m.id === 'CRYPTO_USDT_TRC20') return 'USDT (TRC20)';
    if (m.id === 'CRYPTO_USDT_ERC20') return 'USDT (ERC20)';
    if (m.id === 'CRYPTO_BTC') return 'Bitcoin (BTC)';
    if (m.id === 'BANK_TRANSFER' || m.kind === 'BANK') return 'Bank Wire';
    if (m.id === 'STRIPE_CARD' || m.kind === 'CARD') return 'Stripe Card';
    return m.name;
  };

  const getRailIcon = (m: AdminPaymentMethod) => {
    if (m.id === 'CRYPTO_BTC') return <Bitcoin className="w-3.5 h-3.5" />;
    if (m.kind === 'CRYPTO') return <Coins className="w-3.5 h-3.5" />;
    if (m.kind === 'BANK') return <Building2 className="w-3.5 h-3.5" />;
    return <CreditCard className="w-3.5 h-3.5" />;
  };

  const effectiveQrSrc = upiQrImage.trim() || generatedQrDataUrl;

  return (
    <div className="space-y-5">
      {!embedded && (
        <div className="ac-ph">
          <div>
            <h1>Payment &amp; UPI QR Settings</h1>
            <p>
              Configure live UPI ID, INR conversion rate, custom or auto-generated QR codes, crypto wallets, and bank wire rails shown at checkout on{' '}
              <span className="ac-num">dash.goltree.com/pa/payments/deposit</span>.
            </p>
          </div>
        </div>
      )}

      <div className="ac-grid ac-g2 items-start">
        {/* LEFT CARD: UPI PAYMENT & QR CODE DETAILS */}
        <form onSubmit={handleSaveUpi} className="ac-card">
          <div className="ac-card-h">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#947840] dark:text-[#C8AC70]" />
              <h2>UPI Payment &amp; QR Code Details</h2>
              <span className="sub">shown live at checkout</span>
            </div>
            <span className={`ac-badge ${upiDepositEnabled ? 'ok' : 'bad'}`}>
              {upiDepositEnabled ? 'Live on Deposit' : 'Disabled'}
            </span>
          </div>

          <div className="ac-card-b space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="ac-field !mb-0">
                <label htmlFor="gt-upi-id">UPI ID / VPA *</label>
                <input
                  id="gt-upi-id"
                  type="text"
                  required
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="goltree@okaxis"
                  className="ac-inp ac-num"
                />
              </div>
              <div className="ac-field !mb-0">
                <label htmlFor="gt-upi-name">Beneficiary / Account Name *</label>
                <input
                  id="gt-upi-name"
                  type="text"
                  required
                  value={upiBeneficiary}
                  onChange={(e) => setUpiBeneficiary(e.target.value)}
                  placeholder="Goltree Capital Markets"
                  className="ac-inp"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="ac-field !mb-0">
                <label htmlFor="gt-upi-rate">USD → INR Conversion Rate (₹)</label>
                <input
                  id="gt-upi-rate"
                  type="number"
                  step="0.01"
                  min="1"
                  value={upiRate}
                  onChange={(e) => setUpiRate(e.target.value)}
                  placeholder="84.50"
                  className="ac-inp ac-num"
                />
                <span className="hint">$100 deposit = ₹{previewInrAmount.toLocaleString('en-IN')}</span>
              </div>
              <div className="ac-field !mb-0">
                <label htmlFor="gt-upi-eta">Processing Time</label>
                <input
                  id="gt-upi-eta"
                  type="text"
                  value={upiEta}
                  onChange={(e) => setUpiEta(e.target.value)}
                  placeholder="Instant – 15 mins"
                  className="ac-inp"
                />
              </div>
            </div>

            {/* Custom QR Image URL + Upload + Live Preview */}
            <div className="rounded-xl p-4 bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-[#24242C] space-y-3.5">
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                {/* Live QR Preview Box */}
                <div className="shrink-0 flex flex-col items-center">
                  <div className="w-[152px] h-[152px] rounded-xl bg-white border border-[#E2DDD2] p-2.5 flex items-center justify-center shadow-xs">
                    {effectiveQrSrc ? (
                      <img
                        src={effectiveQrSrc}
                        alt="Live UPI QR Code Preview"
                        className="w-full h-full object-contain rounded"
                      />
                    ) : (
                      <QrCode className="w-12 h-12 text-[#A6A298]" />
                    )}
                  </div>
                  <span className="mt-1.5 text-[11px] font-semibold text-[#7C776D] dark:text-[#A6A298] text-center">
                    {upiQrImage.trim()
                      ? 'Custom QR (Active)'
                      : `Auto UPI QR · $100 (₹${previewInrAmount.toLocaleString('en-IN')})`}
                  </span>
                </div>

                {/* Upload & URL Controls */}
                <div className="flex-1 min-w-0 space-y-3 w-full">
                  <div className="ac-field !mb-0">
                    <label htmlFor="gt-upi-qr-url">Custom QR Image URL (optional)</label>
                    <input
                      id="gt-upi-qr-url"
                      type="text"
                      value={upiQrImage.startsWith('data:') ? '' : upiQrImage}
                      onChange={(e) => setUpiQrImage(e.target.value)}
                      placeholder="https://... or upload PNG/JPG/WebP below"
                      className="ac-inp text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="ac-btn sm cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Upload QR Image
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleQrFileUpload}
                        className="hidden"
                      />
                    </label>
                    {upiQrImage && (
                      <button
                        type="button"
                        onClick={() => setUpiQrImage('')}
                        className="ac-btn sm danger"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Clear Custom QR
                      </button>
                    )}
                  </div>
                  <p className="text-[11.5px] text-[#7C776D] dark:text-[#A6A298] leading-snug">
                    Leave blank to automatically generate a dynamic UPI QR code with the trader&apos;s exact INR amount. Upload a PNG/JPG/WebP to override with a static bank QR.
                  </p>
                </div>
              </div>
            </div>

            {/* Toggles */}
            <div className="grid grid-cols-2 gap-3">
              <label className="flex items-center justify-between p-3 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-[#24242C] cursor-pointer">
                <span className="text-xs font-semibold text-[#171614] dark:text-[#F4F2EC]">
                  Deposit Enabled
                </span>
                <span className="ac-switch">
                  <input
                    type="checkbox"
                    checked={upiDepositEnabled}
                    onChange={(e) => setUpiDepositEnabled(e.target.checked)}
                  />
                  <span />
                </span>
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-[#24242C] cursor-pointer">
                <span className="text-xs font-semibold text-[#171614] dark:text-[#F4F2EC]">
                  Withdrawal Enabled
                </span>
                <span className="ac-switch">
                  <input
                    type="checkbox"
                    checked={upiWithdrawEnabled}
                    onChange={(e) => setUpiWithdrawEnabled(e.target.checked)}
                  />
                  <span />
                </span>
              </label>
            </div>

            {/* Limits & Fee */}
            <div className="grid grid-cols-3 gap-3">
              <div className="ac-field !mb-0">
                <label>Min ($ USD)</label>
                <input
                  type="number"
                  min="0"
                  value={upiMinUsd}
                  onChange={(e) => setUpiMinUsd(e.target.value)}
                  className="ac-inp ac-num"
                />
              </div>
              <div className="ac-field !mb-0">
                <label>Max ($ USD)</label>
                <input
                  type="number"
                  min="1"
                  value={upiMaxUsd}
                  onChange={(e) => setUpiMaxUsd(e.target.value)}
                  className="ac-inp ac-num"
                />
              </div>
              <div className="ac-field !mb-0">
                <label>Fee (%)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="20"
                  value={upiFeePct}
                  onChange={(e) => setUpiFeePct(e.target.value)}
                  className="ac-inp ac-num"
                />
              </div>
            </div>

            <div className="ac-field !mb-0">
              <label htmlFor="gt-upi-inst">Checkout Instructions</label>
              <textarea
                id="gt-upi-inst"
                rows={2}
                value={upiInstructions}
                onChange={(e) => setUpiInstructions(e.target.value)}
                placeholder="Instructions shown to traders on the UPI deposit drawer…"
                className="ac-ta text-xs"
              />
            </div>

            <div className="pt-1 flex justify-end">
              <button type="submit" disabled={savingUpi} className="ac-btn primary">
                <Save className="w-4 h-4" />
                {savingUpi ? 'Saving UPI Settings…' : 'Save UPI Payment Details'}
              </button>
            </div>
          </div>
        </form>

        {/* RIGHT CARD: CRYPTO WALLETS, BANK WIRE & CARD DETAILS */}
        <div className="ac-card">
          <div className="ac-card-h">
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-[#947840] dark:text-[#C8AC70]" />
              <h2>Crypto Wallets &amp; Bank Wire Details</h2>
            </div>
            <span className="ac-xs ac-subtle">{otherMethods.length} rails</span>
          </div>

          <div className="ac-card-b space-y-4">
            {/* Rail Selector Tabs */}
            <div className="ac-seg w-full">
              {otherMethods.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedRailId(m.id)}
                  className={`inline-flex items-center gap-1.5 ${
                    activeRail?.id === m.id ? 'on' : ''
                  }`}
                >
                  {getRailIcon(m)}
                  <span>{getShortRailLabel(m)}</span>
                </button>
              ))}
            </div>

            {activeRail ? (
              <form onSubmit={handleSaveOtherRail} className="space-y-4">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2DDD2] dark:border-[#24242C]">
                  <div>
                    <div className="text-sm font-bold text-[#171614] dark:text-[#F4F2EC]">
                      {activeRail.name}
                    </div>
                    <div className="text-[11px] font-mono text-[#7C776D]">
                      {activeRail.id} · {activeRail.kind}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <span>Deposit</span>
                      <span className="ac-switch">
                        <input
                          type="checkbox"
                          checked={railDepOn}
                          onChange={(e) => setRailDepOn(e.target.checked)}
                        />
                        <span />
                      </span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <span>Withdraw</span>
                      <span className="ac-switch">
                        <input
                          type="checkbox"
                          checked={railWdrOn}
                          onChange={(e) => setRailWdrOn(e.target.checked)}
                        />
                        <span />
                      </span>
                    </label>
                  </div>
                </div>

                {/* Receiving Address / Bank Fields */}
                {activeRail.kind === 'CRYPTO' ? (
                  <div className="space-y-3">
                    <div className="ac-field !mb-0">
                      <label>Receiving Wallet Address *</label>
                      <input
                        type="text"
                        value={cryptoAddress}
                        onChange={(e) => setCryptoAddress(e.target.value)}
                        placeholder="TX... / 0x... / bc1..."
                        className="ac-inp ac-num"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="ac-field !mb-0">
                        <label>Network</label>
                        <input
                          type="text"
                          value={cryptoNetwork}
                          onChange={(e) => setCryptoNetwork(e.target.value)}
                          placeholder="TRON (TRC20) / ERC20 / SegWit"
                          className="ac-inp"
                        />
                      </div>
                      <div className="ac-field !mb-0">
                        <label>Memo / Tag (optional)</label>
                        <input
                          type="text"
                          value={cryptoMemo}
                          onChange={(e) => setCryptoMemo(e.target.value)}
                          placeholder="Optional"
                          className="ac-inp ac-num"
                        />
                      </div>
                    </div>
                  </div>
                ) : activeRail.kind === 'BANK' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="ac-field !mb-0">
                      <label>Bank Name</label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="ClearBank Institutional Custody"
                        className="ac-inp"
                      />
                    </div>
                    <div className="ac-field !mb-0">
                      <label>Beneficiary / Account Name</label>
                      <input
                        type="text"
                        value={bankAccountName}
                        onChange={(e) => setBankAccountName(e.target.value)}
                        placeholder="Goltree Capital Markets"
                        className="ac-inp"
                      />
                    </div>
                    <div className="ac-field !mb-0">
                      <label>IBAN / Account Number</label>
                      <input
                        type="text"
                        value={bankIban}
                        onChange={(e) => setBankIban(e.target.value)}
                        placeholder="GB29CLRB04084012345678"
                        className="ac-inp ac-num"
                      />
                    </div>
                    <div className="ac-field !mb-0">
                      <label>SWIFT / BIC</label>
                      <input
                        type="text"
                        value={bankSwift}
                        onChange={(e) => setBankSwift(e.target.value)}
                        placeholder="CLRBGB22"
                        className="ac-inp ac-num"
                      />
                    </div>
                    <div className="ac-field !mb-0 sm:col-span-2">
                      <label>Routing / Sort Code (optional)</label>
                      <input
                        type="text"
                        value={bankRouting}
                        onChange={(e) => setBankRouting(e.target.value)}
                        placeholder="Optional routing / ABA / IFSC code"
                        className="ac-inp ac-num"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="ac-field !mb-0">
                    <label>Card Gateway Provider</label>
                    <input
                      type="text"
                      value={cardProvider}
                      onChange={(e) => setCardProvider(e.target.value)}
                      placeholder="Stripe"
                      className="ac-inp"
                    />
                    <span className="hint">
                      Requires STRIPE_SECRET_KEY configured in server environment variables.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="ac-field !mb-0">
                    <label>Min ($)</label>
                    <input
                      type="number"
                      min="0"
                      value={railMinUsd}
                      onChange={(e) => setRailMinUsd(e.target.value)}
                      className="ac-inp ac-num"
                    />
                  </div>
                  <div className="ac-field !mb-0">
                    <label>Max ($)</label>
                    <input
                      type="number"
                      min="1"
                      value={railMaxUsd}
                      onChange={(e) => setRailMaxUsd(e.target.value)}
                      className="ac-inp ac-num"
                    />
                  </div>
                  <div className="ac-field !mb-0">
                    <label>Fee (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="20"
                      value={railFeePct}
                      onChange={(e) => setRailFeePct(e.target.value)}
                      className="ac-inp ac-num"
                    />
                  </div>
                  <div className="ac-field !mb-0">
                    <label>ETA</label>
                    <input
                      type="text"
                      value={railEta}
                      onChange={(e) => setRailEta(e.target.value)}
                      placeholder="1–5 mins"
                      className="ac-inp"
                    />
                  </div>
                </div>

                <div className="ac-field !mb-0">
                  <label>Instructions shown to traders</label>
                  <textarea
                    rows={2}
                    value={railInstructions}
                    onChange={(e) => setRailInstructions(e.target.value)}
                    className="ac-ta text-xs"
                  />
                </div>

                <div className="pt-1 flex justify-end">
                  <button type="submit" disabled={savingRail} className="ac-btn primary">
                    <Save className="w-4 h-4" />
                    {savingRail ? 'Saving…' : `Save ${getShortRailLabel(activeRail)}`}
                  </button>
                </div>
              </form>
            ) : (
              <div className="ac-empty">
                <b>No payment methods found</b>
                Seed or create payment rails in PostgreSQL to configure them here.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * TREASURY & PAYMENTS VERIFICATION QUEUE
 * ============================================================================ */
export function TreasuryWorkspace({
  pendingTx,
  recentTx,
  paymentMethods,
  compact,
  initialTab = 'TO_VERIFY',
  headingTitle,
  headingSubtitle,
  onRefresh,
  onFlash,
  onOpenManualTx,
  onOpenEditRail,
  onOpenUser360,
}: {
  pendingTx: AdminTx[];
  recentTx: AdminTx[];
  paymentMethods: AdminPaymentMethod[];
  compact: boolean;
  initialTab?: TxTabId;
  headingTitle?: string;
  headingSubtitle?: string;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
  onOpenManualTx: (userId?: string | null) => void;
  onOpenEditRail: (pm: AdminPaymentMethod) => void;
  onOpenUser360: (userId: string) => void;
}) {
  const [subTab, setSubTab] = useState<TxTabId>(initialTab);
  const [txQuery, setTxQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dangerModal, setDangerModal] = useState<DangerModalConfig | null>(null);
  const [proofTx, setProofTx] = useState<AdminTx | null>(null);
  const [railEdits, setRailEdits] = useState<
    Record<string, { minUsd: string; maxUsd: string; feePercent: string; processingTime: string }>
  >({});

  useEffect(() => {
    setSubTab(initialTab);
  }, [initialTab]);

  // Combine pendingTx and recentTx cleanly deduplicated by ID so nothing is missed
  const allTx = useMemo(() => {
    const map = new Map<string, AdminTx>();
    for (const t of pendingTx) map.set(t.id, t);
    for (const t of recentTx) {
      if (!map.has(t.id)) map.set(t.id, t);
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [pendingTx, recentTx]);

  // UPI INR rate lookup for displaying ₹ beside $ on UPI transactions
  const upiInrRate = useMemo(() => {
    const upi = paymentMethods.find((m) => m.id === 'UPI' || m.kind === 'UPI');
    const rd = parseRecord(upi?.receiveDetails);
    const val = Number(rd.usdToInrRate ?? rd.inrRate ?? 84.5);
    return Number.isFinite(val) && val > 0 ? val : 84.5;
  }, [paymentMethods]);

  const counts = useMemo(() => {
    const pending = allTx.filter((t) => t.status === 'PENDING');
    const approved = allTx.filter((t) => t.status === 'COMPLETED' || t.status === 'APPROVED');
    const rejected = allTx.filter((t) => t.status === 'REJECTED');
    const deposits = allTx.filter((t) => t.type === 'DEPOSIT');
    const withdrawals = allTx.filter((t) => t.type === 'WITHDRAWAL');
    return {
      pending: pending.length,
      pendingUsdCents: pending.reduce((s, t) => s + t.amountCents, 0),
      approved: approved.length,
      approvedUsdCents: approved.reduce((s, t) => s + t.amountCents, 0),
      rejected: rejected.length,
      deposits: deposits.length,
      withdrawals: withdrawals.length,
      all: allTx.length,
    };
  }, [allTx]);

  const filteredTx = useMemo(() => {
    const q = txQuery.trim().toLowerCase();
    return allTx.filter((t) => {
      if (subTab === 'TO_VERIFY' && t.status !== 'PENDING') return false;
      if (subTab === 'DEPOSITS' && t.type !== 'DEPOSIT') return false;
      if (subTab === 'WITHDRAWALS' && t.type !== 'WITHDRAWAL') return false;
      if (subTab === 'APPROVED' && t.status !== 'COMPLETED' && t.status !== 'APPROVED') return false;
      if (subTab === 'REJECTED' && t.status !== 'REJECTED') return false;
      if (!q) return true;
      const proof = extractProofInfo(t);
      return (
        t.reference.toLowerCase().includes(q) ||
        (t.externalRef || '').toLowerCase().includes(q) ||
        (proof.utr || '').toLowerCase().includes(q) ||
        t.user.email.toLowerCase().includes(q) ||
        `${t.user.firstName} ${t.user.lastName}`.toLowerCase().includes(q) ||
        t.method.toLowerCase().includes(q)
      );
    });
  }, [allTx, subTab, txQuery]);

  const executeTxDecision = async (tx: AdminTx, decision: 'APPROVE' | 'REJECT', adminNote = '') => {
    setBusyId(tx.id);
    try {
      await apiFetch('/api/admin/transactions', {
        method: 'POST',
        body: JSON.stringify({
          transactionId: tx.id,
          decision,
          adminNote,
        }),
      });
      onFlash(`${tx.type} ${tx.reference} ${decision.toLowerCase()}d.`, 'ok');
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Transaction action failed.', 'err');
    } finally {
      setBusyId(null);
    }
  };

  const askRejectTx = (tx: AdminTx) => {
    setDangerModal({
      title: `Reject ${tx.type} · ${tx.reference}`,
      description: `The trader (${tx.user.email}) sees this reason. For withdrawals, locked funds (${formatUsdCents(
        tx.amountCents
      )}) are refunded automatically to their wallet.`,
      confirmLabel: 'Reject Payment',
      tone: 'danger',
      defaultReason: 'UTR / payment reference not found in statement',
      onConfirm: async ({ reason }) => {
        await executeTxDecision(tx, 'REJECT', reason);
      },
    });
  };

  const toggleRail = async (
    pm: AdminPaymentMethod,
    field: 'depositEnabled' | 'withdrawEnabled'
  ) => {
    setBusyId(pm.id);
    try {
      await apiFetch('/api/admin/controls', {
        method: 'POST',
        body: JSON.stringify({
          action: 'UPDATE_PAYMENT_METHOD',
          id: pm.id,
          [field]: !pm[field],
        }),
      });
      onFlash(`Updated ${pm.name} rail live.`, 'ok');
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to update rail.', 'err');
    } finally {
      setBusyId(null);
    }
  };

  const saveRail = async (pm: AdminPaymentMethod) => {
    const draft = railEdits[pm.id];
    if (!draft) return;
    setBusyId(pm.id);
    try {
      await apiFetch('/api/admin/controls', {
        method: 'POST',
        body: JSON.stringify({
          action: 'UPDATE_PAYMENT_METHOD',
          id: pm.id,
          minCents: Math.round(Number(draft.minUsd) * 100),
          maxCents: Math.round(Number(draft.maxUsd) * 100),
          feePercent: Number(draft.feePercent),
          processingTime: draft.processingTime.trim(),
        }),
      });
      onFlash(`Saved limits & fee for ${pm.name}.`, 'ok');
      setRailEdits((prev) => {
        const next = { ...prev };
        delete next[pm.id];
        return next;
      });
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to save rail.', 'err');
    } finally {
      setBusyId(null);
    }
  };

  const statusBadge = (status: string) => {
    if (status === 'COMPLETED' || status === 'APPROVED') {
      return <span className="ac-badge ok">Approved</span>;
    }
    if (status === 'PENDING') {
      return <span className="ac-badge warn">To verify</span>;
    }
    if (status === 'REJECTED') {
      return <span className="ac-badge bad">Rejected</span>;
    }
    return <span className="ac-badge">{status}</span>;
  };

  return (
    <div className="space-y-5">
      {/* Page Header — MFD money.js exact structure */}
      <div className="ac-ph">
        <div>
          <h1>{headingTitle || 'Payments'}</h1>
          <p>
            {headingSubtitle ||
              "Verify the UTR, hash, and payment screenshot, then approve to credit the trader's balance or reject with a reason."}
          </p>
        </div>
        <div className="ac-actions">
          <button
            type="button"
            onClick={() =>
              exportCsv(
                `goltree-payments-${new Date().toISOString().slice(0, 10)}.csv`,
                ['Reference', 'Type', 'Status', 'Method', 'UTR / Ref', 'Amount USD', 'Trader Email', 'Note', 'Placed'],
                filteredTx.map((t) => [
                  t.reference,
                  t.type,
                  t.status,
                  t.method,
                  t.externalRef || '',
                  (t.amountCents / 100).toFixed(2),
                  t.user.email,
                  t.adminNote || '',
                  t.createdAt,
                ])
              )
            }
            className="ac-btn"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => onOpenManualTx(null)}
            className="ac-btn primary"
          >
            <Plus className="w-3.5 h-3.5" /> Adjust / Manual TX
          </button>
        </div>
      </div>

      {/* MFD KPI Strip */}
      <div className="ac-kpis">
        <button
          type="button"
          onClick={() => setSubTab('TO_VERIFY')}
          className="ac-kpi"
        >
          <div className="k"><span>To verify</span></div>
          <div className={`v ${counts.pending > 0 ? 'ac-warn-t' : ''}`}>
            {counts.pending.toLocaleString('en-US')}
          </div>
          <div className="s">{formatUsdCents(counts.pendingUsdCents)} awaiting review</div>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('APPROVED')}
          className="ac-kpi"
        >
          <div className="k"><span>Approved</span></div>
          <div className="v ac-up">{counts.approved.toLocaleString('en-US')}</div>
          <div className="s">{formatUsdCents(counts.approvedUsdCents)} settled</div>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('REJECTED')}
          className="ac-kpi"
        >
          <div className="k"><span>Rejected</span></div>
          <div className={`v ${counts.rejected > 0 ? 'ac-down' : ''}`}>
            {counts.rejected.toLocaleString('en-US')}
          </div>
          <div className="s">Declined requests</div>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('ALL')}
          className="ac-kpi"
        >
          <div className="k"><span>All deposits &amp; withdrawals</span></div>
          <div className="v">{counts.all.toLocaleString('en-US')}</div>
          <div className="s">
            {counts.deposits} deposits · {counts.withdrawals} withdrawals
          </div>
        </button>
      </div>

      {/* Segmented Bar + Search */}
      <div className="ac-bar">
        <div className="ac-seg">
          {(
            [
              { id: 'TO_VERIFY', label: 'To verify', count: counts.pending },
              { id: 'DEPOSITS', label: 'Deposits', count: counts.deposits },
              { id: 'WITHDRAWALS', label: 'Withdrawals', count: counts.withdrawals },
              { id: 'APPROVED', label: 'Approved', count: counts.approved },
              { id: 'REJECTED', label: 'Rejected', count: counts.rejected },
              { id: 'ALL', label: 'All', count: counts.all },
              { id: 'UPI_QR', label: 'Payment & UPI QR' },
              { id: 'RAILS', label: 'Rails', count: paymentMethods.length },
            ] as { id: TxTabId; label: string; count?: number }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={subTab === tab.id ? 'on' : ''}
            >
              {tab.label}
              {tab.count !== undefined && <span className="c">{tab.count}</span>}
            </button>
          ))}
        </div>

        {subTab !== 'UPI_QR' && subTab !== 'RAILS' && (
          <div className="relative flex-1 min-w-[240px] max-w-sm ml-auto">
            <Search className="w-3.5 h-3.5 text-[#7C776D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={txQuery}
              onChange={(e) => setTxQuery(e.target.value)}
              placeholder="Reference, UTR, trader name or e-mail"
              className="ac-inp w-full !pl-9"
            />
          </div>
        )}
      </div>

      {/* EMBEDDED PAYMENT & UPI QR SETTINGS TAB */}
      {subTab === 'UPI_QR' && (
        <PaymentSettingsWorkspace
          paymentMethods={paymentMethods}
          onRefresh={onRefresh}
          onFlash={onFlash}
          embedded
        />
      )}

      {/* PAYMENTS TABLE (MFD money.js 1:1) */}
      {subTab !== 'UPI_QR' && subTab !== 'RAILS' && (
        <div className="ac-card">
          <div className="ac-tw">
            {filteredTx.length === 0 ? (
              <div className="ac-empty">
                <b>
                  {subTab === 'TO_VERIFY'
                    ? 'No payments waiting'
                    : 'No matching deposits or withdrawals'}
                </b>
                All caught up — new funding and payout requests appear here in real time.
              </div>
            ) : (
              <table className="ac-t">
                <thead>
                  <tr>
                    <th>Placed</th>
                    <th>Trader</th>
                    <th>Type &amp; Destination</th>
                    <th className="r">Amount</th>
                    <th>Proof</th>
                    <th>Status</th>
                    <th className="r">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTx.map((tx) => {
                    const proof = extractProofInfo(tx);
                    const isUpi = tx.method === 'UPI' || tx.method.toUpperCase().includes('UPI');
                    const displayInr =
                      proof.inrAmount ??
                      (isUpi ? Math.round((tx.amountCents / 100) * upiInrRate) : null);

                    return (
                      <tr key={tx.id}>
                        <td className="ac-nowrap">
                          <span className="ac-num ac-xs ac-muted">
                            {formatDateTime(tx.createdAt)}
                          </span>
                        </td>
                        <td>
                          <div className="two">
                            <button
                              type="button"
                              onClick={() => tx.user.id && onOpenUser360(tx.user.id)}
                              className="ac-who-link"
                            >
                              {tx.user.firstName} {tx.user.lastName}
                            </button>
                            <small>{tx.user.email}</small>
                          </div>
                        </td>
                        <td>
                          <div className="two">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`ac-badge ${
                                  tx.type === 'DEPOSIT'
                                    ? 'ok'
                                    : tx.type === 'WITHDRAWAL'
                                    ? 'vio'
                                    : 'info'
                                }`}
                              >
                                {tx.type}
                              </span>
                              <span className="ac-num ac-xs ac-b">{tx.reference}</span>
                            </div>
                            <small>{proof.destination || 'Funding Wallet'}</small>
                          </div>
                        </td>
                        <td className="r ac-nowrap">
                          <div className="ac-num ac-b text-[13.5px]">
                            {formatUsdCents(tx.amountCents)}
                          </div>
                          {displayInr !== null && (
                            <div className="ac-xs ac-num text-[#947840] dark:text-[#D8BE86]">
                              ₹{displayInr.toLocaleString('en-IN')}
                            </div>
                          )}
                          {tx.feeCents > 0 && (
                            <div className="ac-xs ac-subtle">
                              Fee {formatUsdCents(tx.feeCents)}
                            </div>
                          )}
                        </td>
                        <td>
                          <div className="two">
                            <span className="ac-num ac-xs">
                              {TX_METHOD_LABEL[tx.method] || tx.method} · UTR{' '}
                              {proof.utr || '—'}
                            </span>
                            <small className="flex items-center gap-2 mt-0.5">
                              {proof.screenshotUrl ? (
                                <button
                                  type="button"
                                  onClick={() => setProofTx(tx)}
                                  className="inline-flex items-center gap-1 text-[#947840] dark:text-[#D8BE86] font-semibold hover:underline"
                                >
                                  <Eye className="w-3 h-3" /> View Screenshot
                                </button>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[#7C776D]">
                                  <ImageIcon className="w-3 h-3 opacity-60" /> no screenshot
                                </span>
                              )}
                              {proof.notes && (
                                <span className="truncate max-w-[140px]" title={proof.notes}>
                                  · {proof.notes}
                                </span>
                              )}
                            </small>
                          </div>
                        </td>
                        <td>
                          {statusBadge(tx.status)}
                          {tx.adminNote && (
                            <div
                              className={`ac-xs mt-0.5 max-w-[200px] truncate ${
                                tx.status === 'REJECTED' ? 'ac-down' : 'ac-subtle'
                              }`}
                              title={tx.adminNote}
                            >
                              {tx.adminNote}
                            </div>
                          )}
                        </td>
                        <td className="r ac-nowrap">
                          {tx.status === 'PENDING' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === tx.id}
                                onClick={() => void executeTxDecision(tx, 'APPROVE')}
                                className="ac-btn sm primary"
                              >
                                <Check className="w-3.5 h-3.5" /> Approve
                              </button>
                              <button
                                type="button"
                                disabled={busyId === tx.id}
                                onClick={() => askRejectTx(tx)}
                                className="ac-btn sm danger"
                              >
                                <X className="w-3.5 h-3.5" /> Reject
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setProofTx(tx)}
                              className="ac-btn sm ghost"
                            >
                              <Eye className="w-3.5 h-3.5" /> Details
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* PAYMENT RAILS OVERVIEW CARDS */}
      {subTab === 'RAILS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {paymentMethods.map((pm) => {
            const draft = railEdits[pm.id];
            const minUsd = draft?.minUsd ?? (pm.minCents / 100).toFixed(0);
            const maxUsd = draft?.maxUsd ?? (pm.maxCents / 100).toFixed(0);
            const feePercent = draft?.feePercent ?? String(pm.feePercent);
            const processingTime = draft?.processingTime ?? pm.processingTime;
            const receivePreview = summarizeReceiveDetails(pm.receiveDetails);

            const patch = (
              p: Partial<{
                minUsd: string;
                maxUsd: string;
                feePercent: string;
                processingTime: string;
              }>
            ) =>
              setRailEdits((prev) => ({
                ...prev,
                [pm.id]: {
                  minUsd: prev[pm.id]?.minUsd ?? (pm.minCents / 100).toFixed(0),
                  maxUsd: prev[pm.id]?.maxUsd ?? (pm.maxCents / 100).toFixed(0),
                  feePercent: prev[pm.id]?.feePercent ?? String(pm.feePercent),
                  processingTime: prev[pm.id]?.processingTime ?? pm.processingTime,
                  ...p,
                },
              }));

            return (
              <div key={pm.id} className="ac-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-[#947840]/10 dark:bg-[#C8AC70]/10 text-[#947840] dark:text-[#D8BE86] flex items-center justify-center shrink-0">
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate text-[#171614] dark:text-[#F4F2EC]">
                        {pm.name}
                      </div>
                      <div className="text-[11px] font-mono text-[#7C776D] truncate">
                        {pm.id} · {pm.kind}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-semibold shrink-0">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <span>Dep</span>
                      <span className="ac-switch">
                        <input
                          type="checkbox"
                          disabled={busyId === pm.id}
                          checked={pm.depositEnabled}
                          onChange={() => void toggleRail(pm, 'depositEnabled')}
                        />
                        <span />
                      </span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <span>Wdr</span>
                      <span className="ac-switch">
                        <input
                          type="checkbox"
                          disabled={busyId === pm.id}
                          checked={pm.withdrawEnabled}
                          onChange={() => void toggleRail(pm, 'withdrawEnabled')}
                        />
                        <span />
                      </span>
                    </label>
                  </div>
                </div>

                {(receivePreview || pm.instructions) && (
                  <div className="rounded-xl p-2.5 bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-[#24242C] space-y-1 text-[11.5px]">
                    {receivePreview && (
                      <div className="font-mono text-[#947840] dark:text-[#D8BE86] truncate">
                        {receivePreview}
                      </div>
                    )}
                    {pm.instructions && (
                      <div className="text-[#7C776D] dark:text-[#A6A298] line-clamp-2">
                        {pm.instructions}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#7C776D] mb-1">
                      Min ($)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={minUsd}
                      onChange={(e) => patch({ minUsd: e.target.value })}
                      className="ac-inp w-full ac-num !h-8 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#7C776D] mb-1">
                      Max ($)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={maxUsd}
                      onChange={(e) => patch({ maxUsd: e.target.value })}
                      className="ac-inp w-full ac-num !h-8 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#7C776D] mb-1">
                      Fee (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="20"
                      value={feePercent}
                      onChange={(e) => patch({ feePercent: e.target.value })}
                      className="ac-inp w-full ac-num !h-8 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#7C776D] mb-1">
                      ETA
                    </label>
                    <input
                      type="text"
                      value={processingTime}
                      onChange={(e) => patch({ processingTime: e.target.value })}
                      className="ac-inp w-full !h-8 text-xs"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenEditRail(pm)}
                    className="ac-btn sm"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Details
                  </button>
                  <button
                    type="button"
                    disabled={!draft || busyId === pm.id}
                    onClick={() => void saveRail(pm)}
                    className={`ac-btn sm ${draft ? 'primary' : ''}`}
                  >
                    <Check className="w-3.5 h-3.5" /> Save Limits
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ProofLightboxModal
        tx={proofTx}
        onClose={() => setProofTx(null)}
        onApprove={(tx) => void executeTxDecision(tx, 'APPROVE')}
        onReject={(tx) => askRejectTx(tx)}
        busy={Boolean(busyId)}
      />

      <DangerReasonModal config={dangerModal} onClose={() => setDangerModal(null)} />
    </div>
  );
}

/* ============================================================================
 * KYC VERIFICATION QUEUE WORKSPACE (Dark-First Matte Obsidian & Champagne-Gold)
 * ============================================================================ */
export function KycWorkspace({
  pendingKyc,
  allKyc,
  compact,
  onRefresh,
  onFlash,
  onOpenUser360,
}: {
  pendingKyc: AdminKycDoc[];
  allKyc: AdminKycDoc[];
  compact: boolean;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
  onOpenUser360: (userId: string) => void;
}) {
  const [filter, setFilter] = useState<'PENDING' | 'ALL'>('PENDING');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dangerModal, setDangerModal] = useState<DangerModalConfig | null>(null);
  void compact;

  const rows = filter === 'PENDING' ? pendingKyc : allKyc;

  const submitKyc = async (doc: AdminKycDoc, decision: 'APPROVED' | 'REJECTED', note = '') => {
    setBusyId(doc.id);
    try {
      await apiFetch('/api/admin/kyc', {
        method: 'POST',
        body: JSON.stringify({ documentId: doc.id, decision, note }),
      });
      onFlash(`KYC document ${decision.toLowerCase()} & user notified.`, 'ok');
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'KYC update failed.', 'err');
    } finally {
      setBusyId(null);
    }
  };

  const askReject = (doc: AdminKycDoc) => {
    setDangerModal({
      title: `Reject ${doc.type} for ${doc.user.email}?`,
      description: `Document "${doc.originalName}" will be marked REJECTED and the trader will be emailed with your review note.`,
      confirmLabel: 'Reject Document',
      tone: 'danger',
      defaultReason: 'Document image blurry or expired — please re-upload clearly',
      onConfirm: async ({ reason }) => {
        await submitKyc(doc, 'REJECTED', reason);
      },
    });
  };

  return (
    <div className="space-y-5">
      <div className="ac-ph">
        <div>
          <h1>KYC Review</h1>
          <p>
            Review identity and proof-of-address submissions. Approvals immediately unlock withdrawals and P2P transfers.
          </p>
        </div>
        <div className="ac-seg">
          <button
            type="button"
            onClick={() => setFilter('PENDING')}
            className={filter === 'PENDING' ? 'on' : ''}
          >
            To review <span className="c">{pendingKyc.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className={filter === 'ALL' ? 'on' : ''}
          >
            All history <span className="c">{allKyc.length}</span>
          </button>
        </div>
      </div>

      <div className="ac-card">
        <div className="ac-tw">
          {rows.length === 0 ? (
            <div className="ac-empty">
              <FileCheck2 className="w-6 h-6 mx-auto mb-2 text-[#089981]" />
              <b>No {filter === 'PENDING' ? 'pending ' : ''}KYC documents to review</b>
              Submitted identity documents appear here automatically.
            </div>
          ) : (
            <table className="ac-t">
              <thead>
                <tr>
                  <th>Trader</th>
                  <th>Document Type</th>
                  <th>File Details</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th className="r">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="two">
                        <button
                          type="button"
                          onClick={() => onOpenUser360(d.user.id)}
                          className="ac-who-link"
                        >
                          {d.user.firstName} {d.user.lastName}
                        </button>
                        <small>{d.user.email}</small>
                      </div>
                    </td>
                    <td className="ac-b">{d.type}</td>
                    <td>
                      <div className="two">
                        <span className="ac-num ac-xs truncate max-w-[220px]">
                          {d.originalName}
                        </span>
                        <small>
                          {Math.round(d.sizeBytes / 1024)} KB
                          {d.reviewNote ? ` · ${d.reviewNote}` : ''}
                        </small>
                      </div>
                    </td>
                    <td>
                      <span
                        className={`ac-badge ${
                          d.status === 'APPROVED'
                            ? 'ok'
                            : d.status === 'PENDING'
                            ? 'warn'
                            : 'bad'
                        }`}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="ac-num ac-xs ac-muted ac-nowrap">
                      {formatDateTime(d.createdAt)}
                    </td>
                    <td className="r ac-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === d.id}
                          onClick={() => void submitKyc(d, 'APPROVED')}
                          className="ac-btn sm primary"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === d.id}
                          onClick={() => askReject(d)}
                          className="ac-btn sm danger"
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <DangerReasonModal config={dangerModal} onClose={() => setDangerModal(null)} />
    </div>
  );
}
