'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { Card, PageHeader } from '@/components/ui/AppleUI';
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

    return { width, height, padX, zeroY, points, polyline, minVal, maxVal };
  }, [cumulativeSeries]);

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
            className="h-9 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] px-3.5 text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-black/25 dark:focus:border-white/30"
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
        <Card className="p-4 border-[#FF3B30]/30">
          <p className="text-sm text-[#FF3B30] dark:text-[#FF453A]">{error}</p>
        </Card>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Net profit</p>
          <p
            className={`text-xl font-semibold tabular-nums mt-1 ${
              stats.netProfitCents > 0
                ? 'text-[#248A3D] dark:text-[#30D158]'
                : stats.netProfitCents < 0
                ? 'text-[#D70015] dark:text-[#FF453A]'
                : 'text-zinc-900 dark:text-white'
            }`}
          >
            {loading ? '—' : formatUsdCents(stats.netProfitCents, { sign: true })}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Current equity</p>
          <p className="text-xl font-semibold text-zinc-900 dark:text-white tabular-nums mt-1">
            {loading ? '—' : formatUsdCents(currentEquityCents)}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Win rate</p>
          <p className="text-xl font-semibold text-zinc-900 dark:text-white tabular-nums mt-1">
            {loading ? '—' : `${stats.winRate.toFixed(1)}%`}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Total closed orders</p>
          <p className="text-xl font-semibold text-zinc-900 dark:text-white tabular-nums mt-1">
            {loading ? '—' : stats.totalClosed}
          </p>
        </Card>
      </div>

      {/* Secondary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="p-4 flex items-center justify-between">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Gross profit</span>
          <span className="text-sm font-semibold text-[#248A3D] dark:text-[#30D158] tabular-nums">
            {loading ? '—' : formatUsdCents(stats.grossProfitCents, { sign: true })}
          </span>
        </Card>
        <Card className="p-4 flex items-center justify-between">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Gross loss</span>
          <span className="text-sm font-semibold text-[#D70015] dark:text-[#FF453A] tabular-nums">
            {loading ? '—' : formatUsdCents(stats.grossLossCents, { sign: true })}
          </span>
        </Card>
        <Card className="p-4 flex items-center justify-between">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Total lots traded</span>
          <span className="text-sm font-semibold text-zinc-900 dark:text-white tabular-nums">
            {loading ? '—' : stats.totalLots.toFixed(2)}
          </span>
        </Card>
      </div>

      {/* Cumulative P/L Chart */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              Cumulative realized P/L
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Chronological net return across closed positions
            </p>
          </div>
          {cumulativeSeries.length > 0 && (
            <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {cumulativeSeries.length} trades
            </span>
          )}
        </div>

        {loading ? (
          <div className="h-56 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] animate-pulse" />
        ) : !chartGeometry ? (
          <div className="h-56 rounded-xl border border-dashed border-black/[0.1] dark:border-white/[0.12] flex flex-col items-center justify-center text-center px-4">
            <p className="text-sm font-medium text-zinc-900 dark:text-white">
              No closed trades yet
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Close a position in the terminal to see your realized P/L curve here.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              <span>High: {formatUsdCents(chartGeometry.maxVal, { sign: true })}</span>
              <span>Low: {formatUsdCents(chartGeometry.minVal, { sign: true })}</span>
            </div>

            <svg
              viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
              className="w-full h-56 overflow-visible"
              role="img"
              aria-label="Cumulative realized profit and loss chart"
            >
              {/* Zero baseline */}
              <line
                x1={chartGeometry.padX}
                y1={chartGeometry.zeroY}
                x2={chartGeometry.width - chartGeometry.padX}
                y2={chartGeometry.zeroY}
                stroke="currentColor"
                className="text-black/15 dark:text-white/15"
                strokeDasharray="4 4"
                strokeWidth="1"
              />

              {/* Monochrome P/L line */}
              <polyline
                fill="none"
                stroke="currentColor"
                className="text-zinc-900 dark:text-white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={chartGeometry.polyline}
              />

              {/* Trade nodes */}
              {chartGeometry.points.slice(1).map((pt, idx) => (
                <circle
                  key={cumulativeSeries[idx].ticket}
                  cx={pt.x}
                  cy={pt.y}
                  r="3"
                  className="fill-zinc-900 dark:fill-white"
                />
              ))}
            </svg>

            <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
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
