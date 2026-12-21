'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Download,
  Image as ImageIcon,
  Maximize2,
  MessageSquare,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { TX_METHOD_LABEL, type TxStatus, type TxType } from '@/lib/types';
import { formatDateTime } from '@/lib/money';

interface TxRow {
  id: string;
  reference: string;
  type: TxType;
  status: TxStatus;
  method: string;
  amountCents: number;
  feeCents: number;
  currency: string;
  fromType: string | null;
  fromId: string | null;
  toType: string | null;
  toId: string | null;
  externalRef: string | null;
  details: Record<string, unknown>;
  adminNote: string | null;
  createdAt: string;
  processedAt: string | null;
}

type TypeFilter = 'ALL' | TxType;
type StatusFilter = 'ALL' | 'PENDING' | 'COMPLETED' | 'REJECTED';

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'COMPLETED':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25';
    case 'PENDING':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25';
    case 'REJECTED':
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/25';
    default:
      return 'bg-[#EFECE4] text-[#5F5B52] border-[#E2DDD2] dark:bg-[#1A1A20] dark:text-[#A6A298] dark:border-[#32323D]';
  }
}

function typeVisual(type: TxType): {
  iconBg: string;
  pillBg: string;
  icon: React.ReactNode;
} {
  switch (type) {
    case 'DEPOSIT':
      return {
        iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
        pillBg: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25',
        icon: <ArrowDownLeft className="w-3.5 h-3.5" />,
      };
    case 'WITHDRAWAL':
      return {
        iconBg: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
        pillBg: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/25',
        icon: <ArrowUpRight className="w-3.5 h-3.5" />,
      };
    case 'TRANSFER':
      return {
        iconBg: 'bg-[#947840]/12 text-[#947840] dark:bg-[#C8AC70]/15 dark:text-[#D8BE86]',
        pillBg: 'bg-[#947840]/12 text-[#947840] border-[#947840]/25 dark:bg-[#C8AC70]/15 dark:text-[#D8BE86] dark:border-[#C8AC70]/25',
        icon: <ArrowLeftRight className="w-3.5 h-3.5" />,
      };
    case 'PARTNER_PAYOUT':
      return {
        iconBg: 'bg-[#7C689E]/12 text-[#7C689E] dark:bg-[#B8A5D8]/15 dark:text-[#B8A5D8]',
        pillBg: 'bg-[#7C689E]/12 text-[#7C689E] border-[#7C689E]/25 dark:bg-[#B8A5D8]/15 dark:text-[#B8A5D8] dark:border-[#B8A5D8]/30',
        icon: <Sparkles className="w-3.5 h-3.5" />,
      };
    default:
      return {
        iconBg: 'bg-[#EFECE4] text-[#5F5B52] dark:bg-[#1A1A20] dark:text-[#A6A298]',
        pillBg: 'bg-[#EFECE4] text-[#5F5B52] border-[#E2DDD2] dark:bg-[#1A1A20] dark:text-[#A6A298] dark:border-[#32323D]',
        icon: <Sparkles className="w-3.5 h-3.5" />,
      };
  }
}

function getScreenshotDataUrl(details: Record<string, unknown> | null | undefined): string | null {
  if (!details) return null;
  const raw = details.screenshotDataUrl;
  if (typeof raw === 'string' && raw.startsWith('data:image/')) {
    return raw;
  }
  return null;
}

function getInrAmount(details: Record<string, unknown> | null | undefined): number | null {
  if (!details) return null;
  const val = Number(details.inrAmount);
  return Number.isFinite(val) && val > 0 ? val : null;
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

const METHOD_DISPLAY: Record<string, string> = {
  ...TX_METHOD_LABEL,
  BANK_WIRE: 'Bank Wire',
};

export default function TransactionHistoryPage() {
  const [transactions, setTransactions] = useState<TxRow[]>([]);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<TxRow | null>(null);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [depositSuccessRef, setDepositSuccessRef] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (typeFilter !== 'ALL') params.set('type', typeFilter);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      const res = await apiFetch<{ transactions: TxRow[] }>(
        `/api/payments/transactions?${params.toString()}`
      );
      setTransactions(res.transactions || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load transactions.');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    load();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('deposit') === 'success') {
        setDepositSuccessRef(params.get('ref') || 'confirmed');
      }
    }
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter((tx) => {
      const dest = typeof tx.details?.destination === 'string' ? tx.details.destination : '';
      const notes = typeof tx.details?.notes === 'string' ? tx.details.notes : '';
      return (
        tx.reference.toLowerCase().includes(q) ||
        tx.method.toLowerCase().includes(q) ||
        (METHOD_DISPLAY[tx.method] || '').toLowerCase().includes(q) ||
        (tx.externalRef || '').toLowerCase().includes(q) ||
        dest.toLowerCase().includes(q) ||
        notes.toLowerCase().includes(q)
      );
    });
  }, [transactions, search]);

  const stats = useMemo(() => {
    let completedDepCents = 0;
    let completedWdrCents = 0;
    let pendingCount = 0;
    for (const tx of transactions) {
      if (tx.status === 'PENDING') pendingCount++;
      if (tx.status === 'COMPLETED' && tx.type === 'DEPOSIT') completedDepCents += tx.amountCents;
      if (tx.status === 'COMPLETED' && tx.type === 'WITHDRAWAL') completedWdrCents += tx.amountCents;
    }
    return {
      completedDepCents,
      completedWdrCents,
      pendingCount,
      totalCount: transactions.length,
    };
  }, [transactions]);

  const copyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      /* ignore */
    }
  };

  const exportCsv = () => {
    const headers = [
      'Reference',
      'Date',
      'Type',
      'Status',
      'Method',
      'AmountUSD',
      'AmountINR',
      'FeeUSD',
      'From',
      'To',
      'ExternalRef',
      'AdminNote',
    ];
    const lines = filtered.map((tx) => {
      const inr = getInrAmount(tx.details);
      return [
        tx.reference,
        tx.createdAt,
        tx.type,
        tx.status,
        METHOD_DISPLAY[tx.method] || tx.method,
        (tx.amountCents / 100).toFixed(2),
        inr !== null ? inr.toFixed(2) : '',
        (tx.feeCents / 100).toFixed(2),
        tx.fromType || '',
        tx.toType || '',
        tx.externalRef || '',
        tx.adminNote || '',
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',');
    });
    const csv = [headers.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `goltree-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const receiptScreenshot = getScreenshotDataUrl(receipt?.details);
  const receiptInr = getInrAmount(receipt?.details);

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#171614] dark:text-[#F4F2EC]">
            Transaction History
          </h1>
          <p className="text-sm text-[#5F5B52] dark:text-[#78746B] mt-1">
            Audit all UPI, Crypto, Bank Wire, Card deposits, withdrawals, and transfers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/pa/payments/deposit"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#947840] dark:bg-[#C8AC70] hover:bg-[#806633] dark:hover:bg-[#D8BE86] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-semibold transition-colors"
          >
            <ArrowDownLeft className="w-3.5 h-3.5" />
            Deposit
          </Link>
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] text-xs font-semibold text-[#171614] dark:text-[#F4F2EC] hover:border-[#947840] dark:hover:border-[#C8AC70] hover:text-[#947840] dark:hover:text-[#D8BE86] transition-colors disabled:opacity-45 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20]/90 border border-[#E2DDD2] dark:border-[#32323D] text-xs font-semibold text-[#5F5B52] dark:text-[#F4F2EC] hover:border-[#947840]/60 dark:hover:border-[#C8AC70]/60 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7C776D] dark:text-[#78746B]">
            Credited Deposits
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {formatUsdCents(stats.completedDepCents)}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7C776D] dark:text-[#78746B]">
            Completed Payouts
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-[#171614] dark:text-white mt-1">
            {formatUsdCents(stats.completedWdrCents)}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7C776D] dark:text-[#78746B]">
            Pending Review
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-[#947840] dark:text-[#D8BE86] mt-1">
            {stats.pendingCount}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7C776D] dark:text-[#78746B]">
            Matching Records
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-[#171614] dark:text-white mt-1">
            {filtered.length}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C]">
            {(
              [
                ['ALL', 'All'],
                ['DEPOSIT', 'Deposit'],
                ['WITHDRAWAL', 'Withdrawal'],
                ['TRANSFER', 'Transfer'],
                ['ADJUSTMENT', 'Adjustment'],
                ['PARTNER_PAYOUT', 'Partner Payout'],
              ] as [TypeFilter, string][]
            ).map(([val, label]) => {
              const active = typeFilter === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTypeFilter(val)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] shadow-sm'
                      : 'text-[#5F5B52] dark:text-[#78746B] hover:text-[#171614] dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="overflow-x-auto pb-1 sm:pb-0">
            <div className="inline-flex items-center p-1 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C]">
              {(
                [
                  ['ALL', 'All Statuses'],
                  ['PENDING', 'Pending'],
                  ['COMPLETED', 'Completed'],
                  ['REJECTED', 'Rejected'],
                ] as [StatusFilter, string][]
              ).map(([val, label]) => {
                const active = statusFilter === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setStatusFilter(val)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-[#171614] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] shadow-sm'
                        : 'text-[#5F5B52] dark:text-[#78746B] hover:text-[#171614] dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#7C776D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ref, UTR, TxHash, or rail..."
              className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] text-xs text-[#171614] dark:text-[#F4F2EC] focus:outline-none focus:border-[#947840] dark:focus:border-[#C8AC70] focus:ring-2 focus:ring-[#947840]/20 dark:focus:ring-[#C8AC70]/20"
            />
          </div>
        </div>
      </div>

      {depositSuccessRef && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">
            Deposit checkout completed ({depositSuccessRef}). Your ledger updates as soon as payment settles.
          </p>
          <button
            type="button"
            onClick={() => setDepositSuccessRef(null)}
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 underline cursor-pointer"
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

      {/* Table */}
      <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] shadow-[0_1px_2px_rgba(10,10,12,0.04)] overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#7C776D] dark:text-[#78746B]">
            Loading transactions...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-semibold text-[#171614] dark:text-[#F4F2EC]">
              No transactions match your filters.
            </p>
            <p className="text-xs text-[#7C776D] dark:text-[#78746B]">
              Try clearing your search or make a new deposit to see activity here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-[#E2DDD2] dark:border-[#24242C] bg-[#F3F1EC] dark:bg-[#0E0E12]/80 text-[11px] font-semibold uppercase tracking-wider text-[#7C776D] dark:text-[#78746B]">
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Rail &amp; UTR / Proof</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DDD2]/80 dark:divide-[#24242C]/80 text-sm">
                {filtered.map((tx) => {
                  const tv = typeVisual(tx.type);
                  const inr = getInrAmount(tx.details);
                  const hasShot = Boolean(getScreenshotDataUrl(tx.details));
                  return (
                    <tr
                      key={tx.id}
                      onClick={() => setReceipt(tx)}
                      className="cursor-pointer hover:bg-[#F3F1EC]/80 dark:hover:bg-[#1D1D24]/70 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <span className="font-mono text-xs font-bold text-[#171614] dark:text-white">
                          {tx.reference}
                        </span>
                        {tx.adminNote && (
                          <div className="flex items-center gap-1 text-[11px] text-[#947840] dark:text-[#D8BE86] mt-0.5 max-w-[180px] truncate">
                            <MessageSquare className="w-3 h-3 shrink-0" />
                            <span className="truncate">{tx.adminNote}</span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-6 w-6 rounded-lg inline-flex items-center justify-center shrink-0 ${tv.iconBg}`}
                          >
                            {tv.icon}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${tv.pillBg}`}
                          >
                            {tx.type.replace('_', ' ')}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#171614] dark:text-[#F4F2EC]">
                            {METHOD_DISPLAY[tx.method] || tx.method}
                          </span>
                          {hasShot && (
                            <span
                              title="Payment screenshot attached"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#947840]/12 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] text-[10px] font-semibold"
                            >
                              <ImageIcon className="w-2.5 h-2.5" />
                              Proof
                            </span>
                          )}
                        </div>
                        {tx.externalRef && (
                          <p className="text-[11px] font-mono text-[#7C776D] dark:text-[#78746B] truncate max-w-[200px] mt-0.5">
                            {tx.method === 'UPI' ? `UTR: ${tx.externalRef}` : tx.externalRef}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-[#7C776D] dark:text-[#78746B] whitespace-nowrap font-mono tabular-nums">
                        {formatDateTime(tx.createdAt)}
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadgeClass(tx.status)}`}
                        >
                          {tx.status === 'PENDING' && <Clock className="w-3 h-3" />}
                          {tx.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div
                          className={`font-mono font-bold tabular-nums ${
                            tx.type === 'DEPOSIT'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : tx.type === 'WITHDRAWAL'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-[#171614] dark:text-white'
                          }`}
                        >
                          {tx.type === 'DEPOSIT' ? '+' : tx.type === 'WITHDRAWAL' ? '-' : ''}
                          {formatUsdCents(tx.amountCents)}
                        </div>
                        {inr !== null && (
                          <div className="text-[11px] font-mono text-[#7C776D] dark:text-[#78746B] tabular-nums mt-0.5">
                            {formatInr(inr)} INR
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Slide-over Receipt Drawer */}
      {receipt && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setReceipt(null)}
            className="fixed inset-0 bg-[#050507]/70 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-md bg-[#FCFBFA] dark:bg-[#131317] h-full border-l border-[#E2DDD2] dark:border-[#24242C] shadow-2xl flex flex-col">
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[#E2DDD2] dark:border-[#24242C]">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[#171614] dark:text-white truncate">
                  Transaction Receipt
                </h2>
                <p className="text-xs font-mono text-[#7C776D] dark:text-[#78746B] mt-0.5">
                  {receipt.reference}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                aria-label="Close receipt"
                className="h-9 w-9 rounded-full bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-[#32323D] flex items-center justify-center text-[#5F5B52] dark:text-[#A6A298] hover:text-[#171614] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Amount Summary Box */}
              <div className="p-4 rounded-2xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#24242C] flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#7C776D] dark:text-[#78746B]">
                    Transaction Amount
                  </p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#171614] dark:text-white mt-0.5">
                    {formatUsdCents(receipt.amountCents)}
                  </p>
                  {receiptInr !== null && (
                    <p className="text-xs font-mono font-semibold text-[#947840] dark:text-[#D8BE86] tabular-nums mt-1">
                      {formatInr(receiptInr)} INR
                      {typeof receipt.details?.fxRate === 'number'
                        ? ` · @ ₹${Number(receipt.details.fxRate).toFixed(2)}`
                        : ''}
                    </p>
                  )}
                </div>
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusBadgeClass(receipt.status)}`}
                >
                  {receipt.status}
                </span>
              </div>

              {/* Key-Value Ledger */}
              <div className="divide-y divide-[#E2DDD2] dark:divide-[#24242C] text-xs">
                {[
                  { label: 'Reference', val: receipt.reference, copyable: true },
                  { label: 'Type', val: receipt.type.replace('_', ' '), copyable: false },
                  {
                    label: 'Method',
                    val: METHOD_DISPLAY[receipt.method] || receipt.method,
                    copyable: false,
                  },
                  { label: 'Fee', val: formatUsdCents(receipt.feeCents), copyable: false },
                  { label: 'From', val: receipt.fromType || '—', copyable: false },
                  { label: 'To', val: receipt.toType || '—', copyable: false },
                  { label: 'Created', val: formatDateTime(receipt.createdAt), copyable: false },
                  {
                    label: 'Processed',
                    val: receipt.processedAt ? formatDateTime(receipt.processedAt) : 'Pending',
                    copyable: false,
                  },
                  {
                    label: receipt.method === 'UPI' ? 'UTR / RRN' : 'External Ref',
                    val: receipt.externalRef || '—',
                    copyable: Boolean(receipt.externalRef),
                  },
                ].map(({ label, val, copyable }) => (
                  <div key={label} className="py-2.5 flex items-center justify-between gap-4">
                    <span className="text-[#7C776D] dark:text-[#78746B] shrink-0">{label}</span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono font-semibold text-[#171614] dark:text-white text-right break-all">
                        {val}
                      </span>
                      {copyable && (
                        <button
                          type="button"
                          onClick={() => copyText(label, val)}
                          className="p-1 rounded hover:bg-[#F3F1EC] dark:hover:bg-[#1D1D24] text-[#7C776D] hover:text-[#947840] dark:hover:text-[#D8BE86] shrink-0 cursor-pointer"
                          title={`Copy ${label}`}
                        >
                          {copiedKey === label ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Admin Note */}
              {receipt.adminNote && (
                <div
                  className={`p-3.5 rounded-xl border text-xs ${
                    receipt.status === 'REJECTED'
                      ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30'
                      : 'bg-[#947840]/10 dark:bg-[#C8AC70]/12 border-[#E2DDD2] dark:border-[#C8AC70]/30'
                  }`}
                >
                  <p
                    className={`font-bold mb-1 ${
                      receipt.status === 'REJECTED'
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-[#947840] dark:text-[#D8BE86]'
                    }`}
                  >
                    Treasury Desk Note
                  </p>
                  <p className="text-[#5F5B52] dark:text-[#F4F2EC] leading-relaxed">
                    {receipt.adminNote}
                  </p>
                </div>
              )}

              {/* Clickable Payment Screenshot Preview */}
              {receiptScreenshot && (
                <div className="p-3.5 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#24242C] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#171614] dark:text-white flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" />
                      Payment Proof Screenshot
                    </p>
                    <button
                      type="button"
                      onClick={() => setLightboxImg(receiptScreenshot)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#947840] dark:text-[#D8BE86] hover:underline cursor-pointer"
                    >
                      <Maximize2 className="w-3 h-3" />
                      View Full Size
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLightboxImg(receiptScreenshot)}
                    className="block w-full rounded-xl overflow-hidden border border-[#E2DDD2] dark:border-[#32323D] bg-white cursor-zoom-in"
                  >
                    <img
                      src={receiptScreenshot}
                      alt="Submitted payment screenshot"
                      className="w-full max-h-56 object-contain"
                    />
                  </button>
                </div>
              )}

              {/* Additional Metadata (excluding screenshotDataUrl & already displayed INR) */}
              {receipt.details &&
                Object.entries(receipt.details).filter(
                  ([k, v]) =>
                    k !== 'screenshotDataUrl' &&
                    k !== 'inrAmount' &&
                    k !== 'fxRate' &&
                    v !== null &&
                    v !== undefined &&
                    String(v).trim() !== ''
                ).length > 0 && (
                  <div className="p-3.5 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-[#24242C] space-y-2 text-xs">
                    <p className="font-bold text-[#171614] dark:text-white">Additional Details</p>
                    {Object.entries(receipt.details)
                      .filter(
                        ([k, v]) =>
                          k !== 'screenshotDataUrl' &&
                          k !== 'inrAmount' &&
                          k !== 'fxRate' &&
                          v !== null &&
                          v !== undefined &&
                          String(v).trim() !== ''
                      )
                      .map(([k, v]) => (
                        <div key={k} className="flex items-start justify-between gap-3">
                          <span className="text-[#7C776D] dark:text-[#78746B] capitalize shrink-0">
                            {k.replace(/([A-Z])/g, ' $1').trim()}
                          </span>
                          <span className="text-[#171614] dark:text-[#F4F2EC] font-mono text-right break-all">
                            {String(v)}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
            </div>
          </div>
        </div>
      )}

      {/* Full-Size Screenshot Lightbox */}
      {lightboxImg && (
        <div
          onClick={() => setLightboxImg(null)}
          className="fixed inset-0 z-[60] bg-[#050507]/88 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-3xl w-full bg-[#FCFBFA] dark:bg-[#131317] rounded-2xl border border-[#E2DDD2] dark:border-[#32323D] p-3 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxImg(null)}
              aria-label="Close image preview"
              className="absolute -top-3 -right-3 h-9 w-9 rounded-full bg-[#171614] dark:bg-[#131317] text-[#F4F2EC] border border-[#32323D] flex items-center justify-center hover:bg-[#947840] dark:hover:bg-[#C8AC70] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={lightboxImg}
              alt="Full size payment proof"
              className="w-full max-h-[82dvh] object-contain rounded-xl bg-[#F3F1EC]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
