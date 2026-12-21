'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CalendarRange,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  Filter,
  Globe,
  History,
  Key,
  Layers,
  Lock,
  Mail,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Snowflake,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import { ACCOUNT_TYPES, LEVERAGE_OPTIONS, type AccountMode, type AccountType } from '@/lib/types';
import {
  DangerReasonModal,
  exportCsv,
  type DangerModalConfig,
} from './FullControlModals';
import type {
  AdminAccountRow,
  AdminAnalyticsPayload,
  AdminApiKey,
  AdminOverviewData,
  AdminPosition,
  AdminSection,
  AdminSecurityStatus,
  AdminSession,
  AdminStaffMe,
  AdminUser,
} from './types';

/* ============================================================================
 * SHARED HELPERS
 * ============================================================================ */
const CARD_CLS =
  'rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.08] shadow-sm';
const INNER_CLS =
  'rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-white/[0.06]';
const INPUT_CLS =
  'h-9 px-3 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-white/[0.1] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]';

const ACCOUNT_TYPE_LIST = Object.values(ACCOUNT_TYPES);

function isoDayUtc(input?: string | Date | null): string {
  if (!input) return '';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function shiftIsoDay(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function relativeAgo(iso?: string | null): string {
  if (!iso) return '—';
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function exportJson(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function DeltaPill({
  now,
  prev,
  money = false,
}: {
  now: number;
  prev: number;
  money?: boolean;
}) {
  const diff = now - prev;
  if (diff === 0) {
    return (
      <span className="px-1.5 py-0.5 rounded-md bg-zinc-200/80 dark:bg-white/[0.06] text-[10px] font-mono font-bold text-zinc-500">
        0 vs prev
      </span>
    );
  }
  const positive = diff > 0;
  const label = money
    ? formatUsdCents(Math.abs(diff))
    : Math.abs(diff).toLocaleString('en-US');
  return (
    <span
      title="Delta vs previous day"
      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums ${
        positive
          ? 'bg-[#089981]/15 text-[#089981]'
          : 'bg-[#E11D48]/15 text-[#E11D48]'
      }`}
    >
      {positive ? '▲' : '▼'} {label}
    </span>
  );
}

/* ============================================================================
 * 1. DAILY REPORT WORKSPACE ('daily-report')
 * ============================================================================ */
export function DailyReportWorkspace({
  data,
  compact,
  onRefresh,
  onFlash,
  onOpenUser360,
}: {
  data: AdminOverviewData;
  analytics?: AdminAnalyticsPayload | null;
  compact: boolean;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
  onOpenUser360: (userId: string) => void;
}) {
  const todayIso = useMemo(() => isoDayUtc(new Date()), []);
  const [selectedDay, setSelectedDay] = useState(todayIso);
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const prevDay = useMemo(() => shiftIsoDay(selectedDay, -1), [selectedDay]);

  const cellPy = compact ? 'py-2' : 'py-3';

  const computeDayStats = useCallback(
    (day: string) => {
      const newUsers = data.users.filter((u) => isoDayUtc(u.createdAt) === day);
      const dayTx = data.recentTx.filter((t) => isoDayUtc(t.createdAt) === day);
      const completedDeposits = dayTx.filter(
        (t) => t.type === 'DEPOSIT' && t.status === 'COMPLETED'
      );
      const completedWithdrawals = dayTx.filter(
        (t) => t.type === 'WITHDRAWAL' && t.status === 'COMPLETED'
      );
      const depositsCents = completedDeposits.reduce((s, t) => s + t.amountCents, 0);
      const withdrawalsCents = completedWithdrawals.reduce((s, t) => s + t.amountCents, 0);
      const netFlowCents = depositsCents - withdrawalsCents;

      const tradesOpened = [
        ...data.openPositions.filter((p) => isoDayUtc(p.openedAt) === day),
        ...(data.closedPositions ?? []).filter((p) => isoDayUtc(p.openedAt) === day),
      ];
      const tradesClosed = (data.closedPositions ?? []).filter(
        (p) => isoDayUtc(p.closedAt) === day
      );
      const ticketsOpened = data.tickets.filter((t) => isoDayUtc(t.createdAt) === day);

      return {
        newUsersCount: newUsers.length,
        depositsCents,
        depositsCount: completedDeposits.length,
        withdrawalsCents,
        withdrawalsCount: completedWithdrawals.length,
        netFlowCents,
        tradesOpenedCount: tradesOpened.length,
        tradesClosedCount: tradesClosed.length,
        realizedPnlCents: tradesClosed.reduce((s, p) => s + p.profitCents, 0),
        ticketsCount: ticketsOpened.length,
        dayTx,
        tradesClosed,
        tradesOpened,
      };
    },
    [data]
  );

  const cur = useMemo(() => computeDayStats(selectedDay), [computeDayStats, selectedDay]);
  const prev = useMemo(() => computeDayStats(prevDay), [computeDayStats, prevDay]);

  // 24-hour UTC activity breakdown for selectedDay
  const hourly = useMemo(() => {
    const buckets = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      signups: 0,
      txCount: 0,
      trades: 0,
      audit: 0,
      total: 0,
    }));
    const add = (iso: string | null | undefined, field: 'signups' | 'txCount' | 'trades' | 'audit') => {
      if (!iso || isoDayUtc(iso) !== selectedDay) return;
      const h = new Date(iso).getUTCHours();
      if (h >= 0 && h < 24) {
        buckets[h][field] += 1;
        buckets[h].total += 1;
      }
    };
    data.users.forEach((u) => add(u.createdAt, 'signups'));
    data.recentTx.forEach((t) => add(t.createdAt, 'txCount'));
    data.openPositions.forEach((p) => add(p.openedAt, 'trades'));
    (data.closedPositions ?? []).forEach((p) => add(p.closedAt || p.openedAt, 'trades'));
    data.auditLogs.forEach((l) => add(l.createdAt, 'audit'));
    return buckets;
  }, [data, selectedDay]);

  const maxHourly = Math.max(1, ...hourly.map((h) => h.total));

  // Top Movers for selected day (aggregated by trader across deposits, withdrawals, realized PnL, volume)
  const topMovers = useMemo(() => {
    const map = new Map<
      string,
      {
        userId?: string;
        name: string;
        email: string;
        depositsCents: number;
        withdrawalsCents: number;
        trades: number;
        volumeLots: number;
        realizedPnlCents: number;
      }
    >();
    const ensure = (email: string, name: string, userId?: string) => {
      const key = email.toLowerCase();
      let row = map.get(key);
      if (!row) {
        const matched = data.users.find((u) => u.email.toLowerCase() === key);
        row = {
          userId: userId || matched?.id,
          name: name || (matched ? `${matched.firstName} ${matched.lastName}` : email),
          email,
          depositsCents: 0,
          withdrawalsCents: 0,
          trades: 0,
          volumeLots: 0,
          realizedPnlCents: 0,
        };
        map.set(key, row);
      }
      return row;
    };

    for (const t of cur.dayTx) {
      const r = ensure(
        t.user.email,
        `${t.user.firstName} ${t.user.lastName}`,
        t.user.id
      );
      if (t.status === 'COMPLETED' && t.type === 'DEPOSIT') r.depositsCents += t.amountCents;
      if (t.status === 'COMPLETED' && t.type === 'WITHDRAWAL') r.withdrawalsCents += t.amountCents;
    }
    for (const p of cur.tradesClosed) {
      const r = ensure(p.userEmail, p.userName, p.userId);
      r.trades += 1;
      r.volumeLots += p.volume;
      r.realizedPnlCents += p.profitCents;
    }
    for (const p of cur.tradesOpened) {
      const r = ensure(p.userEmail, p.userName, p.userId);
      if (!cur.tradesClosed.some((c) => c.id === p.id)) {
        r.trades += 1;
        r.volumeLots += p.volume;
      }
    }

    return Array.from(map.values())
      .sort(
        (a, b) =>
          b.depositsCents +
          b.withdrawalsCents +
          Math.abs(b.realizedPnlCents) -
          (a.depositsCents + a.withdrawalsCents + Math.abs(a.realizedPnlCents)) ||
          b.trades - a.trades
      )
      .slice(0, 12);
  }, [cur, data.users]);

  const activeBucket = hoveredHour !== null ? hourly[hoveredHour] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Daily Operations Report</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Day-over-day brokerage scorecard comparing <span className="font-mono font-semibold text-[#947840] dark:text-[#D8BE86]">{selectedDay}</span> vs{' '}
            <span className="font-mono">{prevDay}</span> (UTC).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl p-1 bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.08]">
            <button
              type="button"
              onClick={() => setSelectedDay(todayIso)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                selectedDay === todayIso
                  ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setSelectedDay(shiftIsoDay(todayIso, -1))}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                selectedDay === shiftIsoDay(todayIso, -1)
                  ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              Yesterday
            </button>
          </div>
          <input
            type="date"
            value={selectedDay}
            max={todayIso}
            onChange={(e) => e.target.value && setSelectedDay(e.target.value)}
            className={`${INPUT_CLS} font-mono`}
          />
          <button
            type="button"
            onClick={() => {
              exportCsv(
                `goltree-daily-report-${selectedDay}.csv`,
                ['Metric', selectedDay, prevDay, 'Delta'],
                [
                  ['New Users', cur.newUsersCount, prev.newUsersCount, cur.newUsersCount - prev.newUsersCount],
                  ['Deposits USD', (cur.depositsCents / 100).toFixed(2), (prev.depositsCents / 100).toFixed(2), ((cur.depositsCents - prev.depositsCents) / 100).toFixed(2)],
                  ['Withdrawals USD', (cur.withdrawalsCents / 100).toFixed(2), (prev.withdrawalsCents / 100).toFixed(2), ((cur.withdrawalsCents - prev.withdrawalsCents) / 100).toFixed(2)],
                  ['Net Flow USD', (cur.netFlowCents / 100).toFixed(2), (prev.netFlowCents / 100).toFixed(2), ((cur.netFlowCents - prev.netFlowCents) / 100).toFixed(2)],
                  ['Trades Opened', cur.tradesOpenedCount, prev.tradesOpenedCount, cur.tradesOpenedCount - prev.tradesOpenedCount],
                  ['Trades Closed', cur.tradesClosedCount, prev.tradesClosedCount, cur.tradesClosedCount - prev.tradesClosedCount],
                  ['Support Tickets', cur.ticketsCount, prev.ticketsCount, cur.ticketsCount - prev.ticketsCount],
                ]
              );
              onFlash(`Exported Daily Report CSV for ${selectedDay}.`, 'ok');
            }}
            className="h-9 px-3.5 rounded-xl border border-[#E2DDD2] dark:border-white/[0.1] bg-[#FCFBFA] dark:bg-[#131317] hover:border-[#947840] dark:hover:border-[#C8AC70] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => void onRefresh()}
            className="goltree-gold-btn h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* 6 Day-over-Day Comparison KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3.5">
        {[
          {
            label: 'New Users',
            val: String(cur.newUsersCount),
            sub: `Prev: ${prev.newUsersCount}`,
            now: cur.newUsersCount,
            prev: prev.newUsersCount,
            money: false,
            tone: 'text-[#947840] dark:text-[#D8BE86]',
          },
          {
            label: 'Deposits',
            val: formatUsdCents(cur.depositsCents),
            sub: `${cur.depositsCount} completed · Prev ${formatUsdCents(prev.depositsCents)}`,
            now: cur.depositsCents,
            prev: prev.depositsCents,
            money: true,
            tone: 'text-[#089981]',
          },
          {
            label: 'Withdrawals',
            val: formatUsdCents(cur.withdrawalsCents),
            sub: `${cur.withdrawalsCount} completed · Prev ${formatUsdCents(prev.withdrawalsCents)}`,
            now: cur.withdrawalsCents,
            prev: prev.withdrawalsCents,
            money: true,
            tone: 'text-[#E11D48]',
          },
          {
            label: 'Net Flow',
            val: formatUsdCents(cur.netFlowCents, { sign: true }),
            sub: `Prev: ${formatUsdCents(prev.netFlowCents, { sign: true })}`,
            now: cur.netFlowCents,
            prev: prev.netFlowCents,
            money: true,
            tone: cur.netFlowCents >= 0 ? 'text-[#089981]' : 'text-[#E11D48]',
          },
          {
            label: 'Trades Open / Close',
            val: `${cur.tradesOpenedCount} / ${cur.tradesClosedCount}`,
            sub: `Realized: ${formatUsdCents(cur.realizedPnlCents, { sign: true })}`,
            now: cur.tradesOpenedCount + cur.tradesClosedCount,
            prev: prev.tradesOpenedCount + prev.tradesClosedCount,
            money: false,
            tone: 'text-zinc-900 dark:text-white',
          },
          {
            label: 'Support Tickets',
            val: String(cur.ticketsCount),
            sub: `Prev: ${prev.ticketsCount}`,
            now: cur.ticketsCount,
            prev: prev.ticketsCount,
            money: false,
            tone: 'text-[#947840] dark:text-[#D8BE86]',
          },
        ].map((k) => (
          <div key={k.label} className={`${CARD_CLS} p-4 space-y-2 min-w-0`}>
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-semibold text-zinc-500 truncate">{k.label}</span>
              <DeltaPill now={k.now} prev={k.prev} money={k.money} />
            </div>
            <div className={`text-xl font-mono font-bold tabular-nums truncate ${k.tone}`}>
              {k.val}
            </div>
            <div className="text-[10px] text-zinc-500 truncate">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* 24-Hour Hourly Activity Breakdown Bar Chart */}
      <div className={`${CARD_CLS} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
              Hourly Activity Breakdown (00:00 – 23:00 UTC)
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Combined event velocity across registrations, treasury transactions, executions, and audit events
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[#947840] dark:text-[#D8BE86]">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#947840] dark:bg-[#C8AC70]" /> Signups
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#089981]">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#089981]" /> Treasury
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#B8A5D8]">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#B8A5D8]" /> Trades
            </span>
            <span className="inline-flex items-center gap-1.5 text-zinc-400">
              <span className="h-2.5 w-2.5 rounded-sm bg-zinc-500" /> Audit
            </span>
          </div>
        </div>

        {/* Hover Inspector Strip */}
        <div className={`${INNER_CLS} px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono`}>
          <span className="text-[#947840] dark:text-[#D8BE86] font-bold">
            {activeBucket
              ? `${String(activeBucket.hour).padStart(2, '0')}:00 – ${String(activeBucket.hour).padStart(2, '0')}:59 UTC`
              : `Total ${selectedDay}: ${hourly.reduce((s, b) => s + b.total, 0)} events (hover a bar to inspect hour)`}
          </span>
          {activeBucket && (
            <div className="flex flex-wrap items-center gap-3 tabular-nums">
              <span className="text-[#947840] dark:text-[#D8BE86]">Signups: {activeBucket.signups}</span>
              <span className="text-[#089981]">Tx: {activeBucket.txCount}</span>
              <span className="text-[#B8A5D8]">Trades: {activeBucket.trades}</span>
              <span className="text-zinc-400">Audit: {activeBucket.audit}</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-12 sm:grid-cols-24 gap-1.5 items-end h-44 pt-2">
          {hourly.map((b) => {
            const pct = Math.max(b.total > 0 ? 10 : 4, Math.round((b.total / maxHourly) * 100));
            const sPct = b.total > 0 ? (b.signups / b.total) * 100 : 0;
            const tPct = b.total > 0 ? (b.txCount / b.total) * 100 : 0;
            const trPct = b.total > 0 ? (b.trades / b.total) * 100 : 0;
            const aPct = Math.max(0, 100 - sPct - tPct - trPct);
            const active = hoveredHour === b.hour;
            return (
              <div
                key={b.hour}
                onMouseEnter={() => setHoveredHour(b.hour)}
                onMouseLeave={() => setHoveredHour(null)}
                className="flex flex-col items-center gap-1 h-full justify-end cursor-pointer group"
              >
                <div className="w-full flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-md overflow-hidden flex flex-col-reverse transition-all ${
                      active ? 'ring-2 ring-[#947840] dark:ring-[#C8AC70]' : ''
                    } ${b.total === 0 ? 'bg-zinc-200 dark:bg-white/[0.05]' : ''}`}
                    style={{ height: `${pct}%` }}
                  >
                    {b.total > 0 && (
                      <>
                        {sPct > 0 && <div style={{ height: `${sPct}%` }} className="bg-[#947840] dark:bg-[#C8AC70]" />}
                        {tPct > 0 && <div style={{ height: `${tPct}%` }} className="bg-[#089981]" />}
                        {trPct > 0 && <div style={{ height: `${trPct}%` }} className="bg-[#B8A5D8]" />}
                        {aPct > 0 && <div style={{ height: `${aPct}%` }} className="bg-zinc-500/70" />}
                      </>
                    )}
                  </div>
                </div>
                <span className="text-[9px] font-mono text-zinc-400">
                  {b.hour % 3 === 0 ? `${String(b.hour).padStart(2, '0')}h` : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Movers Table */}
      <div className={`${CARD_CLS} overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-[#E2DDD2] dark:border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
              Top Movers ({selectedDay})
            </h2>
            <p className="text-[11px] text-zinc-500">
              Highest treasury flow and active trading accounts on the selected date
            </p>
          </div>
          <span className="text-[11px] font-mono text-zinc-500">{topMovers.length} traders</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F3F1EC] dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-[#E2DDD2] dark:border-white/[0.08]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Trader</th>
                <th className="text-right px-4 py-2.5 font-semibold">Deposits</th>
                <th className="text-right px-4 py-2.5 font-semibold">Withdrawals</th>
                <th className="text-right px-4 py-2.5 font-semibold">Trades</th>
                <th className="text-right px-4 py-2.5 font-semibold">Volume (Lots)</th>
                <th className="text-right px-4 py-2.5 font-semibold">Realized PnL</th>
                <th className="text-right px-4 py-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD2] dark:divide-white/[0.06]">
              {topMovers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500">
                    No client funding or trading movers recorded on {selectedDay}.
                  </td>
                </tr>
              ) : (
                topMovers.map((m) => (
                  <tr key={m.email} className="hover:bg-[#F3F1EC]/70 dark:hover:bg-white/[0.03]">
                    <td className={`px-4 ${cellPy}`}>
                      <div className="font-bold">{m.name}</div>
                      <div className="text-[11px] text-zinc-500">{m.email}</div>
                    </td>
                    <td className={`px-4 ${cellPy} text-right font-mono font-bold text-[#089981]`}>
                      {formatUsdCents(m.depositsCents)}
                    </td>
                    <td className={`px-4 ${cellPy} text-right font-mono font-bold text-[#E11D48]`}>
                      {formatUsdCents(m.withdrawalsCents)}
                    </td>
                    <td className={`px-4 ${cellPy} text-right font-mono`}>{m.trades}</td>
                    <td className={`px-4 ${cellPy} text-right font-mono`}>{m.volumeLots.toFixed(2)}</td>
                    <td
                      className={`px-4 ${cellPy} text-right font-mono font-bold ${
                        m.realizedPnlCents >= 0 ? 'text-[#089981]' : 'text-[#E11D48]'
                      }`}
                    >
                      {formatUsdCents(m.realizedPnlCents, { sign: true })}
                    </td>
                    <td className={`px-4 ${cellPy} text-right`}>
                      {m.userId ? (
                        <button
                          type="button"
                          onClick={() => onOpenUser360(m.userId!)}
                          className="px-2.5 py-1 rounded-lg bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] hover:bg-[#947840] dark:hover:bg-[#C8AC70] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] text-[11px] font-bold transition-colors"
                        >
                          User 360
                        </button>
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. DATE RANGE REPORT WORKSPACE ('range-report')
 * ============================================================================ */
type RangePreset = '7D' | '14D' | '30D' | '90D' | 'ALL' | 'CUSTOM';

export function DateRangeReportWorkspace({
  data,
  compact,
  onFlash,
}: {
  data: AdminOverviewData;
  analytics?: AdminAnalyticsPayload | null;
  compact: boolean;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const todayIso = useMemo(() => isoDayUtc(new Date()), []);
  const [preset, setPreset] = useState<RangePreset>('14D');
  const [startDate, setStartDate] = useState(() => shiftIsoDay(isoDayUtc(new Date()), -13));
  const [endDate, setEndDate] = useState(() => isoDayUtc(new Date()));

  const cellPy = compact ? 'py-2' : 'py-3';

  const applyPreset = (p: RangePreset) => {
    setPreset(p);
    if (p === '7D') {
      setStartDate(shiftIsoDay(todayIso, -6));
      setEndDate(todayIso);
    } else if (p === '14D') {
      setStartDate(shiftIsoDay(todayIso, -13));
      setEndDate(todayIso);
    } else if (p === '30D') {
      setStartDate(shiftIsoDay(todayIso, -29));
      setEndDate(todayIso);
    } else if (p === '90D') {
      setStartDate(shiftIsoDay(todayIso, -89));
      setEndDate(todayIso);
    } else if (p === 'ALL') {
      const dates = [
        ...data.users.map((u) => isoDayUtc(u.createdAt)),
        ...data.recentTx.map((t) => isoDayUtc(t.createdAt)),
      ].filter(Boolean);
      const earliest = dates.length ? dates.sort()[0] : shiftIsoDay(todayIso, -29);
      setStartDate(earliest);
      setEndDate(todayIso);
    }
  };

  const inRange = useCallback(
    (iso?: string | null) => {
      const d = isoDayUtc(iso);
      if (!d) return false;
      return d >= startDate && d <= endDate;
    },
    [startDate, endDate]
  );

  const report = useMemo(() => {
    const usersInRange = data.users.filter((u) => inRange(u.createdAt));
    const txInRange = data.recentTx.filter((t) => inRange(t.createdAt));
    const closedInRange = (data.closedPositions ?? []).filter((p) =>
      inRange(p.closedAt || p.openedAt)
    );
    const ticketsInRange = data.tickets.filter((t) => inRange(t.createdAt));

    const depositsCents = txInRange
      .filter((t) => t.type === 'DEPOSIT' && t.status === 'COMPLETED')
      .reduce((s, t) => s + t.amountCents, 0);
    const withdrawalsCents = txInRange
      .filter((t) => t.type === 'WITHDRAWAL' && t.status === 'COMPLETED')
      .reduce((s, t) => s + t.amountCents, 0);
    const netFlowCents = depositsCents - withdrawalsCents;
    const volumeLots = closedInRange.reduce((s, p) => s + p.volume, 0);
    const realizedPnlCents = closedInRange.reduce((s, p) => s + p.profitCents, 0);
    const kycApprovedCount = usersInRange.filter((u) => u.kycStatus === 'APPROVED').length;

    // Daily buckets across range (capped cleanly to 95 days for chart rendering)
    const dayMap = new Map<
      string,
      {
        date: string;
        signups: number;
        depositsCents: number;
        withdrawalsCents: number;
        netCents: number;
        trades: number;
        volumeLots: number;
        realizedPnlCents: number;
      }
    >();

    const startDt = new Date(`${startDate}T00:00:00Z`);
    const endDt = new Date(`${endDate}T00:00:00Z`);
    if (!Number.isNaN(startDt.getTime()) && !Number.isNaN(endDt.getTime()) && startDt <= endDt) {
      const spanDays = Math.min(
        120,
        Math.round((endDt.getTime() - startDt.getTime()) / 86_400_000) + 1
      );
      for (let i = 0; i < spanDays; i++) {
        const key = shiftIsoDay(endDate, -(spanDays - 1 - i));
        dayMap.set(key, {
          date: key,
          signups: 0,
          depositsCents: 0,
          withdrawalsCents: 0,
          netCents: 0,
          trades: 0,
          volumeLots: 0,
          realizedPnlCents: 0,
        });
      }
    }

    const ensureBucket = (key: string) => {
      let b = dayMap.get(key);
      if (!b) {
        b = {
          date: key,
          signups: 0,
          depositsCents: 0,
          withdrawalsCents: 0,
          netCents: 0,
          trades: 0,
          volumeLots: 0,
          realizedPnlCents: 0,
        };
        dayMap.set(key, b);
      }
      return b;
    };

    for (const u of usersInRange) {
      const b = ensureBucket(isoDayUtc(u.createdAt));
      b.signups += 1;
    }
    for (const t of txInRange) {
      if (t.status !== 'COMPLETED') continue;
      const b = ensureBucket(isoDayUtc(t.createdAt));
      if (t.type === 'DEPOSIT') b.depositsCents += t.amountCents;
      if (t.type === 'WITHDRAWAL') b.withdrawalsCents += t.amountCents;
      b.netCents = b.depositsCents - b.withdrawalsCents;
    }
    for (const p of closedInRange) {
      const b = ensureBucket(isoDayUtc(p.closedAt || p.openedAt));
      b.trades += 1;
      b.volumeLots += p.volume;
      b.realizedPnlCents += p.profitCents;
    }

    const days = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
    const maxFlow = Math.max(
      10_000,
      ...days.map((d) => Math.max(d.depositsCents, d.withdrawalsCents))
    );
    const maxSignups = Math.max(1, ...days.map((d) => d.signups));

    return {
      usersCount: usersInRange.length,
      kycApprovedCount,
      depositsCents,
      withdrawalsCents,
      netFlowCents,
      tradesCount: closedInRange.length,
      volumeLots,
      realizedPnlCents,
      ticketsCount: ticketsInRange.length,
      days,
      maxFlow,
      maxSignups,
    };
  }, [data, inRange, startDate, endDate]);

  const handleExportRangeCsv = () => {
    exportCsv(
      `goltree-range-report-${startDate}-to-${endDate}.csv`,
      [
        'Date (UTC)',
        'New Users',
        'Deposits USD',
        'Withdrawals USD',
        'Net Flow USD',
        'Closed Trades',
        'Volume Lots',
        'Client Realized PnL USD',
      ],
      report.days.map((d) => [
        d.date,
        d.signups,
        (d.depositsCents / 100).toFixed(2),
        (d.withdrawalsCents / 100).toFixed(2),
        (d.netCents / 100).toFixed(2),
        d.trades,
        d.volumeLots.toFixed(2),
        (d.realizedPnlCents / 100).toFixed(2),
      ])
    );
    onFlash(`Exported range report (${startDate} → ${endDate}) to CSV.`, 'ok');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Date Range Report</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Multi-period treasury flow, registration velocity, and trading settlement breakdown from{' '}
            <span className="font-mono font-semibold text-[#947840] dark:text-[#D8BE86]">{startDate}</span> to{' '}
            <span className="font-mono font-semibold text-[#947840] dark:text-[#D8BE86]">{endDate}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl p-1 bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.08]">
            {(['7D', '14D', '30D', '90D', 'ALL'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => applyPreset(p)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                  preset === p
                    ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <input
            type="date"
            value={startDate}
            max={endDate}
            onChange={(e) => {
              if (!e.target.value) return;
              setPreset('CUSTOM');
              setStartDate(e.target.value);
            }}
            className={`${INPUT_CLS} font-mono`}
          />
          <span className="text-xs text-zinc-500">→</span>
          <input
            type="date"
            value={endDate}
            min={startDate}
            max={todayIso}
            onChange={(e) => {
              if (!e.target.value) return;
              setPreset('CUSTOM');
              setEndDate(e.target.value);
            }}
            className={`${INPUT_CLS} font-mono`}
          />
          <button
            type="button"
            onClick={handleExportRangeCsv}
            className="goltree-gold-btn h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Report CSV
          </button>
        </div>
      </div>

      {/* Period Totals KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {[
          {
            label: 'Total Deposits',
            val: formatUsdCents(report.depositsCents),
            sub: 'Settled inflows',
            tone: 'text-[#089981]',
          },
          {
            label: 'Total Withdrawals',
            val: formatUsdCents(report.withdrawalsCents),
            sub: 'Settled outflows',
            tone: 'text-[#E11D48]',
          },
          {
            label: 'Net Treasury Flow',
            val: formatUsdCents(report.netFlowCents, { sign: true }),
            sub: `${report.days.length} day window`,
            tone: report.netFlowCents >= 0 ? 'text-[#947840] dark:text-[#D8BE86]' : 'text-[#E11D48]',
          },
          {
            label: 'Registrations',
            val: String(report.usersCount),
            sub: `${report.kycApprovedCount} KYC approved (${
              report.usersCount > 0 ? Math.round((report.kycApprovedCount / report.usersCount) * 100) : 0
            }%)`,
            tone: 'text-[#947840] dark:text-[#D8BE86]',
          },
          {
            label: 'Settled Volume',
            val: `${report.volumeLots.toFixed(2)} lots`,
            sub: `${report.tradesCount} closed trades`,
            tone: 'text-zinc-900 dark:text-white',
          },
          {
            label: 'Client Realized PnL',
            val: formatUsdCents(report.realizedPnlCents, { sign: true }),
            sub: `${report.ticketsCount} support tickets`,
            tone: report.realizedPnlCents >= 0 ? 'text-[#089981]' : 'text-[#E11D48]',
          },
        ].map((k) => (
          <div key={k.label} className={`${CARD_CLS} p-4 space-y-1.5 min-w-0`}>
            <div className="text-[11px] font-semibold text-zinc-500 truncate">{k.label}</div>
            <div className={`text-lg font-mono font-bold tabular-nums truncate ${k.tone}`}>
              {k.val}
            </div>
            <div className="text-[10px] text-zinc-500 truncate">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Visual Breakdown Row: Deposit vs Withdrawal Bars + Registration Velocity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className={`${CARD_CLS} xl:col-span-8 p-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <CalendarRange className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                Net Deposit vs Withdrawal Flow
              </h2>
              <p className="text-[11px] text-zinc-500">
                Daily completed deposits (emerald) vs withdrawals (crimson)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[#089981]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#089981]" /> Deposits
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#E11D48]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#E11D48]" /> Withdrawals
              </span>
            </div>
          </div>
          <div className="flex items-end gap-1 h-44 pt-2 overflow-x-auto no-scrollbar">
            {report.days.slice(-30).map((d) => {
              const depH = d.depositsCents > 0 ? Math.max(8, Math.round((d.depositsCents / report.maxFlow) * 100)) : 2;
              const wdrH = d.withdrawalsCents > 0 ? Math.max(8, Math.round((d.withdrawalsCents / report.maxFlow) * 100)) : 2;
              return (
                <div
                  key={d.date}
                  title={`${d.date} · Dep ${formatUsdCents(d.depositsCents)} · Wdr ${formatUsdCents(d.withdrawalsCents)} · Net ${formatUsdCents(d.netCents, { sign: true })}`}
                  className="flex-1 min-w-[14px] h-full flex flex-col items-center justify-end gap-1"
                >
                  <div className="w-full flex-1 flex items-end justify-center gap-0.5">
                    <div
                      className="w-1/2 max-w-[10px] rounded-t bg-[#089981]/90"
                      style={{ height: `${depH}%` }}
                    />
                    <div
                      className="w-1/2 max-w-[10px] rounded-t bg-[#E11D48]/85"
                      style={{ height: `${wdrH}%` }}
                    />
                  </div>
                  <span className="text-[9px] font-mono text-zinc-400 truncate">
                    {d.date.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`${CARD_CLS} xl:col-span-4 p-5 space-y-4`}>
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
              Registration Velocity
            </h2>
            <p className="text-[11px] text-zinc-500">
              Daily new client signups across the selected window
            </p>
          </div>
          <div className="flex items-end gap-1 h-44 pt-2 overflow-x-auto no-scrollbar">
            {report.days.slice(-21).map((d) => {
              const h = d.signups > 0 ? Math.max(12, Math.round((d.signups / report.maxSignups) * 100)) : 3;
              return (
                <div
                  key={d.date}
                  title={`${d.date}: ${d.signups} new user(s)`}
                  className="flex-1 min-w-[10px] h-full flex flex-col items-center justify-end gap-1"
                >
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      className="w-full max-w-[14px] rounded-t bg-gradient-to-t from-[#806633] dark:from-[#B29457] to-[#947840] dark:to-[#C8AC70]"
                      style={{ height: `${h}%` }}
                    />
                  </div>
                  <span className="text-[9px] font-mono text-zinc-400">
                    {d.date.slice(8)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Daily Breakdown Table */}
      <div className={`${CARD_CLS} overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-[#E2DDD2] dark:border-white/[0.08] flex items-center justify-between">
          <h2 className="text-sm font-bold">Daily Period Ledger ({report.days.length} days)</h2>
          <span className="text-[11px] font-mono text-zinc-500">Sorted newest first</span>
        </div>
        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[#F3F1EC] dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-[#E2DDD2] dark:border-white/[0.08]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Date (UTC)</th>
                <th className="text-right px-4 py-2.5 font-semibold">Signups</th>
                <th className="text-right px-4 py-2.5 font-semibold">Deposits</th>
                <th className="text-right px-4 py-2.5 font-semibold">Withdrawals</th>
                <th className="text-right px-4 py-2.5 font-semibold">Net Flow</th>
                <th className="text-right px-4 py-2.5 font-semibold">Trades</th>
                <th className="text-right px-4 py-2.5 font-semibold">Volume</th>
                <th className="text-right px-4 py-2.5 font-semibold">Realized PnL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD2] dark:divide-white/[0.06]">
              {[...report.days].reverse().map((d) => (
                <tr key={d.date} className="hover:bg-[#F3F1EC]/70 dark:hover:bg-white/[0.03]">
                  <td className={`px-4 ${cellPy} font-mono font-semibold`}>{d.date}</td>
                  <td className={`px-4 ${cellPy} text-right font-mono`}>{d.signups}</td>
                  <td className={`px-4 ${cellPy} text-right font-mono text-[#089981] font-semibold`}>
                    {formatUsdCents(d.depositsCents)}
                  </td>
                  <td className={`px-4 ${cellPy} text-right font-mono text-[#E11D48] font-semibold`}>
                    {formatUsdCents(d.withdrawalsCents)}
                  </td>
                  <td
                    className={`px-4 ${cellPy} text-right font-mono font-bold ${
                      d.netCents >= 0 ? 'text-[#947840] dark:text-[#D8BE86]' : 'text-[#E11D48]'
                    }`}
                  >
                    {formatUsdCents(d.netCents, { sign: true })}
                  </td>
                  <td className={`px-4 ${cellPy} text-right font-mono`}>{d.trades}</td>
                  <td className={`px-4 ${cellPy} text-right font-mono`}>{d.volumeLots.toFixed(2)} L</td>
                  <td
                    className={`px-4 ${cellPy} text-right font-mono font-bold ${
                      d.realizedPnlCents >= 0 ? 'text-[#089981]' : 'text-[#E11D48]'
                    }`}
                  >
                    {formatUsdCents(d.realizedPnlCents, { sign: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. LIVE ACTIVITY STREAM WORKSPACE ('live-activity')
 * ============================================================================ */
type ActivityCategory = 'ALL' | 'Auth' | 'Money' | 'Trading' | 'Admin';

interface UnifiedActivityEvent {
  id: string;
  category: Exclude<ActivityCategory, 'ALL'>;
  timestamp: string;
  title: string;
  actorEmail: string;
  actorName?: string;
  userId?: string;
  detail: string;
  badgeText: string;
  tone: 'gold' | 'emerald' | 'crimson' | 'slate';
  jumpSection?: AdminSection;
}

export function LiveActivityWorkspace({
  data,
  compact,
  onRefresh,
  onOpenUser360,
  onNavigate,
}: {
  data: AdminOverviewData;
  compact: boolean;
  onRefresh: () => Promise<void>;
  onOpenUser360: (userId: string) => void;
  onNavigate: (section: AdminSection) => void;
}) {
  const [category, setCategory] = useState<ActivityCategory>('ALL');
  const [query, setQuery] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastSync, setLastSync] = useState(() => new Date().toISOString().slice(11, 19) + ' UTC');

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      void onRefresh().then(() => {
        setLastSync(new Date().toISOString().slice(11, 19) + ' UTC');
      });
    }, 10_000);
    return () => clearInterval(id);
  }, [autoRefresh, onRefresh]);

  const userByEmail = useMemo(() => {
    const m = new Map<string, AdminUser>();
    data.users.forEach((u) => m.set(u.email.toLowerCase(), u));
    return m;
  }, [data.users]);

  const events = useMemo<UnifiedActivityEvent[]>(() => {
    const out: UnifiedActivityEvent[] = [];

    // 1. Audit Logs
    for (const l of data.auditLogs) {
      const act = l.action.toUpperCase();
      let cat: Exclude<ActivityCategory, 'ALL'> = 'Admin';
      if (act.includes('LOGIN') || act.includes('LOGOUT') || act.includes('SESSION') || act.includes('PASSWORD') || act.includes('REGISTER') || act.includes('TOTP')) {
        cat = 'Auth';
      } else if (act.includes('DEPOSIT') || act.includes('WITHDRAW') || act.includes('WALLET') || act.includes('TX') || act.includes('PAYMENT')) {
        cat = 'Money';
      } else if (act.includes('TRADE') || act.includes('POSITION') || act.includes('ORDER') || act.includes('CLOSE') || act.includes('INSTRUMENT')) {
        cat = 'Trading';
      }
      const actorEmail = l.user?.email || 'SYSTEM';
      const matched = l.user ? userByEmail.get(l.user.email.toLowerCase()) : undefined;
      out.push({
        id: `audit-${l.id}`,
        category: cat,
        timestamp: l.createdAt,
        title: l.action.replace(/_/g, ' '),
        actorEmail,
        actorName: l.user ? `${l.user.firstName} ${l.user.lastName}` : 'System',
        userId: matched?.id,
        detail: l.details + (l.ip ? ` · IP ${l.ip}` : ''),
        badgeText: l.action,
        tone:
          act.includes('DELETE') || act.includes('FORCE_CLOSE') || act.includes('REVOKE')
            ? 'crimson'
            : cat === 'Auth'
            ? 'slate'
            : 'gold',
        jumpSection: 'audit',
      });
    }

    // 2. Recent Transactions
    for (const t of data.recentTx.slice(0, 80)) {
      const matched = userByEmail.get(t.user.email.toLowerCase());
      out.push({
        id: `tx-${t.id}`,
        category: 'Money',
        timestamp: t.createdAt,
        title: `${t.type} ${formatUsdCents(t.amountCents)} via ${t.method}`,
        actorEmail: t.user.email,
        actorName: `${t.user.firstName} ${t.user.lastName}`,
        userId: t.user.id || matched?.id,
        detail: `Ref ${t.reference} · Status: ${t.status}${t.adminNote ? ` · ${t.adminNote}` : ''}`,
        badgeText: `${t.type} · ${t.status}`,
        tone:
          t.status === 'COMPLETED'
            ? 'emerald'
            : t.status === 'REJECTED'
            ? 'crimson'
            : 'gold',
        jumpSection: 'transactions',
      });
    }

    // 3. Open & Recent Closed Positions
    for (const p of data.openPositions.slice(0, 50)) {
      out.push({
        id: `pos-open-${p.id}`,
        category: 'Trading',
        timestamp: p.openedAt,
        title: `Opened ${p.side} ${p.volume.toFixed(2)} ${p.symbol} @ ${p.openPrice.toFixed(p.digits)}`,
        actorEmail: p.userEmail,
        actorName: p.userName,
        userId: p.userId,
        detail: `Account #${p.accountNumber} (${p.accountMode}) · Floating ${formatUsdCents(p.profitCents, { sign: true })}`,
        badgeText: `OPEN #${p.ticket}`,
        tone: p.profitCents >= 0 ? 'emerald' : 'crimson',
        jumpSection: 'positions',
      });
    }
    for (const p of (data.closedPositions ?? []).slice(0, 50)) {
      out.push({
        id: `pos-closed-${p.id}`,
        category: 'Trading',
        timestamp: p.closedAt || p.openedAt,
        title: `Closed ${p.side} ${p.volume.toFixed(2)} ${p.symbol} (${formatUsdCents(p.profitCents, { sign: true })})`,
        actorEmail: p.userEmail,
        actorName: p.userName,
        userId: p.userId,
        detail: `Account #${p.accountNumber} (${p.accountMode}) · Reason: ${p.closeReason || 'MANUAL'}`,
        badgeText: `CLOSED #${p.ticket}`,
        tone: p.profitCents >= 0 ? 'emerald' : 'crimson',
        jumpSection: 'positions',
      });
    }

    // 4. Support Tickets
    for (const tk of data.tickets.slice(0, 40)) {
      const matched = userByEmail.get(tk.user.email.toLowerCase());
      out.push({
        id: `ticket-${tk.id}`,
        category: 'Admin',
        timestamp: tk.createdAt,
        title: `Support Ticket #${tk.number}: ${tk.subject}`,
        actorEmail: tk.user.email,
        actorName: `${tk.user.firstName} ${tk.user.lastName}`,
        userId: tk.user.id || matched?.id,
        detail: `Category: ${tk.category} · Priority: ${tk.priority} · ${tk.messages.length} msg(s)`,
        badgeText: `TICKET ${tk.status}`,
        tone: tk.status === 'OPEN' ? 'crimson' : 'gold',
        jumpSection: 'tickets',
      });
    }

    return out.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [data, userByEmail]);

  const counts = useMemo(
    () => ({
      ALL: events.length,
      Auth: events.filter((e) => e.category === 'Auth').length,
      Money: events.filter((e) => e.category === 'Money').length,
      Trading: events.filter((e) => e.category === 'Trading').length,
      Admin: events.filter((e) => e.category === 'Admin').length,
    }),
    [events]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((e) => {
      if (category !== 'ALL' && e.category !== category) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.actorEmail.toLowerCase().includes(q) ||
        (e.actorName || '').toLowerCase().includes(q) ||
        e.detail.toLowerCase().includes(q) ||
        e.badgeText.toLowerCase().includes(q)
      );
    });
  }, [events, category, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2.5">
            <span>Live Activity Stream</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#089981]/15 text-[#089981] text-[11px] font-bold">
              <span className={`h-2 w-2 rounded-full bg-[#089981] ${autoRefresh ? 'animate-pulse' : ''}`} />
              {autoRefresh ? 'LIVE 10s' : 'PAUSED'}
            </span>
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Unified real-time feed merging authentication, treasury, executions, tickets, and administrative audit events. Last sync: <span className="font-mono">{lastSync}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`h-9 px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              autoRefresh
                ? 'bg-[#089981]/12 border-[#089981]/35 text-[#089981]'
                : 'bg-[#FCFBFA] dark:bg-[#131317] border-[#E2DDD2] dark:border-white/[0.1] text-zinc-500'
            }`}
          >
            {autoRefresh ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {autoRefresh ? 'Auto-Refresh: 10s' : 'Auto-Refresh: Paused'}
          </button>
          <button
            type="button"
            onClick={() => {
              void onRefresh().then(() =>
                setLastSync(new Date().toISOString().slice(11, 19) + ' UTC')
              );
            }}
            className="goltree-gold-btn h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Sync Now
          </button>
        </div>
      </div>

      {/* Category Pills & Search */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="inline-flex flex-wrap rounded-xl p-1 bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.08] gap-0.5">
          {(['ALL', 'Auth', 'Money', 'Trading', 'Admin'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 ${
                category === c
                  ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <span>{c === 'ALL' ? 'All' : c}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  category === c
                    ? 'bg-white/20 text-white'
                    : 'bg-zinc-200 dark:bg-white/[0.06] text-zinc-500'
                }`}
              >
                {counts[c]}
              </span>
            </button>
          ))}
        </div>

        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by trader, email, symbol, TX ref, IP…"
            className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.08] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
          />
        </div>
      </div>

      {/* Unified Feed */}
      <div className={`${CARD_CLS} overflow-hidden`}>
        <div className="divide-y divide-[#E2DDD2] dark:divide-white/[0.06] max-h-[680px] overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-xs text-zinc-500">
              No live activity events match your filter.
            </div>
          ) : (
            filtered.slice(0, 150).map((ev) => {
              const badgeCls =
                ev.tone === 'emerald'
                  ? 'bg-[#089981]/15 text-[#089981]'
                  : ev.tone === 'crimson'
                  ? 'bg-[#E11D48]/15 text-[#E11D48]'
                  : ev.tone === 'gold'
                  ? 'bg-[#947840]/18 dark:bg-[#C8AC70]/18 text-[#947840] dark:text-[#D8BE86]'
                  : 'bg-zinc-200 dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-300';
              return (
                <div
                  key={ev.id}
                  className={`px-4 ${compact ? 'py-2.5' : 'py-3.5'} hover:bg-[#F3F1EC]/70 dark:hover:bg-white/[0.03] transition-colors flex flex-wrap items-center justify-between gap-3`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-zinc-200/70 dark:bg-white/[0.06] text-[10px] font-bold uppercase text-zinc-600 dark:text-zinc-300">
                        {ev.category}
                      </span>
                      <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${badgeCls}`}>
                        {ev.badgeText}
                      </span>
                      <span className="text-xs font-bold truncate">{ev.title}</span>
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-2">
                      {ev.userId ? (
                        <button
                          type="button"
                          onClick={() => onOpenUser360(ev.userId!)}
                          className="font-semibold text-[#947840] dark:text-[#D8BE86] hover:underline"
                        >
                          {ev.actorName ? `${ev.actorName} (${ev.actorEmail})` : ev.actorEmail}
                        </button>
                      ) : (
                        <span className="font-mono font-semibold">{ev.actorEmail}</span>
                      )}
                      <span>·</span>
                      <span className="font-mono truncate max-w-xl">{ev.detail}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right">
                      <div className="text-[11px] font-mono font-semibold text-zinc-600 dark:text-zinc-300">
                        {relativeAgo(ev.timestamp)}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400">
                        {formatDateTime(ev.timestamp)}
                      </div>
                    </div>
                    {ev.jumpSection && (
                      <button
                        type="button"
                        onClick={() => onNavigate(ev.jumpSection!)}
                        className="h-7 px-2.5 rounded-lg border border-[#E2DDD2] dark:border-white/[0.1] hover:border-[#947840] dark:hover:border-[#C8AC70] text-[10px] font-bold"
                      >
                        Inspect
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. TRADING ACCOUNTS WORKSPACE ('accounts') — ALL REAL & DEMO ACCOUNTS
 * ============================================================================ */
export function TradingAccountsWorkspace({
  accounts,
  users,
  openPositions,
  compact,
  onRefresh,
  onFlash,
  onOpenUser360,
  onOpenAddTrade,
}: {
  accounts: AdminAccountRow[];
  users: AdminUser[];
  openPositions: AdminPosition[];
  compact: boolean;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
  onOpenUser360: (userId: string) => void;
  onOpenAddTrade: (accountId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'REAL' | 'DEMO' | 'ACTIVE' | 'FROZEN'>('ALL');
  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dangerModal, setDangerModal] = useState<DangerModalConfig | null>(null);

  // Create Account panel
  const [showCreate, setShowCreate] = useState(false);
  const [createUserId, setCreateUserId] = useState(users[0]?.id ?? '');
  const [createMode, setCreateMode] = useState<AccountMode>('REAL');
  const [createType, setCreateType] = useState<AccountType>('STANDARD');
  const [createLev, setCreateLev] = useState('500');
  const [createBalanceUsd, setCreateBalanceUsd] = useState('0');
  const [createNickname, setCreateNickname] = useState('');
  const [creating, setCreating] = useState(false);

  // Inline Edit Account state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBalanceUsd, setEditBalanceUsd] = useState('');
  const [editDeltaUsd, setEditDeltaUsd] = useState('');
  const [editLev, setEditLev] = useState('500');
  const [editType, setEditType] = useState<AccountType>('STANDARD');
  const [editMode, setEditMode] = useState<AccountMode>('REAL');
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'SUSPENDED' | 'ARCHIVED'>('ACTIVE');

  useEffect(() => {
    if (!createUserId && users[0]?.id) setCreateUserId(users[0].id);
  }, [users, createUserId]);

  const cellPy = compact ? 'py-2' : 'py-3';

  const openCountByAccount = useMemo(() => {
    const m = new Map<string, { count: number; floatingCents: number }>();
    for (const p of openPositions) {
      const cur = m.get(p.accountId) || { count: 0, floatingCents: 0 };
      cur.count += 1;
      cur.floatingCents += p.profitCents;
      m.set(p.accountId, cur);
    }
    return m;
  }, [openPositions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter((a) => {
      if (statusFilter === 'REAL' && a.mode !== 'REAL') return false;
      if (statusFilter === 'DEMO' && a.mode !== 'DEMO') return false;
      if (statusFilter === 'ACTIVE' && a.status !== 'ACTIVE') return false;
      if (statusFilter === 'FROZEN' && a.status === 'ACTIVE') return false;
      if (tierFilter !== 'ALL' && a.type !== tierFilter) return false;
      if (!q) return true;
      return (
        String(a.number).includes(q) ||
        a.user.email.toLowerCase().includes(q) ||
        `${a.user.firstName} ${a.user.lastName}`.toLowerCase().includes(q) ||
        a.type.toLowerCase().includes(q) ||
        (a.nickname || '').toLowerCase().includes(q)
      );
    });
  }, [accounts, query, statusFilter, tierFilter]);

  const realAccounts = accounts.filter((a) => a.mode === 'REAL');
  const demoAccounts = accounts.filter((a) => a.mode === 'DEMO');
  const frozenAccounts = accounts.filter((a) => a.status !== 'ACTIVE');
  const totalRealCents = realAccounts.reduce((s, a) => s + a.balanceCents, 0);
  const totalDemoCents = demoAccounts.reduce((s, a) => s + a.balanceCents, 0);

  const startEdit = (a: AdminAccountRow) => {
    setEditingId(a.id);
    setEditBalanceUsd((a.balanceCents / 100).toFixed(2));
    setEditDeltaUsd('');
    setEditLev(String(a.leverage));
    setEditType((a.type as AccountType) || 'STANDARD');
    setEditMode((a.mode as AccountMode) || 'REAL');
    setEditStatus((a.status as 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED') || 'ACTIVE');
  };

  const handleSaveEdit = async (e: React.FormEvent, a: AdminAccountRow) => {
    e.preventDefault();
    setBusyId(a.id);
    try {
      const delta = editDeltaUsd.trim() ? Number(editDeltaUsd) : 0;
      const baseBal = Number(editBalanceUsd);
      const nextBal = Math.max(0, Number.isFinite(delta) && delta !== 0 ? a.balanceCents / 100 + delta : baseBal);
      await apiFetch('/api/admin/controls', {
        method: 'POST',
        body: JSON.stringify({
          action: 'UPDATE_TRADING_ACCOUNT',
          accountId: a.id,
          balanceUsd: Number(nextBal.toFixed(2)),
          leverage: Number(editLev),
          type: editType,
          mode: editMode,
          status: editStatus,
        }),
      });
      onFlash(`Account #${a.number} updated ($${nextBal.toFixed(2)} · 1:${editLev} · ${editType}).`, 'ok');
      setEditingId(null);
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Account update failed.', 'err');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFreeze = async (a: AdminAccountRow) => {
    const nextStatus = a.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setBusyId(a.id);
    try {
      await apiFetch('/api/admin/controls', {
        method: 'POST',
        body: JSON.stringify({
          action: 'UPDATE_TRADING_ACCOUNT',
          accountId: a.id,
          status: nextStatus,
        }),
      });
      onFlash(
        `Account #${a.number} ${nextStatus === 'SUSPENDED' ? 'frozen (SUSPENDED)' : 'unfrozen (ACTIVE)'}.`,
        'ok'
      );
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Status toggle failed.', 'err');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createUserId) {
      onFlash('Select an owner user first.', 'err');
      return;
    }
    setCreating(true);
    try {
      await apiFetch('/api/admin/controls', {
        method: 'POST',
        body: JSON.stringify({
          action: 'CREATE_USER_ACCOUNT',
          userId: createUserId,
          mode: createMode,
          type: createType,
          leverage: Number(createLev),
          initialBalanceUsd: Number(createBalanceUsd || 0),
          nickname: createNickname.trim() || undefined,
        }),
      });
      onFlash(`Created new ${createMode} (${createType}) trading account.`, 'ok');
      setShowCreate(false);
      setCreateBalanceUsd('0');
      setCreateNickname('');
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to create trading account.', 'err');
    } finally {
      setCreating(false);
    }
  };

  const askDeleteAccount = (a: AdminAccountRow) => {
    setDangerModal({
      title: `Delete Trading Account #${a.number}?`,
      description: `Permanently removes ${a.mode} ${a.type} account #${a.number} (${a.user.email}) with balance ${formatUsdCents(a.balanceCents)} and all associated trades.`,
      confirmLabel: `Delete #${a.number}`,
      tone: 'danger',
      defaultReason: 'Admin account cleanup',
      onConfirm: async ({ reason }) => {
        try {
          await apiFetch('/api/admin/full-control', {
            method: 'POST',
            body: JSON.stringify({ action: 'DELETE_ACCOUNT', accountId: a.id, reason }),
          });
          onFlash(`Account #${a.number} deleted.`, 'ok');
          await onRefresh();
        } catch (err) {
          onFlash(err instanceof Error ? err.message : 'Delete account failed.', 'err');
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trading Accounts (Real &amp; Demo)</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Inspect, credit/debit, adjust leverage or tier, freeze/unfreeze, or provision new Real and Demo brokerage accounts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              exportCsv(
                `goltree-trading-accounts-${isoDayUtc(new Date())}.csv`,
                ['Account #', 'Mode', 'Tier', 'Leverage', 'Balance USD', 'Status', 'Owner', 'Email'],
                filtered.map((a) => [
                  a.number,
                  a.mode,
                  a.type,
                  `1:${a.leverage}`,
                  (a.balanceCents / 100).toFixed(2),
                  a.status,
                  `${a.user.firstName} ${a.user.lastName}`,
                  a.user.email,
                ])
              );
              onFlash(`Exported ${filtered.length} trading account(s) to CSV.`, 'ok');
            }}
            className="h-9 px-3.5 rounded-xl border border-[#E2DDD2] dark:border-white/[0.1] bg-[#FCFBFA] dark:bg-[#131317] hover:border-[#947840] dark:hover:border-[#C8AC70] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="goltree-gold-btn h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> {showCreate ? 'Close Form' : 'Create Account'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className={`${CARD_CLS} p-4`}>
          <div className="text-[11px] font-semibold text-zinc-500">Total Accounts</div>
          <div className="text-xl font-mono font-bold mt-1 tabular-nums">{accounts.length}</div>
          <div className="text-[10px] text-zinc-500 mt-0.5">
            {realAccounts.length} Real · {demoAccounts.length} Demo
          </div>
        </div>
        <div className={`${CARD_CLS} p-4`}>
          <div className="text-[11px] font-semibold text-zinc-500">Real Accounts Equity</div>
          <div className="text-xl font-mono font-bold mt-1 tabular-nums text-[#089981]">
            {formatUsdCents(totalRealCents)}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">{realAccounts.length} live accounts</div>
        </div>
        <div className={`${CARD_CLS} p-4`}>
          <div className="text-[11px] font-semibold text-zinc-500">Demo Accounts Equity</div>
          <div className="text-xl font-mono font-bold mt-1 tabular-nums text-[#947840] dark:text-[#D8BE86]">
            {formatUsdCents(totalDemoCents)}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">{demoAccounts.length} practice accounts</div>
        </div>
        <div className={`${CARD_CLS} p-4`}>
          <div className="text-[11px] font-semibold text-zinc-500">Frozen / Inactive</div>
          <div className="text-xl font-mono font-bold mt-1 tabular-nums text-[#E11D48]">
            {frozenAccounts.length}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">Suspended or archived</div>
        </div>
      </div>

      {/* Collapsible Create Account Panel */}
      {showCreate && (
        <form onSubmit={handleCreateAccount} className={`${CARD_CLS} p-5 space-y-4 border-[#947840]/40 dark:border-[#C8AC70]/40`}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
              Provision New Trading Account
            </h2>
            <button type="button" onClick={() => setShowCreate(false)} className="text-zinc-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-[10px] font-semibold text-zinc-500 mb-1">Owner Trader</label>
              <select
                value={createUserId}
                onChange={(e) => setCreateUserId(e.target.value)}
                className={`w-full ${INPUT_CLS} font-semibold`}
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.firstName} {u.lastName} ({u.email})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-zinc-500 mb-1">Mode</label>
              <select
                value={createMode}
                onChange={(e) => setCreateMode(e.target.value as AccountMode)}
                className={`w-full ${INPUT_CLS} font-semibold`}
              >
                <option value="REAL">REAL</option>
                <option value="DEMO">DEMO</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-zinc-500 mb-1">Account Tier</label>
              <select
                value={createType}
                onChange={(e) => setCreateType(e.target.value as AccountType)}
                className={`w-full ${INPUT_CLS} font-semibold`}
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
                value={createLev}
                onChange={(e) => setCreateLev(e.target.value)}
                className={`w-full ${INPUT_CLS} font-mono`}
              >
                {LEVERAGE_OPTIONS.map((l) => (
                  <option key={l} value={l}>
                    1:{l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-zinc-500 mb-1">Initial Balance ($)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={createBalanceUsd}
                onChange={(e) => setCreateBalanceUsd(e.target.value)}
                className={`w-full ${INPUT_CLS} font-mono`}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={createNickname}
              onChange={(e) => setCreateNickname(e.target.value)}
              placeholder="Optional nickname (e.g. Gold Scalper)…"
              className={`flex-1 min-w-[200px] max-w-sm ${INPUT_CLS}`}
            />
            <button
              type="submit"
              disabled={creating}
              className="goltree-gold-btn h-9 px-5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" /> {creating ? 'Creating…' : 'Create Account'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search account #, owner, email, nickname…"
            className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.08] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
          />
        </div>

        <div className="inline-flex flex-wrap rounded-xl p-1 bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.08] gap-0.5">
          {(['ALL', 'REAL', 'DEMO', 'ACTIVE', 'FROZEN'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setStatusFilter(f)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                statusFilter === f
                  ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {f === 'ALL' ? 'All' : f.charAt(0) + f.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        <select
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value)}
          className="h-9 px-3 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.08] text-xs font-semibold"
        >
          <option value="ALL">All Tiers</option>
          <option value="STANDARD">STANDARD</option>
          <option value="STANDARD_CENT">STANDARD_CENT</option>
          <option value="RAW_SPREAD">RAW_SPREAD</option>
          <option value="PRO">PRO</option>
          <option value="ZERO">ZERO</option>
        </select>
      </div>

      {/* Accounts Table */}
      <div className={`${CARD_CLS} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F3F1EC] dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-[#E2DDD2] dark:border-white/[0.08]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Account #</th>
                <th className="text-left px-4 py-2.5 font-semibold">Owner</th>
                <th className="text-left px-4 py-2.5 font-semibold">Mode / Tier</th>
                <th className="text-right px-4 py-2.5 font-semibold">Leverage</th>
                <th className="text-right px-4 py-2.5 font-semibold">Balance / Floating</th>
                <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                <th className="text-right px-4 py-2.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD2] dark:divide-white/[0.06]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-zinc-500">
                    No trading accounts match your filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => {
                  const posInfo = openCountByAccount.get(a.id);
                  const isEditing = editingId === a.id;
                  const isFrozen = a.status !== 'ACTIVE';
                  return (
                    <React.Fragment key={a.id}>
                      <tr className="hover:bg-[#F3F1EC]/70 dark:hover:bg-white/[0.03]">
                        <td className={`px-4 ${cellPy}`}>
                          <div className="font-mono font-bold text-[#947840] dark:text-[#D8BE86]">
                            #{a.number}
                          </div>
                          {a.nickname && (
                            <div className="text-[10px] text-zinc-500 truncate max-w-[140px]">
                              {a.nickname}
                            </div>
                          )}
                        </td>
                        <td className={`px-4 ${cellPy}`}>
                          <button
                            type="button"
                            onClick={() => onOpenUser360(a.user.id)}
                            className="text-left group"
                          >
                            <div className="font-semibold group-hover:text-[#947840] dark:hover:text-[#D8BE86]">
                              {a.user.firstName} {a.user.lastName}
                            </div>
                            <div className="text-[11px] text-zinc-500">{a.user.email}</div>
                          </button>
                        </td>
                        <td className={`px-4 ${cellPy}`}>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                a.mode === 'REAL'
                                  ? 'bg-[#089981]/15 text-[#089981]'
                                  : 'bg-[#947840]/18 dark:bg-[#C8AC70]/18 text-[#947840] dark:text-[#D8BE86]'
                              }`}
                            >
                              {a.mode}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-zinc-200/80 dark:bg-white/[0.07] font-mono text-[10px] font-bold">
                              {a.type}
                            </span>
                          </div>
                        </td>
                        <td className={`px-4 ${cellPy} text-right font-mono font-semibold`}>
                          1:{a.leverage}
                        </td>
                        <td className={`px-4 ${cellPy} text-right font-mono`}>
                          <div className="font-bold">{formatUsdCents(a.balanceCents)}</div>
                          {posInfo && posInfo.count > 0 && (
                            <div
                              className={`text-[10px] font-semibold ${
                                posInfo.floatingCents >= 0 ? 'text-[#089981]' : 'text-[#E11D48]'
                              }`}
                            >
                              {posInfo.count} open ({formatUsdCents(posInfo.floatingCents, { sign: true })})
                            </div>
                          )}
                        </td>
                        <td className={`px-4 ${cellPy}`}>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              !isFrozen
                                ? 'bg-[#089981]/15 text-[#089981]'
                                : 'bg-[#E11D48]/15 text-[#E11D48]'
                            }`}
                          >
                            {isFrozen ? 'FROZEN' : 'ACTIVE'}
                          </span>
                        </td>
                        <td className={`px-4 ${cellPy} text-right whitespace-nowrap`}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => (isEditing ? setEditingId(null) : startEdit(a))}
                              className="px-2 py-1 rounded-lg bg-zinc-200/70 dark:bg-white/[0.06] hover:bg-[#947840]/20 dark:hover:bg-[#C8AC70]/20 hover:text-[#947840] dark:hover:text-[#D8BE86] text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3 h-3" /> {isEditing ? 'Close' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === a.id}
                              onClick={() => void handleToggleFreeze(a)}
                              className={`px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors disabled:opacity-50 ${
                                isFrozen
                                  ? 'bg-[#089981]/15 text-[#089981] hover:bg-[#089981] hover:text-white'
                                  : 'bg-[#E11D48]/12 text-[#E11D48] hover:bg-[#E11D48] hover:text-white'
                              }`}
                            >
                              <Snowflake className="w-3 h-3" />
                              {isFrozen ? 'Unfreeze' : 'Freeze'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenAddTrade(a.id)}
                              title="Add Trade on this account"
                              className="px-2 py-1 rounded-lg bg-[#089981]/12 text-[#089981] hover:bg-[#089981] hover:text-white text-[11px] font-bold"
                            >
                              + Trade
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenUser360(a.user.id)}
                              className="px-2 py-1 rounded-lg bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] hover:bg-[#947840] dark:hover:bg-[#C8AC70] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] text-[11px] font-bold"
                            >
                              360
                            </button>
                            <button
                              type="button"
                              onClick={() => askDeleteAccount(a)}
                              title="Delete Account"
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-[#E11D48] hover:bg-[#E11D48]/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isEditing && (
                        <tr className="bg-[#F3F1EC]/90 dark:bg-[#0E0E12]/90">
                          <td colSpan={7} className="px-4 py-3">
                            <form
                              onSubmit={(e) => void handleSaveEdit(e, a)}
                              className="flex flex-wrap items-end gap-2.5"
                            >
                              <div>
                                <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                                  Set Balance ($)
                                </label>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={editBalanceUsd}
                                  onChange={(e) => setEditBalanceUsd(e.target.value)}
                                  className={`w-32 ${INPUT_CLS} font-mono`}
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-semibold text-[#947840] dark:text-[#D8BE86] mb-1">
                                  Or Credit/Debit (+/- $)
                                </label>
                                <input
                                  type="number"
                                  step="0.01"
                                  placeholder="+500 / -100"
                                  value={editDeltaUsd}
                                  onChange={(e) => setEditDeltaUsd(e.target.value)}
                                  className={`w-32 ${INPUT_CLS} font-mono`}
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                                  Leverage
                                </label>
                                <select
                                  value={editLev}
                                  onChange={(e) => setEditLev(e.target.value)}
                                  className={`${INPUT_CLS} font-mono`}
                                >
                                  {LEVERAGE_OPTIONS.map((l) => (
                                    <option key={l} value={l}>
                                      1:{l}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                                  Tier
                                </label>
                                <select
                                  value={editType}
                                  onChange={(e) => setEditType(e.target.value as AccountType)}
                                  className={`${INPUT_CLS} font-semibold`}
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
                                  value={editMode}
                                  onChange={(e) => setEditMode(e.target.value as AccountMode)}
                                  className={`${INPUT_CLS} font-semibold`}
                                >
                                  <option value="REAL">REAL</option>
                                  <option value="DEMO">DEMO</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                                  Status
                                </label>
                                <select
                                  value={editStatus}
                                  onChange={(e) =>
                                    setEditStatus(e.target.value as 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED')
                                  }
                                  className={`${INPUT_CLS} font-semibold`}
                                >
                                  <option value="ACTIVE">ACTIVE</option>
                                  <option value="SUSPENDED">SUSPENDED (Frozen)</option>
                                  <option value="ARCHIVED">ARCHIVED</option>
                                </select>
                              </div>
                              <button
                                type="submit"
                                disabled={busyId === a.id}
                                className="goltree-gold-btn h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" /> Save Changes
                              </button>
                            </form>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <DangerReasonModal config={dangerModal} onClose={() => setDangerModal(null)} />
    </div>
  );
}

/* ============================================================================
 * 5. EXPORTS CENTER WORKSPACE ('exports') — CSV + JSON 1-CLICK EXPORTS
 * ============================================================================ */
interface NewsletterSub {
  email: string;
  source: string;
  subscribedAt: string;
}

export function ExportsCenterWorkspace({
  data,
  onFlash,
}: {
  data: AdminOverviewData;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [subscribers, setSubscribers] = useState<NewsletterSub[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);

  useEffect(() => {
    setLoadingSubs(true);
    apiFetch<{ subscribers?: NewsletterSub[] }>('/api/newsletter')
      .then((res) => {
        setSubscribers(Array.isArray(res.subscribers) ? res.subscribers : []);
      })
      .catch(() => {})
      .finally(() => setLoadingSubs(false));
  }, []);

  const today = isoDayUtc(new Date());

  const datasets = [
    {
      id: 'users',
      title: 'Users Directory',
      desc: 'All registered traders, verification status, roles, funding wallet balances, and referral codes.',
      count: data.users.length,
      icon: Users,
      onCsv: () =>
        exportCsv(
          `goltree-users-${today}.csv`,
          ['ID', 'First Name', 'Last Name', 'Email', 'Phone', 'Country', 'Role', 'Status', 'KYC', 'Wallet USD', 'Accounts', 'Joined'],
          data.users.map((u) => [
            u.id,
            u.firstName,
            u.lastName,
            u.email,
            u.phone || '',
            u.country || '',
            u.role,
            u.status,
            u.kycStatus,
            (u.walletBalanceCents / 100).toFixed(2),
            u.accountsCount,
            u.createdAt,
          ])
        ),
      onJson: () => exportJson(`goltree-users-${today}.json`, data.users),
    },
    {
      id: 'accounts',
      title: 'Trading Accounts',
      desc: 'Complete registry of Real and Demo trading accounts with tier, leverage, balance, and owner.',
      count: data.accounts.length,
      icon: Layers,
      onCsv: () =>
        exportCsv(
          `goltree-accounts-${today}.csv`,
          ['Account #', 'Mode', 'Tier', 'Leverage', 'Balance USD', 'Status', 'Owner Email', 'Owner Name'],
          data.accounts.map((a) => [
            a.number,
            a.mode,
            a.type,
            `1:${a.leverage}`,
            (a.balanceCents / 100).toFixed(2),
            a.status,
            a.user.email,
            `${a.user.firstName} ${a.user.lastName}`,
          ])
        ),
      onJson: () => exportJson(`goltree-accounts-${today}.json`, data.accounts),
    },
    {
      id: 'transactions',
      title: 'Deposits & Withdrawals',
      desc: 'Full treasury ledger including pending, completed, and rejected deposits, withdrawals, and adjustments.',
      count: data.recentTx.length,
      icon: Wallet,
      onCsv: () =>
        exportCsv(
          `goltree-transactions-${today}.csv`,
          ['Reference', 'Type', 'Status', 'Method', 'Amount USD', 'Fee USD', 'Trader Email', 'Admin Note', 'Created At'],
          data.recentTx.map((t) => [
            t.reference,
            t.type,
            t.status,
            t.method,
            (t.amountCents / 100).toFixed(2),
            (t.feeCents / 100).toFixed(2),
            t.user.email,
            t.adminNote || '',
            t.createdAt,
          ])
        ),
      onJson: () => exportJson(`goltree-transactions-${today}.json`, data.recentTx),
    },
    {
      id: 'open-positions',
      title: 'Open Positions',
      desc: 'Live mark-to-market positions with open price, live price, SL/TP, locked margin, and floating PnL.',
      count: data.openPositions.length,
      icon: Activity,
      onCsv: () =>
        exportCsv(
          `goltree-open-positions-${today}.csv`,
          ['Ticket', 'Symbol', 'Side', 'Volume', 'Open Price', 'Mark Price', 'SL', 'TP', 'Floating PnL USD', 'Margin USD', 'Account #', 'Mode', 'Trader Email', 'Opened At'],
          data.openPositions.map((p) => [
            p.ticket,
            p.symbol,
            p.side,
            p.volume,
            p.openPrice,
            p.currentPrice ?? '',
            p.stopLoss ?? '',
            p.takeProfit ?? '',
            (p.profitCents / 100).toFixed(2),
            (p.marginCents / 100).toFixed(2),
            p.accountNumber,
            p.accountMode,
            p.userEmail,
            p.openedAt,
          ])
        ),
      onJson: () => exportJson(`goltree-open-positions-${today}.json`, data.openPositions),
    },
    {
      id: 'closed-trades',
      title: 'Closed Trades',
      desc: 'Settled trade history with entry/exit prices, realized PnL, close reasons, and timestamps.',
      count: (data.closedPositions ?? []).length,
      icon: TrendingUp,
      onCsv: () =>
        exportCsv(
          `goltree-closed-trades-${today}.csv`,
          ['Ticket', 'Symbol', 'Side', 'Volume', 'Open Price', 'Close Price', 'Realized PnL USD', 'Reason', 'Account #', 'Mode', 'Trader Email', 'Closed At'],
          (data.closedPositions ?? []).map((p) => [
            p.ticket,
            p.symbol,
            p.side,
            p.volume,
            p.openPrice,
            p.closePrice ?? '',
            (p.profitCents / 100).toFixed(2),
            p.closeReason || 'MANUAL',
            p.accountNumber,
            p.accountMode,
            p.userEmail,
            p.closedAt || '',
          ])
        ),
      onJson: () => exportJson(`goltree-closed-trades-${today}.json`, data.closedPositions ?? []),
    },
    {
      id: 'tickets',
      title: 'Support Tickets',
      desc: 'Client support cases, priorities, resolution statuses, and message counts.',
      count: data.tickets.length,
      icon: Mail,
      onCsv: () =>
        exportCsv(
          `goltree-support-tickets-${today}.csv`,
          ['Ticket #', 'Subject', 'Category', 'Priority', 'Status', 'Trader Email', 'Messages', 'Created At'],
          data.tickets.map((t) => [
            t.number,
            t.subject,
            t.category,
            t.priority,
            t.status,
            t.user.email,
            t.messages.length,
            t.createdAt,
          ])
        ),
      onJson: () => exportJson(`goltree-support-tickets-${today}.json`, data.tickets),
    },
    {
      id: 'audit-logs',
      title: 'Audit Logs',
      desc: 'Immutable administrative & security trail capturing every control action, actor, and IP.',
      count: data.auditLogs.length,
      icon: History,
      onCsv: () =>
        exportCsv(
          `goltree-audit-logs-${today}.csv`,
          ['Timestamp', 'Action', 'Actor Email', 'IP', 'Details'],
          data.auditLogs.map((l) => [
            l.createdAt,
            l.action,
            l.user?.email || 'SYSTEM',
            l.ip || '',
            l.details,
          ])
        ),
      onJson: () => exportJson(`goltree-audit-logs-${today}.json`, data.auditLogs),
    },
    {
      id: 'newsletter',
      title: 'Newsletter Subscribers',
      desc: loadingSubs
        ? 'Syncing subscriber registry from /api/newsletter…'
        : 'Email marketing list captured from public landing and footer subscription forms.',
      count: subscribers.length,
      icon: Send,
      onCsv: () =>
        exportCsv(
          `goltree-newsletter-subscribers-${today}.csv`,
          ['Email', 'Source', 'Subscribed At'],
          subscribers.map((s) => [s.email, s.source || 'FOOTER', s.subscribedAt || ''])
        ),
      onJson: () => exportJson(`goltree-newsletter-subscribers-${today}.json`, subscribers),
    },
  ];

  const handleFullArchive = () => {
    exportJson(`goltree-full-compliance-snapshot-${today}.json`, {
      exportedAt: new Date().toISOString(),
      stats: data.stats,
      users: data.users,
      accounts: data.accounts,
      transactions: data.recentTx,
      openPositions: data.openPositions,
      closedPositions: data.closedPositions ?? [],
      tickets: data.tickets,
      auditLogs: data.auditLogs,
      newsletterSubscribers: subscribers,
    });
    onFlash('Downloaded full compliance JSON archive.', 'ok');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Exports Center</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Instant client-side CSV &amp; JSON downloads generated directly from live brokerage records for accounting, regulatory audits, and backups.
          </p>
        </div>
        <button
          type="button"
          onClick={handleFullArchive}
          className="goltree-gold-btn h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Database className="w-3.5 h-3.5" /> Download Full Snapshot (JSON)
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {datasets.map((ds) => {
          const Icon = ds.icon;
          return (
            <div
              key={ds.id}
              className={`${CARD_CLS} p-5 flex flex-col justify-between gap-4 hover:border-[#947840]/50 dark:hover:border-[#C8AC70]/50 transition-colors`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="h-9 w-9 rounded-xl bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-white/[0.08] font-mono text-[11px] font-bold tabular-nums">
                    {ds.count.toLocaleString()} rows
                  </span>
                </div>
                <div>
                  <h2 className="text-sm font-bold">{ds.title}</h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                    {ds.desc}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E2DDD2] dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => {
                    ds.onCsv();
                    onFlash(`Exported ${ds.title} (${ds.count} rows) as CSV.`, 'ok');
                  }}
                  className="h-8 rounded-xl bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] hover:bg-[#806633] dark:hover:bg-[#D8BE86] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    ds.onJson();
                    onFlash(`Exported ${ds.title} (${ds.count} rows) as JSON.`, 'ok');
                  }}
                  className="h-8 rounded-xl bg-[#F3F1EC] dark:bg-[#0E0E12] border border-[#E2DDD2] dark:border-white/[0.1] hover:border-[#947840] dark:hover:border-[#C8AC70] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <FileJson className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" /> JSON
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. STAFF & ROLES WORKSPACE ('staff')
 * ============================================================================ */
export function StaffAndRolesWorkspace({
  users,
  activeSessions,
  apiKeys,
  security,
  currentAdmin,
  compact,
  onRefresh,
  onFlash,
  onOpenUser360,
}: {
  users: AdminUser[];
  activeSessions: AdminSession[];
  apiKeys: AdminApiKey[];
  security?: AdminSecurityStatus;
  currentAdmin: AdminStaffMe | null;
  compact: boolean;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
  onOpenUser360: (userId: string) => void;
}) {
  const [promoteUserId, setPromoteUserId] = useState('');
  const [busy, setBusy] = useState(false);
  const [dangerModal, setDangerModal] = useState<DangerModalConfig | null>(null);

  const cellPy = compact ? 'py-2' : 'py-3';

  const staffUsers = useMemo(
    () => users.filter((u) => u.role === 'ADMIN'),
    [users]
  );
  const regularUsers = useMemo(
    () => users.filter((u) => u.role !== 'ADMIN'),
    [users]
  );

  const staffIds = useMemo(() => new Set(staffUsers.map((u) => u.id)), [staffUsers]);
  const staffSessions = useMemo(
    () => activeSessions.filter((s) => staffIds.has(s.userId) && !s.revokedAt),
    [activeSessions, staffIds]
  );
  const activeApiKeys = useMemo(
    () => apiKeys.filter((k) => !k.revokedAt),
    [apiKeys]
  );

  const askChangeRole = (target: AdminUser, nextRole: 'ADMIN' | 'USER') => {
    setDangerModal({
      title:
        nextRole === 'ADMIN'
          ? `Grant Staff Admin Role to ${target.email}?`
          : `Revoke Staff Admin Role from ${target.email}?`,
      description:
        nextRole === 'ADMIN'
          ? `Promotes ${target.firstName} ${target.lastName} to ADMIN with full Goltree Admin Console privileges.`
          : `Demotes ${target.firstName} ${target.lastName} to standard USER and removes Admin Console access.`,
      confirmLabel: nextRole === 'ADMIN' ? 'Grant Admin Role' : 'Revoke Staff Role',
      tone: nextRole === 'ADMIN' ? 'gold' : 'danger',
      defaultReason:
        nextRole === 'ADMIN' ? 'Authorized staff onboarding' : 'Staff offboarding / privilege revocation',
      onConfirm: async () => {
        setBusy(true);
        try {
          await apiFetch('/api/admin/users', {
            method: 'PATCH',
            body: JSON.stringify({ userId: target.id, role: nextRole }),
          });
          onFlash(
            nextRole === 'ADMIN'
              ? `Granted ADMIN role to ${target.email}.`
              : `Revoked ADMIN role from ${target.email}.`,
            'ok'
          );
          if (nextRole === 'ADMIN') setPromoteUserId('');
          await onRefresh();
        } catch (err) {
          onFlash(err instanceof Error ? err.message : 'Role update failed.', 'err');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const askRevokeSession = (s: AdminSession) => {
    setDangerModal({
      title: 'Revoke Active Staff Session?',
      description: `Immediately terminates session for ${s.user?.email || s.userEmail || s.userId} (IP: ${s.ip || 'unknown'}).`,
      confirmLabel: 'Revoke Session',
      tone: 'danger',
      defaultReason: 'Staff session rotation / security audit',
      onConfirm: async ({ reason }) => {
        try {
          await apiFetch('/api/admin/full-control', {
            method: 'POST',
            body: JSON.stringify({ action: 'REVOKE_SESSION', sessionId: s.id, reason }),
          });
          onFlash('Session revoked.', 'ok');
          await onRefresh();
        } catch (err) {
          onFlash(err instanceof Error ? err.message : 'Failed to revoke session.', 'err');
        }
      },
    });
  };

  const askRevokeApiKey = (k: AdminApiKey) => {
    setDangerModal({
      title: `Revoke API Key "${k.name}"?`,
      description: `Invalidates key ${k.prefix}•••• belonging to ${k.user?.email || k.userEmail || k.userId}.`,
      confirmLabel: 'Revoke Key',
      tone: 'danger',
      defaultReason: 'Staff security key rotation',
      onConfirm: async ({ reason }) => {
        try {
          await apiFetch('/api/admin/full-control', {
            method: 'POST',
            body: JSON.stringify({ action: 'REVOKE_API_KEY', apiKeyId: k.id, reason }),
          });
          onFlash(`Revoked API key ${k.prefix}…`, 'ok');
          await onRefresh();
        } catch (err) {
          onFlash(err instanceof Error ? err.message : 'Failed to revoke key.', 'err');
        }
      },
    });
  };

  const permissionMatrix = [
    { area: 'Overview & Reports', superAdmin: 'Full', ops: 'Read', trader: 'None' },
    { area: 'Users, KYC & Impersonation', superAdmin: 'Full', ops: 'Manage', trader: 'Self Only' },
    { area: 'Trading Accounts & Dealing Desk', superAdmin: 'Full', ops: 'Manage', trader: 'Own Accounts' },
    { area: 'Treasury Approvals & Rails', superAdmin: 'Full', ops: 'Approve', trader: 'Request Only' },
    { area: 'Comms, Popups, CMS & A11y', superAdmin: 'Full', ops: 'Manage', trader: 'None' },
    { area: 'Data Exports & Audit Logs', superAdmin: 'Full', ops: 'Read', trader: 'None' },
    { area: 'Staff Roles & System Kill-Switches', superAdmin: 'Full', ops: 'None', trader: 'None' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Staff &amp; Roles</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Manage Goltree administrators, isolated <code className="font-mono">gt_admin_session</code> security, Cloudflare Zero Trust Access, active sessions, and API tokens.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={promoteUserId}
            onChange={(e) => setPromoteUserId(e.target.value)}
            className={`${INPUT_CLS} min-w-[220px] font-semibold`}
          >
            <option value="">— Promote user to Staff Admin —</option>
            {regularUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.firstName} {u.lastName} ({u.email})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!promoteUserId || busy}
            onClick={() => {
              const target = regularUsers.find((u) => u.id === promoteUserId);
              if (target) askChangeRole(target, 'ADMIN');
            }}
            className="goltree-gold-btn h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <Shield className="w-3.5 h-3.5" /> Grant Staff Role
          </button>
        </div>
      </div>

      {/* Security & Policy Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className={`${CARD_CLS} p-4 space-y-1.5 border-[#947840]/30 dark:border-[#C8AC70]/30`}>
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="font-semibold">Admin Session Isolation</span>
            <Lock className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
          </div>
          <div className="text-sm font-mono font-bold text-[#089981]">gt_admin_session</div>
          <div className="text-[11px] text-zinc-500">
            Host-only HttpOnly JWT · Single active session enforced
          </div>
        </div>

        <div className={`${CARD_CLS} p-4 space-y-1.5`}>
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="font-semibold">Cloudflare Zero Trust</span>
            <Cloud className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
          </div>
          <div
            className={`text-sm font-bold ${
              security?.cfAccessConfigured ? 'text-[#089981]' : 'text-[#947840] dark:text-[#D8BE86]'
            }`}
          >
            {security?.cfAccessConfigured ? 'RS256 Enforced' : 'Isolated Session Mode'}
          </div>
          <div className="text-[11px] font-mono text-zinc-500 truncate">
            {security?.cfAccessTeamDomain || 'Ready for CF Access binding'}
          </div>
        </div>

        <div className={`${CARD_CLS} p-4 space-y-1.5`}>
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="font-semibold">Active Staff Accounts</span>
            <ShieldCheck className="w-4 h-4 text-[#089981]" />
          </div>
          <div className="text-xl font-mono font-bold tabular-nums">{staffUsers.length}</div>
          <div className="text-[11px] text-zinc-500">
            {staffSessions.length} active staff session(s)
          </div>
        </div>

        <div className={`${CARD_CLS} p-4 space-y-1.5`}>
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="font-semibold">Programmatic API Keys</span>
            <Key className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
          </div>
          <div className="text-xl font-mono font-bold tabular-nums">{activeApiKeys.length}</div>
          <div className="text-[11px] text-zinc-500">
            {apiKeys.length - activeApiKeys.length} revoked key(s)
          </div>
        </div>
      </div>

      {/* Staff Accounts Table */}
      <div className={`${CARD_CLS} overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-[#E2DDD2] dark:border-white/[0.08] flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
            Administrator Directory ({staffUsers.length})
          </h2>
          {security?.adminAllowEmails && security.adminAllowEmails.length > 0 && (
            <span className="text-[11px] font-mono text-zinc-500">
              Allowlist: {security.adminAllowEmails.join(', ')}
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F3F1EC] dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-[#E2DDD2] dark:border-white/[0.08]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Staff Member</th>
                <th className="text-left px-4 py-2.5 font-semibold">Role / Status</th>
                <th className="text-left px-4 py-2.5 font-semibold">2FA / Sessions</th>
                <th className="text-left px-4 py-2.5 font-semibold">Joined</th>
                <th className="text-right px-4 py-2.5 font-semibold">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD2] dark:divide-white/[0.06]">
              {staffUsers.map((u) => {
                const isSelf = currentAdmin?.id === u.id;
                return (
                  <tr key={u.id} className="hover:bg-[#F3F1EC]/70 dark:hover:bg-white/[0.03]">
                    <td className={`px-4 ${cellPy}`}>
                      <div className="flex items-center gap-2.5">
                        <span className="h-8 w-8 rounded-full bg-gradient-to-br from-[#947840] dark:from-[#C8AC70] to-[#806633] dark:to-[#D8BE86] text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                          {u.firstName[0]}
                          {u.lastName[0]}
                        </span>
                        <div>
                          <div className="font-bold flex items-center gap-1.5">
                            <span>
                              {u.firstName} {u.lastName}
                            </span>
                            {isSelf && (
                              <span className="px-1.5 py-0.5 rounded bg-[#089981]/15 text-[#089981] text-[9px] font-bold uppercase">
                                You
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-500">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className={`px-4 ${cellPy}`}>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-[#947840]/20 dark:bg-[#C8AC70]/20 text-[#947840] dark:text-[#D8BE86] text-[10px] font-bold">
                          SUPER ADMIN
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            u.status === 'ACTIVE'
                              ? 'bg-[#089981]/15 text-[#089981]'
                              : 'bg-[#E11D48]/15 text-[#E11D48]'
                          }`}
                        >
                          {u.status}
                        </span>
                      </div>
                    </td>
                    <td className={`px-4 ${cellPy} font-mono text-[11px]`}>
                      <span className={u.totpEnabled ? 'text-[#089981] font-bold' : 'text-zinc-500'}>
                        {u.totpEnabled ? 'TOTP ON' : 'TOTP OFF'}
                      </span>{' '}
                      · {u.activeSessionsCount} active
                    </td>
                    <td className={`px-4 ${cellPy} text-zinc-500 whitespace-nowrap`}>
                      {formatDateTime(u.createdAt)}
                    </td>
                    <td className={`px-4 ${cellPy} text-right whitespace-nowrap`}>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenUser360(u.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] hover:bg-[#947840] dark:hover:bg-[#C8AC70] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] text-[11px] font-bold"
                        >
                          User 360
                        </button>
                        <button
                          type="button"
                          disabled={isSelf || busy}
                          onClick={() => askChangeRole(u, 'USER')}
                          title={isSelf ? 'Cannot revoke your own admin role' : 'Revoke Admin Role'}
                          className="px-2.5 py-1 rounded-lg bg-[#E11D48]/12 text-[#E11D48] hover:bg-[#E11D48] hover:text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-35 disabled:pointer-events-none"
                        >
                          <ShieldOff className="w-3 h-3" /> Revoke
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Active Sessions + API Keys + Permission Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className={`${CARD_CLS} xl:col-span-6 overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E2DDD2] dark:border-white/[0.08] flex items-center justify-between">
            <h2 className="text-sm font-bold">Active Staff Sessions ({staffSessions.length})</h2>
            <span className="text-[11px] text-zinc-500">Single-session policy</span>
          </div>
          <div className="divide-y divide-[#E2DDD2] dark:divide-white/[0.06] max-h-72 overflow-y-auto">
            {staffSessions.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">
                No active staff sessions logged.
              </div>
            ) : (
              staffSessions.map((s) => (
                <div key={s.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold truncate">
                      {s.user?.email || s.userEmail || s.userId}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500 truncate">
                      IP {s.ip || 'unknown'} · Seen {relativeAgo(s.lastSeenAt)} · {s.userAgent?.slice(0, 46) || 'Browser'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => askRevokeSession(s)}
                    className="px-2.5 py-1 rounded-lg bg-[#E11D48]/12 text-[#E11D48] hover:bg-[#E11D48] hover:text-white text-[11px] font-bold shrink-0"
                  >
                    Revoke
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className={`${CARD_CLS} xl:col-span-6 overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#E2DDD2] dark:border-white/[0.08] flex items-center justify-between">
            <h2 className="text-sm font-bold">Active API Keys &amp; Tokens ({activeApiKeys.length})</h2>
            <span className="text-[11px] text-zinc-500">Instant revocation</span>
          </div>
          <div className="divide-y divide-[#E2DDD2] dark:divide-white/[0.06] max-h-72 overflow-y-auto">
            {activeApiKeys.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">
                No active API keys provisioned.
              </div>
            ) : (
              activeApiKeys.map((k) => (
                <div key={k.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold truncate">
                      {k.name}{' '}
                      <span className="font-mono text-[#947840] dark:text-[#D8BE86] font-normal">{k.prefix}••••</span>
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">
                      {k.user?.email || k.userEmail} · {k.permissions} · {k.ipWhitelist || 'Any IP'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => askRevokeApiKey(k)}
                    className="px-2.5 py-1 rounded-lg bg-[#E11D48]/12 text-[#E11D48] hover:bg-[#E11D48] hover:text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <XCircle className="w-3 h-3" /> Revoke
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Role Permission Matrix */}
      <div className={`${CARD_CLS} overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-[#E2DDD2] dark:border-white/[0.08]">
          <h2 className="text-sm font-bold">Role Permission Matrix</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F3F1EC] dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-[#E2DDD2] dark:border-white/[0.08]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Console Domain</th>
                <th className="text-center px-4 py-2.5 font-semibold">Super Admin</th>
                <th className="text-center px-4 py-2.5 font-semibold">Operations Staff</th>
                <th className="text-center px-4 py-2.5 font-semibold">Standard Trader</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD2] dark:divide-white/[0.06]">
              {permissionMatrix.map((row) => (
                <tr key={row.area}>
                  <td className={`px-4 ${cellPy} font-semibold`}>{row.area}</td>
                  <td className={`px-4 ${cellPy} text-center`}>
                    <span className="px-2 py-0.5 rounded-full bg-[#089981]/15 text-[#089981] text-[10px] font-bold">
                      {row.superAdmin}
                    </span>
                  </td>
                  <td className={`px-4 ${cellPy} text-center`}>
                    <span className="px-2 py-0.5 rounded-full bg-[#947840]/18 dark:bg-[#C8AC70]/18 text-[#947840] dark:text-[#D8BE86] text-[10px] font-bold">
                      {row.ops}
                    </span>
                  </td>
                  <td className={`px-4 ${cellPy} text-center`}>
                    <span className="px-2 py-0.5 rounded-full bg-zinc-200 dark:bg-white/[0.07] text-zinc-500 text-[10px] font-bold">
                      {row.trader}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <DangerReasonModal config={dangerModal} onClose={() => setDangerModal(null)} />
    </div>
  );
}

/* ============================================================================
 * 7. DEDICATED NEWSLETTER SUBSCRIBERS WORKSPACE ('newsletter')
 * ============================================================================ */
export function NewsletterSubscribersWorkspace({
  compact,
  onFlash,
}: {
  compact: boolean;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [subscribers, setSubscribers] = useState<NewsletterSub[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);

  const cellPy = compact ? 'py-2' : 'py-3';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ subscribers?: NewsletterSub[] }>('/api/newsletter');
      setSubscribers(Array.isArray(res.subscribers) ? res.subscribers : []);
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to load subscribers.', 'err');
    } finally {
      setLoading(false);
    }
  }, [onFlash]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return subscribers;
    return subscribers.filter(
      (s) =>
        s.email.toLowerCase().includes(q) ||
        (s.source || '').toLowerCase().includes(q)
    );
  }, [subscribers, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Newsletter Subscribers</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Live audience list captured across Goltree public landing and footer subscription forms.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="h-9 px-3 rounded-xl border border-[#E2DDD2] dark:border-white/[0.1] bg-[#FCFBFA] dark:bg-[#131317] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#947840] dark:text-[#D8BE86]' : ''}`} /> Refresh
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(filtered.map((s) => s.email).join(', '));
                setCopied(true);
                onFlash(`Copied ${filtered.length} email(s).`, 'ok');
                setTimeout(() => setCopied(false), 2000);
              } catch {
                onFlash('Clipboard permission denied.', 'err');
              }
            }}
            className="h-9 px-3.5 rounded-xl border border-[#947840]/40 dark:border-[#C8AC70]/40 bg-[#947840]/12 dark:bg-[#C8AC70]/12 text-[#947840] dark:text-[#D8BE86] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#089981]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy Emails'}
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => {
              exportCsv(
                `goltree-newsletter-${isoDayUtc(new Date())}.csv`,
                ['Email', 'Source', 'Subscribed At'],
                filtered.map((s) => [s.email, s.source || 'FOOTER', s.subscribedAt || ''])
              );
              onFlash(`Exported ${filtered.length} subscriber(s).`, 'ok');
            }}
            className="goltree-gold-btn h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search subscriber email or source…"
          className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.08] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
        />
      </div>

      <div className={`${CARD_CLS} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F3F1EC] dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-[#E2DDD2] dark:border-white/[0.08]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Email Address</th>
                <th className="text-left px-4 py-2.5 font-semibold">Capture Source</th>
                <th className="text-left px-4 py-2.5 font-semibold">Subscribed At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD2] dark:divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td colSpan={3} className="py-10 text-center text-zinc-500">
                    Loading newsletter registry…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-10 text-center text-zinc-500">
                    No newsletter subscribers found.
                  </td>
                </tr>
              ) : (
                filtered.map((s, idx) => (
                  <tr key={`${s.email}-${idx}`} className="hover:bg-[#F3F1EC]/70 dark:hover:bg-white/[0.03]">
                    <td className={`px-4 ${cellPy} font-mono font-semibold`}>{s.email}</td>
                    <td className={`px-4 ${cellPy}`}>
                      <span className="px-2 py-0.5 rounded-full bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] font-mono text-[10px] font-bold uppercase">
                        {s.source || 'FOOTER'}
                      </span>
                    </td>
                    <td className={`px-4 ${cellPy} font-mono text-zinc-500`}>
                      {s.subscribedAt ? formatDateTime(s.subscribedAt) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 8. DEDICATED EMAIL TEMPLATES WORKSPACE ('email-templates')
 * ============================================================================ */
const EMAIL_TEMPLATES = [
  {
    id: 'welcome',
    name: 'Welcome & Account Activation',
    trigger: 'On Registration',
    subject: 'Welcome to Goltree — Verify Your Institutional Trading Profile',
    previewTitle: 'Welcome to Goltree',
    previewBody:
      'Your Goltree multi-asset profile is active. Complete KYC verification to unlock instant withdrawals, P2P transfers, and raw 0.0-pip institutional spreads.',
    cta: 'Open Personal Area',
  },
  {
    id: 'deposit-approved',
    name: 'Deposit Approved Receipt',
    trigger: 'Treasury Approval',
    subject: 'Goltree Funding Confirmed — Funds Credited to Your Wallet',
    previewTitle: 'Deposit Credited',
    previewBody:
      'Your deposit has been verified and credited to your Goltree Funding Wallet. Transfer capital into any Real trading account instantaneously with zero internal fees.',
    cta: 'View Funding Wallet',
  },
  {
    id: 'withdrawal-processed',
    name: 'Withdrawal Dispatched',
    trigger: 'Treasury Payout',
    subject: 'Goltree Withdrawal Processed — Payout Reference Attached',
    previewTitle: 'Withdrawal Completed',
    previewBody:
      'Your withdrawal request has been approved and settled via your selected payout rail. Keep the attached reference ID for your financial records.',
    cta: 'View Transaction Ledger',
  },
  {
    id: 'kyc-status',
    name: 'KYC Verification Decision',
    trigger: 'Compliance Review',
    subject: 'Goltree Compliance Update — Identity Verification Status',
    previewTitle: 'Identity Verification Approved',
    previewBody:
      'Your identity and proof-of-address documents have passed compliance verification. Full withdrawal limits and institutional account tiers are now enabled.',
    cta: 'Go to Dashboard',
  },
  {
    id: 'risk-close',
    name: 'Risk Desk Position Notice',
    trigger: 'Force-Close / Stop-Out',
    subject: 'Goltree Risk Desk Notice — Position Settled',
    previewTitle: 'Position Closed by Risk Desk',
    previewBody:
      'A position on your trading account has been closed at live market liquidity in accordance with margin and risk desk controls. Review your order history for full execution pricing.',
    cta: 'Review Order History',
  },
  {
    id: 'support-reply',
    name: 'Support Staff Reply',
    trigger: 'Ticket Response',
    subject: 'Goltree Support — New Staff Reply on Your Ticket',
    previewTitle: 'New Support Desk Response',
    previewBody:
      'A Goltree Operations specialist has replied to your open support ticket. Sign in to your Personal Area to continue the conversation.',
    cta: 'Open Support Ticket',
  },
];

export function EmailTemplatesWorkspace({
  resendConfigured,
  adminEmail,
  onFlash,
}: {
  resendConfigured: boolean;
  adminEmail?: string;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [selectedId, setSelectedId] = useState(EMAIL_TEMPLATES[0].id);
  const [testTo, setTestTo] = useState(adminEmail || '');
  const [sending, setSending] = useState(false);

  const selected = EMAIL_TEMPLATES.find((t) => t.id === selectedId) ?? EMAIL_TEMPLATES[0];

  const handleTestSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testTo.trim()) return;
    setSending(true);
    try {
      const res = await apiFetch<{ sentTo: string }>('/api/admin/comms', {
        method: 'POST',
        body: JSON.stringify({ action: 'TEST_EMAIL', email: testTo.trim() }),
      });
      onFlash(`Diagnostic branded email sent to ${res.sentTo} via Resend.`, 'ok');
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Test email failed.', 'err');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Email Templates &amp; Delivery</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Inspect branded Goltree obsidian-gold HTML transactional templates and test live Resend delivery.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${
            resendConfigured
              ? 'bg-[#089981]/15 text-[#089981]'
              : 'bg-amber-500/15 text-amber-500'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          Resend Engine: {resendConfigured ? 'Connected' : 'Env Pending'}
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className={`${CARD_CLS} xl:col-span-5 overflow-hidden`}>
          <div className="px-4 py-3 border-b border-[#E2DDD2] dark:border-white/[0.08] text-xs font-bold">
            Transactional Templates ({EMAIL_TEMPLATES.length})
          </div>
          <div className="divide-y divide-[#E2DDD2] dark:divide-white/[0.06]">
            {EMAIL_TEMPLATES.map((tpl) => {
              const active = tpl.id === selected.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedId(tpl.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors ${
                    active
                      ? 'bg-[#947840]/14 dark:bg-[#C8AC70]/14 border-l-2 border-[#947840] dark:border-[#C8AC70]'
                      : 'hover:bg-[#F3F1EC]/70 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{tpl.name}</span>
                    <span className="px-2 py-0.5 rounded bg-zinc-200 dark:bg-white/[0.07] text-[10px] font-mono text-zinc-500">
                      {tpl.trigger}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate mt-1">{tpl.subject}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-7 space-y-4">
          <div className={`${CARD_CLS} p-5 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold">{selected.name}</div>
                <div className="text-[11px] font-mono text-zinc-500">
                  Subject: {selected.subject}
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] text-[10px] font-bold">
                Obsidian-Gold HTML
              </span>
            </div>

            <div className="rounded-2xl bg-[#0E0E12] p-6 border border-white/[0.08]">
              <div className="max-w-lg mx-auto rounded-2xl bg-[#131317] border border-[#2A251A] overflow-hidden">
                <div className="px-6 py-4 border-b border-[#24211A] bg-[#0E0E12] flex items-center justify-between">
                  <span className="text-base font-bold text-white">
                    Gol<span className="text-[#947840] dark:text-[#D8BE86]">tree</span>
                  </span>
                  <span className="text-[10px] uppercase tracking-widest text-[#806633] dark:text-[#D8BE86] font-semibold">
                    Operations Desk
                  </span>
                </div>
                <div className="p-6 space-y-3 text-[#F4F4F5]">
                  <h3 className="text-base font-bold">{selected.previewTitle}</h3>
                  <p className="text-xs text-zinc-300 leading-relaxed">{selected.previewBody}</p>
                  <div className="pt-2">
                    <span className="inline-block px-4 py-2 rounded-lg bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold">
                      {selected.cta}
                    </span>
                  </div>
                </div>
                <div className="px-6 py-3 border-t border-[#24211A] text-[10px] text-zinc-500">
                  Goltree Brokerage Operations · goltree.com
                </div>
              </div>
            </div>
          </div>

          <form onSubmit={handleTestSend} className={`${CARD_CLS} p-4 flex flex-wrap items-center gap-2.5`}>
            <input
              type="email"
              required
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
              placeholder="Send diagnostic test email to…"
              className={`flex-1 min-w-[200px] ${INPUT_CLS} font-mono`}
            />
            <button
              type="submit"
              disabled={sending}
              className="goltree-gold-btn h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" /> {sending ? 'Sending…' : 'Send Test Email'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 9. DEDICATED MOBILE APPS FLEET WORKSPACE ('mobile')
 * ============================================================================ */
interface MobileDeviceItem {
  deviceId?: string;
  platform?: string;
  appVersion?: string;
  deviceModel?: string;
  osVersion?: string;
  userEmail?: string | null;
  hasPushToken: boolean;
  updatedAt?: string;
}

export function MobileFleetWorkspace({
  compact,
  onFlash,
}: {
  compact: boolean;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [fleet, setFleet] = useState<{
    total: number;
    androidCount: number;
    iosCount: number;
    pushReadyCount: number;
    devices: MobileDeviceItem[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [platform, setPlatform] = useState<'ALL' | 'android' | 'ios'>('ALL');

  const cellPy = compact ? 'py-2' : 'py-3';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        total?: number;
        androidCount?: number;
        iosCount?: number;
        pushReadyCount?: number;
        devices?: MobileDeviceItem[];
      }>('/api/mobile/devices');
      setFleet({
        total: res.total ?? 0,
        androidCount: res.androidCount ?? 0,
        iosCount: res.iosCount ?? 0,
        pushReadyCount: res.pushReadyCount ?? 0,
        devices: Array.isArray(res.devices) ? res.devices : [],
      });
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Unable to load mobile fleet.', 'err');
    } finally {
      setLoading(false);
    }
  }, [onFlash]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (fleet?.devices ?? []).filter((d) => {
      const p = String(d.platform || '').toLowerCase();
      if (platform !== 'ALL' && p !== platform) return false;
      if (!q) return true;
      return (
        p.includes(q) ||
        String(d.deviceModel || '').toLowerCase().includes(q) ||
        String(d.userEmail || '').toLowerCase().includes(q) ||
        String(d.appVersion || '').toLowerCase().includes(q)
      );
    });
  }, [fleet, search, platform]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2.5">
            <span>Mobile Apps Fleet</span>
            <span className="px-2 py-0.5 rounded-full bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] font-mono text-[11px] font-bold">
              com.goltree.app
            </span>
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Registered Android &amp; iOS installations, push-notification readiness, and APK distribution center.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/downloads/Goltree-v1.0.0.apk"
            download="Goltree-v1.0.0.apk"
            className="goltree-gold-btn h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Download APK
          </a>
          <a
            href="/download"
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-3.5 rounded-xl border border-[#E2DDD2] dark:border-white/[0.1] bg-[#FCFBFA] dark:bg-[#131317] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" /> App Center <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            onClick={() => void load()}
            className="h-9 px-3 rounded-xl border border-[#E2DDD2] dark:border-white/[0.1] bg-[#FCFBFA] dark:bg-[#131317] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#947840] dark:text-[#D8BE86]' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className={`${CARD_CLS} p-4`}>
          <div className="text-[11px] font-semibold text-zinc-500">Registered Devices</div>
          <div className="text-xl font-mono font-bold mt-1">{fleet?.total ?? '—'}</div>
        </div>
        <div className={`${CARD_CLS} p-4`}>
          <div className="text-[11px] font-semibold text-zinc-500">Android Fleet</div>
          <div className="text-xl font-mono font-bold mt-1 text-[#089981]">{fleet?.androidCount ?? '—'}</div>
        </div>
        <div className={`${CARD_CLS} p-4`}>
          <div className="text-[11px] font-semibold text-zinc-500">iOS Fleet</div>
          <div className="text-xl font-mono font-bold mt-1 text-[#947840] dark:text-[#D8BE86]">{fleet?.iosCount ?? '—'}</div>
        </div>
        <div className={`${CARD_CLS} p-4`}>
          <div className="text-[11px] font-semibold text-zinc-500">Push Ready (FCM/APNs)</div>
          <div className="text-xl font-mono font-bold mt-1 text-[#089981]">{fleet?.pushReadyCount ?? '—'}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search model, OS, version, linked email…"
            className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.08] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
          />
        </div>
        <div className="inline-flex rounded-xl p-1 bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.08]">
          {(['ALL', 'android', 'ios'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPlatform(p)}
              className={`px-3 py-1 rounded-lg text-xs font-bold ${
                platform === p
                  ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {p === 'ALL' ? 'All' : p === 'android' ? 'Android' : 'iOS'}
            </button>
          ))}
        </div>
      </div>

      <div className={`${CARD_CLS} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F3F1EC] dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-[#E2DDD2] dark:border-white/[0.08]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Platform</th>
                <th className="text-left px-4 py-2.5 font-semibold">Device Model</th>
                <th className="text-left px-4 py-2.5 font-semibold">OS / App</th>
                <th className="text-left px-4 py-2.5 font-semibold">Linked User</th>
                <th className="text-left px-4 py-2.5 font-semibold">Push</th>
                <th className="text-left px-4 py-2.5 font-semibold">Last Seen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD2] dark:divide-white/[0.06]">
              {loading && !fleet ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-500">
                    Loading registered devices…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-500">
                    No mobile devices registered yet.
                  </td>
                </tr>
              ) : (
                filtered.map((d, idx) => (
                  <tr key={d.deviceId || idx} className="hover:bg-[#F3F1EC]/70 dark:hover:bg-white/[0.03]">
                    <td className={`px-4 ${cellPy}`}>
                      <span className="px-2 py-0.5 rounded-full bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] text-[10px] font-bold uppercase">
                        {d.platform || 'unknown'}
                      </span>
                    </td>
                    <td className={`px-4 ${cellPy} font-semibold`}>{d.deviceModel || '—'}</td>
                    <td className={`px-4 ${cellPy} font-mono text-zinc-500`}>
                      {d.osVersion || '—'} · {d.appVersion ? `v${d.appVersion.replace(/^v/i, '')}` : '—'}
                    </td>
                    <td className={`px-4 ${cellPy} font-mono`}>
                      {d.userEmail || <span className="text-zinc-400">Unlinked</span>}
                    </td>
                    <td className={`px-4 ${cellPy}`}>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          d.hasPushToken
                            ? 'bg-[#089981]/15 text-[#089981]'
                            : 'bg-zinc-200 dark:bg-white/[0.07] text-zinc-500'
                        }`}
                      >
                        {d.hasPushToken ? 'Ready' : 'Pending'}
                      </span>
                    </td>
                    <td className={`px-4 ${cellPy} font-mono text-zinc-500`}>
                      {d.updatedAt ? formatDateTime(d.updatedAt) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
