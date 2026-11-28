'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  RefreshCw,
  Send,
  Wallet,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  SegmentedControl,
} from '@/components/ui/AppleUI';
import type { KycStatus } from '@/lib/types';

interface TradingAccount {
  id: string;
  number: number;
  type: string;
  mode: 'REAL' | 'DEMO';
  status: string;
  balanceCents: number;
  metrics?: { freeMarginCents: number };
}

interface MeResponse {
  user: { id: string; email: string; kycStatus: KycStatus } | null;
  wallet?: { balanceCents: number; currency: string };
}

export default function TransferPage() {
  const [mode, setMode] = useState<'INTERNAL' | 'USER'>('INTERNAL');
  const [accounts, setAccounts] = useState<TradingAccount[]>([]);
  const [walletCents, setWalletCents] = useState(0);
  const [kycStatus, setKycStatus] = useState<KycStatus>('NONE');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [fromEndpoint, setFromEndpoint] = useState('WALLET');
  const [toEndpoint, setToEndpoint] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [amountUsd, setAmountUsd] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successRef, setSuccessRef] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [meRes, aRes] = await Promise.all([
        apiFetch<MeResponse>('/api/auth/me'),
        apiFetch<{ accounts: TradingAccount[] }>('/api/accounts'),
      ]);
      const realAccs = (aRes.accounts || []).filter(
        (a) => a.mode === 'REAL' && a.status === 'ACTIVE'
      );
      setAccounts(realAccs);
      setWalletCents(meRes.wallet?.balanceCents ?? 0);
      setKycStatus(meRes.user?.kycStatus ?? 'NONE');
      setToEndpoint((prev) => {
        if (prev) return prev;
        return realAccs[0]?.id || 'WALLET';
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load balances.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const getAvailableCents = (endpoint: string) => {
    if (endpoint === 'WALLET') return walletCents;
    const acc = accounts.find((a) => a.id === endpoint);
    return acc?.metrics?.freeMarginCents ?? acc?.balanceCents ?? 0;
  };

  const handleSwap = () => {
    const prevFrom = fromEndpoint;
    const prevTo = toEndpoint;
    setFromEndpoint(prevTo || 'WALLET');
    setToEndpoint(prevFrom);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSuccessRef(null);

    const parsedAmount = Number(amountUsd);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 1) {
      setFormError('Minimum transfer is $1.00.');
      return;
    }

    const fromType = fromEndpoint === 'WALLET' ? 'WALLET' : 'ACCOUNT';
    const fromId = fromType === 'ACCOUNT' ? fromEndpoint : undefined;

    if (mode === 'INTERNAL') {
      const toType = toEndpoint === 'WALLET' ? 'WALLET' : 'ACCOUNT';
      const toId = toType === 'ACCOUNT' ? toEndpoint : undefined;
      if (fromType === toType && fromId === toId) {
        setFormError('Source and destination must be different.');
        return;
      }
      if (toType === 'ACCOUNT' && !toId) {
        setFormError('Select a destination trading account.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await apiFetch<{ transaction?: { reference: string } }>(
          '/api/payments/transfer',
          {
            method: 'POST',
            body: JSON.stringify({
              fromType,
              fromId,
              toType,
              toId,
              amountUsd: parsedAmount,
            }),
          }
        );
        setSuccessRef(res.transaction?.reference || 'Completed');
        setAmountUsd('');
        await load();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Transfer failed.');
      } finally {
        setSubmitting(false);
      }
    } else {
      if (!recipientEmail.trim()) {
        setFormError('Enter a recipient email address.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await apiFetch<{ transaction?: { reference: string } }>(
          '/api/payments/transfer',
          {
            method: 'POST',
            body: JSON.stringify({
              fromType,
              fromId,
              toType: 'USER',
              recipientEmail: recipientEmail.trim(),
              amountUsd: parsedAmount,
            }),
          }
        );
        setSuccessRef(res.transaction?.reference || 'Completed');
        setAmountUsd('');
        setRecipientEmail('');
        await load();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Transfer failed.');
      } finally {
        setSubmitting(false);
      }
    }
  };

  const availableCents = getAvailableCents(fromEndpoint);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader
        title="Transfer Funds"
        subtitle="Move funds instantly between your Funding Wallet, trading accounts, or another user."
        actions={
          <div className="flex items-center gap-2">
            <Link href="/pa/payments/history">
              <Button variant="outline" size="sm">
                History
              </Button>
            </Link>
            <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        }
      />

      <div className="mb-6">
        <SegmentedControl
          value={mode}
          onChange={(val) => {
            setMode(val);
            setFormError('');
            setSuccessRef(null);
          }}
          options={[
            { label: 'Between my accounts', value: 'INTERNAL' },
            { label: 'To another user', value: 'USER' },
          ]}
        />
      </div>

      {error && (
        <Card className="p-4 mb-6 border-[#FF3B30]/30">
          <p className="text-sm text-[#D70015] dark:text-[#FF453A]">{error}</p>
        </Card>
      )}

      {mode === 'USER' && !loading && kycStatus !== 'APPROVED' && (
        <Card className="p-4 mb-6 border-[#FF9500]/35">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#FF9500] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                  KYC verification required for user-to-user transfers
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Current status: {kycStatus}.
                </p>
              </div>
            </div>
            <Link href="/pa/settings/verification">
              <Button size="sm">Verify Identity</Button>
            </Link>
          </div>
        </Card>
      )}

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          {successRef && (
            <div className="p-4 rounded-xl bg-[#34C759]/10 border border-[#34C759]/25 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#248A3D] dark:text-[#30D158] shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-[#248A3D] dark:text-[#30D158]">
                    Transfer Completed ({successRef})
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300">
                    Balances have been updated immediately.
                  </p>
                </div>
              </div>
              <Link href="/pa/payments/history">
                <Button variant="outline" size="sm">
                  Receipt
                </Button>
              </Link>
            </div>
          )}

          {formError && (
            <div className="p-3.5 rounded-xl bg-[#FF3B30]/10 border border-[#FF3B30]/25 text-xs text-[#D70015] dark:text-[#FF453A]">
              {formError}
            </div>
          )}

          {/* From */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="font-medium text-zinc-600 dark:text-zinc-400">From</label>
              <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                Available: {formatUsdCents(availableCents)}
              </span>
            </div>
            <select
              value={fromEndpoint}
              onChange={(e) => setFromEndpoint(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:outline-none"
            >
              <option value="WALLET">
                Funding Wallet ({formatUsdCents(walletCents)})
              </option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  #{acc.number} · {acc.type} (Avail:{' '}
                  {formatUsdCents(acc.metrics?.freeMarginCents ?? acc.balanceCents)})
                </option>
              ))}
            </select>
          </div>

          {mode === 'INTERNAL' ? (
            <>
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleSwap}
                  className="h-9 w-9 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F5F7] dark:bg-[#2C2C2E] flex items-center justify-center text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors"
                  title="Swap source and destination"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  To
                </label>
                <select
                  value={toEndpoint}
                  onChange={(e) => setToEndpoint(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:outline-none"
                >
                  <option value="WALLET">
                    Funding Wallet ({formatUsdCents(walletCents)})
                  </option>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      #{acc.number} · {acc.type} ({formatUsdCents(acc.balanceCents)})
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Recipient Email Address
              </label>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="colleague@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:outline-none"
                required
              />
            </div>
          )}

          {/* Amount */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="font-medium text-zinc-600 dark:text-zinc-400">
                Amount (USD)
              </label>
              <button
                type="button"
                onClick={() => setAmountUsd((availableCents / 100).toFixed(2))}
                className="text-zinc-900 dark:text-white font-medium hover:underline"
              >
                Max
              </button>
            </div>
            <input
              type="number"
              step="0.01"
              min="1"
              value={amountUsd}
              onChange={(e) => setAmountUsd(e.target.value)}
              placeholder="0.00"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white tabular-nums focus:outline-none"
              required
            />
          </div>

          <div className="pt-2 flex items-center justify-between border-t border-black/[0.06] dark:border-white/[0.08]">
            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <Wallet className="w-4 h-4" />
              <span>0% internal transfer fee · Instant</span>
            </div>
            <Button
              type="submit"
              disabled={submitting || (mode === 'USER' && kycStatus !== 'APPROVED')}
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Transferring...' : 'Transfer Funds'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Account Balances Overview */}
      {accounts.length > 0 && (
        <div className="mt-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3">
            Real Trading Accounts
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {accounts.map((acc) => (
              <Card key={acc.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                    #{acc.number}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {acc.type}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white tabular-nums">
                    {formatUsdCents(acc.balanceCents)}
                  </p>
                  <Badge tone="neutral">REAL</Badge>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
