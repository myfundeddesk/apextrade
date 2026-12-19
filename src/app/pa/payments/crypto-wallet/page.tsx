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
      setTargetId((prev) => prev || realAccs[0]?.id || '');
      setWalletCents(meRes.wallet?.balanceCents ?? 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load crypto wallet data.');
    } finally {
      setLoading(false);
    }
  }, []);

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
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Crypto Wallet & Addresses"
        subtitle="Live crypto market rates and verified deposit addresses for your USD wallet."
        actions={
          <div className="flex flex-wrap items-center gap-2">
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
        <Card className="p-4 border-[#C9626A]/35 bg-[#C9626A]/10">
          <p className="text-sm text-[#A1454D] dark:text-[#D98289]">{error}</p>
        </Card>
      )}

      {/* Funding Wallet Balance Strip */}
      <Card className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-0.5 bg-[#9A8050]" />
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-[#9A8050]/15 text-[#9A8050] dark:text-[#C2A773] flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-stone-500 dark:text-[#98968F]">USD Funding Wallet</p>
            <p className="text-xl font-bold text-stone-900 dark:text-[#F1F0EC] tabular-nums">
              {formatUsdCents(walletCents)}
            </p>
          </div>
        </div>
        <p className="text-xs text-stone-500 dark:text-[#98968F]">
          Crypto deposits are credited in USD at confirmation.
        </p>
      </Card>

      {/* Live Crypto Quotes */}
      {quotes.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-[#98968F] mb-3">
            Live Crypto Markets
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {quotes.map((q) => {
              const digits = typeof q.digits === 'number' ? q.digits : 2;
              const mid = Number.isFinite(q.mid) ? q.mid : 0;
              const chg = Number.isFinite(q.changePct) ? q.changePct : 0;
              return (
                <Card key={q.symbol} className="p-4 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-stone-900 dark:text-[#F1F0EC] truncate">
                      {q.symbol}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-[#98968F] truncate">{q.name}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold text-stone-900 dark:text-[#F1F0EC] tabular-nums">
                      ${mid.toFixed(digits)}
                    </p>
                    <Badge tone={chg >= 0 ? 'green' : 'red'}>
                      {chg >= 0 ? '+' : ''}
                      {chg.toFixed(2)}%
                    </Badge>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Deposit Addresses */}
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-[#98968F] mb-3">
          Deposit Addresses
        </h2>
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="p-5 h-28 animate-pulse">
                <div className="h-4 w-40 bg-stone-200 dark:bg-[#1A1A20] rounded mb-3" />
                <div className="h-3 w-72 bg-stone-200/70 dark:bg-[#1A1A20]/70 rounded" />
              </Card>
            ))}
          </div>
        ) : methods.length === 0 ? (
          <Card className="p-10 text-center text-sm text-stone-500 dark:text-[#98968F]">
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
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-stone-900 dark:text-[#F1F0EC]">
                          {TX_METHOD_LABEL[m.id] || m.name}
                        </h3>
                        <Badge tone="neutral">{network}</Badge>
                        <Badge tone={m.feePercent === 0 ? 'green' : 'amber'}>
                          {m.feePercent === 0 ? '0% Fee' : `${m.feePercent}% Fee`}
                        </Badge>
                      </div>
                      <p className="text-xs text-stone-500 dark:text-[#98968F]">
                        Min {formatUsdCents(m.minCents)} · Max {formatUsdCents(m.maxCents)} ·{' '}
                        {m.processingTime}
                      </p>
                      <div className="flex items-center gap-2 pt-1 min-w-0">
                        <code className="text-xs font-mono px-2.5 py-1.5 rounded-lg bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/70 dark:border-white/[0.08] text-stone-900 dark:text-[#F1F0EC] break-all sm:truncate min-w-0">
                          {addr}
                        </code>
                        {m.receiveDetails?.address && (
                          <button
                            type="button"
                            onClick={() => copyAddress(m.id, addr)}
                            className="p-1.5 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.08] text-stone-500 dark:text-[#98968F] shrink-0"
                            title="Copy address"
                          >
                            {copiedId === m.id ? (
                              <Check className="w-4 h-4 text-[#4DA37E]" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        )}
                      </div>
                      {m.instructions && (
                        <p className="text-[11px] text-stone-500 dark:text-[#98968F] pt-0.5">
                          {m.instructions}
                        </p>
                      )}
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
      </div>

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
              <div className="p-3.5 rounded-xl bg-[#4DA37E]/10 border border-[#4DA37E]/30 space-y-1.5">
                <p className="text-sm font-semibold text-[#347D5F] dark:text-[#6AB896]">
                  Deposit Submitted ({successRef})
                </p>
                <Link
                  href="/pa/payments/history"
                  className="inline-flex items-center gap-1 text-xs font-medium text-stone-900 dark:text-[#F1F0EC] underline"
                >
                  View in Transaction History <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            )}

            {formError && (
              <div className="p-3 rounded-xl bg-[#C9626A]/10 border border-[#C9626A]/30 text-xs text-[#A1454D] dark:text-[#D98289]">
                {formError}
              </div>
            )}

            {modalMethod.receiveDetails && Object.keys(modalMethod.receiveDetails).length > 0 && (
              <div className="p-3.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/70 dark:border-white/[0.08] space-y-1.5">
                {Object.entries(modalMethod.receiveDetails)
                  .filter(([, v]) => v != null && String(v).trim() !== '')
                  .map(([k, v]) => (
                    <div key={k} className="text-xs">
                      <span className="text-[11px] font-medium text-stone-500 dark:text-[#98968F] capitalize">
                        {k.replace(/([A-Z])/g, ' $1').trim()}:{' '}
                      </span>
                      <span className="font-mono text-stone-900 dark:text-[#F1F0EC] break-all">
                        {String(v)}
                      </span>
                    </div>
                  ))}
              </div>
            )}

            {modalMethod.instructions && (
              <p className="text-xs text-stone-500 dark:text-[#98968F] leading-relaxed">
                {modalMethod.instructions}
              </p>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-stone-600 dark:text-[#98968F]">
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
                className="w-full h-11 px-3.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.1] text-sm text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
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
              <label className="block text-xs font-medium text-stone-600 dark:text-[#98968F]">
                Amount (USD equivalent)
              </label>
              <input
                type="number"
                step="0.01"
                min={modalMethod.minCents / 100}
                max={modalMethod.maxCents / 100}
                value={amountUsd}
                onChange={(e) => setAmountUsd(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.1] text-sm text-stone-900 dark:text-[#F1F0EC] tabular-nums focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-stone-600 dark:text-[#98968F]">
                Transaction Hash *
              </label>
              <input
                type="text"
                value={externalRef}
                onChange={(e) => setExternalRef(e.target.value)}
                placeholder="Paste blockchain TxID / hash"
                maxLength={160}
                className="w-full h-11 px-3.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.1] text-sm text-stone-900 dark:text-[#F1F0EC] font-mono focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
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
