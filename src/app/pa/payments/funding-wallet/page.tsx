'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Eye,
  EyeOff,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { Badge, Button, Card, IconBadge, PageHeader } from '@/components/ui/AppleUI';
import { TX_METHOD_LABEL, type TxStatus, type TxType } from '@/lib/types';
import { formatDateTime } from '@/lib/money';

interface TxRow {
  id: string;
  reference: string;
  type: TxType;
  status: TxStatus;
  method: string;
  amountCents: number;
  fromType: string | null;
  fromId?: string | null;
  toType: string | null;
  toId?: string | null;
  createdAt: string;
}

interface MeResponse {
  user: { id: string; email: string } | null;
  wallet?: { balanceCents: number; currency: string };
}

function statusTone(status: string): 'green' | 'amber' | 'red' | 'neutral' {
  if (status === 'COMPLETED') return 'green';
  if (status === 'PENDING') return 'amber';
  if (status === 'REJECTED') return 'red';
  return 'neutral';
}

export default function FundingWalletPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [balanceCents, setBalanceCents] = useState(0);
  const [currency, setCurrency] = useState('USD');
  const [transactions, setTransactions] = useState<TxRow[]>([]);
  const [hideBalance, setHideBalance] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [meRes, txRes] = await Promise.all([
        apiFetch<MeResponse>('/api/auth/me'),
        apiFetch<{ transactions: TxRow[] }>('/api/payments/transactions'),
      ]);
      setUserId(meRes.user?.id ?? null);
      setBalanceCents(meRes.wallet?.balanceCents ?? 0);
      setCurrency(meRes.wallet?.currency ?? 'USD');
      const walletTxs = (txRes.transactions || []).filter(
        (t) => t.fromType === 'WALLET' || t.toType === 'WALLET'
      );
      setTransactions(walletTxs.slice(0, 12));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load Funding Wallet.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="Funding Wallet"
        subtitle="Central USD ledger for deposits, withdrawals, and instant account transfers."
        actions={
          <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      {error && (
        <Card className="p-4 border-rose-500/30 bg-rose-500/5">
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
        </Card>
      )}

      {/* Balance Card */}
      <Card className="p-6 relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-0.5 bg-[#9A8050]" />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div className="flex items-start gap-4">
            <IconBadge tone="amber" size="lg">
              <Wallet className="w-6 h-6" />
            </IconBadge>
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-stone-500 dark:text-[#98968F]">
                <span>Available Balance ({currency})</span>
                <button
                  type="button"
                  onClick={() => setHideBalance((v) => !v)}
                  className="p-1 rounded-full hover:bg-stone-200/70 dark:hover:bg-white/[0.08] text-stone-600 dark:text-[#C4C1B8] transition-colors"
                  title={hideBalance ? 'Show balance' : 'Hide balance'}
                >
                  {hideBalance ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-3xl sm:text-4xl font-bold tracking-tight text-stone-900 dark:text-[#F1F0EC] mt-1.5 tabular-nums">
                {loading ? '—' : formatUsdCents(balanceCents, { hide: hideBalance })}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/pa/payments/deposit">
              <Button variant="gold" size="sm">
                <ArrowDownLeft className="w-3.5 h-3.5" />
                Deposit
              </Button>
            </Link>
            <Link href="/pa/payments/withdrawal">
              <Button variant="outline" size="sm">
                <ArrowUpRight className="w-3.5 h-3.5" />
                Withdraw
              </Button>
            </Link>
            <Link href="/pa/payments/transfer">
              <Button variant="blue" size="sm">
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Transfer
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {/* Recent Wallet Activity */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-stone-900 dark:text-[#F1F0EC]">
          Recent Wallet Activity
        </h2>
        <Link
          href="/pa/payments/history"
          className="text-xs font-semibold text-[#9A8050] dark:text-[#C2A773] hover:underline"
        >
          View all →
        </Link>
      </div>

      <Card className="divide-y divide-stone-200/70 dark:divide-white/[0.06] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-stone-500 dark:text-[#98968F]">
            Loading wallet activity...
          </div>
        ) : transactions.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-stone-500 dark:text-[#98968F]">
              No wallet transactions yet.
            </p>
          </div>
        ) : (
          transactions.map((tx) => {
            const isOutboundUserTransfer =
              tx.type === 'TRANSFER' &&
              tx.fromType === 'WALLET' &&
              tx.toType === 'WALLET' &&
              Boolean(userId && tx.toId && tx.toId !== userId);
            const isInbound = tx.toType === 'WALLET' && !isOutboundUserTransfer;
            return (
              <div
                key={tx.id}
                className="p-4 flex items-center justify-between gap-4 hover:bg-stone-200/35 dark:hover:bg-white/[0.025] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <IconBadge tone={isInbound ? 'emerald' : 'rose'} size="sm">
                    {isInbound ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </IconBadge>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-stone-900 dark:text-[#F1F0EC] truncate">
                        {TX_METHOD_LABEL[tx.method] || tx.method}
                      </span>
                      <Badge tone={statusTone(tx.status)}>{tx.status}</Badge>
                    </div>
                    <p className="text-xs text-stone-500 dark:text-[#98968F] mt-0.5 truncate">
                      <span className="font-mono">{tx.reference}</span> ·{' '}
                      {formatDateTime(tx.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p
                    className={`text-sm font-bold tabular-nums ${
                      isInbound
                        ? 'text-[#347D5F] dark:text-[#6AB896]'
                        : 'text-[#A1454D] dark:text-[#D98289]'
                    }`}
                  >
                    {isInbound ? '+' : '-'}
                    {formatUsdCents(tx.amountCents)}
                  </p>
                  <p className="text-[11px] font-medium text-stone-500 dark:text-[#98968F]">
                    {tx.type}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </Card>
    </div>
  );
}
