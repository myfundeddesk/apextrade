'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Download, RefreshCw, Search } from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import {
  Badge,
  Button,
  Card,
  Drawer,
  PageHeader,
  SegmentedControl,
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

export default function TransactionHistoryPage() {
  const [transactions, setTransactions] = useState<TxRow[]>([]);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<TxRow | null>(null);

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
    a.download = `apextrade-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader
        title="Transaction History"
        subtitle="Audit all deposits, withdrawals, transfers, and adjustments."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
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
      <div className="flex flex-col gap-3 mb-6">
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
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference or method..."
              className="w-full pl-9 pr-3.5 py-2 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-xs text-zinc-900 dark:text-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {error && (
        <Card className="p-4 mb-6 border-[#FF3B30]/30">
          <p className="text-sm text-[#D70015] dark:text-[#FF453A]">{error}</p>
        </Card>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Loading transactions...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
            No transactions match your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07] text-sm">
                {filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => setReceipt(tx)}
                    className="cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono text-xs font-medium text-zinc-900 dark:text-white">
                      {tx.reference}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-700 dark:text-zinc-300">
                      {tx.type.replace('_', ' ')}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-600 dark:text-zinc-400">
                      {TX_METHOD_LABEL[tx.method] || tx.method}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                      {formatDateTime(tx.createdAt)}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge tone={statusTone(tx.status)}>{tx.status}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold tabular-nums text-zinc-900 dark:text-white">
                      {formatUsdCents(tx.amountCents)}
                    </td>
                  </tr>
                ))}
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
            <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Amount</p>
                <p className="text-2xl font-semibold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                  {formatUsdCents(receipt.amountCents)}
                </p>
              </div>
              <Badge tone={statusTone(receipt.status)}>{receipt.status}</Badge>
            </div>

            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] text-xs">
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
                  <span className="text-zinc-500 dark:text-zinc-400">{label}</span>
                  <span className="font-medium text-zinc-900 dark:text-white text-right break-all">
                    {val}
                  </span>
                </div>
              ))}
            </div>

            {receipt.adminNote && (
              <div className="p-3.5 rounded-xl border border-black/[0.08] dark:border-white/[0.1] text-xs">
                <p className="font-semibold text-zinc-900 dark:text-white mb-1">Admin Note</p>
                <p className="text-zinc-600 dark:text-zinc-300">{receipt.adminNote}</p>
              </div>
            )}

            {receipt.details && Object.keys(receipt.details).length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] space-y-1.5 text-xs">
                <p className="font-semibold text-zinc-900 dark:text-white">Additional Details</p>
                {Object.entries(receipt.details).map(([k, v]) =>
                  v ? (
                    <div key={k} className="flex items-center justify-between gap-3">
                      <span className="text-zinc-500 dark:text-zinc-400 capitalize">{k}</span>
                      <span className="text-zinc-900 dark:text-white font-mono break-all">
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
