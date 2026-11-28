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
import { Badge, Button, Card, PageHeader } from '@/components/ui/AppleUI';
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
  toType: string | null;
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
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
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
        <Card className="p-4 mb-6 border-[#FF3B30]/30">
          <p className="text-sm text-[#D70015] dark:text-[#FF453A]">{error}</p>
        </Card>
      )}

      {/* Balance Card */}
      <Card className="p-6 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <Wallet className="w-4 h-4" />
              <span>Available Balance ({currency})</span>
              <button
                type="button"
                onClick={() => setHideBalance((v) => !v)}
                className="p-1 rounded-full hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
                title={hideBalance ? 'Show balance' : 'Hide balance'}
              >
                {hideBalance ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
            </div>
            <p className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900 dark:text-white mt-2 tabular-nums">
              {loading ? '—' : formatUsdCents(balanceCents, { hide: hideBalance })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/pa/payments/deposit">
              <Button size="sm">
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
              <Button variant="secondary" size="sm">
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Transfer
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {/* Recent Wallet Activity */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
          Recent Wallet Activity
        </h2>
        <Link
          href="/pa/payments/history"
          className="text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
        >
          View all
        </Link>
      </div>

      <Card className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
        {loading ? (
          <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Loading wallet activity...
          </div>
        ) : transactions.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              No wallet transactions yet.
            </p>
          </div>
        ) : (
          transactions.map((tx) => {
            const isInbound = tx.toType === 'WALLET';
            return (
              <div
                key={tx.id}
                className="p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-zinc-900 dark:text-white">
                      {TX_METHOD_LABEL[tx.method] || tx.method}
                    </span>
                    <Badge tone={statusTone(tx.status)}>{tx.status}</Badge>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    <span className="font-mono">{tx.reference}</span> · {formatDateTime(tx.createdAt)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p
                    className={`text-sm font-semibold tabular-nums ${
                      isInbound
                        ? 'text-[#248A3D] dark:text-[#30D158]'
                        : 'text-zinc-900 dark:text-white'
                    }`}
                  >
                    {isInbound ? '+' : '-'}
                    {formatUsdCents(tx.amountCents)}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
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
