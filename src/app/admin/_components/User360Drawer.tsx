'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  FileCheck2,
  Shield,
  Sliders,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import { LEVERAGE_OPTIONS } from '@/lib/types';
import type {
  AdminKycDoc,
  AdminPosition,
  AdminTx,
  AdminUser,
  AdminUserAccount,
} from './types';

interface Props {
  user: AdminUser | null;
  positions: AdminPosition[];
  transactions: AdminTx[];
  kycDocs: AdminKycDoc[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
  onForceClosePosition: (pos: AdminPosition) => void;
}

type DrawerTab = 'controls' | 'accounts' | 'positions' | 'tx' | 'kyc';

export function User360Drawer({
  user,
  positions,
  transactions,
  kycDocs,
  onClose,
  onRefresh,
  onFlash,
  onForceClosePosition,
}: Props) {
  const [tab, setTab] = useState<DrawerTab>('controls');
  const [busy, setBusy] = useState(false);

  // Wallet Credit / Debit state
  const [walletMode, setWalletMode] = useState<'CREDIT' | 'DEBIT'>('CREDIT');
  const [walletAmount, setWalletAmount] = useState('500');
  const [walletReason, setWalletReason] = useState('Admin balance adjustment');

  // KYC Override state
  const [kycOverride, setKycOverride] = useState('APPROVED');
  const [kycNote, setKycNote] = useState('');

  // Account inline editor state
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [accBalanceUsd, setAccBalanceUsd] = useState('');
  const [accLeverage, setAccLeverage] = useState('500');
  const [accStatus, setAccStatus] = useState<'ACTIVE' | 'SUSPENDED' | 'ARCHIVED'>('ACTIVE');

  useEffect(() => {
    if (user) {
      setKycOverride(user.kycStatus === 'NONE' ? 'UNVERIFIED' : user.kycStatus);
      setEditingAccId(null);
    }
  }, [user]);

  if (!user) return null;

  const userPositions = positions.filter(
    (p) => p.userId === user.id || p.userEmail === user.email
  );
  const userTx = transactions.filter(
    (t) => t.user.id === user.id || t.user.email === user.email
  );
  const userKyc = kycDocs.filter((d) => d.user.id === user.id);

  const runAction = async (fn: () => Promise<void>, successMsg: string) => {
    setBusy(true);
    try {
      await fn();
      onFlash(successMsg, 'ok');
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Action failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleWalletSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(walletAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      onFlash('Enter a valid positive USD amount.', 'err');
      return;
    }
    const signed = walletMode === 'CREDIT' ? amt : -amt;
    await runAction(
      () =>
        apiFetch('/api/admin/users', {
          method: 'PATCH',
          body: JSON.stringify({
            userId: user.id,
            adjustWalletUsd: signed,
            note: walletReason.trim() || `Admin ${walletMode.toLowerCase()}`,
          }),
        }),
      `${walletMode === 'CREDIT' ? 'Credited' : 'Debited'} $${amt.toFixed(2)} ${
        walletMode === 'CREDIT' ? 'to' : 'from'
      } ${user.email}'s Funding Wallet.`
    );
  };

  const handleKycOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction(
      () =>
        apiFetch('/api/admin/users', {
          method: 'PATCH',
          body: JSON.stringify({
            userId: user.id,
            kycStatus: kycOverride,
            note: kycNote.trim() || undefined,
          }),
        }),
      `KYC status for ${user.email} overridden to ${kycOverride}.`
    );
    setKycNote('');
  };

  const handleToggleStatus = async () => {
    const next = user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    await runAction(
      () =>
        apiFetch('/api/admin/users', {
          method: 'PATCH',
          body: JSON.stringify({ userId: user.id, status: next }),
        }),
      `${user.email} status set to ${next}.`
    );
  };

  const handleToggleRole = async () => {
    const next = user.role === 'ADMIN' ? 'USER' : 'ADMIN';
    await runAction(
      () =>
        apiFetch('/api/admin/users', {
          method: 'PATCH',
          body: JSON.stringify({ userId: user.id, role: next }),
        }),
      `${user.email} role set to ${next}.`
    );
  };

  const startEditAccount = (acc: AdminUserAccount) => {
    setEditingAccId(acc.id);
    setAccBalanceUsd((acc.balanceCents / 100).toFixed(2));
    setAccLeverage(String(acc.leverage));
    setAccStatus((acc.status as 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED') || 'ACTIVE');
  };

  const saveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccId) return;
    await runAction(
      () =>
        apiFetch('/api/admin/controls', {
          method: 'POST',
          body: JSON.stringify({
            action: 'UPDATE_TRADING_ACCOUNT',
            accountId: editingAccId,
            balanceUsd: Number(accBalanceUsd),
            leverage: Number(accLeverage),
            status: accStatus,
          }),
        }),
      `Trading account updated & synced live.`
    );
    setEditingAccId(null);
  };

  const decideDoc = async (documentId: string, decision: 'APPROVED' | 'REJECTED') => {
    const note = decision === 'REJECTED' ? window.prompt('Rejection reason (optional):') || '' : '';
    await runAction(
      () =>
        apiFetch('/api/admin/kyc', {
          method: 'POST',
          body: JSON.stringify({ documentId, decision, note }),
        }),
      `KYC document ${decision.toLowerCase()}.`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside className="relative z-10 w-full max-w-2xl h-full bg-white dark:bg-[#11161C] border-l border-[#E6EBEF] dark:border-[#1F2730] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E6EBEF] dark:border-[#1F2730] flex items-center justify-between gap-4 bg-[#F5F7FA] dark:bg-[#0D1116]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#2bd391] to-[#3B82F6] text-[#03140C] font-bold text-sm flex items-center justify-center shrink-0">
              {user.firstName[0]}
              {user.lastName[0]}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold truncate">
                  {user.firstName} {user.lastName}
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    user.role === 'ADMIN'
                      ? 'bg-[#8B5CF6]/15 text-[#8B5CF6]'
                      : 'bg-[#3B82F6]/15 text-[#3B82F6]'
                  }`}
                >
                  {user.role}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    user.status === 'ACTIVE'
                      ? 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]'
                      : 'bg-[#F43F5E]/15 text-[#F43F5E]'
                  }`}
                >
                  {user.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-[#8795A3] truncate">
                {user.email} · Joined {formatDateTime(user.createdAt)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-lg border border-[#E6EBEF] dark:border-[#2B3540] flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-2 px-6 py-3 border-b border-[#E6EBEF] dark:border-[#1F2730] bg-white dark:bg-[#11161C]">
          <div className="rounded-xl p-2.5 bg-[#F5F7FA] dark:bg-[#161C23] border border-[#E6EBEF] dark:border-[#1F2730]">
            <div className="text-[11px] font-medium text-slate-500 dark:text-[#8795A3]">
              Funding Wallet
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-[#0c9a63] dark:text-[#2bd391]">
              {formatUsdCents(user.walletBalanceCents)}
            </div>
          </div>
          <div className="rounded-xl p-2.5 bg-[#F5F7FA] dark:bg-[#161C23] border border-[#E6EBEF] dark:border-[#1F2730]">
            <div className="text-[11px] font-medium text-slate-500 dark:text-[#8795A3]">
              Trading Accounts
            </div>
            <div className="text-base font-bold font-mono tabular-nums">
              {user.accounts.length}
            </div>
          </div>
          <div className="rounded-xl p-2.5 bg-[#F5F7FA] dark:bg-[#161C23] border border-[#E6EBEF] dark:border-[#1F2730]">
            <div className="text-[11px] font-medium text-slate-500 dark:text-[#8795A3]">
              KYC Status
            </div>
            <div className="text-sm font-bold mt-0.5">{user.kycStatus}</div>
          </div>
        </div>

        {/* Drawer Tabs */}
        <div className="flex items-center gap-1 px-6 pt-2 border-b border-[#E6EBEF] dark:border-[#1F2730] overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'controls', label: 'Wallet & Access', icon: Wallet },
              { id: 'accounts', label: `Accounts (${user.accounts.length})`, icon: Sliders },
              { id: 'positions', label: `Positions (${userPositions.length})`, icon: Activity },
              { id: 'tx', label: `Transactions (${userTx.length})`, icon: ArrowUpRight },
              { id: 'kyc', label: `KYC Docs (${userKyc.length})`, icon: FileCheck2 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#2bd391] text-[#0c9a63] dark:text-[#2bd391]'
                    : 'border-transparent text-slate-500 dark:text-[#8795A3] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {tab === 'controls' && (
            <>
              {/* Instant Wallet Credit / Debit */}
              <form
                onSubmit={handleWalletSubmit}
                className="rounded-2xl border border-[#E6EBEF] dark:border-[#1F2730] bg-[#F5F7FA] dark:bg-[#161C23] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-[#2bd391]" />
                    <h3 className="text-sm font-bold">Instant Wallet Credit / Debit</h3>
                  </div>
                  <div className="inline-flex rounded-lg p-0.5 bg-white dark:bg-[#0D1116] border border-[#E6EBEF] dark:border-[#2B3540]">
                    <button
                      type="button"
                      onClick={() => setWalletMode('CREDIT')}
                      className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1 ${
                        walletMode === 'CREDIT'
                          ? 'bg-[#2bd391] text-[#03140C]'
                          : 'text-slate-500 dark:text-[#8795A3]'
                      }`}
                    >
                      <ArrowDownLeft className="w-3 h-3" /> Credit
                    </button>
                    <button
                      type="button"
                      onClick={() => setWalletMode('DEBIT')}
                      className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1 ${
                        walletMode === 'DEBIT'
                          ? 'bg-[#F43F5E] text-white'
                          : 'text-slate-500 dark:text-[#8795A3]'
                      }`}
                    >
                      <ArrowUpRight className="w-3 h-3" /> Debit
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#8795A3] mb-1">
                      Amount (USD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={walletAmount}
                      onChange={(e) => setWalletAmount(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#0D1116] border border-[#E6EBEF] dark:border-[#2B3540] text-sm font-mono outline-none focus:border-[#2bd391]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-[#8795A3] mb-1">
                      Reason (logged in Audit & Ledger)
                    </label>
                    <input
                      type="text"
                      required
                      value={walletReason}
                      onChange={(e) => setWalletReason(e.target.value)}
                      placeholder="Bonus, correction, fee refund..."
                      className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#0D1116] border border-[#E6EBEF] dark:border-[#2B3540] text-sm outline-none focus:border-[#2bd391]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className={`w-full h-9 rounded-lg text-xs font-bold transition-opacity disabled:opacity-50 ${
                    walletMode === 'CREDIT'
                      ? 'bg-[#2bd391] text-[#03140C] hover:bg-[#22bd81]'
                      : 'bg-[#F43F5E] text-white hover:bg-[#e11d48]'
                  }`}
                >
                  {busy
                    ? 'Processing…'
                    : `${walletMode === 'CREDIT' ? 'Credit' : 'Debit'} $${Number(walletAmount || 0).toFixed(2)} Instantly`}
                </button>
              </form>

              {/* KYC Override */}
              <form
                onSubmit={handleKycOverride}
                className="rounded-2xl border border-[#E6EBEF] dark:border-[#1F2730] bg-[#F5F7FA] dark:bg-[#161C23] p-4 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#3B82F6]" />
                  <h3 className="text-sm font-bold">Override KYC Verification Status</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={kycOverride}
                    onChange={(e) => setKycOverride(e.target.value)}
                    className="h-9 px-3 rounded-lg bg-white dark:bg-[#0D1116] border border-[#E6EBEF] dark:border-[#2B3540] text-sm outline-none focus:border-[#3B82F6]"
                  >
                    <option value="APPROVED">APPROVED</option>
                    <option value="PENDING">PENDING</option>
                    <option value="REJECTED">REJECTED</option>
                    <option value="UNVERIFIED">UNVERIFIED</option>
                  </select>
                  <input
                    type="text"
                    value={kycNote}
                    onChange={(e) => setKycNote(e.target.value)}
                    placeholder="Optional compliance note…"
                    className="h-9 px-3 rounded-lg bg-white dark:bg-[#0D1116] border border-[#E6EBEF] dark:border-[#2B3540] text-sm outline-none focus:border-[#3B82F6]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 px-4 rounded-lg bg-[#3B82F6] text-white text-xs font-bold hover:bg-[#2563EB] disabled:opacity-50"
                >
                  Apply KYC Override
                </button>
              </form>

              {/* Role & Account Status Controls */}
              <div className="rounded-2xl border border-[#E6EBEF] dark:border-[#1F2730] bg-[#F5F7FA] dark:bg-[#161C23] p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#8B5CF6]" />
                  <h3 className="text-sm font-bold">Role & Access Controls</h3>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleToggleRole}
                    className="h-10 px-3 rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/10 text-[#8B5CF6] text-xs font-bold hover:bg-[#8B5CF6]/20 transition-colors"
                  >
                    Switch Role → {user.role === 'ADMIN' ? 'USER' : 'ADMIN'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleToggleStatus}
                    className={`h-10 px-3 rounded-xl text-xs font-bold transition-colors ${
                      user.status === 'ACTIVE'
                        ? 'border border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#F43F5E] hover:bg-[#F43F5E]/20'
                        : 'border border-[#2bd391]/40 bg-[#2bd391]/10 text-[#0c9a63] dark:text-[#2bd391] hover:bg-[#2bd391]/20'
                    }`}
                  >
                    {user.status === 'ACTIVE' ? 'Suspend User' : 'Reactivate User'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 text-xs text-slate-500 dark:text-[#8795A3]">
                  <div>Phone: <span className="text-slate-900 dark:text-white font-medium">{user.phone || '—'}</span></div>
                  <div>Country: <span className="text-slate-900 dark:text-white font-medium">{user.country || '—'}</span></div>
                  <div>2FA TOTP: <span className="text-slate-900 dark:text-white font-medium">{user.totpEnabled ? 'Enabled' : 'Off'}</span></div>
                  <div>Referral: <span className="text-slate-900 dark:text-white font-mono">{user.referralCode}</span></div>
                </div>
              </div>
            </>
          )}

          {tab === 'accounts' && (
            <div className="space-y-3">
              {user.accounts.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500 dark:text-[#8795A3]">
                  This user has no trading accounts yet.
                </div>
              ) : (
                user.accounts.map((acc) => {
                  const isEditing = editingAccId === acc.id;
                  return (
                    <div
                      key={acc.id}
                      className="rounded-2xl border border-[#E6EBEF] dark:border-[#1F2730] bg-[#F5F7FA] dark:bg-[#161C23] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-sm">#{acc.number}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                acc.mode === 'REAL'
                                  ? 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]'
                                  : 'bg-[#3B82F6]/15 text-[#3B82F6]'
                              }`}
                            >
                              {acc.mode}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-[#8795A3]">
                              {acc.type}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 dark:text-[#8795A3] mt-0.5">
                            Balance:{' '}
                            <span className="font-mono font-bold text-slate-900 dark:text-white">
                              {formatUsdCents(acc.balanceCents)}
                            </span>{' '}
                            · Leverage: <span className="font-mono">1:{acc.leverage}</span> · Status:{' '}
                            <span className="font-semibold">{acc.status}</span>
                          </div>
                        </div>
                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => startEditAccount(acc)}
                            className="h-8 px-3 rounded-lg bg-white dark:bg-[#0D1116] border border-[#E6EBEF] dark:border-[#2B3540] text-xs font-semibold hover:border-[#2bd391]"
                          >
                            Edit Account
                          </button>
                        )}
                      </div>

                      {isEditing && (
                        <form
                          onSubmit={saveAccount}
                          className="pt-3 border-t border-[#E6EBEF] dark:border-[#2B3540] grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                        >
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                              Balance (USD)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              required
                              value={accBalanceUsd}
                              onChange={(e) => setAccBalanceUsd(e.target.value)}
                              className="w-full h-8 px-2.5 rounded-lg bg-white dark:bg-[#0D1116] border border-[#E6EBEF] dark:border-[#2B3540] text-xs font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                              Leverage
                            </label>
                            <select
                              value={accLeverage}
                              onChange={(e) => setAccLeverage(e.target.value)}
                              className="w-full h-8 px-2 rounded-lg bg-white dark:bg-[#0D1116] border border-[#E6EBEF] dark:border-[#2B3540] text-xs font-mono"
                            >
                              {LEVERAGE_OPTIONS.map((lev) => (
                                <option key={lev} value={lev}>
                                  1:{lev}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                              Status
                            </label>
                            <select
                              value={accStatus}
                              onChange={(e) =>
                                setAccStatus(e.target.value as 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED')
                              }
                              className="w-full h-8 px-2 rounded-lg bg-white dark:bg-[#0D1116] border border-[#E6EBEF] dark:border-[#2B3540] text-xs"
                            >
                              <option value="ACTIVE">ACTIVE</option>
                              <option value="SUSPENDED">SUSPENDED</option>
                              <option value="ARCHIVED">ARCHIVED</option>
                            </select>
                          </div>
                          <div className="sm:col-span-3 flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingAccId(null)}
                              className="h-8 px-3 rounded-lg text-xs font-semibold text-slate-500 hover:bg-black/5 dark:hover:bg-white/5"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={busy}
                              className="h-8 px-4 rounded-lg bg-[#2bd391] text-[#03140C] text-xs font-bold flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" /> Save & Sync
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'positions' && (
            <div className="space-y-2.5">
              {userPositions.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500 dark:text-[#8795A3]">
                  No open positions for this user.
                </div>
              ) : (
                userPositions.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-[#E6EBEF] dark:border-[#1F2730] bg-[#F5F7FA] dark:bg-[#161C23] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">{p.symbol}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            p.side === 'BUY'
                              ? 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]'
                              : 'bg-[#F43F5E]/15 text-[#F43F5E]'
                          }`}
                        >
                          {p.side} {p.volume} lots
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          #{p.accountNumber}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-[#8795A3] mt-1 font-mono">
                        Entry {p.openPrice.toFixed(p.digits)} → Mark{' '}
                        {p.currentPrice !== null ? p.currentPrice.toFixed(p.digits) : '—'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div
                        className={`font-mono font-bold text-sm ${
                          p.profitCents >= 0
                            ? 'text-[#0c9a63] dark:text-[#2bd391]'
                            : 'text-[#F43F5E]'
                        }`}
                      >
                        {p.profitCents >= 0 ? '+' : ''}
                        {formatUsdCents(p.profitCents)}
                      </div>
                      <button
                        type="button"
                        onClick={() => onForceClosePosition(p)}
                        className="mt-1 px-2.5 py-1 rounded-md bg-[#F43F5E]/15 text-[#F43F5E] text-[11px] font-bold hover:bg-[#F43F5E]/25"
                      >
                        Force Close
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'tx' && (
            <div className="space-y-2">
              {userTx.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500 dark:text-[#8795A3]">
                  No recent transactions.
                </div>
              ) : (
                userTx.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-[#E6EBEF] dark:border-[#1F2730] bg-[#F5F7FA] dark:bg-[#161C23] p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold">
                        {t.type}{' '}
                        <span className="font-mono text-slate-500 dark:text-[#8795A3]">
                          {t.reference}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-[#8795A3]">
                        {t.method} · {formatDateTime(t.createdAt)}
                        {t.adminNote ? ` · ${t.adminNote}` : ''}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-bold">{formatUsdCents(t.amountCents)}</div>
                      <span
                        className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          t.status === 'COMPLETED'
                            ? 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]'
                            : t.status === 'PENDING'
                            ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                            : 'bg-[#F43F5E]/15 text-[#F43F5E]'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'kyc' && (
            <div className="space-y-2.5">
              {userKyc.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500 dark:text-[#8795A3]">
                  No KYC documents submitted yet.
                </div>
              ) : (
                userKyc.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-[#E6EBEF] dark:border-[#1F2730] bg-[#F5F7FA] dark:bg-[#161C23] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold">{d.type}</div>
                      <div className="text-[11px] text-slate-500 dark:text-[#8795A3] truncate">
                        {d.originalName} ({Math.round(d.sizeBytes / 1024)} KB) ·{' '}
                        {formatDateTime(d.createdAt)}
                      </div>
                      {d.reviewNote && (
                        <div className="text-[11px] text-[#F59E0B] mt-0.5">
                          Note: {d.reviewNote}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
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
                      {d.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decideDoc(d.id, 'APPROVED')}
                            className="px-2.5 py-1 rounded-md bg-[#2bd391] text-[#03140C] text-[11px] font-bold"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decideDoc(d.id, 'REJECTED')}
                            className="px-2.5 py-1 rounded-md bg-[#F43F5E] text-white text-[11px] font-bold"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
