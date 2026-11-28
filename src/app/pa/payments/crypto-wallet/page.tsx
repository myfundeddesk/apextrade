'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import {
  Badge,
  Button,
  Card,
  Modal,
  PageHeader,
} from '@/components/ui/AppleUI';
import { TX_METHOD_LABEL } from '@/lib/types';

interface CryptoMethod {
  id: string;
  name: string;
  kind: string;
  depositEnabled: boolean;
  minCents: number;
  maxCents: number;
  feePercent: number;
  processingTime: string;
  instructions: string;
  receiveDetails: {
    address?: string;
    network?: string;
    [key: string]: string | undefined;
  };
}

interface CryptoQuote {
  symbol: string;
  name: string;
  digits: number;
  bid: number;
  ask: number;
  mid: number;
  changePct: number;
  marketOpen: boolean;
}

interface TradingAccount {
  id: string;
  number: number;
  type: string;
  mode: 'REAL' | 'DEMO';
  status: string;
  balanceCents: number;
}

export default function CryptoWalletPage() {
  const [methods, setMethods] = useState<CryptoMethod[]>([]);
  const [quotes, setQuotes] = useState<CryptoQuote[]>([]);
  const [accounts, setAccounts] = useState<TradingAccount[]>([]);
  const [walletCents, setWalletCents] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [modalMethod, setModalMethod] = useState<CryptoMethod | null>(null);
  const [targetType, setTargetType] = useState<'WALLET' | 'ACCOUNT'>('WALLET');
  const [targetId, setTargetId] = useState('');
  const [amountUsd, setAmountUsd] = useState('100');
  const [externalRef, setExternalRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successRef, setSuccessRef] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mRes, qRes, aRes, meRes] = await Promise.all([
        apiFetch<{ methods: CryptoMethod[] }>('/api/payments/methods'),
        apiFetch<{ quotes: CryptoQuote[] }>('/api/market/quotes?category=CRYPTO'),
        apiFetch<{ accounts: TradingAccount[] }>('/api/accounts'),
        apiFetch<{ wallet?: { balanceCents: number } }>('/api/auth/me'),
      ]);
      setMethods((mRes.methods || []).filter((m) => m.kind === 'CRYPTO'));
      setQuotes(qRes.quotes || []);
      const realAccs = (aRes.accounts || []).filter(
        (a) => a.mode === 'REAL' && a.status === 'ACTIVE'
      );
      setAccounts(realAccs);
      if (realAccs.length > 0 && !targetId) setTargetId(realAccs[0].id);
      setWalletCents(meRes.wallet?.balanceCents ?? 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load crypto wallet data.');
    } finally {
      setLoading(false);
    }
  }, [targetId]);

  useEffect(() => {
    load();
  }, [load]);

  const copyAddress = async (id: string, addr: string) => {
    try {
      await navigator.clipboard.writeText(addr);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      /* ignore */
    }
  };

  const openQuickDeposit = (m: CryptoMethod) => {
    setModalMethod(m);
    setFormError('');
    setSuccessRef(null);
    setExternalRef('');
    setAmountUsd(String(Math.max(50, Math.ceil(m.minCents / 100))));
  };

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalMethod) return;
    setFormError('');

    const parsedAmount = Number(amountUsd);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Enter a valid USD amount.');
      return;
    }
    if (!externalRef.trim()) {
      setFormError('Enter your blockchain transaction hash.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ transaction?: { reference: string } }>(
        '/api/payments/deposit',
        {
          method: 'POST',
          body: JSON.stringify({
            methodId: modalMethod.id,
            amountUsd: parsedAmount,
            targetType,
            targetId: targetType === 'ACCOUNT' ? targetId : undefined,
            externalRef: externalRef.trim(),
          }),
        }
      );
      setSuccessRef(res.transaction?.reference || 'Submitted');
      setExternalRef('');
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Deposit failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader
        title="Crypto Wallet & Addresses"
        subtitle="Live crypto market rates and verified deposit addresses for your USD wallet."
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

      {error && (
        <Card className="p-4 mb-6 border-[#FF3B30]/30">
          <p className="text-sm text-[#D70015] dark:text-[#FF453A]">{error}</p>
        </Card>
      )}

      {/* Funding Wallet Balance Strip */}
      <Card className="p-5 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center text-zinc-900 dark:text-white">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">USD Funding Wallet</p>
            <p className="text-xl font-semibold text-zinc-900 dark:text-white tabular-nums">
              {formatUsdCents(walletCents)}
            </p>
          </div>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Crypto deposits are credited in USD at confirmation.
        </p>
      </Card>

      {/* Live Crypto Quotes */}
      {quotes.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3">
            Live Crypto Markets
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {quotes.map((q) => (
              <Card key={q.symbol} className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                    {q.symbol}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">{q.name}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white tabular-nums">
                    ${q.mid.toFixed(q.digits)}
                  </p>
                  <Badge tone={q.changePct >= 0 ? 'green' : 'red'}>
                    {q.changePct >= 0 ? '+' : ''}
                    {q.changePct.toFixed(2)}%
                  </Badge>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Deposit Addresses */}
      <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3">
        Deposit Addresses
      </h2>
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="p-5 h-28 animate-pulse">
              <div className="h-4 w-40 bg-black/[0.06] dark:bg-white/[0.08] rounded mb-3" />
              <div className="h-3 w-72 bg-black/[0.04] dark:bg-white/[0.05] rounded" />
            </Card>
          ))}
        </div>
      ) : methods.length === 0 ? (
        <Card className="p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
          No crypto deposit addresses are currently configured.
        </Card>
      ) : (
        <div className="space-y-3">
          {methods.map((m) => {
            const addr = m.receiveDetails?.address || 'Not configured';
            const network = m.receiveDetails?.network || m.id;
            return (
              <Card key={m.id} className="p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-zinc-900 dark:text-white">
                        {TX_METHOD_LABEL[m.id] || m.name}
                      </h3>
                      <Badge tone="neutral">{network}</Badge>
                      <Badge tone={m.feePercent === 0 ? 'green' : 'neutral'}>
                        {m.feePercent === 0 ? '0% Fee' : `${m.feePercent}% Fee`}
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Min {formatUsdCents(m.minCents)} · Max {formatUsdCents(m.maxCents)} ·{' '}
                      {m.processingTime}
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <code className="text-xs font-mono px-2.5 py-1 rounded-lg bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] text-zinc-900 dark:text-white truncate max-w-md">
                        {addr}
                      </code>
                      {m.receiveDetails?.address && (
                        <button
                          type="button"
                          onClick={() => copyAddress(m.id, addr)}
                          className="p-1.5 rounded-lg hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-zinc-500"
                          title="Copy address"
                        >
                          {copiedId === m.id ? (
                            <Check className="w-4 h-4 text-[#34C759]" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    <Button
                      size="sm"
                      disabled={!m.depositEnabled}
                      onClick={() => openQuickDeposit(m)}
                    >
                      <ArrowDownLeft className="w-3.5 h-3.5" />
                      Quick Deposit
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Quick Deposit Modal */}
      <Modal
        open={Boolean(modalMethod)}
        onClose={() => setModalMethod(null)}
        title={
          modalMethod
            ? `Deposit ${TX_METHOD_LABEL[modalMethod.id] || modalMethod.name}`
            : 'Quick Crypto Deposit'
        }
      >
        {modalMethod && (
          <form onSubmit={handleDeposit} className="space-y-4">
            {successRef && (
              <div className="p-3.5 rounded-xl bg-[#34C759]/10 border border-[#34C759]/25 space-y-1.5">
                <p className="text-sm font-semibold text-[#248A3D] dark:text-[#30D158]">
                  Deposit Submitted ({successRef})
                </p>
                <Link
                  href="/pa/payments/history"
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-900 dark:text-white underline"
                >
                  View in Transaction History <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            )}

            {formError && (
              <div className="p-3 rounded-xl bg-[#FF3B30]/10 border border-[#FF3B30]/25 text-xs text-[#D70015] dark:text-[#FF453A]">
                {formError}
              </div>
            )}

            {modalMethod.receiveDetails?.address && (
              <div className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] space-y-1">
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Send to ({modalMethod.receiveDetails.network || modalMethod.name})
                </p>
                <p className="text-xs font-mono text-zinc-900 dark:text-white break-all">
                  {modalMethod.receiveDetails.address}
                </p>
              </div>
            )}

            {modalMethod.instructions && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {modalMethod.instructions}
              </p>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Credit To
              </label>
              <select
                value={targetType === 'WALLET' ? 'WALLET' : targetId}
                onChange={(e) => {
                  if (e.target.value === 'WALLET') {
                    setTargetType('WALLET');
                  } else {
                    setTargetType('ACCOUNT');
                    setTargetId(e.target.value);
                  }
                }}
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

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Amount (USD equivalent)
              </label>
              <input
                type="number"
                step="0.01"
                min={modalMethod.minCents / 100}
                max={modalMethod.maxCents / 100}
                value={amountUsd}
                onChange={(e) => setAmountUsd(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white tabular-nums focus:outline-none"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Transaction Hash *
              </label>
              <input
                type="text"
                value={externalRef}
                onChange={(e) => setExternalRef(e.target.value)}
                placeholder="Paste blockchain TxID / hash"
                maxLength={160}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white font-mono focus:outline-none"
                required
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button variant="secondary" onClick={() => setModalMethod(null)}>
                Close
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Deposit'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
