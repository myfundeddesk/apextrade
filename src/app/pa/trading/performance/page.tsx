'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Layers,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { Badge, Card, IconBadge, PageHeader } from '@/components/ui/AppleUI';
import { formatDateTime } from '@/lib/money';
import type { AccountMode, AccountType } from '@/lib/types';

interface AccountItem {
  id: string;
  number: number;
  type: AccountType;
  mode: AccountMode;
  status: 'ACTIVE' | 'ARCHIVED';
  nickname: string | null;
  metrics: {
    equityCents: number;
  };
}

interface ClosedPositionItem {
  id: string;
  ticket: number;
  accountId: string;
  accountNumber: number;
  symbol: string;
  volume: number;
  profitCents: number;
  commissionCents: number;
  swapCents: number;
  closedAt: string | null;
  openedAt: string;
}

export default function PerformancePage() {
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [closedPositions, setClosedPositions] = useState<ClosedPositionItem[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [accRes, ordRes] = await Promise.all([
        apiFetch<{ accounts: AccountItem[] }>('/api/accounts'),
        apiFetch<{ closedPositions: ClosedPositionItem[] }>('/api/trading/orders'),
      ]);
      setAccounts(accRes.accounts);
      setClosedPositions(ordRes.closedPositions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load performance analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredClosed = useMemo(() => {
    if (selectedAccountId === 'ALL') return closedPositions;
    return closedPositions.filter((p) => p.accountId === selectedAccountId);
  }, [closedPositions, selectedAccountId]);

  const currentEquityCents = useMemo(() => {
    if (selectedAccountId === 'ALL') {
      return accounts
        .filter((a) => a.status === 'ACTIVE')
        .reduce((sum, a) => sum + a.metrics.equityCents, 0);
    }
    const found = accounts.find((a) => a.id === selectedAccountId);
    return found ? found.metrics.equityCents : 0;
  }, [accounts, selectedAccountId]);

  const stats = useMemo(() => {
    let netProfitCents = 0;
    let grossProfitCents = 0;
    let grossLossCents = 0;
    let wins = 0;
    let totalLots = 0;

    for (const p of filteredClosed) {
      const tradeNet = p.profitCents + p.commissionCents + p.swapCents;
      netProfitCents += tradeNet;
      if (tradeNet > 0) {
        grossProfitCents += tradeNet;
        wins += 1;
      } else if (tradeNet < 0) {
        grossLossCents += tradeNet;
      }
      totalLots += p.volume;
    }

    const totalClosed = filteredClosed.length;
    const winRate = totalClosed > 0 ? (wins / totalClosed) * 100 : 0;

    return {
      netProfitCents,
      grossProfitCents,
      grossLossCents,
      winRate,
      totalClosed,
      totalLots,
    };
  }, [filteredClosed]);

  const cumulativeSeries = useMemo(() => {
    const chronological = [...filteredClosed].sort((a, b) => {
      const ta = new Date(a.closedAt ?? a.openedAt).getTime();
      const tb = new Date(b.closedAt ?? b.openedAt).getTime();
      return ta - tb;
    });

    let running = 0;
    return chronological.map((p, idx) => {
      const net = p.profitCents + p.commissionCents + p.swapCents;
      running += net;
      return {
        index: idx + 1,
        ticket: p.ticket,
        symbol: p.symbol,
        tradeNetCents: net,
        cumulativeCents: running,
        closedAt: p.closedAt ?? p.openedAt,
      };
    });
  }, [filteredClosed]);

  const chartGeometry = useMemo(() => {
    if (cumulativeSeries.length === 0) return null;
    const width = 760;
    const height = 220;
    const padX = 16;
    const padY = 20;

    const values = [0, ...cumulativeSeries.map((d) => d.cumulativeCents)];
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = maxVal - minVal || 100;

    const toY = (val: number) =>
      padY + ((maxVal - val) / range) * (height - padY * 2);

    const stepX =
      cumulativeSeries.length === 1
        ? width - padX * 2
        : (width - padX * 2) / cumulativeSeries.length;

    const points = [
      { x: padX, y: toY(0) },
      ...cumulativeSeries.map((pt, i) => ({
        x: padX + (i + 1) * stepX,
        y: toY(pt.cumulativeCents),
      })),
    ];

    const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const zeroY = toY(0);
    const lastPt = points[points.length - 1];
    const areaPath = `M ${points[0].x.toFixed(1)} ${zeroY.toFixed(1)} ${points
      .map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ')} L ${lastPt.x.toFixed(1)} ${zeroY.toFixed(1)} Z`;

    return { width, height, padX, zeroY, points, polyline, areaPath, minVal, maxVal };
  }, [cumulativeSeries]);

  const isPositiveNet = stats.netProfitCents >= 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance"
        subtitle="Realized profit, win rate, and cumulative equity curve from closed trades."
        actions={
          <select
            aria-label="Filter by account"
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            className="h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
          >
            <option value="ALL">All accounts</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                #{acc.number} · {acc.mode}
              </option>
            ))}
          </select>
        }
      />

      {error && (
        <Card className="p-4 border-rose-500/30 bg-rose-500/5">
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
        </Card>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 relative overflow-hidden">
          <div
            className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${
              isPositiveNet ? 'from-emerald-500 to-teal-400' : 'from-rose-500 to-red-500'
            }`}
          />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Net profit</p>
              <p
                className={`text-2xl font-bold tabular-nums mt-1 ${
                  stats.netProfitCents > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : stats.netProfitCents < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {loading ? '—' : formatUsdCents(stats.netProfitCents, { sign: true })}
              </p>
            </div>
            <IconBadge tone={isPositiveNet ? 'emerald' : 'rose'} size="md">
              {isPositiveNet ? (
                <TrendingUp className="w-5 h-5" />
              ) : (
                <TrendingDown className="w-5 h-5" />
              )}
            </IconBadge>
          </div>
        </Card>

        <Card className="p-4 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-500 to-indigo-500" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Current equity
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                {loading ? '—' : formatUsdCents(currentEquityCents)}
              </p>
            </div>
            <IconBadge tone="blue" size="md">
              <Wallet className="w-5 h-5" />
            </IconBadge>
          </div>
        </Card>

        <Card className="p-4 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-500 to-fuchsia-500" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Win rate</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                {loading ? '—' : `${stats.winRate.toFixed(1)}%`}
              </p>
            </div>
            <IconBadge tone="violet" size="md">
              <Award className="w-5 h-5" />
            </IconBadge>
          </div>
        </Card>

        <Card className="p-4 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 to-orange-500" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Closed orders
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                {loading ? '—' : stats.totalClosed}
              </p>
            </div>
            <IconBadge tone="amber" size="md">
              <BarChart3 className="w-5 h-5" />
            </IconBadge>
          </div>
        </Card>
      </div>

      {/* Secondary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <IconBadge tone="emerald" size="sm">
              <TrendingUp className="w-4 h-4" />
            </IconBadge>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Gross profit
            </span>
          </div>
          <Badge tone="green">
            {loading ? '—' : formatUsdCents(stats.grossProfitCents, { sign: true })}
          </Badge>
        </Card>
        <Card className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <IconBadge tone="rose" size="sm">
              <TrendingDown className="w-4 h-4" />
            </IconBadge>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Gross loss
            </span>
          </div>
          <Badge tone="red">
            {loading ? '—' : formatUsdCents(stats.grossLossCents, { sign: true })}
          </Badge>
        </Card>
        <Card className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <IconBadge tone="cyan" size="sm">
              <Layers className="w-4 h-4" />
            </IconBadge>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Total lots traded
            </span>
          </div>
          <Badge tone="cyan">{loading ? '—' : `${stats.totalLots.toFixed(2)} lots`}</Badge>
        </Card>
      </div>

      {/* Cumulative P/L Chart */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <IconBadge tone={isPositiveNet ? 'emerald' : 'rose'} size="sm">
              <Activity className="w-4 h-4" />
            </IconBadge>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Cumulative realized P/L
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chronological net return across closed positions
              </p>
            </div>
          </div>
          {cumulativeSeries.length > 0 && (
            <Badge tone={isPositiveNet ? 'green' : 'red'}>
              {cumulativeSeries.length} trades
            </Badge>
          )}
        </div>

        {loading ? (
          <div className="h-56 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
        ) : !chartGeometry ? (
          <div className="h-56 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center text-center px-4">
            <IconBadge tone="blue" size="md" className="mb-3">
              <BarChart3 className="w-5 h-5" />
            </IconBadge>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              No closed trades yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Close a position in the terminal to see your realized P/L curve here.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400">
                High: {formatUsdCents(chartGeometry.maxVal, { sign: true })}
              </span>
              <span className="text-rose-600 dark:text-rose-400">
                Low: {formatUsdCents(chartGeometry.minVal, { sign: true })}
              </span>
            </div>

            <svg
              viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
              className="w-full h-56 overflow-visible"
              role="img"
              aria-label="Cumulative realized profit and loss chart"
            >
              <defs>
                <linearGradient id="pnlAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={isPositiveNet ? '#10b981' : '#f43f5e'}
                    stopOpacity="0.28"
                  />
                  <stop
                    offset="100%"
                    stopColor={isPositiveNet ? '#10b981' : '#f43f5e'}
                    stopOpacity="0.02"
                  />
                </linearGradient>
              </defs>

              {/* Zero baseline */}
              <line
                x1={chartGeometry.padX}
                y1={chartGeometry.zeroY}
                x2={chartGeometry.width - chartGeometry.padX}
                y2={chartGeometry.zeroY}
                stroke="currentColor"
                className="text-slate-300 dark:text-slate-700"
                strokeDasharray="4 4"
                strokeWidth="1"
              />

              {/* Gradient fill */}
              <path d={chartGeometry.areaPath} fill="url(#pnlAreaGrad)" />

              {/* Vibrant P/L line */}
              <polyline
                fill="none"
                stroke={isPositiveNet ? '#10b981' : '#f43f5e'}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={chartGeometry.polyline}
              />

              {/* Trade nodes */}
              {chartGeometry.points.slice(1).map((pt, idx) => {
                const tradeNet = cumulativeSeries[idx].tradeNetCents;
                return (
                  <circle
                    key={cumulativeSeries[idx].ticket}
                    cx={pt.x}
                    cy={pt.y}
                    r="3.5"
                    fill={tradeNet >= 0 ? '#10b981' : '#f43f5e'}
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                );
              })}
            </svg>

            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>{formatDateTime(cumulativeSeries[0].closedAt)}</span>
              <span>
                {formatDateTime(cumulativeSeries[cumulativeSeries.length - 1].closedAt)}
              </span>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
