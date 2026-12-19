'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Download,
  Search,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import {
  Badge,
  Button,
  Card,
  IconBadge,
  PageHeader,
  SegmentedControl,
} from '@/components/ui/AppleUI';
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
  price?: number;
  targetPrice?: number;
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
      setAccounts(accRes.accounts || []);
      setOpenPositions(ordRes.openPositions || []);
      setClosedPositions(ordRes.closedPositions || []);
      setPendingOrders(ordRes.pendingOrders || []);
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

  const realizedNetCents = useMemo(
    () =>
      filteredClosed.reduce(
        (sum, p) => sum + (p.profitCents ?? 0) + (p.commissionCents ?? 0) + (p.swapCents ?? 0),
        0
      ),
    [filteredClosed]
  );

  const floatingNetCents = useMemo(
    () => filteredOpen.reduce((sum, p) => sum + (p.profitCents ?? 0), 0),
    [filteredOpen]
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
        o.price ?? o.targetPrice ?? '',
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
    link.download = `goltree-orders-${tab.toLowerCase()}.csv`;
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
            variant="blue"
            size="sm"
            onClick={handleExportCsv}
            disabled={activeCount === 0}
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
        }
      />

      {/* Quick KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-stone-500 dark:text-[#98968F] truncate">
              Realized P/L
            </p>
            <p
              className={`text-base sm:text-lg font-bold tabular-nums mt-0.5 truncate ${
                realizedNetCents > 0
                  ? 'text-[#347D5F] dark:text-[#6AB896]'
                  : realizedNetCents < 0
                  ? 'text-[#A1454D] dark:text-[#D98289]'
                  : 'text-stone-900 dark:text-[#F1F0EC]'
              }`}
            >
              {loading ? '—' : formatUsdCents(realizedNetCents, { sign: true })}
            </p>
          </div>
          <IconBadge tone={realizedNetCents >= 0 ? 'emerald' : 'rose'} size="sm">
            <TrendingUp className="w-4 h-4" />
          </IconBadge>
        </Card>

        <Card className="p-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-stone-500 dark:text-[#98968F] truncate">
              Open Positions
            </p>
            <p className="text-base sm:text-lg font-bold text-stone-900 dark:text-[#F1F0EC] tabular-nums mt-0.5">
              {loading ? '—' : filteredOpen.length}
            </p>
          </div>
          <IconBadge tone="amber" size="sm">
            <Activity className="w-4 h-4" />
          </IconBadge>
        </Card>

        <Card className="p-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-stone-500 dark:text-[#98968F] truncate">
              Floating P/L
            </p>
            <p
              className={`text-base sm:text-lg font-bold tabular-nums mt-0.5 truncate ${
                floatingNetCents > 0
                  ? 'text-[#347D5F] dark:text-[#6AB896]'
                  : floatingNetCents < 0
                  ? 'text-[#A1454D] dark:text-[#D98289]'
                  : 'text-stone-900 dark:text-[#F1F0EC]'
              }`}
            >
              {loading ? '—' : formatUsdCents(floatingNetCents, { sign: true })}
            </p>
          </div>
          <IconBadge tone="blue" size="sm">
            <CheckCircle2 className="w-4 h-4" />
          </IconBadge>
        </Card>

        <Card className="p-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-stone-500 dark:text-[#98968F] truncate">
              Pending Orders
            </p>
            <p className="text-base sm:text-lg font-bold text-stone-900 dark:text-[#F1F0EC] tabular-nums mt-0.5">
              {loading ? '—' : filteredPending.length}
            </p>
          </div>
          <IconBadge tone="amber" size="sm">
            <Clock className="w-4 h-4" />
          </IconBadge>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="overflow-x-auto pb-1 md:pb-0">
          <SegmentedControl
            value={tab}
            onChange={setTab}
            options={[
              { label: 'Closed', value: 'CLOSED', count: filteredClosed.length },
              { label: 'Open', value: 'OPEN', count: filteredOpen.length },
              { label: 'Pending', value: 'PENDING', count: filteredPending.length },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-none">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={symbolQuery}
              onChange={(e) => setSymbolQuery(e.target.value)}
              placeholder="Search symbol..."
              className="h-10 w-full sm:w-44 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.09] pl-8 pr-3 text-xs text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
            />
          </div>

          <select
            aria-label="Filter by account"
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="h-10 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.09] px-3.5 text-xs font-semibold text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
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
        <Card className="p-4 border-[#C9626A]/35 bg-[#C9626A]/10">
          <p className="text-sm font-medium text-[#A1454D] dark:text-[#D98289]">{error}</p>
        </Card>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 rounded-xl bg-stone-200/70 dark:bg-[#1A1A20]" />
            ))}
          </div>
        ) : activeCount === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-bold text-stone-900 dark:text-[#F1F0EC]">
              No {tab.toLowerCase()} orders found
            </p>
            <p className="text-xs text-stone-500 dark:text-[#98968F] mt-1">
              Try adjusting your account filter or symbol search.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {tab === 'CLOSED' && (
              <table className="w-full text-left border-collapse text-xs min-w-[720px]">
                <thead>
                  <tr className="border-b border-stone-200/80 dark:border-white/[0.07] bg-stone-200/40 dark:bg-[#1A1A20]/60 text-stone-500 dark:text-[#98968F] uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4 font-semibold">Ticket</th>
                    <th className="py-3 px-4 font-semibold">Account</th>
                    <th className="py-3 px-4 font-semibold">Symbol</th>
                    <th className="py-3 px-4 font-semibold">Side</th>
                    <th className="py-3 px-4 font-semibold text-right">Lots</th>
                    <th className="py-3 px-4 font-semibold text-right">Open</th>
                    <th className="py-3 px-4 font-semibold text-right">Close</th>
                    <th className="py-3 px-4 font-semibold text-right">Net P/L</th>
                    <th className="py-3 px-4 font-semibold text-right">Closed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200/70 dark:divide-white/[0.06]">
                  {filteredClosed.map((p) => {
                    const net = (p.profitCents ?? 0) + (p.commissionCents ?? 0) + (p.swapCents ?? 0);
                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-stone-200/35 dark:hover:bg-white/[0.025] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono font-semibold text-stone-900 dark:text-[#F1F0EC] tabular-nums">
                          #{p.ticket}
                        </td>
                        <td className="py-3 px-4 text-stone-600 dark:text-[#98968F] tabular-nums">
                          #{p.accountNumber}
                        </td>
                        <td className="py-3 px-4 font-bold text-stone-900 dark:text-[#F1F0EC]">
                          {p.symbol}
                        </td>
                        <td className="py-3 px-4">
                          <Badge tone={p.side === 'BUY' ? 'green' : 'red'}>{p.side}</Badge>
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums font-medium text-stone-900 dark:text-[#F1F0EC]">
                          {(p.volume ?? 0).toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-stone-600 dark:text-[#98968F]">
                          {formatPrice(p.openPrice, 5)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-stone-600 dark:text-[#98968F]">
                          {formatPrice(p.closePrice, 5)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          <Badge tone={net > 0 ? 'green' : net < 0 ? 'red' : 'neutral'}>
                            {formatUsdCents(net, { sign: true })}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right text-stone-500 dark:text-[#98968F] whitespace-nowrap">
                          {p.closedAt ? formatDateTime(p.closedAt) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {tab === 'OPEN' && (
              <table className="w-full text-left border-collapse text-xs min-w-[740px]">
                <thead>
                  <tr className="border-b border-stone-200/80 dark:border-white/[0.07] bg-stone-200/40 dark:bg-[#1A1A20]/60 text-stone-500 dark:text-[#98968F] uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4 font-semibold">Ticket</th>
                    <th className="py-3 px-4 font-semibold">Account</th>
                    <th className="py-3 px-4 font-semibold">Symbol</th>
                    <th className="py-3 px-4 font-semibold">Side</th>
                    <th className="py-3 px-4 font-semibold text-right">Lots</th>
                    <th className="py-3 px-4 font-semibold text-right">Open</th>
                    <th className="py-3 px-4 font-semibold text-right">Current</th>
                    <th className="py-3 px-4 font-semibold text-right">Floating P/L</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200/70 dark:divide-white/[0.06]">
                  {filteredOpen.map((p) => (
                    <tr
                      key={p.id}
                      className="hover:bg-stone-200/35 dark:hover:bg-white/[0.025] transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-stone-900 dark:text-[#F1F0EC] tabular-nums">
                        #{p.ticket}
                      </td>
                      <td className="py-3 px-4 text-stone-600 dark:text-[#98968F] tabular-nums">
                        #{p.accountNumber}
                      </td>
                      <td className="py-3 px-4 font-bold text-stone-900 dark:text-[#F1F0EC]">
                        {p.symbol}
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone={p.side === 'BUY' ? 'green' : 'red'}>{p.side}</Badge>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium text-stone-900 dark:text-[#F1F0EC]">
                        {(p.volume ?? 0).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-stone-600 dark:text-[#98968F]">
                        {formatPrice(p.openPrice, p.digits ?? 5)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-stone-600 dark:text-[#98968F]">
                        {formatPrice(p.currentPrice, p.digits ?? 5)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <Badge
                          tone={
                            (p.profitCents ?? 0) > 0 ? 'green' : (p.profitCents ?? 0) < 0 ? 'red' : 'neutral'
                          }
                        >
                          {formatUsdCents(p.profitCents ?? 0, { sign: true })}
                        </Badge>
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
              <table className="w-full text-left border-collapse text-xs min-w-[740px]">
                <thead>
                  <tr className="border-b border-stone-200/80 dark:border-white/[0.07] bg-stone-200/40 dark:bg-[#1A1A20]/60 text-stone-500 dark:text-[#98968F] uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4 font-semibold">Ticket</th>
                    <th className="py-3 px-4 font-semibold">Account</th>
                    <th className="py-3 px-4 font-semibold">Symbol</th>
                    <th className="py-3 px-4 font-semibold">Type</th>
                    <th className="py-3 px-4 font-semibold">Side</th>
                    <th className="py-3 px-4 font-semibold text-right">Lots</th>
                    <th className="py-3 px-4 font-semibold text-right">Target</th>
                    <th className="py-3 px-4 font-semibold text-right">Created</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200/70 dark:divide-white/[0.06]">
                  {filteredPending.map((o) => (
                    <tr
                      key={o.id}
                      className="hover:bg-stone-200/35 dark:hover:bg-white/[0.025] transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-stone-900 dark:text-[#F1F0EC] tabular-nums">
                        #{o.ticket}
                      </td>
                      <td className="py-3 px-4 text-stone-600 dark:text-[#98968F] tabular-nums">
                        #{o.accountNumber}
                      </td>
                      <td className="py-3 px-4 font-bold text-stone-900 dark:text-[#F1F0EC]">
                        {o.symbol}
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone={o.orderType === 'LIMIT' ? 'violet' : 'amber'}>
                          {o.orderType}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone={o.side === 'BUY' ? 'green' : 'red'}>{o.side}</Badge>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium text-stone-900 dark:text-[#F1F0EC]">
                        {(o.volume ?? 0).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-stone-600 dark:text-[#98968F]">
                        {formatPrice(o.price ?? o.targetPrice, 5)}
                      </td>
                      <td className="py-3 px-4 text-right text-stone-500 dark:text-[#98968F] whitespace-nowrap">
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
