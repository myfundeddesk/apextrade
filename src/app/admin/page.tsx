'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Shield, Sliders, Users, X } from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import { TX_METHOD_LABEL } from '@/lib/types';
import {
  Badge,
  Button,
  Card,
  Modal,
  PageHeader,
  SegmentedControl,
  Switch,
} from '@/components/ui/AppleUI';

type AdminTab = 'OVERVIEW' | 'KYC' | 'TRANSACTIONS' | 'USERS' | 'SETTINGS';

interface AdminOverview {
  stats: {
    totalUsers: number;
    pendingKycCount: number;
    pendingDepositsCount: number;
    pendingWithdrawalsCount: number;
    openPositionsCount: number;
  };
  users: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: 'USER' | 'ADMIN';
    status: 'ACTIVE' | 'SUSPENDED';
    kycStatus: string;
    walletBalanceCents: number;
    accountsCount: number;
    createdAt: string;
  }[];
  pendingKyc: {
    id: string;
    type: string;
    originalName: string;
    sizeBytes: number;
    status: string;
    createdAt: string;
    user: { id: string; email: string; firstName: string; lastName: string };
  }[];
  pendingTx: {
    id: string;
    reference: string;
    type: 'DEPOSIT' | 'WITHDRAWAL';
    method: string;
    amountCents: number;
    feeCents: number;
    createdAt: string;
    details: Record<string, unknown>;
    user: { id: string; email: string; firstName: string; lastName: string };
  }[];
  recentTx: {
    id: string;
    reference: string;
    type: string;
    status: string;
    method: string;
    amountCents: number;
    createdAt: string;
    user: { email: string; firstName: string; lastName: string };
  }[];
  settings: Record<string, unknown>;
}

const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-black/50 border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-white transition-colors';

export default function AdminConsolePage() {
  const [tab, setTab] = useState<AdminTab>('OVERVIEW');
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Credit user modal
  const [creditUser, setCreditUser] = useState<AdminOverview['users'][number] | null>(null);
  const [creditUsd, setCreditUsd] = useState('100');
  const [creditNote, setCreditNote] = useState('Admin wallet credit');

  // Settings state
  const [stopOutPct, setStopOutPct] = useState(20);
  const [marginCallPct, setMarginCallPct] = useState(60);
  const [kycWithdraw, setKycWithdraw] = useState(true);
  const [kycTransfer, setKycTransfer] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiFetch<AdminOverview>('/api/admin/overview');
      setData(res);
      setForbidden(false);
      setStopOutPct(Number(res.settings['risk.stopOutLevel'] ?? 20));
      setMarginCallPct(Number(res.settings['risk.marginCallLevel'] ?? 60));
      setKycWithdraw(Boolean(res.settings['kyc.requiredForWithdrawal'] ?? true));
      setKycTransfer(Boolean(res.settings['kyc.requiredForTransferToUser'] ?? true));
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to load admin console.';
      if (msg.toLowerCase().includes('admin') || msg.includes('401') || msg.includes('403')) {
        setForbidden(true);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function handleKycDecision(documentId: string, decision: 'APPROVED' | 'REJECTED') {
    const note =
      decision === 'REJECTED'
        ? window.prompt('Optional rejection reason for the client:') || undefined
        : undefined;
    setBusyId(documentId);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/admin/kyc', {
        method: 'POST',
        body: JSON.stringify({ documentId, decision, note }),
      });
      setNotice(`KYC document ${decision.toLowerCase()}.`);
      await loadOverview();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to process KYC.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleTxDecision(transactionId: string, decision: 'APPROVE' | 'REJECT') {
    const adminNote =
      decision === 'REJECT'
        ? window.prompt('Optional rejection note:') || undefined
        : undefined;
    setBusyId(transactionId);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/admin/transactions', {
        method: 'POST',
        body: JSON.stringify({ transactionId, decision, adminNote }),
      });
      setNotice(`Transaction ${decision === 'APPROVE' ? 'approved' : 'rejected'}.`);
      await loadOverview();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to process transaction.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleUserStatus(user: AdminOverview['users'][number]) {
    const nextStatus = user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setBusyId(user.id);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/admin/users', {
        method: 'PATCH',
        body: JSON.stringify({ userId: user.id, status: nextStatus }),
      });
      setNotice(`${user.email} is now ${nextStatus}.`);
      await loadOverview();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update user.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!creditUser) return;
    const amount = Number(creditUsd);
    if (!amount || amount <= 0) {
      setError('Enter a positive USD amount.');
      return;
    }
    setBusyId(creditUser.id);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/admin/users', {
        method: 'PATCH',
        body: JSON.stringify({
          userId: creditUser.id,
          adjustWalletUsd: amount,
          note: creditNote,
        }),
      });
      setNotice(`Credited $${amount.toFixed(2)} to ${creditUser.email}.`);
      setCreditUser(null);
      await loadOverview();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to credit wallet.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          'risk.stopOutLevel': Number(stopOutPct),
          'risk.marginCallLevel': Number(marginCallPct),
          'kyc.requiredForWithdrawal': kycWithdraw,
          'kyc.requiredForTransferToUser': kycTransfer,
        }),
      });
      setNotice('Platform risk and compliance settings saved.');
      await loadOverview();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-black text-zinc-900 dark:text-white">
      {/* Floating Pill Header */}
      <header className="sticky top-4 z-30 max-w-6xl mx-auto px-4">
        <div className="h-14 px-4 rounded-full bg-white/90 dark:bg-[#1C1C1E]/90 backdrop-blur-md border border-black/[0.08] dark:border-white/[0.1] shadow-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-zinc-900 dark:text-white" />
            <span className="text-sm font-semibold tracking-tight">ApexTrade Admin Console</span>
          </div>
          <Link href="/pa/trading/accounts">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Personal Area
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {loading ? (
          <Card className="p-10 text-center text-sm text-zinc-500">Loading admin console…</Card>
        ) : forbidden ? (
          <Card className="p-10 text-center space-y-3">
            <h1 className="text-lg font-semibold">Admin Access Required</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Your account does not have the ADMIN role required to view this console.
            </p>
            <div className="pt-2">
              <Link href="/pa/trading/accounts">
                <Button>Return to Personal Area</Button>
              </Link>
            </div>
          </Card>
        ) : data ? (
          <>
            <PageHeader
              title="Operations & Risk Control"
              subtitle="Review KYC submissions, approve funding requests, manage users, and configure platform risk."
            />

            {error && (
              <div className="rounded-xl border border-[#FF3B30]/30 bg-[#FF3B30]/10 px-4 py-3 text-sm text-[#D70015] dark:text-[#FF453A]">
                {error}
              </div>
            )}
            {notice && (
              <div className="rounded-xl border border-[#34C759]/30 bg-[#34C759]/10 px-4 py-3 text-sm text-[#248A3D] dark:text-[#30D158]">
                {notice}
              </div>
            )}

            <div className="overflow-x-auto pb-1">
              <SegmentedControl<AdminTab>
                value={tab}
                onChange={setTab}
                options={[
                  { label: 'Overview & Pending Approvals', value: 'OVERVIEW' },
                  { label: 'KYC Queue', value: 'KYC', count: data.stats.pendingKycCount },
                  {
                    label: 'Deposits & Withdrawals',
                    value: 'TRANSACTIONS',
                    count: data.stats.pendingDepositsCount + data.stats.pendingWithdrawalsCount,
                  },
                  { label: 'Users', value: 'USERS', count: data.stats.totalUsers },
                  { label: 'Settings', value: 'SETTINGS' },
                ]}
              />
            </div>

            {tab === 'OVERVIEW' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                  <Card className="p-5">
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">Total Users</p>
                    <p className="text-2xl font-semibold mt-1 tabular-nums">{data.stats.totalUsers}</p>
                  </Card>
                  <Card className="p-5">
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">Pending KYC</p>
                    <p className="text-2xl font-semibold mt-1 tabular-nums">{data.stats.pendingKycCount}</p>
                  </Card>
                  <Card className="p-5">
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">Pending Deposits</p>
                    <p className="text-2xl font-semibold mt-1 tabular-nums">
                      {data.stats.pendingDepositsCount}
                    </p>
                  </Card>
                  <Card className="p-5">
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">Pending Withdrawals</p>
                    <p className="text-2xl font-semibold mt-1 tabular-nums">
                      {data.stats.pendingWithdrawalsCount}
                    </p>
                  </Card>
                  <Card className="p-5 col-span-2 lg:col-span-1">
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">Open Positions</p>
                    <p className="text-2xl font-semibold mt-1 tabular-nums">
                      {data.stats.openPositionsCount}
                    </p>
                  </Card>
                </div>

                <Card className="overflow-hidden">
                  <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08]">
                    <h2 className="text-base font-semibold">Recent Ledger Activity</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs text-zinc-500">
                        <tr>
                          <th className="px-6 py-3 font-medium">Reference</th>
                          <th className="px-6 py-3 font-medium">Client</th>
                          <th className="px-6 py-3 font-medium">Type</th>
                          <th className="px-6 py-3 font-medium">Amount</th>
                          <th className="px-6 py-3 font-medium">Status</th>
                          <th className="px-6 py-3 font-medium">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                        {data.recentTx.slice(0, 15).map((tx) => (
                          <tr key={tx.id}>
                            <td className="px-6 py-3 font-mono text-xs">{tx.reference}</td>
                            <td className="px-6 py-3 text-xs">{tx.user.email}</td>
                            <td className="px-6 py-3 text-xs">{tx.type}</td>
                            <td className="px-6 py-3 font-medium tabular-nums">
                              {formatUsdCents(tx.amountCents)}
                            </td>
                            <td className="px-6 py-3">
                              <Badge
                                tone={
                                  tx.status === 'COMPLETED'
                                    ? 'green'
                                    : tx.status === 'PENDING'
                                    ? 'amber'
                                    : 'red'
                                }
                              >
                                {tx.status}
                              </Badge>
                            </td>
                            <td className="px-6 py-3 text-xs text-zinc-500">
                              {formatDateTime(tx.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            )}

            {tab === 'KYC' && (
              <Card className="overflow-hidden">
                <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08]">
                  <h2 className="text-base font-semibold">Pending KYC Documents</h2>
                </div>
                {data.pendingKyc.length === 0 ? (
                  <div className="px-6 py-10 text-center text-sm text-zinc-500">
                    All KYC submissions have been reviewed.
                  </div>
                ) : (
                  <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                    {data.pendingKyc.map((doc) => (
                      <div
                        key={doc.id}
                        className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold">
                              {doc.user.firstName} {doc.user.lastName}
                            </span>
                            <Badge tone="amber">{doc.type}</Badge>
                          </div>
                          <p className="text-xs text-zinc-500">
                            {doc.user.email} · {doc.originalName} ({Math.max(1, Math.round(doc.sizeBytes / 1024))} KB) ·{' '}
                            {formatDateTime(doc.createdAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            size="sm"
                            disabled={busyId === doc.id}
                            onClick={() => handleKycDecision(doc.id, 'APPROVED')}
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={busyId === doc.id}
                            onClick={() => handleKycDecision(doc.id, 'REJECTED')}
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {tab === 'TRANSACTIONS' && (
              <Card className="overflow-hidden">
                <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08]">
                  <h2 className="text-base font-semibold">Pending Deposits & Withdrawals</h2>
                </div>
                {data.pendingTx.length === 0 ? (
                  <div className="px-6 py-10 text-center text-sm text-zinc-500">
                    No pending funding requests.
                  </div>
                ) : (
                  <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                    {data.pendingTx.map((tx) => (
                      <div
                        key={tx.id}
                        className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-zinc-400">{tx.reference}</span>
                            <Badge tone={tx.type === 'DEPOSIT' ? 'green' : 'amber'}>{tx.type}</Badge>
                            <span className="text-sm font-semibold tabular-nums">
                              {formatUsdCents(tx.amountCents)}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-500">
                            {tx.user.firstName} {tx.user.lastName} ({tx.user.email}) ·{' '}
                            {TX_METHOD_LABEL[tx.method] || tx.method} · {formatDateTime(tx.createdAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            size="sm"
                            disabled={busyId === tx.id}
                            onClick={() => handleTxDecision(tx.id, 'APPROVE')}
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={busyId === tx.id}
                            onClick={() => handleTxDecision(tx.id, 'REJECT')}
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {tab === 'USERS' && (
              <Card className="overflow-hidden">
                <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center gap-2">
                  <Users className="w-4 h-4 text-zinc-500" />
                  <h2 className="text-base font-semibold">Client Directory</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs text-zinc-500">
                      <tr>
                        <th className="px-6 py-3 font-medium">User</th>
                        <th className="px-6 py-3 font-medium">Role</th>
                        <th className="px-6 py-3 font-medium">Status</th>
                        <th className="px-6 py-3 font-medium">KYC</th>
                        <th className="px-6 py-3 font-medium">Wallet</th>
                        <th className="px-6 py-3 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                      {data.users.map((u) => (
                        <tr key={u.id}>
                          <td className="px-6 py-3.5">
                            <p className="font-medium">
                              {u.firstName} {u.lastName}
                            </p>
                            <p className="text-xs text-zinc-500">{u.email}</p>
                          </td>
                          <td className="px-6 py-3.5">
                            <Badge tone={u.role === 'ADMIN' ? 'blue' : 'neutral'}>{u.role}</Badge>
                          </td>
                          <td className="px-6 py-3.5">
                            <Badge tone={u.status === 'ACTIVE' ? 'green' : 'red'}>{u.status}</Badge>
                          </td>
                          <td className="px-6 py-3.5 text-xs">{u.kycStatus}</td>
                          <td className="px-6 py-3.5 font-medium tabular-nums">
                            {formatUsdCents(u.walletBalanceCents)}
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <div className="inline-flex items-center gap-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  setCreditUser(u);
                                  setCreditUsd('100');
                                  setCreditNote('Admin wallet credit');
                                }}
                              >
                                Credit Wallet
                              </Button>
                              <Button
                                variant={u.status === 'ACTIVE' ? 'danger' : 'outline'}
                                size="sm"
                                disabled={busyId === u.id}
                                onClick={() => handleToggleUserStatus(u)}
                              >
                                {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {tab === 'SETTINGS' && (
              <Card className="p-6 max-w-2xl">
                <div className="flex items-center gap-2 mb-5">
                  <Sliders className="w-4 h-4 text-zinc-500" />
                  <h2 className="text-base font-semibold">Risk & Compliance Settings</h2>
                </div>
                <form onSubmit={handleSaveSettings} className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                        Stop-Out Level (%)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={100}
                        value={stopOutPct}
                        onChange={(e) => setStopOutPct(Number(e.target.value))}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                        Margin Call Level (%)
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={200}
                        value={marginCallPct}
                        onChange={(e) => setMarginCallPct(Number(e.target.value))}
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] border-y border-black/[0.06] dark:border-white/[0.08]">
                    <div className="py-3.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium">Require KYC for Withdrawals</p>
                        <p className="text-xs text-zinc-500">
                          Block external withdrawals until user KYC is APPROVED.
                        </p>
                      </div>
                      <Switch checked={kycWithdraw} onChange={setKycWithdraw} />
                    </div>
                    <div className="py-3.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium">Require KYC for P2P Transfers</p>
                        <p className="text-xs text-zinc-500">
                          Require approved KYC before transferring funds to another user.
                        </p>
                      </div>
                      <Switch checked={kycTransfer} onChange={setKycTransfer} />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button type="submit" disabled={savingSettings}>
                      {savingSettings ? 'Saving…' : 'Save Settings'}
                    </Button>
                  </div>
                </form>
              </Card>
            )}
          </>
        ) : null}
      </main>

      <Modal
        open={!!creditUser}
        onClose={() => setCreditUser(null)}
        title={creditUser ? `Credit Wallet · ${creditUser.email}` : 'Credit Wallet'}
      >
        <form onSubmit={handleCreditSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Amount (USD)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={creditUsd}
              onChange={(e) => setCreditUsd(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Admin Note
            </label>
            <input
              type="text"
              maxLength={200}
              value={creditNote}
              onChange={(e) => setCreditNote(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreditUser(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!!busyId}>
              {busyId ? 'Crediting…' : 'Credit Wallet'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
