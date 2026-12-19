'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Download,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import {
  Badge,
  Button,
  Card,
  Drawer,
  IconBadge,
  PageHeader,
  SegmentedControl,
  type IconTone,
} from '@/components/ui/AppleUI';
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

function statusTone(status: string): 'green' | 'amber' | 'red' | 'neutral' {
  switch (status) {
    case 'COMPLETED':
      return 'green';
    case 'PENDING':
      return 'amber';
    case 'REJECTED':
      return 'red';
    default:
      return 'neutral';
  }
}

function typeVisual(type: TxType): {
  tone: IconTone;
  badgeTone: 'green' | 'red' | 'blue' | 'violet' | 'amber';
  icon: React.ReactNode;
} {
  switch (type) {
    case 'DEPOSIT':
      return { tone: 'emerald', badgeTone: 'green', icon: <ArrowDownLeft className="w-3.5 h-3.5" /> };
    case 'WITHDRAWAL':
      return { tone: 'rose', badgeTone: 'red', icon: <ArrowUpRight className="w-3.5 h-3.5" /> };
    case 'TRANSFER':
      return { tone: 'blue', badgeTone: 'blue', icon: <ArrowLeftRight className="w-3.5 h-3.5" /> };
    case 'PARTNER_PAYOUT':
      return { tone: 'amber', badgeTone: 'amber', icon: <Sparkles className="w-3.5 h-3.5" /> };
    default:
      return { tone: 'violet', badgeTone: 'violet', icon: <Sparkles className="w-3.5 h-3.5" /> };
  }
}

export default function TransactionHistoryPage() {
  const [transactions, setTransactions] = useState<TxRow[]>([]);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<TxRow | null>(null);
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
    return transactions.filter(
      (tx) =>
        tx.reference.toLowerCase().includes(q) ||
        tx.method.toLowerCase().includes(q) ||
        (TX_METHOD_LABEL[tx.method] || '').toLowerCase().includes(q) ||
        (tx.externalRef || '').toLowerCase().includes(q)
    );
  }, [transactions, search]);

  const exportCsv = () => {
    const headers = [
      'Reference',
      'Date',
      'Type',
      'Status',
      'Method',
      'AmountUSD',
      'FeeUSD',
      'From',
      'To',
      'ExternalRef',
    ];
    const lines = filtered.map((tx) =>
      [
        tx.reference,
        tx.createdAt,
        tx.type,
        tx.status,
        TX_METHOD_LABEL[tx.method] || tx.method,
        (tx.amountCents / 100).toFixed(2),
        (tx.feeCents / 100).toFixed(2),
        tx.fromType || '',
        tx.toType || '',
        tx.externalRef || '',
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [headers.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `goltree-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Transaction History"
        subtitle="Audit all deposits, withdrawals, transfers, and adjustments."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="blue"
              size="sm"
              onClick={exportCsv}
              disabled={filtered.length === 0}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        }
      />

      {/* Filters */}
      <div className="flex flex-col gap-3">
        <div className="overflow-x-auto pb-1">
          <SegmentedControl<TypeFilter>
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { label: 'All', value: 'ALL' },
              { label: 'Deposit', value: 'DEPOSIT' },
              { label: 'Withdrawal', value: 'WITHDRAWAL' },
              { label: 'Transfer', value: 'TRANSFER' },
              { label: 'Adjustment', value: 'ADJUSTMENT' },
              { label: 'Partner Payout', value: 'PARTNER_PAYOUT' },
            ]}
          />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="overflow-x-auto pb-1 sm:pb-0">
            <SegmentedControl<StatusFilter>
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { label: 'All Statuses', value: 'ALL' },
                { label: 'Pending', value: 'PENDING' },
                { label: 'Completed', value: 'COMPLETED' },
                { label: 'Rejected', value: 'REJECTED' },
              ]}
            />
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference or method..."
              className="w-full h-10 pl-9 pr-3.5 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.09] text-xs text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
            />
          </div>
        </div>
      </div>

      {depositSuccessRef && (
        <Card className="p-4 border-[#4DA37E]/35 bg-[#4DA37E]/10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-[#347D5F] dark:text-[#6AB896]">
              Deposit checkout completed ({depositSuccessRef}). Your ledger will update as soon as payment settles.
            </p>
            <Button variant="ghost" size="sm" onClick={() => setDepositSuccessRef(null)}>
              Dismiss
            </Button>
          </div>
        </Card>
      )}

      {error && (
        <Card className="p-4 border-[#C9626A]/35 bg-[#C9626A]/10">
          <p className="text-sm font-medium text-[#A1454D] dark:text-[#D98289]">{error}</p>
        </Card>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-stone-500 dark:text-[#98968F]">
            Loading transactions...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-stone-500 dark:text-[#98968F]">
            No transactions match your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-stone-200/80 dark:border-white/[0.07] bg-stone-200/40 dark:bg-[#1A1A20]/60 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/70 dark:divide-white/[0.06] text-sm">
                {filtered.map((tx) => {
                  const tv = typeVisual(tx.type);
                  return (
                    <tr
                      key={tx.id}
                      onClick={() => setReceipt(tx)}
                      className="cursor-pointer hover:bg-stone-200/35 dark:hover:bg-white/[0.025] transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-stone-900 dark:text-[#F1F0EC]">
                        {tx.reference}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <IconBadge tone={tv.tone} size="xs">
                            {tv.icon}
                          </IconBadge>
                          <Badge tone={tv.badgeTone}>{tx.type.replace('_', ' ')}</Badge>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-stone-700 dark:text-[#D5D2CA]">
                        {TX_METHOD_LABEL[tx.method] || tx.method}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-stone-500 dark:text-[#98968F] whitespace-nowrap">
                        {formatDateTime(tx.createdAt)}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge tone={statusTone(tx.status)}>{tx.status}</Badge>
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-bold tabular-nums ${
                          tx.type === 'DEPOSIT'
                            ? 'text-[#347D5F] dark:text-[#6AB896]'
                            : tx.type === 'WITHDRAWAL'
                            ? 'text-[#A1454D] dark:text-[#D98289]'
                            : 'text-stone-900 dark:text-[#F1F0EC]'
                        }`}
                      >
                        {formatUsdCents(tx.amountCents)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Receipt Drawer */}
      <Drawer
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="Transaction Receipt"
        subtitle={receipt?.reference}
      >
        {receipt && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-stone-200/50 dark:bg-[#1A1A20] border border-stone-300/70 dark:border-white/[0.08] flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-stone-500 dark:text-[#98968F]">Amount</p>
                <p className="text-2xl font-bold text-stone-900 dark:text-[#F1F0EC] tabular-nums mt-0.5">
                  {formatUsdCents(receipt.amountCents)}
                </p>
              </div>
              <Badge tone={statusTone(receipt.status)}>{receipt.status}</Badge>
            </div>

            <div className="divide-y divide-stone-200/70 dark:divide-white/[0.06] text-xs">
              {[
                ['Reference', receipt.reference],
                ['Type', receipt.type.replace('_', ' ')],
                ['Method', TX_METHOD_LABEL[receipt.method] || receipt.method],
                ['Fee', formatUsdCents(receipt.feeCents)],
                ['From', receipt.fromType || '—'],
                ['To', receipt.toType || '—'],
                ['Created', formatDateTime(receipt.createdAt)],
                [
                  'Processed',
                  receipt.processedAt ? formatDateTime(receipt.processedAt) : 'Pending',
                ],
                ['External Ref', receipt.externalRef || '—'],
              ].map(([label, val]) => (
                <div key={label} className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-stone-500 dark:text-[#98968F]">{label}</span>
                  <span className="font-semibold text-stone-900 dark:text-[#F1F0EC] text-right break-all">
                    {val}
                  </span>
                </div>
              ))}
            </div>

            {receipt.adminNote && (
              <div className="p-3.5 rounded-xl bg-[#9A8050]/10 border border-[#9A8050]/25 text-xs">
                <p className="font-bold text-[#856D41] dark:text-[#C2A773] mb-1">Admin Note</p>
                <p className="text-stone-700 dark:text-[#D5D2CA]">{receipt.adminNote}</p>
              </div>
            )}

            {receipt.details && Object.keys(receipt.details).length > 0 && (
              <div className="p-3.5 rounded-xl bg-stone-200/50 dark:bg-[#1A1A20] border border-stone-300/70 dark:border-white/[0.08] space-y-1.5 text-xs">
                <p className="font-bold text-stone-900 dark:text-[#F1F0EC]">Additional Details</p>
                {Object.entries(receipt.details).map(([k, v]) =>
                  v ? (
                    <div key={k} className="flex items-center justify-between gap-3">
                      <span className="text-stone-500 dark:text-[#98968F] capitalize">{k}</span>
                      <span className="text-stone-900 dark:text-[#F1F0EC] font-mono break-all">
                        {String(v)}
                      </span>
                    </div>
                  ) : null
                )}
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
