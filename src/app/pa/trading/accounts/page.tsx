'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowDownCircle,
  ArrowRight,
  ArrowUpRight,
  CandlestickChart,
  Eye,
  EyeOff,
  MoreVertical,
  Plus,
  TrendingDown,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatPrice } from '@/lib/money';
import { LEVERAGE_OPTIONS } from '@/lib/types';
import { Button, Drawer } from '@/components/ui/AppleUI';

interface PositionView {
  id: string;
  ticket: number;
  symbol: string;
  side: 'BUY' | 'SELL';
  volume: number;
  openPrice: number;
  currentPrice: number | null;
  profitCents: number;
  digits: number;
}

interface AccountRow {
  id: string;
  number: number;
  nickname?: string | null;
  mode: 'REAL' | 'DEMO';
  type: string;
  currency?: string;
  leverage: number;
  status: string;
  metrics: {
    balanceCents: number;
    equityCents: number;
    floatingCents: number;
    usedMarginCents: number;
    freeMarginCents: number;
    marginLevel: number | null;
    positions: PositionView[];
  };
}

interface QuoteRow {
  symbol: string;
  name: string;
  category: string;
  bid: number;
  ask: number;
  digits: number;
  changePct: number;
}

function AssetIconBadge({ symbol, category }: { symbol: string; category: string }) {
  const colors: Record<string, { bg: string; fg: string; label: string }> = {
    XAUUSD: { bg: 'bg-amber-500', fg: 'text-black', label: 'Au' },
    BTCUSD: { bg: 'bg-orange-500', fg: 'text-white', label: '₿' },
    ETHUSD: { bg: 'bg-indigo-500', fg: 'text-white', label: 'Ξ' },
    AUDUSD: { bg: 'bg-rose-600', fg: 'text-white', label: 'AU' },
    EURUSD: { bg: 'bg-blue-600', fg: 'text-white', label: 'EU' },
    GBPUSD: { bg: 'bg-violet-600', fg: 'text-white', label: 'GB' },
    USDJPY: { bg: 'bg-red-500', fg: 'text-white', label: 'JP' },
    SOLUSD: { bg: 'bg-teal-500', fg: 'text-black', label: 'SO' },
  };
  const preset = colors[symbol] || {
    bg:
      category === 'CRYPTO'
        ? 'bg-orange-500'
        : category === 'METALS'
        ? 'bg-amber-500'
        : category === 'INDICES'
        ? 'bg-violet-500'
        : 'bg-blue-600',
    fg: 'text-white',
    label: (symbol || 'FX').slice(0, 2),
  };

  return (
    <div className="relative flex items-center shrink-0 w-9 h-7">
      <span
        className={`h-6 w-6 rounded-full ${preset.bg} ${preset.fg} text-[10px] font-extrabold flex items-center justify-center shadow-sm z-10 border border-black/30`}
      >
        {preset.label}
      </span>
      <span className="h-5 w-5 rounded-full bg-blue-700 text-white text-[8px] font-bold flex items-center justify-center -ml-2 border border-black/40">
        US
      </span>
    </div>
  );
}

function MiniSparkline({ positive }: { positive: boolean }) {
  const path = positive
    ? 'M2 24 L14 18 L26 22 L38 11 L52 15 L68 6 L84 10 L98 3'
    : 'M2 5 L16 12 L28 8 L42 19 L56 15 L70 23 L84 18 L98 26';
  const stroke = positive ? '#54A882' : '#C9626A';
  return (
    <svg viewBox="0 0 100 30" className="w-full h-9 overflow-visible my-1.5">
      <path d={path} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function formatQuotePrice(price: number, digits?: number) {
  const d = typeof digits === 'number' && Number.isFinite(digits) ? Math.min(Math.max(digits, 2), 5) : 2;
  return (Number.isFinite(price) ? price : 0).toLocaleString(undefined, {
    minimumFractionDigits: Math.min(d, 2),
    maximumFractionDigits: d,
  });
}

export default function AccountsDashboardPage() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [referralCount, setReferralCount] = useState<number>(0);
  const [hideBalance, setHideBalance] = useState(false);
  const [watchlistFilter, setWatchlistFilter] = useState('Popular');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [topUpBusy, setTopUpBusy] = useState(false);
  const [leverageBusy, setLeverageBusy] = useState(false);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [newLeverage, setNewLeverage] = useState(100);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const [accRes, qRes] = await Promise.all([
        apiFetch<{ accounts: AccountRow[] }>('/api/accounts'),
        apiFetch<{ quotes: QuoteRow[] }>('/api/market/quotes?accountType=STANDARD'),
      ]);
      const allAccs = accRes.accounts || [];
      const activeList = allAccs.filter((a) => a.status === 'ACTIVE');
      const finalList = activeList.length > 0 ? activeList : allAccs;
      setAccounts(finalList);
      setSelectedIdx((idx) => (idx >= finalList.length ? 0 : idx));
      setQuotes(qRes.quotes || []);
    } catch {
      /* ignore transient poll error */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    apiFetch<{ referralCount?: number }>('/api/partnership')
      .then((res) => setReferralCount(res.referralCount ?? 0))
      .catch(() => {});
    const t = setInterval(() => void loadData(), 5000);
    return () => clearInterval(t);
  }, []);

  const activeAccount = accounts[selectedIdx] || accounts[0] || null;
  const positions = activeAccount?.metrics?.positions || [];

  const openDetailsDrawer = () => {
    if (!activeAccount) return;
    setNewLeverage(activeAccount.leverage || 100);
    setActionError(null);
    setActionNotice(null);
    setDetailsOpen(true);
  };

  const watchlistItems = useMemo(() => {
    if (watchlistFilter === 'Popular') {
      const preferred = ['XAUUSD', 'BTCUSD', 'ETHUSD', 'AUDUSD', 'EURUSD'];
      const picked = preferred
        .map((sym) => quotes.find((q) => q.symbol === sym))
        .filter((q): q is QuoteRow => Boolean(q));
      return picked.length >= 5 ? picked : quotes.slice(0, 5);
    }
    return quotes.filter((q) => q.category === watchlistFilter.toUpperCase()).slice(0, 5);
  }, [quotes, watchlistFilter]);

  const topGainers = useMemo(() => {
    return [...quotes].sort((a, b) => (b.changePct ?? 0) - (a.changePct ?? 0)).slice(0, 2);
  }, [quotes]);

  const topLosers = useMemo(() => {
    return [...quotes].sort((a, b) => (a.changePct ?? 0) - (b.changePct ?? 0)).slice(0, 2);
  }, [quotes]);

  const handleCycleAccount = () => {
    if (accounts.length <= 1) {
      router.push('/pa/new-account');
      return;
    }
    setSelectedIdx((idx) => (idx + 1) % accounts.length);
  };

  const handleTopUpDemo = async () => {
    if (!activeAccount || activeAccount.mode !== 'DEMO') return;
    setTopUpBusy(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await apiFetch(`/api/accounts/${activeAccount.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ topUpDemoUsd: 10000 }),
      });
      await loadData();
      setActionNotice('Added $10,000 virtual funds to your demo account.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to top up demo account.');
    } finally {
      setTopUpBusy(false);
    }
  };

  const handleUpdateLeverage = async () => {
    if (!activeAccount) return;
    setLeverageBusy(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await apiFetch(`/api/accounts/${activeAccount.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ leverage: newLeverage }),
      });
      await loadData();
      setDetailsOpen(false);
      setActionNotice(`Leverage updated to 1:${newLeverage}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update leverage.');
    } finally {
      setLeverageBusy(false);
    }
  };

  const handleClosePosition = async (posId: string) => {
    setClosingId(posId);
    setActionError(null);
    setActionNotice(null);
    try {
      await apiFetch(`/api/trading/positions/${posId}`, { method: 'DELETE' });
      await loadData();
      setActionNotice('Position closed at market price.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to close position.');
    } finally {
      setClosingId(null);
    }
  };

  const floatingCents = activeAccount?.metrics?.floatingCents ?? 0;
  const balanceCents = activeAccount?.metrics?.balanceCents ?? 0;
  const equityCents = activeAccount?.metrics?.equityCents ?? 0;
  const usedMarginCents = activeAccount?.metrics?.usedMarginCents ?? 0;
  const freeMarginCents = activeAccount?.metrics?.freeMarginCents ?? 0;
  const marginLevel = activeAccount?.metrics?.marginLevel ?? null;
  const typeLabel = (activeAccount?.type || 'STANDARD').replace(/_/g, ' ');

  return (
    <div className="max-w-[1440px] mx-auto grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_310px] gap-6">
      {/* Main Left Workspace */}
      <div className="space-y-6 min-w-0">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-[#F1F0EC]">
            My Accounts
          </h1>
          <Link href="/pa/new-account">
            <button
              type="button"
              className="px-4 py-2 min-h-[40px] rounded-xl goltree-gold-btn text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Open account</span>
            </button>
          </Link>
        </div>

        {actionError && (
          <div className="rounded-xl border border-[#C9626A]/35 bg-[#C9626A]/10 px-4 py-3 text-xs font-medium text-[#A1454D] dark:text-[#D98289]">
            {actionError}
          </div>
        )}
        {actionNotice && (
          <div className="rounded-xl border border-[#4DA37E]/35 bg-[#4DA37E]/10 px-4 py-3 text-xs font-medium text-[#347D5F] dark:text-[#6AB896]">
            {actionNotice}
          </div>
        )}

        {/* Account Hero Gold Card + Account Details Card */}
        {loading && !activeAccount ? (
          <div className="h-56 rounded-2xl bg-stone-200 dark:bg-[#141418] animate-pulse" />
        ) : activeAccount ? (
          <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-4">
            {/* Left Column: Gold Card + 3 Action Pills */}
            <div className="space-y-3 min-w-0">
              <div className="goltree-gold-card rounded-2xl p-4 sm:p-6 text-white relative overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/25 border border-white/25 text-xs font-semibold">
                    <span className="h-4 w-4 rounded-full bg-[#3A5A8C] text-[8px] font-bold flex items-center justify-center">
                      US
                    </span>
                    <span>{activeAccount.currency || 'USD'}</span>
                  </span>

                  <div className="flex items-center gap-1.5 sm:gap-2 text-xs">
                    <span className="hidden sm:inline text-white/80">Account</span>
                    <span className="font-bold font-mono">#{activeAccount.number}</span>
                    <button
                      type="button"
                      onClick={handleCycleAccount}
                      title={accounts.length > 1 ? 'Switch trading account' : 'Open new account'}
                      aria-label={accounts.length > 1 ? 'Switch trading account' : 'Open new account'}
                      className="h-7 w-7 rounded-full bg-[#FAF9F7] text-[#141418] flex items-center justify-center hover:scale-105 transition-transform shadow-sm shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Badges */}
                <div className="flex flex-wrap items-center gap-1.5 mt-6 sm:mt-7">
                  <span className="px-2 py-0.5 rounded bg-white/20 text-[10px] font-bold uppercase tracking-wide">
                    {activeAccount.mode}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white/20 text-[10px] font-bold uppercase tracking-wide">
                    WEB
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white/20 text-[10px] font-semibold">
                    {typeLabel}
                  </span>
                </div>

                {/* Big Balance */}
                <div className="flex items-center gap-3 mt-2">
                  <div className="text-2xl sm:text-4xl font-extrabold tracking-tight tabular-nums break-all">
                    {formatUsdCents(equityCents, { hide: hideBalance })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setHideBalance((h) => !h)}
                    className="text-white/75 hover:text-white transition-colors shrink-0 p-1"
                    aria-label="Toggle balance visibility"
                  >
                    {hideBalance ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="mt-2 text-xs flex flex-wrap items-center gap-2">
                  <span className="text-white/80">Floating P/L</span>
                  <span
                    className={`font-bold tabular-nums ${
                      floatingCents >= 0 ? 'text-emerald-200' : 'text-rose-200'
                    }`}
                  >
                    {floatingCents >= 0 ? '+' : ''}
                    {formatUsdCents(floatingCents, { hide: hideBalance })} USD
                  </span>
                </div>
              </div>

              {/* 3 Pill Action Buttons directly below Gold Card */}
              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                <Link
                  href={`/webtrading?accountId=${activeAccount.id}`}
                  className="h-11 px-2 rounded-full goltree-gold-btn flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-semibold"
                >
                  <span className="hidden sm:flex h-6 w-6 rounded-full bg-[#FAF9F7] text-[#141418] items-center justify-center shrink-0">
                    <CandlestickChart className="w-3.5 h-3.5" />
                  </span>
                  <CandlestickChart className="w-4 h-4 sm:hidden shrink-0" />
                  <span>Trade</span>
                </Link>

                <Link
                  href="/pa/payments/deposit"
                  className="h-11 px-2 rounded-full bg-[#EAE7E0] text-[#181715] hover:bg-[#DFDBD2] flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-semibold border border-stone-300/60 dark:border-transparent transition-colors"
                >
                  <ArrowDownCircle className="w-4 h-4 sm:w-5 sm:h-5 text-[#181715] shrink-0" />
                  <span>Deposit</span>
                </Link>

                <Link
                  href="/pa/payments/withdrawal"
                  className="h-11 px-2 rounded-full bg-stone-200/75 dark:bg-[#16161B] hover:bg-stone-300/75 dark:hover:bg-[#1E1E25] text-stone-900 dark:text-[#F1F0EC] border border-stone-300 dark:border-white/[0.11] flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-semibold transition-colors"
                >
                  <span className="hidden sm:flex h-6 w-6 rounded-full bg-stone-300 dark:bg-white/15 items-center justify-center shrink-0">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                  <ArrowUpRight className="w-4 h-4 sm:hidden shrink-0" />
                  <span>Withdraw</span>
                </Link>
              </div>

              {/* Account Switcher Pills if multiple accounts */}
              {accounts.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {accounts.map((acc, i) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setSelectedIdx(i)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors ${
                        i === selectedIdx
                          ? 'border-[#9A8050] bg-[#9A8050]/15 text-[#9A8050] dark:text-[#C2A773]'
                          : 'border-stone-300/80 dark:border-white/[0.08] text-stone-500 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-white'
                      }`}
                    >
                      {acc.mode} #{acc.number} ({formatUsdCents(acc.metrics?.equityCents ?? 0)})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right Column: Account Details Card */}
            <div className="bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.065] rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-semibold text-[#9A8050] dark:text-[#C2A773]">Account details</span>
                  <button
                    type="button"
                    onClick={openDetailsDrawer}
                    className="h-8 w-8 rounded-lg hover:bg-stone-200/70 dark:hover:bg-white/[0.07] flex items-center justify-center text-stone-500 dark:text-[#98968F]"
                    aria-label="Account settings"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">Unrealized P/L</span>
                    <span className="font-bold tabular-nums">
                      {floatingCents >= 0 ? '+' : ''}
                      {formatUsdCents(floatingCents, { hide: hideBalance })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">Balance</span>
                    <span className="font-bold tabular-nums">
                      {formatUsdCents(balanceCents, { hide: hideBalance })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">Margin</span>
                    <span className="font-bold tabular-nums">
                      {formatUsdCents(usedMarginCents, { hide: hideBalance })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">Free Margin</span>
                    <span className="font-bold tabular-nums">
                      {formatUsdCents(freeMarginCents, { hide: hideBalance })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">Margin Level</span>
                    <span className="font-bold tabular-nums">
                      {marginLevel !== null ? `${marginLevel.toFixed(1)}%` : '-'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">Credit</span>
                    <span className="font-bold tabular-nums">$0.00</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">Leverage</span>
                    <span className="font-bold tabular-nums">{activeAccount.leverage}:1</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.065] rounded-2xl p-8 text-center">
            <p className="text-sm text-stone-500 dark:text-[#98968F] mb-4">You don&apos;t have an active trading account yet.</p>
            <Link href="/pa/new-account">
              <Button>Open your first account</Button>
            </Link>
          </div>
        )}

        {/* Promo Banners: Refer a Friend + My Rewards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link
            href="/pa/partnership"
            className="goltree-refer-card rounded-2xl p-5 flex items-center justify-between text-white hover:opacity-95 transition-opacity"
          >
            <div>
              <div className="text-sm font-bold">Refer a Friend</div>
              <div className="text-xs text-white/75 mt-1">Earn $3.00 per lot traded</div>
            </div>
            <UserPlus className="w-8 h-8 text-indigo-300/80" />
          </Link>

          <Link
            href="/pa/partnership"
            className="goltree-rewards-card rounded-2xl p-5 flex items-center justify-between text-white hover:opacity-95 transition-opacity"
          >
            <div>
              <div className="text-sm font-bold">My Rewards</div>
              <div className="text-xs text-white/75 mt-1">
                {referralCount} {referralCount === 1 ? 'referred trader' : 'referred traders'}
              </div>
            </div>
            <img src="/images/goltree-logo.png" alt="Rewards" className="h-10 w-10 object-contain opacity-90" />
          </Link>
        </div>

        {/* Portfolio Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-900 dark:text-[#F1F0EC]">Portfolio</h2>
            <span className="text-xs text-stone-500 dark:text-[#98968F]">Live feed</span>
          </div>

          <div className="bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.065] rounded-2xl overflow-hidden">
            {positions.length === 0 ? (
              <div className="py-12 text-center text-xs text-stone-500 dark:text-[#98968F]">No open positions.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs min-w-[560px]">
                  <thead>
                    <tr className="border-b border-stone-200 dark:border-white/[0.07] text-stone-500 dark:text-[#98968F] text-left">
                      <th className="px-4 py-3 font-medium">Symbol</th>
                      <th className="px-4 py-3 font-medium">Side</th>
                      <th className="px-4 py-3 font-medium">Volume</th>
                      <th className="px-4 py-3 font-medium">Entry</th>
                      <th className="px-4 py-3 font-medium">Current</th>
                      <th className="px-4 py-3 font-medium">P&amp;L</th>
                      <th className="px-4 py-3 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200/70 dark:divide-white/[0.05]">
                    {positions.map((pos) => {
                      const pnl = pos.profitCents ?? 0;
                      const digits = typeof pos.digits === 'number' ? pos.digits : 5;
                      return (
                        <tr key={pos.id} className="hover:bg-stone-100/70 dark:hover:bg-white/[0.02]">
                          <td className="px-4 py-3 font-bold">{pos.symbol}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                pos.side === 'BUY'
                                  ? 'bg-[#4DA37E]/15 text-[#347D5F] dark:text-[#6AB896]'
                                  : 'bg-[#C9626A]/15 text-[#A1454D] dark:text-[#D98289]'
                              }`}
                            >
                              {pos.side}
                            </span>
                          </td>
                          <td className="px-4 py-3 tabular-nums">{(pos.volume ?? 0).toFixed(2)}</td>
                          <td className="px-4 py-3 tabular-nums">{formatPrice(pos.openPrice, digits)}</td>
                          <td className="px-4 py-3 tabular-nums">{formatPrice(pos.currentPrice, digits)}</td>
                          <td
                            className={`px-4 py-3 font-bold tabular-nums ${
                              pnl >= 0 ? 'text-[#347D5F] dark:text-[#6AB896]' : 'text-[#A1454D] dark:text-[#D98289]'
                            }`}
                          >
                            {pnl >= 0 ? '+' : ''}
                            {formatUsdCents(pnl)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              disabled={closingId === pos.id}
                              onClick={() => void handleClosePosition(pos.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#C9626A]/15 text-[#A1454D] dark:text-[#D98289] hover:bg-[#C9626A]/25 font-semibold disabled:opacity-50"
                            >
                              {closingId === pos.id ? '...' : 'Close'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Market Rail (Watchlists, Top Gainers, Top Losers, Global Markets) */}
      <aside className="space-y-5 min-w-0">
        {/* Watchlists */}
        <div className="bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.065] rounded-2xl p-4">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Watchlists</h2>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                You have {watchlistItems.length} instruments
              </p>
            </div>
            <select
              value={watchlistFilter}
              onChange={(e) => setWatchlistFilter(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-[#18181D] border border-zinc-200 dark:border-white/[0.09] text-xs font-medium focus:outline-none"
            >
              <option value="Popular">Popular</option>
              <option value="Forex">Forex</option>
              <option value="Metals">Metals</option>
              <option value="Crypto">Crypto</option>
              <option value="Indices">Indices</option>
            </select>
          </div>

          <div className="space-y-3">
            {watchlistItems.map((q) => {
              const chg = Number.isFinite(q.changePct) ? q.changePct : 0;
              const up = chg >= 0;
              return (
                <Link
                  key={q.symbol}
                  href={`/webtrading?symbol=${q.symbol}`}
                  className="flex items-center justify-between gap-2 py-1 rounded-xl hover:bg-zinc-50 dark:hover:bg-white/[0.03] px-1 -mx-1 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AssetIconBadge symbol={q.symbol} category={q.category} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{q.symbol}</div>
                      <div className="text-[10.5px] text-zinc-500 truncate">{q.name}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold tabular-nums">
                      {formatQuotePrice(q.bid, q.digits)}
                    </div>
                    <div
                      className={`text-[10.5px] font-semibold tabular-nums flex items-center justify-end gap-0.5 ${
                        up ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      <span>{up ? '↑' : '↓'}</span>
                      <span>{Math.abs(chg).toFixed(2)}%</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Top Gainers */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold text-stone-700 dark:text-[#ECEAE4]">Top Gainers</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {topGainers.map((q) => {
              const chg = Number.isFinite(q.changePct) ? q.changePct : 0;
              return (
                <Link
                  key={q.symbol}
                  href={`/webtrading?symbol=${q.symbol}`}
                  className="bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.065] hover:border-[#4DA37E]/50 rounded-2xl p-3 transition-colors min-w-0"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AssetIconBadge symbol={q.symbol} category={q.category} />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold truncate">{q.symbol}</div>
                      <div className="text-[9.5px] text-stone-500 dark:text-[#98968F] truncate">{q.name}</div>
                    </div>
                  </div>
                  <MiniSparkline positive={true} />
                  <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] tabular-nums">
                    <span className="font-bold truncate">{formatQuotePrice(q.bid, q.digits)}</span>
                    <span className="text-[#347D5F] dark:text-[#6AB896] font-semibold inline-flex items-center gap-0.5 shrink-0">
                      <TrendingUp className="w-3 h-3" />
                      {Math.abs(chg).toFixed(2)}%
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Top Losers */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold text-stone-700 dark:text-[#ECEAE4]">Top Losers</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {topLosers.map((q) => {
              const chg = Number.isFinite(q.changePct) ? q.changePct : 0;
              return (
                <Link
                  key={q.symbol}
                  href={`/webtrading?symbol=${q.symbol}`}
                  className="bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.065] hover:border-[#C9626A]/50 rounded-2xl p-3 transition-colors min-w-0"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AssetIconBadge symbol={q.symbol} category={q.category} />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold truncate">{q.symbol}</div>
                      <div className="text-[9.5px] text-stone-500 dark:text-[#98968F] truncate">{q.name}</div>
                    </div>
                  </div>
                  <MiniSparkline positive={false} />
                  <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] tabular-nums">
                    <span className="font-bold truncate">{formatQuotePrice(q.bid, q.digits)}</span>
                    <span className="text-[#A1454D] dark:text-[#D98289] font-semibold inline-flex items-center gap-0.5 shrink-0">
                      <TrendingDown className="w-3 h-3" />
                      {Math.abs(chg).toFixed(2)}%
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Global Markets */}
        <div className="bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.065] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">Global Markets</span>
            <span className="text-[11px] text-stone-500 dark:text-[#98968F]">Currency strength today</span>
          </div>
          <div className="space-y-2">
            {[
              { code: 'XAU', pct: 84, color: 'bg-[#9A8050]' },
              { code: 'USD', pct: 72, color: 'bg-[#4DA37E]' },
              { code: 'EUR', pct: 58, color: 'bg-[#6A8AB8]' },
              { code: 'GBP', pct: 51, color: 'bg-[#8B78B5]' },
              { code: 'JPY', pct: 34, color: 'bg-[#C9626A]' },
            ].map((c) => (
              <div key={c.code} className="flex items-center gap-2.5 text-[11px]">
                <span className="w-8 font-bold text-stone-500 dark:text-[#98968F]">{c.code}</span>
                <div className="flex-1 h-1.5 rounded-full bg-stone-200 dark:bg-white/[0.07] overflow-hidden">
                  <div className={`h-full rounded-full ${c.color}`} style={{ width: `${c.pct}%` }} />
                </div>
                <span className="w-7 text-right tabular-nums text-stone-500 dark:text-[#98968F]">{c.pct}%</span>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Account Settings Drawer */}
      <Drawer
        open={detailsOpen && Boolean(activeAccount)}
        onClose={() => setDetailsOpen(false)}
        title={`Account #${activeAccount?.number || ''}`}
        subtitle={`${activeAccount?.mode || ''} · ${typeLabel}`}
      >
        {activeAccount && (
          <div className="space-y-5 text-sm">
            <div>
              <label className="block text-xs font-semibold text-stone-500 dark:text-[#98968F] mb-2">
                Max Leverage
              </label>
              <select
                value={newLeverage}
                onChange={(e) => setNewLeverage(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.1] text-stone-900 dark:text-[#F1F0EC]"
              >
                {LEVERAGE_OPTIONS.map((lev) => (
                  <option key={lev} value={lev}>
                    1:{lev}
                  </option>
                ))}
              </select>
              <Button disabled={leverageBusy} onClick={handleUpdateLeverage} className="w-full mt-3">
                {leverageBusy ? 'Saving…' : 'Save Leverage'}
              </Button>
            </div>

            {activeAccount.mode === 'DEMO' && (
              <div className="pt-4 border-t border-stone-200 dark:border-white/[0.08]">
                <div className="text-xs text-stone-500 dark:text-[#98968F] mb-2">
                  Need more practice funds? Add $10,000 virtual equity instantly.
                </div>
                <Button
                  variant="secondary"
                  disabled={topUpBusy}
                  onClick={handleTopUpDemo}
                  className="w-full"
                >
                  {topUpBusy ? 'Topping up...' : 'Top Up Demo (+$10,000)'}
                </Button>
              </div>
            )}

            <div className="pt-4 border-t border-stone-200 dark:border-white/[0.08]">
              <Link
                href={`/webtrading?accountId=${activeAccount.id}`}
                className="w-full py-2.5 rounded-xl goltree-gold-btn flex items-center justify-center gap-2 text-xs font-semibold"
              >
                <span>Open in Goltree Web Terminal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
