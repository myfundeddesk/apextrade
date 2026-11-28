'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  CandlestickChart,
  Coins,
  Crown,
  Flame,
  Layers,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Settings2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import {
  Badge,
  Button,
  Card,
  Drawer,
  IconBadge,
  Modal,
  PageHeader,
  SegmentedControl,
  type IconTone,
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

interface MeResponse {
  wallet?: { balanceCents: number; currency: string };
}

interface OrdersCountResponse {
  openPositions?: { id: string; profitCents: number }[];
}

type TabKey = 'REAL' | 'DEMO' | 'ARCHIVED';
type SortKey = 'NEWEST' | 'OLDEST' | 'BALANCE';
type ViewMode = 'GRID' | 'LIST';

function getAccountTypeVisual(type: AccountType): {
  tone: IconTone;
  badgeTone: 'blue' | 'cyan' | 'violet' | 'amber' | 'green';
  icon: React.ReactNode;
} {
  switch (type) {
    case 'PRO':
      return { tone: 'violet', badgeTone: 'violet', icon: <Crown className="w-4 h-4" /> };
    case 'RAW_SPREAD':
      return { tone: 'amber', badgeTone: 'amber', icon: <Flame className="w-4 h-4" /> };
    case 'ZERO':
      return { tone: 'emerald', badgeTone: 'green', icon: <Zap className="w-4 h-4" /> };
    case 'STANDARD_CENT':
      return { tone: 'cyan', badgeTone: 'cyan', icon: <Coins className="w-4 h-4" /> };
    default:
      return { tone: 'blue', badgeTone: 'blue', icon: <Shield className="w-4 h-4" /> };
  }
}

export default function MyAccountsPage() {
  const [accounts, setAccounts] = useState<TradingAccountItem[]>([]);
  const [walletCents, setWalletCents] = useState<number>(0);
  const [openPositionsCount, setOpenPositionsCount] = useState<number>(0);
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
      const [data, meRes, ordRes] = await Promise.all([
        apiFetch<{ accounts: TradingAccountItem[] }>('/api/accounts'),
        apiFetch<MeResponse>('/api/auth/me').catch(() => ({ wallet: undefined })),
        apiFetch<OrdersCountResponse>('/api/trading/orders').catch(() => ({ openPositions: [] })),
      ]);
      setAccounts(data.accounts);
      setWalletCents(meRes.wallet?.balanceCents ?? 0);
      setOpenPositionsCount(ordRes.openPositions?.length ?? 0);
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

  const summary = useMemo(() => {
    const activeAccounts = accounts.filter((a) => a.status === 'ACTIVE');
    const realActive = activeAccounts.filter((a) => a.mode === 'REAL');
    const equitySource = realActive.length > 0 ? realActive : activeAccounts;
    const totalEquityCents = equitySource.reduce((s, a) => s + a.metrics.equityCents, 0);
    const totalFloatingCents = activeAccounts.reduce((s, a) => s + a.metrics.floatingCents, 0);
    return {
      totalEquityCents,
      totalFloatingCents,
      activeCount: activeAccounts.length,
      isRealEquity: realActive.length > 0,
    };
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
        subtitle="Manage your real, demo, and archived multi-asset trading accounts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/pa/payments/deposit">
              <Button variant="gold" size="md">
                <ArrowDownLeft className="w-4 h-4" />
                Deposit
              </Button>
            </Link>
            <Link href="/pa/new-account">
              <Button variant="primary" size="md">
                <Plus className="w-4 h-4" />
                Open New Account
              </Button>
            </Link>
          </div>
        }
      />

      {/* Top Vibrant KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-4 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-400" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {summary.isRealEquity ? 'Real Total Equity' : 'Total Equity'}
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1 truncate">
                {loading ? '—' : formatUsdCents(summary.totalEquityCents)}
              </p>
              <p
                className={`text-[11px] font-semibold tabular-nums mt-1 ${
                  summary.totalFloatingCents > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : summary.totalFloatingCents < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Floating: {formatUsdCents(summary.totalFloatingCents, { sign: true })}
              </p>
            </div>
            <IconBadge tone="emerald" size="md">
              <TrendingUp className="w-5 h-5" />
            </IconBadge>
          </div>
        </Card>

        <Card className="p-4 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 to-orange-500" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Funding Wallet
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1 truncate">
                {loading ? '—' : formatUsdCents(walletCents)}
              </p>
              <Link
                href="/pa/payments/funding-wallet"
                className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline mt-1 inline-block"
              >
                Manage wallet →
              </Link>
            </div>
            <IconBadge tone="amber" size="md">
              <Wallet className="w-5 h-5" />
            </IconBadge>
          </div>
        </Card>

        <Card className="p-4 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-500 to-indigo-500" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Active Accounts
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                {loading ? '—' : summary.activeCount}
              </p>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {counts.real} Real
                </span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                  {counts.demo} Demo
                </span>
              </div>
            </div>
            <IconBadge tone="blue" size="md">
              <Layers className="w-5 h-5" />
            </IconBadge>
          </div>
        </Card>

        <Card className="p-4 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-500 to-fuchsia-500" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Open Positions
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                {loading ? '—' : openPositionsCount}
              </p>
              <Link
                href="/pa/trading/orders-history"
                className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline mt-1 inline-block"
              >
                View orders →
              </Link>
            </div>
            <IconBadge tone="violet" size="md">
              <Activity className="w-5 h-5" />
            </IconBadge>
          </div>
        </Card>
      </div>

      {/* Filter & View Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="overflow-x-auto pb-1 sm:pb-0">
          <SegmentedControl
            value={tab}
            onChange={setTab}
            options={[
              { label: 'Real', value: 'REAL', count: counts.real },
              { label: 'Demo', value: 'DEMO', count: counts.demo },
              { label: 'Archived', value: 'ARCHIVED', count: counts.archived },
            ]}
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <select
              aria-label="Sort accounts"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 pr-8 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            >
              <option value="NEWEST">Newest</option>
              <option value="OLDEST">Oldest</option>
              <option value="BALANCE">Highest Balance</option>
            </select>
          </div>

          <div className="inline-flex items-center p-0.5 rounded-full bg-slate-200/75 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setView('GRID')}
              aria-label="Grid view"
              className={`h-8 w-8 rounded-full flex items-center justify-center transition-colors ${
                view === 'GRID'
                  ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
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
                  ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <Card className="p-4 border-rose-500/30 bg-rose-500/5">
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
        </Card>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <Card key={i} className="p-5 animate-pulse">
              <div className="h-4 w-32 bg-slate-200 dark:bg-slate-800 rounded mb-4" />
              <div className="h-7 w-40 bg-slate-200 dark:bg-slate-800 rounded mb-4" />
              <div className="h-9 w-full bg-slate-100 dark:bg-slate-800/70 rounded-full" />
            </Card>
          ))}
        </div>
      ) : filteredAccounts.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="flex justify-center mb-3">
            <IconBadge tone={tab === 'REAL' ? 'emerald' : tab === 'DEMO' ? 'blue' : 'amber'} size="lg">
              <Sparkles className="w-6 h-6" />
            </IconBadge>
          </div>
          <p className="text-base font-bold text-slate-900 dark:text-white">
            No {tab.toLowerCase()} accounts yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-5 max-w-sm mx-auto">
            {tab === 'ARCHIVED'
              ? 'Archived accounts will appear here when you archive an active account.'
              : 'Open a new trading account to start trading Forex, Metals, Crypto, and Indices.'}
          </p>
          {tab !== 'ARCHIVED' && (
            <Link href="/pa/new-account">
              <Button variant="primary" size="md">
                <Plus className="w-4 h-4" />
                Open New Account
              </Button>
            </Link>
          )}
        </Card>
      ) : (
        <div
          className={
            view === 'GRID'
              ? 'grid grid-cols-1 lg:grid-cols-2 gap-4'
              : 'flex flex-col gap-3'
          }
        >
          {filteredAccounts.map((acc) => {
            const typeSpec = ACCOUNT_TYPES[acc.type];
            const typeVis = getAccountTypeVisual(acc.type);
            const floating = acc.metrics.floatingCents;
            const isReal = acc.mode === 'REAL';
            return (
              <Card
                key={acc.id}
                className="p-5 flex flex-col justify-between gap-5 relative overflow-hidden"
              >
                {/* Mode accent bar */}
                <div
                  className={`absolute inset-y-0 left-0 w-1 ${
                    acc.status === 'ARCHIVED'
                      ? 'bg-amber-400'
                      : isReal
                      ? 'bg-gradient-to-b from-emerald-500 to-teal-500'
                      : 'bg-gradient-to-b from-blue-500 to-indigo-500'
                  }`}
                />

                <div className="space-y-4 pl-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <IconBadge tone={typeVis.tone} size="md">
                        {typeVis.icon}
                      </IconBadge>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                            #{acc.number}
                          </span>
                          <Badge tone={isReal ? 'green' : 'blue'}>{acc.mode}</Badge>
                          <Badge tone={typeVis.badgeTone}>{typeSpec?.name ?? acc.type}</Badge>
                          {acc.status === 'ARCHIVED' && <Badge tone="amber">ARCHIVED</Badge>}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                          {acc.nickname || `${typeSpec?.name ?? acc.type} account`} · Leverage{' '}
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            1:{acc.leverage}
                          </span>
                        </p>
                      </div>
                    </div>

                    {acc.status === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => openSettingsDrawer(acc)}
                        aria-label={`Account ${acc.number} settings`}
                        className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors shrink-0"
                      >
                        <Settings2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Equity
                      </p>
                      <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                        {formatUsdCents(acc.metrics.equityCents)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Balance
                      </p>
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 tabular-nums mt-0.5">
                        {formatUsdCents(acc.metrics.balanceCents)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Floating P/L
                      </p>
                      <p
                        className={`text-sm font-bold tabular-nums mt-0.5 ${
                          floating > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : floating < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {formatUsdCents(floating, { sign: true })}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Free Margin
                      </p>
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 tabular-nums mt-0.5">
                        {formatUsdCents(acc.metrics.freeMarginCents)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Margin Level
                      </p>
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 tabular-nums mt-0.5">
                        {acc.metrics.marginLevel !== null
                          ? `${acc.metrics.marginLevel.toFixed(0)}%`
                          : '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Action Bar */}
                <div className="flex flex-wrap items-center gap-2 pt-3 pl-1.5 border-t border-slate-100 dark:border-slate-800">
                  {acc.status === 'ARCHIVED' ? (
                    <Button
                      variant="blue"
                      size="sm"
                      disabled={restoringId === acc.id}
                      onClick={() => handleRestoreAccount(acc)}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {restoringId === acc.id ? 'Restoring…' : 'Restore Account'}
                    </Button>
                  ) : (
                    <>
                      <Link href={`/webtrading?accountId=${acc.id}`}>
                        <Button variant="primary" size="sm">
                          <CandlestickChart className="w-3.5 h-3.5" />
                          Trade
                        </Button>
                      </Link>
                      {isReal ? (
                        <>
                          <Link href="/pa/payments/deposit">
                            <Button variant="gold" size="sm">
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                              Deposit
                            </Button>
                          </Link>
                          <Link href="/pa/payments/withdrawal">
                            <Button
                              variant="outline"
                              size="sm"
                              className="hover:!border-rose-500/60 hover:!bg-rose-500/5 hover:!text-rose-600 dark:hover:!text-rose-400"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              Withdraw
                            </Button>
                          </Link>
                        </>
                      ) : (
                        <Button
                          variant="blue"
                          size="sm"
                          onClick={() => openBalanceModal(acc)}
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          Top Up Demo
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openSettingsDrawer(acc)}
                        className="ml-auto"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        Details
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
        title={balanceTarget ? `Top Up Demo · #${balanceTarget.number}` : 'Set demo balance'}
      >
        <form onSubmit={handleSetDemoBalance} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Demo balance (USD)
            </label>
            <input
              type="number"
              min={0}
              max={1000000}
              step="1"
              value={demoUsdInput}
              onChange={(e) => setDemoUsdInput(e.target.value)}
              className="w-full h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              required
            />
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {[1000, 5000, 10000, 50000, 100000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDemoUsdInput(String(preset))}
                  className="px-3 py-1 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-colors"
                >
                  ${preset.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          {balanceError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{balanceError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setBalanceTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="blue" size="sm" disabled={balanceSaving}>
              {balanceSaving ? 'Saving…' : 'Update Balance'}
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
            {/* Quick Account Snapshot */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-500 dark:text-slate-400">Balance</p>
                <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {formatUsdCents(settingsTarget.metrics.balanceCents)}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Equity</p>
                <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {formatUsdCents(settingsTarget.metrics.equityCents)}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Used Margin</p>
                <p className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums mt-0.5">
                  {formatUsdCents(settingsTarget.metrics.usedMarginCents)}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Margin Level</p>
                <p className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums mt-0.5">
                  {settingsTarget.metrics.marginLevel !== null
                    ? `${settingsTarget.metrics.marginLevel.toFixed(1)}%`
                    : '—'}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Nickname
              </label>
              <input
                type="text"
                maxLength={40}
                value={editNickname}
                onChange={(e) => setEditNickname(e.target.value)}
                placeholder="e.g. Scalping EURUSD"
                className="w-full h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Max leverage
              </label>
              <select
                value={editLeverage}
                onChange={(e) => setEditLeverage(Number(e.target.value))}
                className="w-full h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              >
                {LEVERAGE_OPTIONS.map((lev) => (
                  <option key={lev} value={lev}>
                    1:{lev}
                  </option>
                ))}
              </select>
            </div>

            {settingsError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {settingsError}
              </p>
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

            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  Archive account
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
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
