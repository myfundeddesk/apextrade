'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  FileCheck2,
  KeyRound,
  LogOut,
  Mail,
  Plus,
  Send,
  Shield,
  ShieldOff,
  Sliders,
  UserCheck,
  UserCog,
  Wallet,
  X,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import { ACCOUNT_TYPES, LEVERAGE_OPTIONS, type AccountMode, type AccountType } from '@/lib/types';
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

type DrawerTab = 'controls' | 'profile' | 'accounts' | 'positions' | 'tx' | 'kyc';

const ACCOUNT_TYPE_LIST = Object.values(ACCOUNT_TYPES);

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

  // Profile Editor state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);

  // Security Controls state
  const [newPassword, setNewPassword] = useState('');

  // Direct Email User state
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailAlsoNotify, setEmailAlsoNotify] = useState(true);

  // Create Trading Account state
  const [showCreateAcc, setShowCreateAcc] = useState(false);
  const [newAccMode, setNewAccMode] = useState<AccountMode>('REAL');
  const [newAccType, setNewAccType] = useState<AccountType>('STANDARD');
  const [newAccLeverage, setNewAccLeverage] = useState('500');
  const [newAccBalanceUsd, setNewAccBalanceUsd] = useState('0');
  const [newAccNickname, setNewAccNickname] = useState('');

  // Account inline editor state
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [accBalanceUsd, setAccBalanceUsd] = useState('');
  const [accLeverage, setAccLeverage] = useState('500');
  const [accStatus, setAccStatus] = useState<'ACTIVE' | 'SUSPENDED' | 'ARCHIVED'>('ACTIVE');
  const [accType, setAccType] = useState<AccountType>('STANDARD');
  const [accMode, setAccMode] = useState<AccountMode>('REAL');
  const [accNickname, setAccNickname] = useState('');

  // Position SL/TP editor state
  const [editingPosId, setEditingPosId] = useState<string | null>(null);
  const [posSl, setPosSl] = useState('');
  const [posTp, setPosTp] = useState('');

  useEffect(() => {
    if (user) {
      setKycOverride(user.kycStatus === 'NONE' ? 'UNVERIFIED' : user.kycStatus);
      setKycNote(user.kycNote || '');
      setFirstName(user.firstName);
      setLastName(user.lastName);
      setEmail(user.email);
      setPhone(user.phone || '');
      setCountry(user.country || '');
      setEmailVerified(Boolean(user.emailVerified));
      setNewPassword('');
      setEditingAccId(null);
      setEditingPosId(null);
      setShowCreateAcc(false);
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
      `KYC status for ${user.email} updated to ${kycOverride} & user emailed.`
    );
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

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction(
      () =>
        apiFetch('/api/admin/users', {
          method: 'PATCH',
          body: JSON.stringify({
            userId: user.id,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: email.trim().toLowerCase(),
            phone: phone.trim() || null,
            country: country.trim() || null,
            emailVerified,
          }),
        }),
      `Profile updated for ${email.trim().toLowerCase()}.`
    );
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      onFlash('Password must be at least 8 characters.', 'err');
      return;
    }
    await runAction(
      () =>
        apiFetch('/api/admin/users', {
          method: 'PATCH',
          body: JSON.stringify({ userId: user.id, newPassword }),
        }),
      `Password set for ${user.email}, sessions revoked & security alert sent.`
    );
    setNewPassword('');
  };

  const handleSendResetEmail = async () => {
    await runAction(
      () =>
        apiFetch('/api/admin/users', {
          method: 'PATCH',
          body: JSON.stringify({ userId: user.id, sendResetEmail: true }),
        }),
      `Password reset link sent to ${user.email}.`
    );
  };

  const handleResetTotp = async () => {
    await runAction(
      () =>
        apiFetch('/api/admin/users', {
          method: 'PATCH',
          body: JSON.stringify({ userId: user.id, resetTotp: true }),
        }),
      `2FA (TOTP) disabled for ${user.email} & security notice emailed.`
    );
  };

  const handleRevokeSessions = async () => {
    await runAction(
      () =>
        apiFetch('/api/admin/users', {
          method: 'PATCH',
          body: JSON.stringify({ userId: user.id, revokeSessions: true }),
        }),
      `All active sessions signed out for ${user.email}.`
    );
  };

  const handleDirectEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailSubject.trim() || !emailBody.trim()) return;
    await runAction(
      () =>
        apiFetch('/api/admin/controls', {
          method: 'POST',
          body: JSON.stringify({
            action: 'EMAIL_USER',
            userId: user.id,
            subject: emailSubject.trim(),
            body: emailBody.trim(),
            alsoNotify: emailAlsoNotify,
          }),
        }),
      `Email delivered to ${user.email}.`
    );
    setEmailSubject('');
    setEmailBody('');
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction(
      () =>
        apiFetch('/api/admin/controls', {
          method: 'POST',
          body: JSON.stringify({
            action: 'CREATE_USER_ACCOUNT',
            userId: user.id,
            mode: newAccMode,
            type: newAccType,
            leverage: Number(newAccLeverage),
            initialBalanceUsd: Number(newAccBalanceUsd || 0),
            nickname: newAccNickname.trim() || undefined,
          }),
        }),
      `New ${newAccMode} (${newAccType}) trading account created for ${user.email}.`
    );
    setShowCreateAcc(false);
    setNewAccBalanceUsd('0');
    setNewAccNickname('');
  };

  const startEditAccount = (acc: AdminUserAccount) => {
    setEditingAccId(acc.id);
    setAccBalanceUsd((acc.balanceCents / 100).toFixed(2));
    setAccLeverage(String(acc.leverage));
    setAccStatus((acc.status as 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED') || 'ACTIVE');
    setAccType((acc.type as AccountType) || 'STANDARD');
    setAccMode((acc.mode as AccountMode) || 'REAL');
    setAccNickname(acc.nickname || '');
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
            type: accType,
            mode: accMode,
            nickname: accNickname.trim() || null,
          }),
        }),
      `Trading account updated & synced live.`
    );
    setEditingAccId(null);
  };

  const startEditPosition = (pos: AdminPosition) => {
    setEditingPosId(pos.id);
    setPosSl(pos.stopLoss !== null ? String(pos.stopLoss) : '');
    setPosTp(pos.takeProfit !== null ? String(pos.takeProfit) : '');
  };

  const savePositionSlTp = async (e: React.FormEvent, posId: string, clear = false) => {
    e.preventDefault();
    const stopLoss = clear || !posSl.trim() ? null : Number(posSl);
    const takeProfit = clear || !posTp.trim() ? null : Number(posTp);
    if (stopLoss !== null && (!Number.isFinite(stopLoss) || stopLoss <= 0)) {
      onFlash('Invalid Stop Loss price.', 'err');
      return;
    }
    if (takeProfit !== null && (!Number.isFinite(takeProfit) || takeProfit <= 0)) {
      onFlash('Invalid Take Profit price.', 'err');
      return;
    }
    await runAction(
      () =>
        apiFetch('/api/admin/controls', {
          method: 'POST',
          body: JSON.stringify({
            action: 'MODIFY_POSITION',
            positionId: posId,
            stopLoss,
            takeProfit,
          }),
        }),
      clear ? 'Cleared SL/TP on position.' : 'Updated SL/TP on position.'
    );
    setEditingPosId(null);
  };

  const handleCloseAllPositions = async () => {
    const reason = window.prompt(
      `Force close ALL ${userPositions.length} open position(s) for ${user.email}? Optional reason:`
    );
    if (reason === null) return;
    await runAction(
      () =>
        apiFetch('/api/admin/controls', {
          method: 'POST',
          body: JSON.stringify({
            action: 'FORCE_CLOSE_ALL_USER_POSITIONS',
            userId: user.id,
            reason: reason.trim() || undefined,
          }),
        }),
      `All open positions for ${user.email} force-closed.`
    );
  };

  const decideDoc = async (documentId: string, decision: 'APPROVED' | 'REJECTED') => {
    const note = decision === 'REJECTED' ? window.prompt('Rejection reason (optional):') || '' : '';
    await runAction(
      () =>
        apiFetch('/api/admin/kyc', {
          method: 'POST',
          body: JSON.stringify({ documentId, decision, note }),
        }),
      `KYC document ${decision.toLowerCase()} & user emailed.`
    );
  };

  const inputCls =
    'w-full h-9 px-3 rounded-lg bg-white dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773]';
  const cardCls =
    'rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-[#141418] p-4 space-y-3';

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside className="relative z-10 w-full max-w-2xl h-full bg-white dark:bg-[#0C0C0E] border-l border-zinc-200 dark:border-white/[0.08] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between gap-4 bg-zinc-50 dark:bg-[#141418]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#C2A773] to-[#9A8050] text-[#0C0C0E] font-bold text-sm flex items-center justify-center shrink-0">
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
                      ? 'bg-[#C2A773]/20 text-[#9A8050] dark:text-[#C2A773]'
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
                {user.emailVerified && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#2bd391]/12 text-[#0c9a63] dark:text-[#2bd391]">
                    Email Verified
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {user.email} · Joined {formatDateTime(user.createdAt)} · {user.activeSessionsCount} active session(s)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-lg border border-zinc-200 dark:border-white/[0.1] flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-2 px-6 py-3 border-b border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#0C0C0E]">
          <div className="rounded-xl p-2.5 bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08]">
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Funding Wallet
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-[#0c9a63] dark:text-[#2bd391]">
              {formatUsdCents(user.walletBalanceCents)}
            </div>
          </div>
          <div className="rounded-xl p-2.5 bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08]">
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Trading Accounts
            </div>
            <div className="text-base font-bold font-mono tabular-nums">
              {user.accounts.length}
            </div>
          </div>
          <div className="rounded-xl p-2.5 bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08]">
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              KYC Status
            </div>
            <div className="text-sm font-bold mt-0.5 text-[#9A8050] dark:text-[#C2A773]">
              {user.kycStatus}
            </div>
          </div>
        </div>

        {/* Drawer Tabs */}
        <div className="flex items-center gap-1 px-6 pt-2 border-b border-zinc-200 dark:border-white/[0.08] overflow-x-auto no-scrollbar bg-white dark:bg-[#0C0C0E]">
          {(
            [
              { id: 'controls', label: 'Wallet & Access', icon: Wallet },
              { id: 'profile', label: 'Profile & Security', icon: UserCog },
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
                    ? 'border-[#C2A773] text-[#9A8050] dark:text-[#C2A773]'
                    : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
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
              <form onSubmit={handleWalletSubmit} className={cardCls}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-[#C2A773]" />
                    <h3 className="text-sm font-bold">Instant Wallet Credit / Debit</h3>
                  </div>
                  <div className="inline-flex rounded-lg p-0.5 bg-white dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1]">
                    <button
                      type="button"
                      onClick={() => setWalletMode('CREDIT')}
                      className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1 ${
                        walletMode === 'CREDIT'
                          ? 'bg-[#2bd391] text-[#03140C]'
                          : 'text-zinc-500 dark:text-zinc-400'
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
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      <ArrowUpRight className="w-3 h-3" /> Debit
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1">
                      Amount (USD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={walletAmount}
                      onChange={(e) => setWalletAmount(e.target.value)}
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1">
                      Reason (logged in Audit & Email Receipt)
                    </label>
                    <input
                      type="text"
                      required
                      value={walletReason}
                      onChange={(e) => setWalletReason(e.target.value)}
                      placeholder="Bonus, correction, fee refund..."
                      className={inputCls}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className={`w-full h-9 rounded-lg text-xs font-bold transition-opacity disabled:opacity-50 ${
                    walletMode === 'CREDIT'
                      ? 'bg-[#C2A773] text-[#0C0C0E] hover:bg-[#9A8050] hover:text-white'
                      : 'bg-[#F43F5E] text-white hover:bg-[#e11d48]'
                  }`}
                >
                  {busy
                    ? 'Processing…'
                    : `${walletMode === 'CREDIT' ? 'Credit' : 'Debit'} $${Number(walletAmount || 0).toFixed(2)} Instantly`}
                </button>
              </form>

              {/* KYC Override */}
              <form onSubmit={handleKycOverride} className={cardCls}>
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#C2A773]" />
                  <h3 className="text-sm font-bold">Override KYC Verification Status</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={kycOverride}
                    onChange={(e) => setKycOverride(e.target.value)}
                    className={inputCls}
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
                    className={inputCls}
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 px-4 rounded-lg bg-[#C2A773] text-[#0C0C0E] text-xs font-bold hover:bg-[#9A8050] hover:text-white disabled:opacity-50"
                >
                  Apply KYC Override &amp; Notify
                </button>
              </form>

              {/* Role & Account Status Controls */}
              <div className={cardCls}>
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#C2A773]" />
                  <h3 className="text-sm font-bold">Role &amp; Access Controls</h3>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleToggleRole}
                    className="h-10 px-3 rounded-xl border border-[#C2A773]/40 bg-[#C2A773]/10 text-[#9A8050] dark:text-[#C2A773] text-xs font-bold hover:bg-[#C2A773]/20 transition-colors"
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
                <div className="grid grid-cols-2 gap-2 pt-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <div>
                    Phone: <span className="text-zinc-900 dark:text-white font-medium">{user.phone || '—'}</span>
                  </div>
                  <div>
                    Country: <span className="text-zinc-900 dark:text-white font-medium">{user.country || '—'}</span>
                  </div>
                  <div>
                    2FA TOTP: <span className="text-zinc-900 dark:text-white font-medium">{user.totpEnabled ? 'Enabled' : 'Off'}</span>
                  </div>
                  <div>
                    Referral: <span className="text-zinc-900 dark:text-white font-mono">{user.referralCode}</span>
                  </div>
                </div>
              </div>

              {/* Direct Email User */}
              <form onSubmit={handleDirectEmail} className={cardCls}>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#C2A773]" />
                  <h3 className="text-sm font-bold">Direct Email to {user.firstName}</h3>
                </div>
                <input
                  type="text"
                  required
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="Email subject…"
                  className={inputCls}
                />
                <textarea
                  rows={3}
                  required
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  placeholder="Write a direct Goltree email message…"
                  className="w-full p-3 rounded-lg bg-white dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773]"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={emailAlsoNotify}
                      onChange={(e) => setEmailAlsoNotify(e.target.checked)}
                      className="rounded border-zinc-400 accent-[#C2A773]"
                    />
                    Also push in-app notification
                  </label>
                  <button
                    type="submit"
                    disabled={busy || !emailSubject.trim() || !emailBody.trim()}
                    className="h-9 px-4 rounded-lg bg-[#C2A773] text-[#0C0C0E] text-xs font-bold hover:bg-[#9A8050] hover:text-white flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" /> Send Email
                  </button>
                </div>
              </form>
            </>
          )}

          {tab === 'profile' && (
            <>
              {/* Profile Editor */}
              <form onSubmit={handleSaveProfile} className={cardCls}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <UserCog className="w-4 h-4 text-[#C2A773]" />
                    <h3 className="text-sm font-bold">Edit Client Profile</h3>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <span>Email Verified</span>
                    <button
                      type="button"
                      onClick={() => setEmailVerified((v) => !v)}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                        emailVerified ? 'bg-[#2bd391]' : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                          emailVerified ? 'translate-x-4.5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-500 mb-1">First Name</label>
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Last Name</label>
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Email Address</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Phone</label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 555 000 0000"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Country</label>
                    <input
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="US, GB, AE..."
                      className={inputCls}
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-9 px-4 rounded-lg bg-[#C2A773] text-[#0C0C0E] text-xs font-bold hover:bg-[#9A8050] hover:text-white flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" /> Save Profile
                  </button>
                </div>
              </form>

              {/* Password & Authentication Security Controls */}
              <div className={cardCls}>
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#C2A773]" />
                  <h3 className="text-sm font-bold">Credentials, 2FA &amp; Active Sessions</h3>
                </div>

                <form onSubmit={handleSetPassword} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    minLength={8}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Set new password (8+ chars, upper/lower/number)…"
                    className={`${inputCls} flex-1`}
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-9 px-4 rounded-lg bg-[#C2A773] text-[#0C0C0E] text-xs font-bold hover:bg-[#9A8050] hover:text-white whitespace-nowrap disabled:opacity-50"
                  >
                    Set Password
                  </button>
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSendResetEmail()}
                    className="h-10 px-3 rounded-xl border border-[#C2A773]/40 bg-[#C2A773]/10 text-[#9A8050] dark:text-[#C2A773] text-xs font-bold hover:bg-[#C2A773]/20 flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Mail className="w-3.5 h-3.5" /> Send Reset Email
                  </button>
                  <button
                    type="button"
                    disabled={busy || !user.totpEnabled}
                    onClick={() => void handleResetTotp()}
                    className="h-10 px-3 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B] text-xs font-bold hover:bg-[#F59E0B]/20 flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <ShieldOff className="w-3.5 h-3.5" /> {user.totpEnabled ? 'Disable 2FA' : '2FA Already Off'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRevokeSessions()}
                    className="h-10 px-3 rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#F43F5E] text-xs font-bold hover:bg-[#F43F5E]/20 flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out ({user.activeSessionsCount})
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'accounts' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  Manage existing accounts or provision a new REAL/DEMO account
                </span>
                <button
                  type="button"
                  onClick={() => setShowCreateAcc((s) => !s)}
                  className="h-8 px-3 rounded-lg bg-[#C2A773] text-[#0C0C0E] text-xs font-bold hover:bg-[#9A8050] hover:text-white flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> {showCreateAcc ? 'Cancel' : 'Create Account'}
                </button>
              </div>

              {showCreateAcc && (
                <form onSubmit={handleCreateAccount} className={cardCls}>
                  <h4 className="text-xs font-bold text-[#C2A773] uppercase tracking-wider">
                    Provision New Trading Account
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-semibold text-zinc-500 mb-1">Mode</label>
                      <select
                        value={newAccMode}
                        onChange={(e) => setNewAccMode(e.target.value as AccountMode)}
                        className={inputCls}
                      >
                        <option value="REAL">REAL</option>
                        <option value="DEMO">DEMO</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-zinc-500 mb-1">Account Type</label>
                      <select
                        value={newAccType}
                        onChange={(e) => setNewAccType(e.target.value as AccountType)}
                        className={inputCls}
                      >
                        {ACCOUNT_TYPE_LIST.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-zinc-500 mb-1">Leverage</label>
                      <select
                        value={newAccLeverage}
                        onChange={(e) => setNewAccLeverage(e.target.value)}
                        className={`${inputCls} font-mono`}
                      >
                        {LEVERAGE_OPTIONS.map((lev) => (
                          <option key={lev} value={lev}>
                            1:{lev}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                        Initial Balance (USD)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={newAccBalanceUsd}
                        onChange={(e) => setNewAccBalanceUsd(e.target.value)}
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                        Nickname (optional)
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={newAccNickname}
                        onChange={(e) => setNewAccNickname(e.target.value)}
                        placeholder="e.g. VIP Raw Gold"
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={busy}
                      className="h-8 px-4 rounded-lg bg-[#C2A773] text-[#0C0C0E] text-xs font-bold hover:bg-[#9A8050] hover:text-white"
                    >
                      Create &amp; Notify User
                    </button>
                  </div>
                </form>
              )}

              {user.accounts.length === 0 ? (
                <div className="text-center py-10 text-xs text-zinc-500 dark:text-zinc-400">
                  This user has no trading accounts yet.
                </div>
              ) : (
                user.accounts.map((acc) => {
                  const isEditing = editingAccId === acc.id;
                  return (
                    <div key={acc.id} className={cardCls}>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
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
                            <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              {acc.type}
                              {acc.nickname ? ` · "${acc.nickname}"` : ''}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                            Balance:{' '}
                            <span className="font-mono font-bold text-zinc-900 dark:text-white">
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
                            className="h-8 px-3 rounded-lg bg-white dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs font-semibold hover:border-[#C2A773]"
                          >
                            Edit Account
                          </button>
                        )}
                      </div>

                      {isEditing && (
                        <form
                          onSubmit={saveAccount}
                          className="pt-3 border-t border-zinc-200 dark:border-white/[0.08] grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                        >
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                              Balance (USD)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              required
                              value={accBalanceUsd}
                              onChange={(e) => setAccBalanceUsd(e.target.value)}
                              className={`${inputCls} h-8 font-mono`}
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                              Leverage
                            </label>
                            <select
                              value={accLeverage}
                              onChange={(e) => setAccLeverage(e.target.value)}
                              className={`${inputCls} h-8 font-mono`}
                            >
                              {LEVERAGE_OPTIONS.map((lev) => (
                                <option key={lev} value={lev}>
                                  1:{lev}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                              Status
                            </label>
                            <select
                              value={accStatus}
                              onChange={(e) =>
                                setAccStatus(e.target.value as 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED')
                              }
                              className={`${inputCls} h-8`}
                            >
                              <option value="ACTIVE">ACTIVE</option>
                              <option value="SUSPENDED">SUSPENDED</option>
                              <option value="ARCHIVED">ARCHIVED</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                              Account Type
                            </label>
                            <select
                              value={accType}
                              onChange={(e) => setAccType(e.target.value as AccountType)}
                              className={`${inputCls} h-8`}
                            >
                              {ACCOUNT_TYPE_LIST.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                              Mode
                            </label>
                            <select
                              value={accMode}
                              onChange={(e) => setAccMode(e.target.value as AccountMode)}
                              className={`${inputCls} h-8`}
                            >
                              <option value="REAL">REAL</option>
                              <option value="DEMO">DEMO</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                              Nickname
                            </label>
                            <input
                              type="text"
                              maxLength={40}
                              value={accNickname}
                              onChange={(e) => setAccNickname(e.target.value)}
                              placeholder="Optional label"
                              className={`${inputCls} h-8`}
                            />
                          </div>
                          <div className="sm:col-span-3 flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingAccId(null)}
                              className="h-8 px-3 rounded-lg text-xs font-semibold text-zinc-500 hover:bg-black/5 dark:hover:bg-white/5"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={busy}
                              className="h-8 px-4 rounded-lg bg-[#C2A773] text-[#0C0C0E] text-xs font-bold flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" /> Save &amp; Sync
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
            <div className="space-y-3">
              {userPositions.length > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {userPositions.length} open position(s)
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCloseAllPositions()}
                    className="h-8 px-3 rounded-lg bg-[#F43F5E] text-white text-xs font-bold hover:bg-[#e11d48] disabled:opacity-50"
                  >
                    Force Close All Positions
                  </button>
                </div>
              )}
              {userPositions.length === 0 ? (
                <div className="text-center py-10 text-xs text-zinc-500 dark:text-zinc-400">
                  No open positions for this user.
                </div>
              ) : (
                userPositions.map((p) => {
                  const isEditingPos = editingPosId === p.id;
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-[#141418] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-3">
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
                            <span className="text-[11px] font-mono text-zinc-500">
                              #{p.accountNumber}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 font-mono">
                            Entry {p.openPrice.toFixed(p.digits)} → Mark{' '}
                            {p.currentPrice !== null ? p.currentPrice.toFixed(p.digits) : '—'}
                          </div>
                          <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                            SL: {p.stopLoss !== null ? p.stopLoss.toFixed(p.digits) : '—'} · TP:{' '}
                            {p.takeProfit !== null ? p.takeProfit.toFixed(p.digits) : '—'}
                          </div>
                        </div>
                        <div className="text-right space-y-1">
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
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                isEditingPos ? setEditingPosId(null) : startEditPosition(p)
                              }
                              className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#0C0C0E] text-[11px] font-semibold hover:border-[#C2A773]"
                            >
                              {isEditingPos ? 'Close' : 'Edit SL/TP'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onForceClosePosition(p)}
                              className="px-2.5 py-1 rounded-md bg-[#F43F5E]/15 text-[#F43F5E] text-[11px] font-bold hover:bg-[#F43F5E]/25"
                            >
                              Force Close
                            </button>
                          </div>
                        </div>
                      </div>

                      {isEditingPos && (
                        <form
                          onSubmit={(e) => void savePositionSlTp(e, p.id, false)}
                          className="pt-2.5 border-t border-zinc-200 dark:border-white/[0.08] grid grid-cols-1 sm:grid-cols-4 gap-2 items-end"
                        >
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                              Stop Loss
                            </label>
                            <input
                              type="number"
                              step="any"
                              value={posSl}
                              onChange={(e) => setPosSl(e.target.value)}
                              placeholder="None"
                              className={`${inputCls} h-8 font-mono`}
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                              Take Profit
                            </label>
                            <input
                              type="number"
                              step="any"
                              value={posTp}
                              onChange={(e) => setPosTp(e.target.value)}
                              placeholder="None"
                              className={`${inputCls} h-8 font-mono`}
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={busy}
                            className="h-8 px-3 rounded-lg bg-[#C2A773] text-[#0C0C0E] text-xs font-bold"
                          >
                            Save SL/TP
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={(e) => void savePositionSlTp(e, p.id, true)}
                            className="h-8 px-3 rounded-lg border border-zinc-200 dark:border-white/[0.1] text-xs font-semibold text-zinc-500 hover:text-white"
                          >
                            Clear Both
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'tx' && (
            <div className="space-y-2">
              {userTx.length === 0 ? (
                <div className="text-center py-10 text-xs text-zinc-500 dark:text-zinc-400">
                  No recent transactions.
                </div>
              ) : (
                userTx.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-[#141418] p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold">
                        {t.type}{' '}
                        <span className="font-mono text-zinc-500 dark:text-zinc-400">
                          {t.reference}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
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
                <div className="text-center py-10 text-xs text-zinc-500 dark:text-zinc-400">
                  No KYC documents submitted yet.
                </div>
              ) : (
                userKyc.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-[#141418] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold">{d.type}</div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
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
