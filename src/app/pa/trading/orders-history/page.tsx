'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Search, XCircle } from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { Badge, Button, Card, PageHeader, SegmentedControl } from '@/components/ui/AppleUI';
import { formatDateTime, formatPrice } from '@/lib/money';
import type { AccountMode, OrderType, Side } from '@/lib/types';

interface AccountItem {
  id: string;
  number: number;
  mode: AccountMode;
}

interface OpenPositionItem {
  id: string;
  ticket: number;
  accountId: string;
  accountNumber: number;
  accountMode: AccountMode;
  symbol: string;
  side: Side;
  volume: number;
  openPrice: number;
  currentPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  profitCents: number;
  commissionCents: number;
  swapCents: number;
  digits: number;
  openedAt: string;
}

interface ClosedPositionItem {
  id: string;
  ticket: number;
  accountId: string;
  accountNumber: number;
  accountMode: AccountMode;
  symbol: string;
  side: Side;
  volume: number;
  openPrice: number;
  closePrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  profitCents: number;
  commissionCents: number;
  swapCents: number;
  closeReason: string | null;
  openedAt: string;
  closedAt: string | null;
}

interface PendingOrderItem {
  id: string;
  ticket: number;
  accountId: string;
  accountNumber: number;
  accountMode: AccountMode;
  symbol: string;
  side: Side;
  orderType: OrderType;
  volume: number;
  targetPrice: number;
  stopLoss: number | null;
  takeProfit: number | null;
  createdAt: string;
}

type OrderTab = 'CLOSED' | 'OPEN' | 'PENDING';

function escapeCsvCell(value: string | number | null | undefined) {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function OrdersHistoryPage() {
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [openPositions, setOpenPositions] = useState<OpenPositionItem[]>([]);
  const [closedPositions, setClosedPositions] = useState<ClosedPositionItem[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PendingOrderItem[]>([]);

  const [tab, setTab] = useState<OrderTab>('CLOSED');
  const [accountFilter, setAccountFilter] = useState<string>('ALL');
  const [symbolQuery, setSymbolQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setError(null);
    try {
      const [accRes, ordRes] = await Promise.all([
        apiFetch<{ accounts: AccountItem[] }>('/api/accounts'),
        apiFetch<{
          openPositions: OpenPositionItem[];
          closedPositions: ClosedPositionItem[];
          pendingOrders: PendingOrderItem[];
        }>('/api/trading/orders'),
      ]);
      setAccounts(accRes.accounts);
      setOpenPositions(ordRes.openPositions);
      setClosedPositions(ordRes.closedPositions);
      setPendingOrders(ordRes.pendingOrders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const queryNorm = symbolQuery.trim().toUpperCase();

  const filteredClosed = useMemo(
    () =>
      closedPositions.filter((p) => {
        if (accountFilter !== 'ALL' && p.accountId !== accountFilter) return false;
        if (queryNorm && !p.symbol.toUpperCase().includes(queryNorm)) return false;
        return true;
      }),
    [closedPositions, accountFilter, queryNorm]
  );

  const filteredOpen = useMemo(
    () =>
      openPositions.filter((p) => {
        if (accountFilter !== 'ALL' && p.accountId !== accountFilter) return false;
        if (queryNorm && !p.symbol.toUpperCase().includes(queryNorm)) return false;
        return true;
      }),
    [openPositions, accountFilter, queryNorm]
  );

  const filteredPending = useMemo(
    () =>
      pendingOrders.filter((o) => {
        if (accountFilter !== 'ALL' && o.accountId !== accountFilter) return false;
        if (queryNorm && !o.symbol.toUpperCase().includes(queryNorm)) return false;
        return true;
      }),
    [pendingOrders, accountFilter, queryNorm]
  );

  const handleClosePosition = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await apiFetch(`/api/trading/positions/${id}`, { method: 'DELETE' });
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to close position.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelPending = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await apiFetch(`/api/trading/pending/${id}`, { method: 'DELETE' });
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel pending order.');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    let headers: string[] = [];
    let rows: (string | number | null | undefined)[][] = [];

    if (tab === 'CLOSED') {
      headers = [
        'Ticket',
        'Account',
        'Symbol',
        'Side',
        'Lots',
        'OpenPrice',
        'ClosePrice',
        'ProfitUSD',
        'CommissionUSD',
        'SwapUSD',
        'ClosedAt',
      ];
      rows = filteredClosed.map((p) => [
        p.ticket,
        p.accountNumber,
        p.symbol,
        p.side,
        p.volume,
        p.openPrice,
        p.closePrice,
        (p.profitCents / 100).toFixed(2),
        (p.commissionCents / 100).toFixed(2),
        (p.swapCents / 100).toFixed(2),
        p.closedAt ?? '',
      ]);
    } else if (tab === 'OPEN') {
      headers = [
        'Ticket',
        'Account',
        'Symbol',
        'Side',
        'Lots',
        'OpenPrice',
        'CurrentPrice',
        'FloatingUSD',
        'OpenedAt',
      ];
      rows = filteredOpen.map((p) => [
        p.ticket,
        p.accountNumber,
        p.symbol,
        p.side,
        p.volume,
        p.openPrice,
        p.currentPrice,
        (p.profitCents / 100).toFixed(2),
        p.openedAt,
      ]);
    } else {
      headers = [
        'Ticket',
        'Account',
        'Symbol',
        'Type',
        'Side',
        'Lots',
        'TargetPrice',
        'SL',
        'TP',
        'CreatedAt',
      ];
      rows = filteredPending.map((o) => [
        o.ticket,
        o.accountNumber,
        o.symbol,
        o.orderType,
        o.side,
        o.volume,
        o.targetPrice,
        o.stopLoss,
        o.takeProfit,
        o.createdAt,
      ]);
    }

    const csv = [headers, ...rows]
      .map((r) => r.map(escapeCsvCell).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `apextrade-orders-${tab.toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const activeCount =
    tab === 'CLOSED'
      ? filteredClosed.length
      : tab === 'OPEN'
      ? filteredOpen.length
      : filteredPending.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders history"
        subtitle="Inspect closed trades, manage open positions, and cancel pending orders."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={activeCount === 0}
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
        }
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { label: 'Closed', value: 'CLOSED', count: filteredClosed.length },
            { label: 'Open', value: 'OPEN', count: filteredOpen.length },
            { label: 'Pending', value: 'PENDING', count: filteredPending.length },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={symbolQuery}
              onChange={(e) => setSymbolQuery(e.target.value)}
              placeholder="Search symbol..."
              className="h-9 w-44 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] pl-8 pr-3 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-black/25 dark:focus:border-white/30"
            />
          </div>

          <select
            aria-label="Filter by account"
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="h-9 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] px-3.5 text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-black/25 dark:focus:border-white/30"
          >
            <option value="ALL">All accounts</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                #{acc.number} · {acc.mode}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <Card className="p-4 border-[#FF3B30]/30">
          <p className="text-sm text-[#FF3B30] dark:text-[#FF453A]">{error}</p>
        </Card>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 rounded-xl bg-black/[0.05] dark:bg-white/[0.06]" />
            ))}
          </div>
        ) : activeCount === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-zinc-900 dark:text-white">
              No {tab.toLowerCase()} orders found
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Try adjusting your account filter or symbol search.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {tab === 'CLOSED' && (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-4 font-medium">Ticket</th>
                    <th className="py-3 px-4 font-medium">Account</th>
                    <th className="py-3 px-4 font-medium">Symbol</th>
                    <th className="py-3 px-4 font-medium">Side</th>
                    <th className="py-3 px-4 font-medium text-right">Lots</th>
                    <th className="py-3 px-4 font-medium text-right">Open</th>
                    <th className="py-3 px-4 font-medium text-right">Close</th>
                    <th className="py-3 px-4 font-medium text-right">Net P/L</th>
                    <th className="py-3 px-4 font-medium text-right">Closed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                  {filteredClosed.map((p) => {
                    const net = p.profitCents + p.commissionCents + p.swapCents;
                    return (
                      <tr key={p.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                        <td className="py-3 px-4 font-medium text-zinc-900 dark:text-white tabular-nums">
                          #{p.ticket}
                        </td>
                        <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400 tabular-nums">
                          #{p.accountNumber}
                        </td>
                        <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-white">
                          {p.symbol}
                        </td>
                        <td className="py-3 px-4">
                          <Badge tone={p.side === 'BUY' ? 'green' : 'red'}>{p.side}</Badge>
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-zinc-900 dark:text-white">
                          {p.volume.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-zinc-600 dark:text-zinc-400">
                          {formatPrice(p.openPrice, 5)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-zinc-600 dark:text-zinc-400">
                          {formatPrice(p.closePrice, 5)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-semibold tabular-nums ${
                            net > 0
                              ? 'text-[#248A3D] dark:text-[#30D158]'
                              : net < 0
                              ? 'text-[#D70015] dark:text-[#FF453A]'
                              : 'text-zinc-900 dark:text-white'
                          }`}
                        >
                          {formatUsdCents(net, { sign: true })}
                        </td>
                        <td className="py-3 px-4 text-right text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                          {p.closedAt ? formatDateTime(p.closedAt) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {tab === 'OPEN' && (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-4 font-medium">Ticket</th>
                    <th className="py-3 px-4 font-medium">Account</th>
                    <th className="py-3 px-4 font-medium">Symbol</th>
                    <th className="py-3 px-4 font-medium">Side</th>
                    <th className="py-3 px-4 font-medium text-right">Lots</th>
                    <th className="py-3 px-4 font-medium text-right">Open</th>
                    <th className="py-3 px-4 font-medium text-right">Current</th>
                    <th className="py-3 px-4 font-medium text-right">Floating P/L</th>
                    <th className="py-3 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                  {filteredOpen.map((p) => (
                    <tr key={p.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-medium text-zinc-900 dark:text-white tabular-nums">
                        #{p.ticket}
                      </td>
                      <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400 tabular-nums">
                        #{p.accountNumber}
                      </td>
                      <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-white">
                        {p.symbol}
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone={p.side === 'BUY' ? 'green' : 'red'}>{p.side}</Badge>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-zinc-900 dark:text-white">
                        {p.volume.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-zinc-600 dark:text-zinc-400">
                        {formatPrice(p.openPrice, p.digits)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-zinc-600 dark:text-zinc-400">
                        {formatPrice(p.currentPrice, p.digits)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-semibold tabular-nums ${
                          p.profitCents > 0
                            ? 'text-[#248A3D] dark:text-[#30D158]'
                            : p.profitCents < 0
                            ? 'text-[#D70015] dark:text-[#FF453A]'
                            : 'text-zinc-900 dark:text-white'
                        }`}
                      >
                        {formatUsdCents(p.profitCents, { sign: true })}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={busyId === p.id}
                          onClick={() => handleClosePosition(p.id)}
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          {busyId === p.id ? 'Closing…' : 'Close'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'PENDING' && (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-4 font-medium">Ticket</th>
                    <th className="py-3 px-4 font-medium">Account</th>
                    <th className="py-3 px-4 font-medium">Symbol</th>
                    <th className="py-3 px-4 font-medium">Type</th>
                    <th className="py-3 px-4 font-medium">Side</th>
                    <th className="py-3 px-4 font-medium text-right">Lots</th>
                    <th className="py-3 px-4 font-medium text-right">Target</th>
                    <th className="py-3 px-4 font-medium text-right">Created</th>
                    <th className="py-3 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                  {filteredPending.map((o) => (
                    <tr key={o.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-medium text-zinc-900 dark:text-white tabular-nums">
                        #{o.ticket}
                      </td>
                      <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400 tabular-nums">
                        #{o.accountNumber}
                      </td>
                      <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-white">
                        {o.symbol}
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone="neutral">{o.orderType}</Badge>
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone={o.side === 'BUY' ? 'green' : 'red'}>{o.side}</Badge>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-zinc-900 dark:text-white">
                        {o.volume.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-zinc-600 dark:text-zinc-400">
                        {formatPrice(o.targetPrice, 5)}
                      </td>
                      <td className="py-3 px-4 text-right text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                        {formatDateTime(o.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={busyId === o.id}
                          onClick={() => handleCancelPending(o.id)}
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          {busyId === o.id ? 'Cancelling…' : 'Cancel'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
