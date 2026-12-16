'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  Download,
  FileCheck2,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import { TX_METHOD_LABEL } from '@/lib/types';
import type { AdminKycDoc, AdminPaymentMethod, AdminTx } from './types';

function exportCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const csv = [
    headers.join(','),
    ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ============================================================================
 * TREASURY & PAYMENTS WORKSPACE
 * ============================================================================ */
export function TreasuryWorkspace({
  pendingTx,
  recentTx,
  paymentMethods,
  compact,
  onRefresh,
  onFlash,
}: {
  pendingTx: AdminTx[];
  recentTx: AdminTx[];
  paymentMethods: AdminPaymentMethod[];
  compact: boolean;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [subTab, setSubTab] = useState<'PENDING' | 'LEDGER' | 'RAILS'>('PENDING');
  const [txQuery, setTxQuery] = useState('');
  const [txType, setTxType] = useState('ALL');
  const [txStatus, setTxStatus] = useState('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [railEdits, setRailEdits] = useState<
    Record<string, { minUsd: string; maxUsd: string; feePercent: string; processingTime: string }>
  >({});

  const cellPy = compact ? 'py-2' : 'py-3';

  const decideTx = async (tx: AdminTx, decision: 'APPROVE' | 'REJECT') => {
    const adminNote =
      decision === 'REJECT'
        ? window.prompt(`Reject ${tx.type} ${tx.reference}? Enter reason (optional):`)
        : '';
    if (decision === 'REJECT' && adminNote === null) return;
    setBusyId(tx.id);
    try {
      await apiFetch('/api/admin/transactions', {
        method: 'POST',
        body: JSON.stringify({
          transactionId: tx.id,
          decision,
          adminNote: adminNote || '',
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

  const filteredLedger = useMemo(() => {
    const q = txQuery.trim().toLowerCase();
    return recentTx.filter((t) => {
      if (txType !== 'ALL' && t.type !== txType) return false;
      if (txStatus !== 'ALL' && t.status !== txStatus) return false;
      if (!q) return true;
      return (
        t.reference.toLowerCase().includes(q) ||
        t.user.email.toLowerCase().includes(q) ||
        `${t.user.firstName} ${t.user.lastName}`.toLowerCase().includes(q) ||
        t.method.toLowerCase().includes(q)
      );
    });
  }, [recentTx, txQuery, txType, txStatus]);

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Treasury & Payments</h1>
          <p className="text-xs text-slate-500 dark:text-[#8795A3] mt-1">
            Approve or reject pending deposits & withdrawals, audit the full ledger, and control payment rails live.
          </p>
        </div>
        <div className="inline-flex rounded-xl p-1 bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08]">
          {(
            [
              { id: 'PENDING', label: `Pending Queue (${pendingTx.length})` },
              { id: 'LEDGER', label: `Full Ledger (${recentTx.length})` },
              { id: 'RAILS', label: `Payment Rails (${paymentMethods.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                subTab === t.id
                  ? 'bg-[#C2A773] text-[#0C0C0E]'
                  : 'text-slate-500 dark:text-[#8795A3] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* PENDING QUEUE */}
      {subTab === 'PENDING' && (
        <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-zinc-50 dark:bg-[#0C0C0E] text-slate-500 dark:text-[#8795A3] border-b border-[#E6EBEF] dark:border-[#1F2730]">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">Ref / Type</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Trader</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Method / Ref</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Amount</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Submitted</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                {pendingTx.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500 dark:text-[#8795A3]">
                      All caught up — zero pending deposits or withdrawals.
                    </td>
                  </tr>
                ) : (
                  pendingTx.map((t) => (
                    <tr key={t.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.04]">
                      <td className={`px-4 ${cellPy}`}>
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold mb-0.5 ${
                            t.type === 'DEPOSIT'
                              ? 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]'
                              : 'bg-[#F59E0B]/15 text-[#F59E0B]'
                          }`}
                        >
                          {t.type}
                        </span>
                        <div className="font-mono font-semibold">{t.reference}</div>
                      </td>
                      <td className={`px-4 ${cellPy}`}>
                        <div className="font-semibold">
                          {t.user.firstName} {t.user.lastName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#8795A3]">
                          {t.user.email}
                        </div>
                      </td>
                      <td className={`px-4 ${cellPy}`}>
                        <div className="font-medium">{TX_METHOD_LABEL[t.method] || t.method}</div>
                        {t.externalRef && (
                          <div className="text-[11px] font-mono text-slate-500 truncate max-w-[180px]">
                            {t.externalRef}
                          </div>
                        )}
                      </td>
                      <td className={`px-4 ${cellPy} text-right font-mono font-bold text-sm`}>
                        {formatUsdCents(t.amountCents)}
                        {t.feeCents > 0 && (
                          <div className="text-[10px] font-normal text-slate-500">
                            Fee {formatUsdCents(t.feeCents)}
                          </div>
                        )}
                      </td>
                      <td className={`px-4 ${cellPy} text-slate-500 dark:text-[#8795A3]`}>
                        {formatDateTime(t.createdAt)}
                      </td>
                      <td className={`px-4 ${cellPy} text-right`}>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === t.id}
                            onClick={() => void decideTx(t, 'APPROVE')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C2A773] text-[#0C0C0E] hover:bg-[#22bd81] text-[11px] font-bold disabled:opacity-50"
                          >
                            <Check className="w-3 h-3" /> Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyId === t.id}
                            onClick={() => void decideTx(t, 'REJECT')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F43F5E]/15 text-[#F43F5E] hover:bg-[#F43F5E] hover:text-white text-[11px] font-bold disabled:opacity-50"
                          >
                            <X className="w-3 h-3" /> Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FULL TRANSACTION LEDGER */}
      {subTab === 'LEDGER' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={txQuery}
                onChange={(e) => setTxQuery(e.target.value)}
                placeholder="Search reference, trader, method…"
                className="w-full h-9 pl-9 pr-3 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-xs outline-none focus:border-[#2bd391]"
              />
            </div>
            <select
              value={txType}
              onChange={(e) => setTxType(e.target.value)}
              className="h-9 px-3 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-xs font-semibold"
            >
              <option value="ALL">All Types</option>
              <option value="DEPOSIT">Deposit</option>
              <option value="WITHDRAWAL">Withdrawal</option>
              <option value="TRANSFER">Transfer</option>
              <option value="ADJUSTMENT">Adjustment</option>
            </select>
            <select
              value={txStatus}
              onChange={(e) => setTxStatus(e.target.value)}
              className="h-9 px-3 rounded-xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] text-xs font-semibold"
            >
              <option value="ALL">All Statuses</option>
              <option value="COMPLETED">Completed</option>
              <option value="PENDING">Pending</option>
              <option value="REJECTED">Rejected</option>
            </select>
            <button
              type="button"
              onClick={() =>
                exportCsv(
                  `goltree-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Reference', 'Type', 'Status', 'Method', 'Amount USD', 'Trader Email', 'Note', 'Date'],
                  filteredLedger.map((t) => [
                    t.reference,
                    t.type,
                    t.status,
                    t.method,
                    (t.amountCents / 100).toFixed(2),
                    t.user.email,
                    t.adminNote || '',
                    t.createdAt,
                  ])
                )
              }
              className="ml-auto inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#C2A773] text-[#0C0C0E] text-xs font-bold hover:bg-[#9A8050] hover:text-white"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-zinc-50 dark:bg-[#0C0C0E] text-slate-500 dark:text-[#8795A3] border-b border-[#E6EBEF] dark:border-[#1F2730]">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold">Reference</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Type</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Trader</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Method</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Amount</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                  {filteredLedger.map((t) => (
                    <tr key={t.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.04]">
                      <td className={`px-4 ${cellPy} font-mono font-semibold`}>{t.reference}</td>
                      <td className={`px-4 ${cellPy} font-bold`}>{t.type}</td>
                      <td className={`px-4 ${cellPy}`}>
                        <div>{t.user.firstName} {t.user.lastName}</div>
                        <div className="text-[11px] text-slate-500 dark:text-[#8795A3]">{t.user.email}</div>
                      </td>
                      <td className={`px-4 ${cellPy}`}>{TX_METHOD_LABEL[t.method] || t.method}</td>
                      <td className={`px-4 ${cellPy} text-right font-mono font-bold`}>
                        {formatUsdCents(t.amountCents)}
                      </td>
                      <td className={`px-4 ${cellPy}`}>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            t.status === 'COMPLETED'
                              ? 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]'
                              : t.status === 'PENDING'
                              ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                              : 'bg-[#F43F5E]/15 text-[#F43F5E]'
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className={`px-4 ${cellPy} text-slate-500 dark:text-[#8795A3]`}>
                        {formatDateTime(t.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PAYMENT RAILS CONTROL */}
      {subTab === 'RAILS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {paymentMethods.map((pm) => {
            const draft = railEdits[pm.id];
            const minUsd = draft?.minUsd ?? (pm.minCents / 100).toFixed(0);
            const maxUsd = draft?.maxUsd ?? (pm.maxCents / 100).toFixed(0);
            const feePercent = draft?.feePercent ?? String(pm.feePercent);
            const processingTime = draft?.processingTime ?? pm.processingTime;

            const patch = (
              p: Partial<{ minUsd: string; maxUsd: string; feePercent: string; processingTime: string }>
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
              <div
                key={pm.id}
                className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-[#3B82F6]/15 text-[#3B82F6] flex items-center justify-center">
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-sm">{pm.name}</div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-[#8795A3]">
                        {pm.id} · {pm.kind}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-semibold">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <span>Dep</span>
                      <button
                        type="button"
                        disabled={busyId === pm.id}
                        onClick={() => void toggleRail(pm, 'depositEnabled')}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                          pm.depositEnabled ? 'bg-[#2bd391]' : 'bg-slate-300 dark:bg-[#2B3540]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            pm.depositEnabled ? 'translate-x-4.5' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <span>Wdr</span>
                      <button
                        type="button"
                        disabled={busyId === pm.id}
                        onClick={() => void toggleRail(pm, 'withdrawEnabled')}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                          pm.withdrawEnabled ? 'bg-[#3B82F6]' : 'bg-slate-300 dark:bg-[#2B3540]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            pm.withdrawEnabled ? 'translate-x-4.5' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">Min ($)</label>
                    <input
                      type="number"
                      min="0"
                      value={minUsd}
                      onChange={(e) => patch({ minUsd: e.target.value })}
                      className="w-full h-8 px-2 rounded-lg bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">Max ($)</label>
                    <input
                      type="number"
                      min="1"
                      value={maxUsd}
                      onChange={(e) => patch({ maxUsd: e.target.value })}
                      className="w-full h-8 px-2 rounded-lg bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">Fee (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="20"
                      value={feePercent}
                      onChange={(e) => patch({ feePercent: e.target.value })}
                      className="w-full h-8 px-2 rounded-lg bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">ETA</label>
                    <input
                      type="text"
                      value={processingTime}
                      onChange={(e) => patch({ processingTime: e.target.value })}
                      className="w-full h-8 px-2 rounded-lg bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!draft || busyId === pm.id}
                    onClick={() => void saveRail(pm)}
                    className={`h-8 px-3.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors ${
                      draft
                        ? 'bg-[#C2A773] text-[#0C0C0E] hover:bg-[#22bd81]'
                        : 'bg-slate-100 dark:bg-[#161C23] text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" /> Save Rail
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * KYC VERIFICATION QUEUE WORKSPACE
 * ============================================================================ */
export function KycWorkspace({
  pendingKyc,
  allKyc,
  compact,
  onRefresh,
  onFlash,
}: {
  pendingKyc: AdminKycDoc[];
  allKyc: AdminKycDoc[];
  compact: boolean;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [filter, setFilter] = useState<'PENDING' | 'ALL'>('PENDING');
  const [busyId, setBusyId] = useState<string | null>(null);
  const cellPy = compact ? 'py-2' : 'py-3';

  const rows = filter === 'PENDING' ? pendingKyc : allKyc;

  const decide = async (doc: AdminKycDoc, decision: 'APPROVED' | 'REJECTED') => {
    const note =
      decision === 'REJECTED'
        ? window.prompt(`Reject ${doc.type} for ${doc.user.email}? Reason (optional):`)
        : '';
    if (decision === 'REJECTED' && note === null) return;
    setBusyId(doc.id);
    try {
      await apiFetch('/api/admin/kyc', {
        method: 'POST',
        body: JSON.stringify({ documentId: doc.id, decision, note: note || '' }),
      });
      onFlash(`KYC document ${decision.toLowerCase()} & user notified.`, 'ok');
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'KYC update failed.', 'err');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">KYC Verification Queue</h1>
          <p className="text-xs text-slate-500 dark:text-[#8795A3] mt-1">
            Review identity and proof-of-address submissions. Approvals immediately unlock withdrawals & P2P transfers.
          </p>
        </div>
        <div className="inline-flex rounded-xl p-1 bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => setFilter('PENDING')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
              filter === 'PENDING'
                ? 'bg-[#F59E0B] text-black'
                : 'text-slate-500 dark:text-[#8795A3]'
            }`}
          >
            Pending ({pendingKyc.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
              filter === 'ALL'
                ? 'bg-[#3B82F6] text-white'
                : 'text-slate-500 dark:text-[#8795A3]'
            }`}
          >
            All History ({allKyc.length})
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-zinc-50 dark:bg-[#0C0C0E] text-slate-500 dark:text-[#8795A3] border-b border-[#E6EBEF] dark:border-[#1F2730]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Trader</th>
                <th className="text-left px-4 py-2.5 font-semibold">Document Type</th>
                <th className="text-left px-4 py-2.5 font-semibold">File Details</th>
                <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                <th className="text-left px-4 py-2.5 font-semibold">Submitted</th>
                <th className="text-right px-4 py-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 dark:text-[#8795A3]">
                    <FileCheck2 className="w-6 h-6 mx-auto mb-2 text-[#2bd391]" />
                    No {filter === 'PENDING' ? 'pending ' : ''}KYC documents to review.
                  </td>
                </tr>
              ) : (
                rows.map((d) => (
                  <tr key={d.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.04]">
                    <td className={`px-4 ${cellPy}`}>
                      <div className="font-semibold">
                        {d.user.firstName} {d.user.lastName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-[#8795A3]">
                        {d.user.email}
                      </div>
                    </td>
                    <td className={`px-4 ${cellPy} font-bold`}>{d.type}</td>
                    <td className={`px-4 ${cellPy}`}>
                      <div className="font-mono text-[11px] truncate max-w-[200px]">
                        {d.originalName}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {Math.round(d.sizeBytes / 1024)} KB
                        {d.reviewNote ? ` · Note: ${d.reviewNote}` : ''}
                      </div>
                    </td>
                    <td className={`px-4 ${cellPy}`}>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          d.status === 'APPROVED'
                            ? 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]'
                            : d.status === 'PENDING'
                            ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                            : 'bg-[#F43F5E]/15 text-[#F43F5E]'
                        }`}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className={`px-4 ${cellPy} text-slate-500 dark:text-[#8795A3]`}>
                      {formatDateTime(d.createdAt)}
                    </td>
                    <td className={`px-4 ${cellPy} text-right`}>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === d.id}
                          onClick={() => void decide(d, 'APPROVED')}
                          className="px-3 py-1.5 rounded-lg bg-[#C2A773] text-[#0C0C0E] hover:bg-[#22bd81] text-[11px] font-bold disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === d.id}
                          onClick={() => void decide(d, 'REJECTED')}
                          className="px-3 py-1.5 rounded-lg bg-[#F43F5E]/15 text-[#F43F5E] hover:bg-[#F43F5E] hover:text-white text-[11px] font-bold disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
