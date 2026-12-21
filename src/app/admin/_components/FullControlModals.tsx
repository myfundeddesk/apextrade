'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CreditCard,
  DollarSign,
  Edit3,
  Plus,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  UserPlus,
  X,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { ACCOUNT_TYPES, LEVERAGE_OPTIONS, type AccountMode, type AccountType } from '@/lib/types';
import type {
  AdminAccountRow,
  AdminClosedPosition,
  AdminInstrument,
  AdminPaymentMethod,
  AdminPosition,
  AdminUser,
} from './types';

/* ============================================================================
 * SHARED HELPERS: CSV Export + Admin Settings Save (POST with PATCH fallback)
 * ============================================================================ */
export function exportCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const csv = [
    headers.join(','),
    ...rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function saveAdminSettings(payload: Record<string, unknown>): Promise<void> {
  const res = await fetch('/api/admin/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (res.status === 405) {
    await apiFetch('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Failed to save settings (${res.status})`);
  }
}

const ACCOUNT_TYPE_LIST = Object.values(ACCOUNT_TYPES);

const inputCls =
  'w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70] transition-colors';
const labelCls = 'block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1';

/* ============================================================================
 * 1. CREATE USER MODAL (POST /api/admin/full-control -> CREATE_USER)
 * ============================================================================ */
export function CreateUserModal({
  open,
  onClose,
  onRefresh,
  onFlash,
}: {
  open: boolean;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('');
  const [role, setRole] = useState<'USER' | 'ADMIN'>('USER');
  const [kycStatus, setKycStatus] = useState<'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED'>('APPROVED');
  const [initialWalletUsd, setInitialWalletUsd] = useState('0');
  const [withAccount, setWithAccount] = useState(true);
  const [accMode, setAccMode] = useState<AccountMode>('REAL');
  const [accType, setAccType] = useState<AccountType>('STANDARD');
  const [accLeverage, setAccLeverage] = useState('500');
  const [accBalanceUsd, setAccBalanceUsd] = useState('1000');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setFirstName('');
      setLastName('');
      setEmail('');
      setPassword('');
      setPhone('');
      setCountry('');
      setRole('USER');
      setKycStatus('APPROVED');
      setInitialWalletUsd('0');
      setWithAccount(true);
      setAccMode('REAL');
      setAccType('STANDARD');
      setAccLeverage('500');
      setAccBalanceUsd('1000');
    }
  }, [open]);

  if (!open) return null;

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$';
    let out = 'Gt';
    for (let i = 0; i < 10; i++) out += chars[Math.floor(Math.random() * chars.length)];
    out += '9!';
    setPassword(out);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/api/admin/full-control', {
        method: 'POST',
        body: JSON.stringify({
          action: 'CREATE_USER',
          email: email.trim().toLowerCase(),
          password,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim() || undefined,
          country: country.trim() || undefined,
          role,
          kycStatus,
          initialWalletUsd: Number(initialWalletUsd || 0),
          ...(withAccount
            ? {
                createAccount: {
                  mode: accMode,
                  type: accType,
                  leverage: Number(accLeverage),
                  balanceUsd: Number(accBalanceUsd || 0),
                },
              }
            : {}),
        }),
      });
      onFlash(`User ${email.trim().toLowerCase()} created successfully.`, 'ok');
      await onRefresh();
      onClose();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to create user.', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={submit}
        className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-[#C8AC70]/25 shadow-2xl flex flex-col"
      >
        <div className="sticky top-0 z-10 px-5 py-4 bg-zinc-50 dark:bg-[#0E0E12] border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Create New User</h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Provision user profile, KYC status, wallet balance &amp; optional trading account
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>First Name *</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Alexander"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Last Name *</label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Sterling"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Email Address *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="trader@domain.com"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  Password * (8+ chars)
                </label>
                <button
                  type="button"
                  onClick={generatePassword}
                  className="text-[11px] font-bold text-[#947840] dark:text-[#D8BE86] hover:underline flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" /> Generate Strong
                </button>
              </div>
              <input
                type="text"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Phone (optional)</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 000 0000"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Country (optional)</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="US, GB, AE, IN..."
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'USER' | 'ADMIN')}
                className={inputCls}
              >
                <option value="USER">USER (Trader)</option>
                <option value="ADMIN">ADMIN (Operator)</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>KYC Status</label>
              <select
                value={kycStatus}
                onChange={(e) =>
                  setKycStatus(e.target.value as 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED')
                }
                className={inputCls}
              >
                <option value="APPROVED">APPROVED</option>
                <option value="NONE">NONE (Unverified)</option>
                <option value="PENDING">PENDING</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Initial Funding Wallet Balance (USD)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={initialWalletUsd}
                onChange={(e) => setInitialWalletUsd(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          {/* Optional Initial Trading Account */}
          <div className="rounded-xl p-4 bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08] space-y-3">
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <div>
                <div className="text-xs font-bold">Provision Initial Trading Account</div>
                <div className="text-[11px] text-zinc-500">
                  Immediately open a REAL or DEMO account ready for WebTrading
                </div>
              </div>
              <input
                type="checkbox"
                checked={withAccount}
                onChange={(e) => setWithAccount(e.target.checked)}
                className="h-4 w-4 accent-[#C8AC70] rounded"
              />
            </label>

            {withAccount && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-200 dark:border-white/[0.08]">
                <div>
                  <label className={labelCls}>Mode</label>
                  <select
                    value={accMode}
                    onChange={(e) => setAccMode(e.target.value as AccountMode)}
                    className={inputCls}
                  >
                    <option value="REAL">REAL</option>
                    <option value="DEMO">DEMO</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Account Type</label>
                  <select
                    value={accType}
                    onChange={(e) => setAccType(e.target.value as AccountType)}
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
                  <label className={labelCls}>Leverage</label>
                  <select
                    value={accLeverage}
                    onChange={(e) => setAccLeverage(e.target.value)}
                    className={`${inputCls} font-mono`}
                  >
                    {LEVERAGE_OPTIONS.map((l) => (
                      <option key={l} value={l}>
                        1:{l}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Starting Account Balance (USD)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={accBalanceUsd}
                    onChange={(e) => setAccBalanceUsd(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="sticky bottom-0 px-5 py-3.5 bg-zinc-50 dark:bg-[#0E0E12] border-t border-zinc-200 dark:border-white/[0.08] flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-white/[0.1] hover:bg-black/5 dark:hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="h-9 px-5 rounded-xl bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold hover:bg-[#806633] dark:hover:bg-[#D8BE86] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] flex items-center gap-1.5 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" /> {busy ? 'Creating…' : 'Create User'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
 * 2. ADD TRADE MODAL (POST /api/admin/full-control -> ADD_TRADE)
 * ============================================================================ */
export function AddTradeModal({
  open,
  accounts,
  instruments,
  defaultAccountId,
  onClose,
  onRefresh,
  onFlash,
}: {
  open: boolean;
  accounts: AdminAccountRow[];
  instruments: AdminInstrument[];
  defaultAccountId?: string | null;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [accountId, setAccountId] = useState('');
  const [symbol, setSymbol] = useState('EURUSD');
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [volume, setVolume] = useState('0.10');
  const [openPrice, setOpenPrice] = useState('');
  const [status, setStatus] = useState<'OPEN' | 'CLOSED'>('OPEN');
  const [closePrice, setClosePrice] = useState('');
  const [pnlUsd, setPnlUsd] = useState('');
  const [closeReason, setCloseReason] = useState('MANUAL');
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [reason, setReason] = useState('Admin manual trade entry');
  const [busy, setBusy] = useState(false);

  const selectedInst = useMemo(
    () => instruments.find((i) => i.symbol === symbol) ?? instruments[0],
    [instruments, symbol]
  );

  useEffect(() => {
    if (open) {
      const targetAcc = defaultAccountId || accounts[0]?.id || '';
      setAccountId(targetAcc);
      const firstSym = instruments[0]?.symbol || 'EURUSD';
      setSymbol(firstSym);
      setSide('BUY');
      setVolume('0.10');
      const inst = instruments.find((i) => i.symbol === firstSym);
      setOpenPrice(inst?.ask ? String(inst.ask) : inst?.bid ? String(inst.bid) : '1.10000');
      setStatus('OPEN');
      setClosePrice('');
      setPnlUsd('');
      setCloseReason('MANUAL');
      setStopLoss('');
      setTakeProfit('');
      setReason('Admin manual trade entry');
    }
  }, [open, defaultAccountId, accounts, instruments]);

  if (!open) return null;

  const fillLivePrice = (nextSym: string, nextSide: 'BUY' | 'SELL') => {
    const inst = instruments.find((i) => i.symbol === nextSym);
    if (!inst) return;
    const p = nextSide === 'BUY' ? inst.ask ?? inst.bid : inst.bid ?? inst.ask;
    if (p !== null) setOpenPrice(p.toFixed(inst.digits));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountId) {
      onFlash('Select a trading account.', 'err');
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/api/admin/full-control', {
        method: 'POST',
        body: JSON.stringify({
          action: 'ADD_TRADE',
          accountId,
          symbol,
          side,
          volume: Number(volume),
          openPrice: Number(openPrice),
          status,
          ...(status === 'CLOSED' && closePrice.trim() ? { closePrice: Number(closePrice) } : {}),
          ...(status === 'CLOSED' && pnlUsd.trim() ? { pnlUsd: Number(pnlUsd) } : {}),
          ...(status === 'CLOSED' ? { closeReason } : {}),
          ...(stopLoss.trim() ? { stopLoss: Number(stopLoss) } : {}),
          ...(takeProfit.trim() ? { takeProfit: Number(takeProfit) } : {}),
          reason: reason.trim() || 'Admin manual trade entry',
        }),
      });
      onFlash(`Added ${status} ${side} ${volume} ${symbol} trade.`, 'ok');
      await onRefresh();
      onClose();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to add trade.', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={submit}
        className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-[#C8AC70]/25 shadow-2xl flex flex-col"
      >
        <div className="sticky top-0 z-10 px-5 py-4 bg-zinc-50 dark:bg-[#0E0E12] border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#089981]/15 text-[#089981] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Add Manual Trade</h3>
              <p className="text-[11px] text-zinc-500">
                Insert an OPEN live position or backfilled CLOSED trade directly onto an account
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className={labelCls}>Trading Account *</label>
            <select
              required
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className={inputCls}
            >
              <option value="">Select trading account…</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  #{a.number} ({a.mode} · {a.type}) — {a.user.firstName} {a.user.lastName} ({a.user.email}) · {formatUsdCents(a.balanceCents)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Symbol *</label>
              <select
                value={symbol}
                onChange={(e) => {
                  setSymbol(e.target.value);
                  fillLivePrice(e.target.value, side);
                }}
                className={`${inputCls} font-mono font-bold`}
              >
                {instruments.map((inst) => (
                  <option key={inst.symbol} value={inst.symbol}>
                    {inst.symbol} ({inst.category})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Side *</label>
              <div className="grid grid-cols-2 gap-1.5 h-9">
                <button
                  type="button"
                  onClick={() => {
                    setSide('BUY');
                    fillLivePrice(symbol, 'BUY');
                  }}
                  className={`rounded-xl text-xs font-bold border transition-colors ${
                    side === 'BUY'
                      ? 'bg-[#089981] border-[#089981] text-white'
                      : 'border-zinc-200 dark:border-white/[0.1] text-zinc-500'
                  }`}
                >
                  BUY
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSide('SELL');
                    fillLivePrice(symbol, 'SELL');
                  }}
                  className={`rounded-xl text-xs font-bold border transition-colors ${
                    side === 'SELL'
                      ? 'bg-[#E11D48] border-[#E11D48] text-white'
                      : 'border-zinc-200 dark:border-white/[0.1] text-zinc-500'
                  }`}
                >
                  SELL
                </button>
              </div>
            </div>
            <div>
              <label className={labelCls}>Status *</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'OPEN' | 'CLOSED')}
                className={inputCls}
              >
                <option value="OPEN">OPEN (Live Position)</option>
                <option value="CLOSED">CLOSED (Settled History)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Volume (Lots) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={volume}
                onChange={(e) => setVolume(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  Open Price *
                </label>
                {selectedInst?.bid !== null && (
                  <button
                    type="button"
                    onClick={() => fillLivePrice(symbol, side)}
                    className="text-[10px] font-bold text-[#947840] dark:text-[#D8BE86] hover:underline"
                  >
                    Live
                  </button>
                )}
              </div>
              <input
                type="number"
                step="any"
                min="0.000001"
                required
                value={openPrice}
                onChange={(e) => setOpenPrice(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            {status === 'CLOSED' && (
              <div>
                <label className={labelCls}>Close Price</label>
                <input
                  type="number"
                  step="any"
                  value={closePrice}
                  onChange={(e) => setClosePrice(e.target.value)}
                  placeholder="Exit price"
                  className={`${inputCls} font-mono`}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Stop Loss (optional)</label>
              <input
                type="number"
                step="any"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                placeholder="None"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Take Profit (optional)</label>
              <input
                type="number"
                step="any"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                placeholder="None"
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          {status === 'CLOSED' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08]">
              <div>
                <label className={labelCls}>Realized PnL Override (USD, optional)</label>
                <input
                  type="number"
                  step="0.01"
                  value={pnlUsd}
                  onChange={(e) => setPnlUsd(e.target.value)}
                  placeholder="Auto-computed if blank"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Close Reason</label>
                <select
                  value={closeReason}
                  onChange={(e) => setCloseReason(e.target.value)}
                  className={inputCls}
                >
                  <option value="MANUAL">MANUAL</option>
                  <option value="TAKE_PROFIT">TAKE_PROFIT</option>
                  <option value="STOP_LOSS">STOP_LOSS</option>
                  <option value="STOP_OUT">STOP_OUT</option>
                </select>
              </div>
            </div>
          )}

          <div>
            <label className={labelCls}>Audit Reason *</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Logged in admin audit trail…"
              className={inputCls}
            />
          </div>
        </div>

        <div className="sticky bottom-0 px-5 py-3.5 bg-zinc-50 dark:bg-[#0E0E12] border-t border-zinc-200 dark:border-white/[0.08] flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-white/[0.1]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="h-9 px-5 rounded-xl bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold hover:bg-[#806633] dark:hover:bg-[#D8BE86] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] disabled:opacity-50"
          >
            {busy ? 'Submitting…' : `Insert ${status} Trade`}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
 * 3. EDIT TRADE MODAL (POST /api/admin/full-control -> EDIT_TRADE)
 * ============================================================================ */
export type EditableTrade =
  | (AdminPosition & { _kind: 'OPEN' })
  | (AdminClosedPosition & { _kind: 'CLOSED' });

export function EditTradeModal({
  trade,
  instruments,
  onClose,
  onRefresh,
  onFlash,
}: {
  trade: EditableTrade | null;
  instruments: AdminInstrument[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [symbol, setSymbol] = useState('');
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [volume, setVolume] = useState('');
  const [openPrice, setOpenPrice] = useState('');
  const [closePrice, setClosePrice] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [status, setStatus] = useState<'OPEN' | 'CLOSED'>('OPEN');
  const [profitUsd, setProfitUsd] = useState('');
  const [closeReason, setCloseReason] = useState('MANUAL');
  const [reason, setReason] = useState('Admin trade modification');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (trade) {
      setSymbol(trade.symbol);
      setSide((trade.side as 'BUY' | 'SELL') || 'BUY');
      setVolume(String(trade.volume));
      setOpenPrice(String(trade.openPrice));
      setClosePrice(
        trade._kind === 'CLOSED' && trade.closePrice !== null ? String(trade.closePrice) : ''
      );
      setStopLoss(trade.stopLoss !== null ? String(trade.stopLoss) : '');
      setTakeProfit(trade.takeProfit !== null ? String(trade.takeProfit) : '');
      setStatus(trade._kind);
      setProfitUsd(trade._kind === 'CLOSED' ? (trade.profitCents / 100).toFixed(2) : '');
      setCloseReason(trade._kind === 'CLOSED' && trade.closeReason ? trade.closeReason : 'MANUAL');
      setReason('Admin trade modification');
    }
  }, [trade]);

  if (!trade) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/api/admin/full-control', {
        method: 'POST',
        body: JSON.stringify({
          action: 'EDIT_TRADE',
          positionId: trade.id,
          symbol,
          side,
          volume: Number(volume),
          openPrice: Number(openPrice),
          closePrice: closePrice.trim() ? Number(closePrice) : null,
          stopLoss: stopLoss.trim() ? Number(stopLoss) : null,
          takeProfit: takeProfit.trim() ? Number(takeProfit) : null,
          status,
          ...(profitUsd.trim() !== '' ? { profitUsd: Number(profitUsd) } : {}),
          ...(status === 'CLOSED' ? { closeReason } : {}),
          reason: reason.trim() || 'Admin trade modification',
        }),
      });
      onFlash(`Trade #${trade.ticket} (${symbol}) updated.`, 'ok');
      await onRefresh();
      onClose();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to update trade.', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={submit}
        className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-[#C8AC70]/25 shadow-2xl flex flex-col"
      >
        <div className="sticky top-0 z-10 px-5 py-4 bg-zinc-50 dark:bg-[#0E0E12] border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] flex items-center justify-center">
              <Edit3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Edit Trade #{trade.ticket}</h3>
              <p className="text-[11px] text-zinc-500">
                Account #{trade.accountNumber} · {trade.userEmail}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Symbol</label>
              <select
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className={`${inputCls} font-mono font-bold`}
              >
                {instruments.some((i) => i.symbol === symbol) ? null : (
                  <option value={symbol}>{symbol}</option>
                )}
                {instruments.map((i) => (
                  <option key={i.symbol} value={i.symbol}>
                    {i.symbol}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Side</label>
              <select
                value={side}
                onChange={(e) => setSide(e.target.value as 'BUY' | 'SELL')}
                className={inputCls}
              >
                <option value="BUY">BUY</option>
                <option value="SELL">SELL</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'OPEN' | 'CLOSED')}
                className={inputCls}
              >
                <option value="OPEN">OPEN</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Volume (Lots)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={volume}
                onChange={(e) => setVolume(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Open Price</label>
              <input
                type="number"
                step="any"
                required
                value={openPrice}
                onChange={(e) => setOpenPrice(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Close Price</label>
              <input
                type="number"
                step="any"
                value={closePrice}
                onChange={(e) => setClosePrice(e.target.value)}
                placeholder="Blank if open"
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Stop Loss</label>
              <input
                type="number"
                step="any"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                placeholder="Blank = None"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Take Profit</label>
              <input
                type="number"
                step="any"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                placeholder="Blank = None"
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          {status === 'CLOSED' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08]">
              <div>
                <label className={labelCls}>Realized Profit / Loss (USD)</label>
                <input
                  type="number"
                  step="0.01"
                  value={profitUsd}
                  onChange={(e) => setProfitUsd(e.target.value)}
                  placeholder="Leave blank to keep/recompute"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Close Reason</label>
                <select
                  value={closeReason}
                  onChange={(e) => setCloseReason(e.target.value)}
                  className={inputCls}
                >
                  <option value="MANUAL">MANUAL</option>
                  <option value="TAKE_PROFIT">TAKE_PROFIT</option>
                  <option value="STOP_LOSS">STOP_LOSS</option>
                  <option value="STOP_OUT">STOP_OUT</option>
                </select>
              </div>
            </div>
          )}

          <div>
            <label className={labelCls}>Audit Reason *</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div className="sticky bottom-0 px-5 py-3.5 bg-zinc-50 dark:bg-[#0E0E12] border-t border-zinc-200 dark:border-white/[0.08] flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-white/[0.1]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="h-9 px-5 rounded-xl bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold hover:bg-[#806633] dark:hover:bg-[#D8BE86] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] flex items-center gap-1.5 disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" /> {busy ? 'Saving…' : 'Save Trade Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
 * 4. CLOSE TRADE (LIVE OR CUSTOM EXIT PRICE) MODAL
 * ============================================================================ */
export function CloseTradeCustomModal({
  position,
  onClose,
  onRefresh,
  onFlash,
}: {
  position: AdminPosition | null;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [useCustomPrice, setUseCustomPrice] = useState(false);
  const [exitPrice, setExitPrice] = useState('');
  const [reason, setReason] = useState('Admin risk intervention');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (position) {
      setUseCustomPrice(false);
      setExitPrice(
        position.currentPrice !== null
          ? position.currentPrice.toFixed(position.digits)
          : position.openPrice.toFixed(position.digits)
      );
      setReason('Admin risk intervention');
    }
  }, [position]);

  if (!position) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/api/admin/full-control', {
        method: 'POST',
        body: JSON.stringify({
          action: 'CLOSE_TRADE_CUSTOM',
          positionId: position.id,
          ...(useCustomPrice && exitPrice.trim() ? { exitPrice: Number(exitPrice) } : {}),
          reason: reason.trim() || 'Admin risk intervention',
        }),
      });
      onFlash(
        `Position #${position.ticket} (${position.symbol}) closed${
          useCustomPrice ? ` at ${exitPrice}` : ' at live price'
        }.`,
        'ok'
      );
      await onRefresh();
      onClose();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to close position.', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={submit}
        className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-[#E11D48]/35 p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#E11D48]">
            <AlertTriangle className="w-5 h-5" />
            <h3 className="text-sm font-bold">Close Position #{position.ticket}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl p-3 bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08] text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-bold">
              {position.side} {position.volume.toFixed(2)} {position.symbol}
            </span>
            <span
              className={`font-mono font-bold ${
                position.profitCents >= 0 ? 'text-[#089981]' : 'text-[#E11D48]'
              }`}
            >
              {position.profitCents >= 0 ? '+' : ''}
              {formatUsdCents(position.profitCents)}
            </span>
          </div>
          <div className="text-[11px] text-zinc-500">
            Account #{position.accountNumber} · {position.userEmail}
          </div>
          <div className="text-[11px] font-mono text-zinc-500">
            Entry: {position.openPrice.toFixed(position.digits)} · Live Mark:{' '}
            {position.currentPrice !== null ? position.currentPrice.toFixed(position.digits) : '—'}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setUseCustomPrice(false)}
            className={`h-9 rounded-xl text-xs font-bold border transition-colors ${
              !useCustomPrice
                ? 'bg-[#947840] dark:bg-[#C8AC70] border-[#947840] dark:border-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                : 'border-zinc-200 dark:border-white/[0.1] text-zinc-500'
            }`}
          >
            Live Market Price
          </button>
          <button
            type="button"
            onClick={() => setUseCustomPrice(true)}
            className={`h-9 rounded-xl text-xs font-bold border transition-colors ${
              useCustomPrice
                ? 'bg-[#947840] dark:bg-[#C8AC70] border-[#947840] dark:border-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                : 'border-zinc-200 dark:border-white/[0.1] text-zinc-500'
            }`}
          >
            Custom Exit Price
          </button>
        </div>

        {useCustomPrice && (
          <div>
            <label className={labelCls}>Custom Exit Price *</label>
            <input
              type="number"
              step="any"
              required
              value={exitPrice}
              onChange={(e) => setExitPrice(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
        )}

        <div>
          <label className={labelCls}>Reason (logged in Audit Log &amp; sent to trader) *</label>
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={inputCls}
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-white/[0.1]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="h-9 px-4 rounded-xl bg-[#E11D48] text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Closing…' : 'Confirm Close'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
 * 5. MANUAL TRANSACTION / ADJUSTMENT MODAL (CREATE_MANUAL_TRANSACTION)
 * ============================================================================ */
export function ManualTransactionModal({
  open,
  users,
  defaultUserId,
  onClose,
  onRefresh,
  onFlash,
}: {
  open: boolean;
  users: AdminUser[];
  defaultUserId?: string | null;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [userId, setUserId] = useState('');
  const [type, setType] = useState<'DEPOSIT' | 'WITHDRAWAL' | 'ADJUSTMENT' | 'PARTNER_PAYOUT'>(
    'DEPOSIT'
  );
  const [amountUsd, setAmountUsd] = useState('500');
  const [method, setMethod] = useState('ADMIN');
  const [status, setStatus] = useState<'COMPLETED' | 'PENDING'>('COMPLETED');
  const [targetAccountId, setTargetAccountId] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const selectedUser = useMemo(() => users.find((u) => u.id === userId) ?? null, [users, userId]);

  useEffect(() => {
    if (open) {
      setUserId(defaultUserId || users[0]?.id || '');
      setType('DEPOSIT');
      setAmountUsd('500');
      setMethod('ADMIN');
      setStatus('COMPLETED');
      setTargetAccountId('');
      setNote('');
    }
  }, [open, defaultUserId, users]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amountUsd);
    if (!Number.isFinite(amt) || amt === 0) {
      onFlash('Enter a valid non-zero USD amount.', 'err');
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/api/admin/full-control', {
        method: 'POST',
        body: JSON.stringify({
          action: 'CREATE_MANUAL_TRANSACTION',
          userId,
          type,
          amountUsd: amt,
          method,
          status,
          ...(targetAccountId ? { targetAccountId } : {}),
          note: note.trim() || `Admin manual ${type.toLowerCase()}`,
        }),
      });
      onFlash(`Manual ${type} ($${amt.toFixed(2)}) recorded.`, 'ok');
      await onRefresh();
      onClose();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to create transaction.', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={submit}
        className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-[#C8AC70]/25 shadow-2xl flex flex-col"
      >
        <div className="sticky top-0 z-10 px-5 py-4 bg-zinc-50 dark:bg-[#0E0E12] border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Manual Transaction / Adjustment</h3>
              <p className="text-[11px] text-zinc-500">
                Record ledger entry &amp; optionally settle directly into Funding Wallet or Account
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className={labelCls}>Trader *</label>
            <select
              required
              value={userId}
              onChange={(e) => {
                setUserId(e.target.value);
                setTargetAccountId('');
              }}
              className={inputCls}
            >
              <option value="">Select user…</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} {u.lastName} ({u.email}) — Wallet: {formatUsdCents(u.walletBalanceCents)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Transaction Type *</label>
              <select
                value={type}
                onChange={(e) =>
                  setType(
                    e.target.value as 'DEPOSIT' | 'WITHDRAWAL' | 'ADJUSTMENT' | 'PARTNER_PAYOUT'
                  )
                }
                className={inputCls}
              >
                <option value="DEPOSIT">DEPOSIT</option>
                <option value="WITHDRAWAL">WITHDRAWAL</option>
                <option value="ADJUSTMENT">ADJUSTMENT</option>
                <option value="PARTNER_PAYOUT">PARTNER_PAYOUT</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Amount (USD) *</label>
              <input
                type="number"
                step="0.01"
                required
                value={amountUsd}
                onChange={(e) => setAmountUsd(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Payment Method</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className={inputCls}
              >
                <option value="ADMIN">ADMIN (Desk Adjustment)</option>
                <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                <option value="CRYPTO_USDT_TRC20">CRYPTO_USDT_TRC20</option>
                <option value="CRYPTO_USDT_ERC20">CRYPTO_USDT_ERC20</option>
                <option value="CRYPTO_BTC">CRYPTO_BTC</option>
                <option value="UPI">UPI</option>
                <option value="STRIPE_CARD">STRIPE_CARD</option>
                <option value="INTERNAL">INTERNAL</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'COMPLETED' | 'PENDING')}
                className={inputCls}
              >
                <option value="COMPLETED">COMPLETED (Apply Immediately)</option>
                <option value="PENDING">PENDING (Hold in Queue)</option>
              </select>
            </div>
          </div>

          {selectedUser && selectedUser.accounts.length > 0 && (
            <div>
              <label className={labelCls}>Target Destination (optional)</label>
              <select
                value={targetAccountId}
                onChange={(e) => setTargetAccountId(e.target.value)}
                className={inputCls}
              >
                <option value="">Funding Wallet ({formatUsdCents(selectedUser.walletBalanceCents)})</option>
                {selectedUser.accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    Trading Account #{acc.number} ({acc.mode} · {acc.type}) — {formatUsdCents(acc.balanceCents)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className={labelCls}>Admin Note / Reference *</label>
            <input
              type="text"
              required
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Wire ref, OTC crypto hash, rebate payout note…"
              className={inputCls}
            />
          </div>
        </div>

        <div className="sticky bottom-0 px-5 py-3.5 bg-zinc-50 dark:bg-[#0E0E12] border-t border-zinc-200 dark:border-white/[0.08] flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-white/[0.1]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="h-9 px-5 rounded-xl bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold hover:bg-[#806633] dark:hover:bg-[#D8BE86] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] disabled:opacity-50"
          >
            {busy ? 'Posting…' : 'Create Transaction'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
 * 6. PAYMENT RAIL FULL EDITOR MODAL (UPDATE_PAYMENT_DETAILS)
 * ============================================================================ */
export function PaymentRailEditorModal({
  method,
  onClose,
  onRefresh,
  onFlash,
}: {
  method: AdminPaymentMethod | null;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [name, setName] = useState('');
  const [depositEnabled, setDepositEnabled] = useState(true);
  const [withdrawEnabled, setWithdrawEnabled] = useState(true);
  const [minUsd, setMinUsd] = useState('10');
  const [maxUsd, setMaxUsd] = useState('10000');
  const [feePercent, setFeePercent] = useState('0');
  const [processingTime, setProcessingTime] = useState('Instant');
  const [instructions, setInstructions] = useState('');
  const [rawMode, setRawMode] = useState(false);
  const [rawJson, setRawJson] = useState('{}');

  // Structured fields for CRYPTO / UPI / BANK
  const [cryptoAddress, setCryptoAddress] = useState('');
  const [cryptoNetwork, setCryptoNetwork] = useState('');
  const [cryptoMemo, setCryptoMemo] = useState('');
  const [upiId, setUpiId] = useState('');
  const [upiName, setUpiName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountName, setAccountName] = useState('');
  const [iban, setIban] = useState('');
  const [swift, setSwift] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!method) return;
    setName(method.name);
    setDepositEnabled(method.depositEnabled);
    setWithdrawEnabled(method.withdrawEnabled);
    setMinUsd((method.minCents / 100).toFixed(0));
    setMaxUsd((method.maxCents / 100).toFixed(0));
    setFeePercent(String(method.feePercent));
    setProcessingTime(method.processingTime);
    setInstructions(method.instructions || '');
    let parsed: Record<string, string> = {};
    let raw = '{}';
    if (typeof method.receiveDetails === 'string') {
      raw = method.receiveDetails || '{}';
      try {
        const obj = JSON.parse(raw);
        if (obj && typeof obj === 'object') parsed = obj as Record<string, string>;
      } catch {
        parsed = {};
      }
    } else if (method.receiveDetails && typeof method.receiveDetails === 'object') {
      parsed = method.receiveDetails as Record<string, string>;
      raw = JSON.stringify(method.receiveDetails, null, 2);
    }
    setRawJson(raw);
    setCryptoAddress(parsed.address || '');
    setCryptoNetwork(parsed.network || '');
    setCryptoMemo(parsed.memo || parsed.tag || '');
    setUpiId(parsed.upiId || '');
    setUpiName(parsed.accountName || parsed.payeeName || '');
    setBankName(parsed.bankName || '');
    setAccountName(parsed.accountName || '');
    setIban(parsed.iban || parsed.accountNumber || '');
    setSwift(parsed.swift || parsed.bic || '');
    setRawMode(method.kind === 'CARD');
  }, [method]);

  if (!method) return null;

  const buildReceiveDetailsString = () => {
    if (rawMode) return rawJson.trim() || '{}';
    if (method.kind === 'CRYPTO') {
      const obj: Record<string, string> = {};
      if (cryptoAddress.trim()) obj.address = cryptoAddress.trim();
      if (cryptoNetwork.trim()) obj.network = cryptoNetwork.trim();
      if (cryptoMemo.trim()) obj.memo = cryptoMemo.trim();
      return JSON.stringify(obj);
    }
    if (method.kind === 'UPI') {
      const obj: Record<string, string> = {};
      if (upiId.trim()) obj.upiId = upiId.trim();
      if (upiName.trim()) obj.accountName = upiName.trim();
      return JSON.stringify(obj);
    }
    if (method.kind === 'BANK') {
      const obj: Record<string, string> = {};
      if (bankName.trim()) obj.bankName = bankName.trim();
      if (accountName.trim()) obj.accountName = accountName.trim();
      if (iban.trim()) obj.iban = iban.trim();
      if (swift.trim()) obj.swift = swift.trim();
      return JSON.stringify(obj);
    }
    return rawJson.trim() || '{}';
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const detailsStr = buildReceiveDetailsString();
    if (rawMode) {
      try {
        JSON.parse(detailsStr);
      } catch {
        onFlash('Receive Details must be valid JSON.', 'err');
        return;
      }
    }
    setBusy(true);
    try {
      await apiFetch('/api/admin/full-control', {
        method: 'POST',
        body: JSON.stringify({
          action: 'UPDATE_PAYMENT_DETAILS',
          id: method.id,
          name: name.trim(),
          depositEnabled,
          withdrawEnabled,
          minCents: Math.round(Number(minUsd) * 100),
          maxCents: Math.round(Number(maxUsd) * 100),
          feePercent: Number(feePercent),
          processingTime: processingTime.trim(),
          instructions: instructions.trim(),
          receiveDetails: detailsStr,
        }),
      });
      onFlash(`Saved full configuration for ${name.trim()}.`, 'ok');
      await onRefresh();
      onClose();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to update payment rail.', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={submit}
        className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-[#C8AC70]/25 shadow-2xl flex flex-col"
      >
        <div className="sticky top-0 z-10 px-5 py-4 bg-zinc-50 dark:bg-[#0E0E12] border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Edit Payment Rail — {method.id}</h3>
              <p className="text-[11px] text-zinc-500">
                Configure wallet addresses, UPI/Bank details, client deposit instructions &amp; fees
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Display Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Processing Time / ETA</label>
              <input
                type="text"
                required
                value={processingTime}
                onChange={(e) => setProcessingTime(e.target.value)}
                placeholder="Instant / 5-15 mins / 1-2 days"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Min ($)</label>
              <input
                type="number"
                min="0"
                value={minUsd}
                onChange={(e) => setMinUsd(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Max ($)</label>
              <input
                type="number"
                min="1"
                value={maxUsd}
                onChange={(e) => setMaxUsd(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Fee (%)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="20"
                value={feePercent}
                onChange={(e) => setFeePercent(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08] cursor-pointer">
              <span className="text-xs font-semibold">Deposits Enabled</span>
              <input
                type="checkbox"
                checked={depositEnabled}
                onChange={(e) => setDepositEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#089981]"
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08] cursor-pointer">
              <span className="text-xs font-semibold">Withdrawals Enabled</span>
              <input
                type="checkbox"
                checked={withdrawEnabled}
                onChange={(e) => setWithdrawEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#C8AC70]"
              />
            </label>
          </div>

          <div>
            <label className={labelCls}>Client Deposit Instructions</label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Shown to clients on the Deposit screen…"
              className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
            />
          </div>

          {/* Receive Details */}
          <div className="rounded-xl p-4 bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#947840] dark:text-[#D8BE86]">
                Receive Details ({method.kind})
              </span>
              <button
                type="button"
                onClick={() => {
                  if (!rawMode) setRawJson(buildReceiveDetailsString());
                  setRawMode((r) => !r);
                }}
                className="text-[11px] font-semibold text-zinc-500 hover:text-[#947840] dark:hover:text-[#D8BE86]"
              >
                {rawMode ? 'Structured Fields' : 'Edit Raw JSON'}
              </button>
            </div>

            {rawMode ? (
              <textarea
                rows={4}
                value={rawJson}
                onChange={(e) => setRawJson(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
              />
            ) : method.kind === 'CRYPTO' ? (
              <div className="space-y-2.5">
                <div>
                  <label className={labelCls}>Deposit Wallet Address</label>
                  <input
                    type="text"
                    value={cryptoAddress}
                    onChange={(e) => setCryptoAddress(e.target.value)}
                    placeholder="T... / 0x... / bc1..."
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelCls}>Network</label>
                    <input
                      type="text"
                      value={cryptoNetwork}
                      onChange={(e) => setCryptoNetwork(e.target.value)}
                      placeholder="TRC20 / ERC20 / Bitcoin"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Memo / Tag (optional)</label>
                    <input
                      type="text"
                      value={cryptoMemo}
                      onChange={(e) => setCryptoMemo(e.target.value)}
                      placeholder="Optional"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                </div>
              </div>
            ) : method.kind === 'UPI' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className={labelCls}>UPI ID / VPA</label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="goltree@okaxis"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Account Holder Name</label>
                  <input
                    type="text"
                    value={upiName}
                    onChange={(e) => setUpiName(e.target.value)}
                    placeholder="Goltree Treasury Ltd"
                    className={inputCls}
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className={labelCls}>Bank Name</label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="Emirates NBD / Barclays"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Beneficiary / Account Name</label>
                  <input
                    type="text"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="Goltree Global Markets"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>IBAN / Account Number</label>
                  <input
                    type="text"
                    value={iban}
                    onChange={(e) => setIban(e.target.value)}
                    placeholder="AE07 0331 ..."
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelCls}>SWIFT / BIC</label>
                  <input
                    type="text"
                    value={swift}
                    onChange={(e) => setSwift(e.target.value)}
                    placeholder="EBILAEAD"
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="sticky bottom-0 px-5 py-3.5 bg-zinc-50 dark:bg-[#0E0E12] border-t border-zinc-200 dark:border-white/[0.08] flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-white/[0.1]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="h-9 px-5 rounded-xl bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold hover:bg-[#806633] dark:hover:bg-[#D8BE86] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] flex items-center gap-1.5 disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" /> {busy ? 'Saving…' : 'Save Rail Details'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
 * 7. REUSABLE REASON-LOGGED CONFIRMATION / DANGER MODAL
 * ============================================================================ */
export interface DangerModalConfig {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'danger' | 'gold' | 'emerald';
  defaultReason?: string;
  showKeepBalanceOption?: boolean;
  onConfirm: (opts: { reason: string; keepBalance: boolean }) => Promise<void>;
}

export function DangerReasonModal({
  config,
  onClose,
}: {
  config: DangerModalConfig | null;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [keepBalance, setKeepBalance] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (config) {
      setReason(config.defaultReason || '');
      setKeepBalance(false);
    }
  }, [config]);

  if (!config) return null;

  const tone = config.tone || 'danger';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    setBusy(true);
    try {
      await config.onConfirm({ reason: reason.trim(), keepBalance });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={submit}
        className={`relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border p-6 shadow-2xl space-y-4 ${
          tone === 'danger'
            ? 'border-[#E11D48]/45'
            : tone === 'emerald'
            ? 'border-[#089981]/45'
            : 'border-[#947840]/45 dark:border-[#C8AC70]/45'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div
            className={`flex items-center gap-2.5 ${
              tone === 'danger'
                ? 'text-[#E11D48]'
                : tone === 'emerald'
                ? 'text-[#089981]'
                : 'text-[#947840] dark:text-[#D8BE86]'
            }`}
          >
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <h3 className="text-sm font-bold">{config.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
          {config.description}
        </p>

        {config.showKeepBalanceOption && (
          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08] cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={keepBalance}
              onChange={(e) => setKeepBalance(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#C8AC70]"
            />
            <span>
              <span className="font-bold block">Keep account balance unchanged</span>
              <span className="text-[11px] text-zinc-500">
                Leave checked if you do NOT want to reverse realized PnL from the trading account balance.
              </span>
            </span>
          </label>
        )}

        <div>
          <label className={labelCls}>Audit Reason (required) *</label>
          <input
            type="text"
            required
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Enter reason for audit log…"
            className={inputCls}
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-white/[0.1]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !reason.trim()}
            className={`h-9 px-4 rounded-xl text-xs font-bold transition-opacity disabled:opacity-50 ${
              tone === 'danger'
                ? 'bg-[#E11D48] text-white hover:opacity-90'
                : tone === 'emerald'
                ? 'bg-[#089981] text-white hover:opacity-90'
                : 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] hover:bg-[#806633] dark:hover:bg-[#D8BE86] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E]'
            }`}
          >
            {busy ? 'Executing…' : config.confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
