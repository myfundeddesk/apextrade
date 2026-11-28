'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CandlestickChart,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import {
  Badge,
  Button,
  Card,
  Drawer,
  Modal,
  PageHeader,
  SegmentedControl,
} from '@/components/ui/AppleUI';
import { ACCOUNT_TYPES, LEVERAGE_OPTIONS, type AccountMode, type AccountType } from '@/lib/types';

interface AccountMetrics {
  balanceCents: number;
  equityCents: number;
  floatingCents: number;
  usedMarginCents: number;
  freeMarginCents: number;
  marginLevel: number | null;
}

interface TradingAccountItem {
  id: string;
  number: number;
  type: AccountType;
  mode: AccountMode;
  status: 'ACTIVE' | 'ARCHIVED';
  leverage: number;
  balanceCents: number;
  nickname: string | null;
  createdAt: string;
  updatedAt: string;
  metrics: AccountMetrics;
}

type TabKey = 'REAL' | 'DEMO' | 'ARCHIVED';
type SortKey = 'NEWEST' | 'OLDEST' | 'BALANCE';
type ViewMode = 'GRID' | 'LIST';

export default function MyAccountsPage() {
  const [accounts, setAccounts] = useState<TradingAccountItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<TabKey>('REAL');
  const [sort, setSort] = useState<SortKey>('NEWEST');
  const [view, setView] = useState<ViewMode>('GRID');

  // Demo balance modal
  const [balanceTarget, setBalanceTarget] = useState<TradingAccountItem | null>(null);
  const [demoUsdInput, setDemoUsdInput] = useState('10000');
  const [balanceSaving, setBalanceSaving] = useState(false);
  const [balanceError, setBalanceError] = useState<string | null>(null);

  // Settings drawer
  const [settingsTarget, setSettingsTarget] = useState<TradingAccountItem | null>(null);
  const [editNickname, setEditNickname] = useState('');
  const [editLeverage, setEditLeverage] = useState<number>(500);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const [restoringId, setRestoringId] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    setError(null);
    try {
      const data = await apiFetch<{ accounts: TradingAccountItem[] }>('/api/accounts');
      setAccounts(data.accounts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
    const timer = setInterval(() => void loadAccounts(), 5000);
    const onFocus = () => void loadAccounts();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [loadAccounts]);

  const counts = useMemo(() => {
    let real = 0;
    let demo = 0;
    let archived = 0;
    for (const acc of accounts) {
      if (acc.status === 'ARCHIVED') archived += 1;
      else if (acc.mode === 'REAL') real += 1;
      else demo += 1;
    }
    return { real, demo, archived };
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    const list = accounts.filter((acc) => {
      if (tab === 'ARCHIVED') return acc.status === 'ARCHIVED';
      return acc.status === 'ACTIVE' && acc.mode === tab;
    });

    return [...list].sort((a, b) => {
      if (sort === 'OLDEST') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sort === 'BALANCE') {
        return b.metrics.balanceCents - a.metrics.balanceCents;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [accounts, tab, sort]);

  const openBalanceModal = (acc: TradingAccountItem) => {
    setBalanceTarget(acc);
    setDemoUsdInput(String(Math.round(acc.balanceCents / 100) || 10000));
    setBalanceError(null);
  };

  const handleSetDemoBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!balanceTarget) return;
    const amount = Number(demoUsdInput);
    if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000) {
      setBalanceError('Enter a valid amount between $0 and $1,000,000.');
      return;
    }
    setBalanceSaving(true);
    setBalanceError(null);
    try {
      await apiFetch(`/api/accounts/${balanceTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ demoBalanceUsd: amount }),
      });
      setBalanceTarget(null);
      await loadAccounts();
    } catch (err) {
      setBalanceError(err instanceof Error ? err.message : 'Failed to update balance.');
    } finally {
      setBalanceSaving(false);
    }
  };

  const openSettingsDrawer = (acc: TradingAccountItem) => {
    setSettingsTarget(acc);
    setEditNickname(acc.nickname ?? '');
    setEditLeverage(acc.leverage);
    setSettingsError(null);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsTarget) return;
    setSettingsSaving(true);
    setSettingsError(null);
    try {
      await apiFetch(`/api/accounts/${settingsTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          nickname: editNickname.trim() || null,
          leverage: editLeverage,
        }),
      });
      setSettingsTarget(null);
      await loadAccounts();
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleArchiveAccount = async () => {
    if (!settingsTarget) return;
    setSettingsSaving(true);
    setSettingsError(null);
    try {
      await apiFetch(`/api/accounts/${settingsTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'ARCHIVED' }),
      });
      setSettingsTarget(null);
      await loadAccounts();
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : 'Failed to archive account.');
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleRestoreAccount = async (acc: TradingAccountItem) => {
    setRestoringId(acc.id);
    setError(null);
    try {
      await apiFetch(`/api/accounts/${acc.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'ACTIVE' }),
      });
      await loadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore account.');
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My accounts"
        subtitle="Manage your real, demo, and archived trading accounts."
        actions={
          <Link href="/pa/new-account">
            <Button variant="primary" size="md">
              <Plus className="w-4 h-4" />
              Create account
            </Button>
          </Link>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { label: 'Real', value: 'REAL', count: counts.real },
            { label: 'Demo', value: 'DEMO', count: counts.demo },
            { label: 'Archived', value: 'ARCHIVED', count: counts.archived },
          ]}
        />

        <div className="flex items-center gap-2">
          <div className="relative">
            <select
              aria-label="Sort accounts"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="h-9 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] px-3.5 pr-8 text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-black/25 dark:focus:border-white/30"
            >
              <option value="NEWEST">Newest</option>
              <option value="OLDEST">Oldest</option>
              <option value="BALANCE">Balance</option>
            </select>
          </div>

          <div className="inline-flex items-center p-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.05] dark:border-white/[0.08]">
            <button
              type="button"
              onClick={() => setView('GRID')}
              aria-label="Grid view"
              className={`h-8 w-8 rounded-full flex items-center justify-center transition-colors ${
                view === 'GRID'
                  ? 'bg-white dark:bg-[#2C2C2E] text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setView('LIST')}
              aria-label="List view"
              className={`h-8 w-8 rounded-full flex items-center justify-center transition-colors ${
                view === 'LIST'
                  ? 'bg-white dark:bg-[#2C2C2E] text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <Card className="p-4 border-[#FF3B30]/30">
          <p className="text-sm text-[#FF3B30] dark:text-[#FF453A]">{error}</p>
        </Card>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <Card key={i} className="p-5 animate-pulse">
              <div className="h-4 w-32 bg-black/[0.06] dark:bg-white/[0.08] rounded mb-4" />
              <div className="h-7 w-40 bg-black/[0.06] dark:bg-white/[0.08] rounded mb-4" />
              <div className="h-9 w-full bg-black/[0.05] dark:bg-white/[0.06] rounded-full" />
            </Card>
          ))}
        </div>
      ) : filteredAccounts.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-sm font-medium text-zinc-900 dark:text-white">
            No {tab.toLowerCase()} accounts yet
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 mb-5">
            {tab === 'ARCHIVED'
              ? 'Archived accounts will appear here when you archive an active account.'
              : 'Open a new trading account to start trading on the platform.'}
          </p>
          {tab !== 'ARCHIVED' && (
            <Link href="/pa/new-account">
              <Button variant="primary" size="sm">
                <Plus className="w-3.5 h-3.5" />
                Create account
              </Button>
            </Link>
          )}
        </Card>
      ) : (
        <div
          className={
            view === 'GRID'
              ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
              : 'flex flex-col gap-3'
          }
        >
          {filteredAccounts.map((acc) => {
            const typeSpec = ACCOUNT_TYPES[acc.type];
            const floating = acc.metrics.floatingCents;
            return (
              <Card key={acc.id} className="p-5 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-zinc-900 dark:text-white tabular-nums">
                          #{acc.number}
                        </span>
                        <Badge tone={acc.mode === 'REAL' ? 'neutral' : 'blue'}>
                          {acc.mode}
                        </Badge>
                        <Badge tone="neutral">{typeSpec?.name ?? acc.type}</Badge>
                        {acc.status === 'ARCHIVED' && <Badge tone="amber">ARCHIVED</Badge>}
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 truncate">
                        {acc.nickname || `${typeSpec?.name ?? acc.type} account`} · Leverage 1:
                        {acc.leverage}
                      </p>
                    </div>

                    {acc.status === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => openSettingsDrawer(acc)}
                        aria-label={`Account ${acc.number} settings`}
                        className="h-8 w-8 rounded-full bg-black/[0.04] dark:bg-white/[0.07] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] flex items-center justify-center text-zinc-600 dark:text-zinc-300 transition-colors shrink-0"
                      >
                        <Settings2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
                    <div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Balance</p>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                        {formatUsdCents(acc.metrics.balanceCents)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Equity</p>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                        {formatUsdCents(acc.metrics.equityCents)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Floating P/L</p>
                      <p
                        className={`text-sm font-semibold tabular-nums mt-0.5 ${
                          floating > 0
                            ? 'text-[#248A3D] dark:text-[#30D158]'
                            : floating < 0
                            ? 'text-[#D70015] dark:text-[#FF453A]'
                            : 'text-zinc-900 dark:text-white'
                        }`}
                      >
                        {formatUsdCents(floating, { sign: true })}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Free margin</p>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                        {formatUsdCents(acc.metrics.freeMarginCents)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
                  {acc.status === 'ARCHIVED' ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={restoringId === acc.id}
                      onClick={() => handleRestoreAccount(acc)}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {restoringId === acc.id ? 'Restoring…' : 'Restore'}
                    </Button>
                  ) : (
                    <>
                      {acc.mode === 'REAL' ? (
                        <>
                          <Link href="/pa/payments/deposit">
                            <Button variant="primary" size="sm">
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
                        </>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openBalanceModal(acc)}
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          Set balance
                        </Button>
                      )}
                      <Link href="/webtrading">
                        <Button variant="outline" size="sm">
                          <CandlestickChart className="w-3.5 h-3.5" />
                          Trade
                        </Button>
                      </Link>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openSettingsDrawer(acc)}
                        className="ml-auto"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        Settings
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Set Demo Balance Modal */}
      <Modal
        open={!!balanceTarget}
        onClose={() => setBalanceTarget(null)}
        title={balanceTarget ? `Set balance · #${balanceTarget.number}` : 'Set balance'}
      >
        <form onSubmit={handleSetDemoBalance} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Demo balance (USD)
            </label>
            <input
              type="number"
              min={0}
              max={1000000}
              step="1"
              value={demoUsdInput}
              onChange={(e) => setDemoUsdInput(e.target.value)}
              className="w-full h-10 rounded-xl bg-[#F5F5F7] dark:bg-black border border-black/[0.1] dark:border-white/[0.12] px-3.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-black/30 dark:focus:border-white/30"
              required
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {[1000, 5000, 10000, 50000, 100000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDemoUsdInput(String(preset))}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-black/[0.05] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.1] dark:hover:bg-white/[0.14]"
                >
                  ${preset.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          {balanceError && (
            <p className="text-xs text-[#FF3B30] dark:text-[#FF453A]">{balanceError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setBalanceTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={balanceSaving}>
              {balanceSaving ? 'Saving…' : 'Update balance'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Account Settings Drawer */}
      <Drawer
        open={!!settingsTarget}
        onClose={() => setSettingsTarget(null)}
        title={settingsTarget ? `Account #${settingsTarget.number}` : 'Account settings'}
        subtitle={
          settingsTarget
            ? `${settingsTarget.mode} · ${ACCOUNT_TYPES[settingsTarget.type]?.name ?? settingsTarget.type}`
            : undefined
        }
      >
        {settingsTarget && (
          <form onSubmit={handleSaveSettings} className="space-y-6">
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Nickname
              </label>
              <input
                type="text"
                maxLength={40}
                value={editNickname}
                onChange={(e) => setEditNickname(e.target.value)}
                placeholder="e.g. Scalping EURUSD"
                className="w-full h-10 rounded-xl bg-[#F5F5F7] dark:bg-black border border-black/[0.1] dark:border-white/[0.12] px-3.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-black/30 dark:focus:border-white/30"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Max leverage
              </label>
              <select
                value={editLeverage}
                onChange={(e) => setEditLeverage(Number(e.target.value))}
                className="w-full h-10 rounded-xl bg-[#F5F5F7] dark:bg-black border border-black/[0.1] dark:border-white/[0.12] px-3.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-black/30 dark:focus:border-white/30"
              >
                {LEVERAGE_OPTIONS.map((lev) => (
                  <option key={lev} value={lev}>
                    1:{lev}
                  </option>
                ))}
              </select>
            </div>

            {settingsError && (
              <p className="text-xs text-[#FF3B30] dark:text-[#FF453A]">{settingsError}</p>
            )}

            <div className="flex items-center gap-2">
              <Button type="submit" variant="primary" size="md" disabled={settingsSaving}>
                {settingsSaving ? 'Saving…' : 'Save changes'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="md"
                onClick={() => setSettingsTarget(null)}
              >
                Cancel
              </Button>
            </div>

            <div className="pt-6 border-t border-black/[0.08] dark:border-white/[0.1] space-y-3">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Archive account
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Close all open positions first. You can restore archived accounts anytime.
                </p>
              </div>
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={settingsSaving}
                onClick={handleArchiveAccount}
              >
                Archive account
              </Button>
            </div>
          </form>
        )}
      </Drawer>
    </div>
  );
}
