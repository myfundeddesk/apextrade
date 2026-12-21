'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownUp,
  ArrowRight,
  Award,
  BarChart3,
  Coins,
  Cpu,
  Crown,
  Download,
  Flame,
  Layers,
  Mail,
  Radio,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { formatUsdCents } from '@/lib/client-api';
import { InstrumentIcon } from '@/components/InstrumentIcon';
import { exportCsv } from './FullControlModals';
import type {
  AdminAnalyticsPayload,
  AdminAssetClassBreakdown,
  AdminCashflowDay,
  AdminPnlBucket,
  AdminSection,
  AdminSymbolBookRow,
  AdminTraderLeaderboardRow,
} from './types';

const ASSET_PALETTE: Record<string, { color: string; label: string }> = {
  FOREX: { color: '#C8AC70', label: 'Forex' },
  METALS: { color: '#D8BE86', label: 'Metals' },
  CRYPTO: { color: '#10B981', label: 'Crypto' },
  INDICES: { color: '#B8A5D8', label: 'Indices' },
  ENERGIES: { color: '#D48A4E', label: 'Energies' },
  STOCKS: { color: '#A579C9', label: 'Stocks' },
};

const FALLBACK_COLORS = ['#C8AC70', '#10B981', '#B8A5D8', '#D48A4E', '#D8BE86', '#F43F5E'];

export function formatUptime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

function formatCompactUsd(cents: number, showSign = false): string {
  const val = cents / 100;
  const abs = Math.abs(val);
  const prefix = showSign ? (val > 0 ? '+' : val < 0 ? '-' : '') : val < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${prefix}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${prefix}$${(abs / 1_000).toFixed(1)}k`;
  return `${prefix}$${abs.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

/* ============================================================================
 * SHARED SVG CHART 1: 14-Day Treasury Cashflow & Volume SVG Chart
 * ============================================================================ */
function Cashflow14dSvgChart({
  days,
  showVolumeOverlay = false,
}: {
  days: AdminCashflowDay[];
  showVolumeOverlay?: boolean;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const safeDays = useMemo(() => {
    if (days.length > 0) return days;
    return Array.from({ length: 14 }, (_, i) => ({
      date: `D-${13 - i}`,
      depositsCents: 0,
      withdrawalsCents: 0,
      netCents: 0,
      volumeLots: 0,
      trades: 0,
    }));
  }, [days]);

  const W = 720;
  const H = 228;
  const padL = 56;
  const padR = showVolumeOverlay ? 44 : 18;
  const padT = 18;
  const padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const baseY = padT + innerH;

  const maxCash = Math.max(
    10_000,
    ...safeDays.map((d) => Math.max(d.depositsCents, d.withdrawalsCents, Math.abs(d.netCents)))
  );
  const maxVol = Math.max(1, ...safeDays.map((d) => d.volumeLots));

  const slotW = innerW / Math.max(1, safeDays.length);
  const barW = Math.max(5, Math.min(13, slotW * 0.28));

  // Net flow polyline scaled around mid or top-to-bottom within chart height
  const netPoints = safeDays.map((d, i) => {
    const cx = padL + slotW * i + slotW / 2;
    const norm = (d.netCents + maxCash) / (2 * maxCash); // 0..1
    const cy = padT + innerH * (1 - norm);
    return { x: cx, y: cy, d };
  });

  const netPolyline = netPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const volPoints = safeDays.map((d, i) => {
    const cx = padL + slotW * i + slotW / 2;
    const cy = padT + innerH * (1 - d.volumeLots / maxVol);
    return { x: cx, y: cy };
  });
  const volLine = volPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const volArea =
    volPoints.length > 0
      ? `M ${volPoints[0].x.toFixed(1)} ${baseY} ` +
        volPoints.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') +
        ` L ${volPoints[volPoints.length - 1].x.toFixed(1)} ${baseY} Z`
      : '';

  const activeDay = hoveredIdx !== null ? safeDays[hoveredIdx] : safeDays[safeDays.length - 1];

  return (
    <div className="space-y-3">
      {/* Interactive Inspector Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.06] text-[11px]">
        <div className="flex items-center gap-2 font-mono">
          <span className="px-2 py-0.5 rounded-md bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] font-bold">
            {activeDay?.date || '—'}
          </span>
          <span className="text-zinc-500">
            {hoveredIdx === null ? 'Latest Day (hover chart to inspect)' : 'Inspected Day'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
          <span className="text-[#089981] font-bold">
            Dep: {formatUsdCents(activeDay?.depositsCents ?? 0)}
          </span>
          <span className="text-[#E11D48] font-bold">
            Wdr: {formatUsdCents(activeDay?.withdrawalsCents ?? 0)}
          </span>
          <span
            className={`font-bold ${
              (activeDay?.netCents ?? 0) >= 0 ? 'text-[#947840] dark:text-[#D8BE86]' : 'text-[#E11D48]'
            }`}
          >
            Net: {formatUsdCents(activeDay?.netCents ?? 0, { sign: true })}
          </span>
          <span className="text-zinc-500 dark:text-zinc-300 font-semibold">
            Vol: {(activeDay?.volumeLots ?? 0).toFixed(2)} lots ({activeDay?.trades ?? 0}t)
          </span>
        </div>
      </div>

      {/* Responsive SVG */}
      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label="14-day treasury cashflow chart"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="gt-vol-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C8AC70" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#C8AC70" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="gt-dep-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#089981" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#089981" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient id="gt-wdr-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E11D48" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#E11D48" stopOpacity="0.55" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines + Left Axis Labels */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + innerH * t;
            const val = maxCash * (1 - t);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={t === 1 ? 0.16 : 0.08}
                  strokeDasharray={t === 1 ? undefined : '3 4'}
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="9.5"
                  className="fill-zinc-400 font-mono"
                >
                  {formatCompactUsd(val)}
                </text>
              </g>
            );
          })}

          {/* Optional Right Axis Volume Labels */}
          {showVolumeOverlay &&
            [0, 0.5, 1].map((t) => {
              const y = padT + innerH * t;
              const v = maxVol * (1 - t);
              return (
                <text
                  key={`vol-${t}`}
                  x={W - padR + 6}
                  y={y + 3.5}
                  textAnchor="start"
                  fontSize="9"
                  className="fill-[#C8AC70] font-mono"
                >
                  {v.toFixed(1)}L
                </text>
              );
            })}

          {/* Optional Volume Area Overlay */}
          {showVolumeOverlay && volArea && (
            <>
              <path d={volArea} fill="url(#gt-vol-grad)" />
              <polyline
                fill="none"
                stroke="#C8AC70"
                strokeWidth="1.75"
                strokeDasharray="4 3"
                points={volLine}
              />
            </>
          )}

          {/* Bars per day */}
          {safeDays.map((d, i) => {
            const cx = padL + slotW * i + slotW / 2;
            const depH = d.depositsCents > 0 ? Math.max(3, (d.depositsCents / maxCash) * innerH) : 2;
            const wdrH = d.withdrawalsCents > 0 ? Math.max(3, (d.withdrawalsCents / maxCash) * innerH) : 2;
            const isHover = hoveredIdx === i;
            return (
              <g
                key={d.date}
                onMouseEnter={() => setHoveredIdx(i)}
                className="cursor-pointer"
              >
                {/* Hover column highlight */}
                <rect
                  x={padL + slotW * i + 2}
                  y={padT}
                  width={Math.max(4, slotW - 4)}
                  height={innerH}
                  rx={6}
                  fill="#C8AC70"
                  fillOpacity={isHover ? 0.08 : 0}
                />
                {/* Deposit bar */}
                <rect
                  x={cx - barW - 1.5}
                  y={baseY - depH}
                  width={barW}
                  height={depH}
                  rx={3}
                  fill="url(#gt-dep-grad)"
                  opacity={hoveredIdx === null || isHover ? 1 : 0.48}
                />
                {/* Withdrawal bar */}
                <rect
                  x={cx + 1.5}
                  y={baseY - wdrH}
                  width={barW}
                  height={wdrH}
                  rx={3}
                  fill="url(#gt-wdr-grad)"
                  opacity={hoveredIdx === null || isHover ? 1 : 0.48}
                />
                {/* X-axis label (every 2nd day on compact, or all MM-DD) */}
                {(i % 2 === 0 || i === safeDays.length - 1) && (
                  <text
                    x={cx}
                    y={H - 12}
                    textAnchor="middle"
                    fontSize="9.5"
                    className={`font-mono ${isHover ? 'fill-[#C8AC70] font-bold' : 'fill-zinc-400'}`}
                  >
                    {d.date.slice(5)}
                  </text>
                )}
              </g>
            );
          })}

          {/* Net Flow Gold Line */}
          {!showVolumeOverlay && netPoints.length > 1 && (
            <>
              <polyline
                fill="none"
                stroke="#C8AC70"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={netPolyline}
              />
              {netPoints.map((p, idx) => (
                <circle
                  key={`pt-${p.d.date}`}
                  cx={p.x}
                  cy={p.y}
                  r={hoveredIdx === idx ? 4.5 : 2.6}
                  fill={hoveredIdx === idx ? '#F5E7C6' : '#C8AC70'}
                  stroke="#0E0E12"
                  strokeWidth="1.2"
                  className="pointer-events-none"
                />
              ))}
            </>
          )}
        </svg>
      </div>
    </div>
  );
}

/* ============================================================================
 * SHARED SVG CHART 2: Asset Class Volume Donut Chart
 * ============================================================================ */
function AssetClassDonut({ breakdown }: { breakdown: AdminAssetClassBreakdown[] }) {
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const totalLots = breakdown.reduce((s, b) => s + b.volumeLots, 0);
  const totalComms = breakdown.reduce((s, b) => s + b.commissionCents, 0);

  const R = 56;
  const C = 2 * Math.PI * R;

  const segments = useMemo(() => {
    let offset = 0;
    return breakdown.map((b, idx) => {
      const share = totalLots > 0 ? b.volumeLots / totalLots : 0;
      const dash = share * C;
      const meta = ASSET_PALETTE[b.category.toUpperCase()] || {
        color: FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
        label: b.category,
      };
      const seg = {
        ...b,
        share,
        dash,
        offset,
        color: meta.color,
        label: meta.label,
      };
      offset += dash;
      return seg;
    });
  }, [breakdown, totalLots, C]);

  const activeSeg = segments.find((s) => s.category === activeCat) || null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      {/* Donut Ring */}
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 148 148" className="w-full h-full -rotate-90">
          <circle
            cx="74"
            cy="74"
            r={R}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.1"
            strokeWidth="18"
          />
          {segments.map((seg) => (
            <circle
              key={seg.category}
              cx="74"
              cy="74"
              r={R}
              fill="none"
              stroke={seg.color}
              strokeWidth={activeCat === seg.category ? 21 : 17}
              strokeDasharray={`${Math.max(0, seg.dash - 1.5)} ${C}`}
              strokeDashoffset={-seg.offset}
              strokeLinecap="butt"
              opacity={activeCat && activeCat !== seg.category ? 0.35 : 1}
              className="transition-all duration-200 cursor-pointer"
              onMouseEnter={() => setActiveCat(seg.category)}
              onMouseLeave={() => setActiveCat(null)}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            {activeSeg ? activeSeg.label : 'Total Vol'}
          </span>
          <span className="text-base font-mono font-bold tabular-nums leading-tight mt-0.5">
            {(activeSeg ? activeSeg.volumeLots : totalLots).toFixed(2)}
          </span>
          <span className="text-[10px] font-mono text-[#947840] dark:text-[#D8BE86]">
            {activeSeg
              ? `${(activeSeg.share * 100).toFixed(1)}%`
              : `${formatUsdCents(totalComms)} fee`}
          </span>
        </div>
      </div>

      {/* Breakdown Legend */}
      <div className="flex-1 w-full min-w-0 space-y-2">
        {segments.length === 0 ? (
          <div className="py-6 text-center text-xs text-zinc-500">
            No asset-class volume recorded yet.
          </div>
        ) : (
          segments.map((seg) => (
            <div
              key={seg.category}
              onMouseEnter={() => setActiveCat(seg.category)}
              onMouseLeave={() => setActiveCat(null)}
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border transition-colors cursor-default ${
                activeCat === seg.category
                  ? 'bg-[#947840]/10 dark:bg-[#C8AC70]/10 border-[#947840]/35 dark:border-[#C8AC70]/35'
                  : 'bg-zinc-50/70 dark:bg-[#0E0E12]/70 border-zinc-200/70 dark:border-white/[0.05]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{seg.label}</div>
                  <div className="text-[10px] text-zinc-500 font-mono">
                    {seg.trades} trade{seg.trades === 1 ? '' : 's'} · Fee {formatUsdCents(seg.commissionCents)}
                  </div>
                </div>
              </div>
              <div className="text-right font-mono shrink-0">
                <div className="text-xs font-bold tabular-nums">{seg.volumeLots.toFixed(2)} L</div>
                <div className="text-[10px] text-zinc-500 tabular-nums">
                  {(seg.share * 100).toFixed(1)}%
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * SHARED SVG CHART 3: Trader P&L Distribution Histogram
 * ============================================================================ */
function PnlDistributionHistogram({ buckets }: { buckets: AdminPnlBucket[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));
  const totalTraders = buckets.reduce((s, b) => s + b.count, 0);

  const W = 520;
  const H = 210;
  const padL = 34;
  const padR = 14;
  const padT = 22;
  const padB = 42;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const slotW = innerW / Math.max(1, buckets.length);
  const barW = Math.min(46, slotW * 0.62);

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto block select-none"
        role="img"
        aria-label="Trader PnL distribution histogram"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {[0, 0.5, 1].map((t) => {
          const y = padT + innerH * t;
          const v = Math.round(maxCount * (1 - t));
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke="currentColor"
                strokeOpacity={t === 1 ? 0.16 : 0.08}
                strokeDasharray={t === 1 ? undefined : '3 4'}
              />
              <text
                x={padL - 6}
                y={y + 3.5}
                textAnchor="end"
                fontSize="9.5"
                className="fill-zinc-400 font-mono"
              >
                {v}
              </text>
            </g>
          );
        })}

        {buckets.map((b, i) => {
          const cx = padL + slotW * i + slotW / 2;
          const bh = b.count > 0 ? Math.max(6, (b.count / maxCount) * innerH) : 3;
          const by = padT + innerH - bh;
          const fill =
            b.tone === 'down' ? '#E11D48' : b.tone === 'up' ? '#089981' : '#C8AC70';
          const isHover = hoverIdx === i;
          const pct = totalTraders > 0 ? ((b.count / totalTraders) * 100).toFixed(0) : '0';

          return (
            <g
              key={b.label}
              onMouseEnter={() => setHoverIdx(i)}
              className="cursor-pointer"
            >
              <rect
                x={cx - barW / 2}
                y={by}
                width={barW}
                height={bh}
                rx={6}
                fill={fill}
                opacity={hoverIdx === null || isHover ? 0.92 : 0.45}
              />
              <text
                x={cx}
                y={by - 6}
                textAnchor="middle"
                fontSize="10"
                className="fill-zinc-700 dark:fill-zinc-200 font-mono font-bold"
              >
                {b.count} ({pct}%)
              </text>
              <text
                x={cx}
                y={H - 18}
                textAnchor="middle"
                fontSize="9"
                className={`font-mono ${isHover ? 'fill-[#C8AC70] font-bold' : 'fill-zinc-400'}`}
              >
                {b.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ============================================================================
 * 1. OVERVIEW EXECUTIVE CHARTS (Embedded directly in the Overview Tab)
 * ============================================================================ */
export function OverviewExecutiveCharts({
  analytics,
  liveQuotesCount,
  totalInstrumentsCount,
  syncing = false,
  onRefresh,
  onNavigate,
  kpiSlot,
}: {
  analytics: AdminAnalyticsPayload | null;
  liveQuotesCount: number;
  totalInstrumentsCount: number;
  syncing?: boolean;
  onRefresh: () => void;
  onNavigate: (section: AdminSection) => void;
  kpiSlot?: React.ReactNode;
}) {
  const health = analytics?.systemHealth;
  const cashflow14d = analytics?.cashflow14d ?? [];
  const assetClassBreakdown = analytics?.assetClassBreakdown ?? [];
  const symbolBook = analytics?.symbolBook ?? [];

  const totals14d = useMemo(() => {
    return cashflow14d.reduce(
      (acc, d) => ({
        dep: acc.dep + d.depositsCents,
        wdr: acc.wdr + d.withdrawalsCents,
        net: acc.net + d.netCents,
        vol: acc.vol + d.volumeLots,
      }),
      { dep: 0, wdr: 0, net: 0, vol: 0 }
    );
  }, [cashflow14d]);

  const topImbalanceSymbols = useMemo(() => {
    return [...symbolBook]
      .sort(
        (a, b) =>
          Math.abs(b.netExposureLots) - Math.abs(a.netExposureLots) ||
          b.totalVolumeLots - a.totalVolumeLots
      )
      .slice(0, 8);
  }, [symbolBook]);

  return (
    <div className="space-y-5">
      {/* Live Brokerage Telemetry Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#131317] via-[#17161B] to-[#131317] text-white border border-[#947840]/25 dark:border-[#C8AC70]/25 px-4 py-3 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 text-[11px]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#089981]/15 border border-[#089981]/30 text-[#089981] font-bold">
              <span className="h-2 w-2 rounded-full bg-[#089981] animate-pulse" />
              {health ? health.tableCounts.activeSessions : '—'} Active Sessions
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#947840]/15 dark:bg-[#C8AC70]/15 border border-[#947840]/30 dark:border-[#C8AC70]/30 text-[#947840] dark:text-[#D8BE86] font-mono font-bold">
              <Radio className="w-3 h-3" />
              Market Feed: {liveQuotesCount}/{totalInstrumentsCount || 32} Live
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold ${
                health?.resendConfigured
                  ? 'bg-[#089981]/12 border-[#089981]/25 text-[#10B981]'
                  : 'bg-amber-500/12 border-amber-500/30 text-amber-300'
              }`}
            >
              <Mail className="w-3 h-3" />
              Resend: {health ? (health.resendConfigured ? 'Ready' : 'Not Set') : '…'}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold ${
                health?.cfAccessConfigured
                  ? 'bg-[#089981]/12 border-[#089981]/25 text-[#10B981]'
                  : 'bg-[#947840]/12 dark:bg-[#C8AC70]/12 border-[#947840]/25 dark:border-[#C8AC70]/25 text-[#947840] dark:text-[#D8BE86]'
              }`}
            >
              <ShieldCheck className="w-3 h-3" />
              CF Access: {health ? (health.cfAccessConfigured ? 'Zero Trust' : 'Session Mode') : '…'}
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/[0.08] text-zinc-300 font-mono">
              <Cpu className="w-3 h-3 text-[#947840] dark:text-[#D8BE86]" />
              {health
                ? `${health.memoryRssMb} MB · Up ${formatUptime(health.uptimeSeconds)}`
                : 'Telemetry syncing…'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('system')}
              className="h-7 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-[11px] font-semibold text-zinc-200 transition-colors"
            >
              Telemetry
            </button>
            <button
              type="button"
              onClick={onRefresh}
              className="h-7 px-2.5 rounded-lg bg-[#947840]/20 dark:bg-[#C8AC70]/20 hover:bg-[#947840]/30 dark:hover:bg-[#C8AC70]/30 border border-[#947840]/40 dark:border-[#C8AC70]/40 text-[#E6CFA0] text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {kpiSlot}

      {/* Main Executive Charts Row: 14-Day Cashflow + Asset Class Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                14-Day Treasury Cashflow &amp; Net Flow
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Settled deposits vs withdrawals with daily net treasury delta
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[#089981]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#089981]" /> Deposits
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#E11D48]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#E11D48]" /> Withdrawals
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#947840] dark:text-[#D8BE86]">
                <span className="h-0.5 w-3.5 bg-[#947840] dark:bg-[#C8AC70] rounded-full" /> Net Flow
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.06]">
              <div className="text-[10px] uppercase font-bold text-zinc-500">14d Deposits</div>
              <div className="text-sm font-mono font-bold text-[#089981] mt-0.5 tabular-nums">
                {formatUsdCents(totals14d.dep)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.06]">
              <div className="text-[10px] uppercase font-bold text-zinc-500">14d Withdrawals</div>
              <div className="text-sm font-mono font-bold text-[#E11D48] mt-0.5 tabular-nums">
                {formatUsdCents(totals14d.wdr)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.06]">
              <div className="text-[10px] uppercase font-bold text-zinc-500">14d Net Flow</div>
              <div
                className={`text-sm font-mono font-bold mt-0.5 tabular-nums ${
                  totals14d.net >= 0 ? 'text-[#947840] dark:text-[#D8BE86]' : 'text-[#E11D48]'
                }`}
              >
                {formatUsdCents(totals14d.net, { sign: true })}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.06]">
              <div className="text-[10px] uppercase font-bold text-zinc-500">14d Volume</div>
              <div className="text-sm font-mono font-bold text-zinc-900 dark:text-white mt-0.5 tabular-nums">
                {totals14d.vol.toFixed(2)} lots
              </div>
            </div>
          </div>

          <Cashflow14dSvgChart days={cashflow14d} />
        </div>

        {/* Asset Class Volume Donut */}
        <div className="lg:col-span-4 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                Asset Class Volume
              </h2>
              <p className="text-[11px] text-zinc-500">Lots &amp; commission revenue mix</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-[11px] font-bold text-[#947840] dark:text-[#D8BE86] hover:underline inline-flex items-center gap-1"
            >
              Desk <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <AssetClassDonut breakdown={assetClassBreakdown} />
        </div>
      </div>

      {/* Top Traded Symbols Net Long/Short Dealing-Desk Imbalance Bars */}
      <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
              Dealing-Desk Net Long / Short Exposure Imbalance
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Live Buy vs Sell open lot pressure and Broker Net Delta per instrument
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="h-8 px-3 rounded-xl bg-[#947840]/15 dark:bg-[#C8AC70]/15 hover:bg-[#947840]/25 dark:hover:bg-[#C8AC70]/25 border border-[#947840]/30 dark:border-[#C8AC70]/30 text-[#947840] dark:text-[#D8BE86] text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            Full Dealing Desk <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {topImbalanceSymbols.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-500">
            No open or historical symbol volume recorded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {topImbalanceSymbols.map((row) => {
              const totalOpen = row.openBuyLots + row.openSellLots;
              const buyPct = totalOpen > 0 ? Math.round((row.openBuyLots / totalOpen) * 100) : 50;
              const sellPct = totalOpen > 0 ? 100 - buyPct : 50;
              const netBias =
                row.netExposureLots > 0.001
                  ? 'LONG'
                  : row.netExposureLots < -0.001
                  ? 'SHORT'
                  : 'FLAT';
              return (
                <div
                  key={row.symbol}
                  className="p-3.5 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.06] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <InstrumentIcon symbol={row.symbol} category={row.category} size="xs" />
                      <div className="min-w-0">
                        <div className="text-xs font-mono font-bold truncate">{row.symbol}</div>
                        <div className="text-[10px] text-zinc-500 truncate">
                          {row.totalVolumeLots.toFixed(2)} L total · {row.openPositions} open
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                          netBias === 'LONG'
                            ? 'bg-[#089981]/15 text-[#089981]'
                            : netBias === 'SHORT'
                            ? 'bg-[#E11D48]/15 text-[#E11D48]'
                            : 'bg-zinc-200 dark:bg-white/[0.08] text-zinc-500'
                        }`}
                      >
                        {row.netExposureLots > 0 ? '+' : ''}
                        {row.netExposureLots.toFixed(2)} L {netBias}
                      </span>
                      <span
                        className={`hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                          row.brokerBookPnlCents >= 0
                            ? 'bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86]'
                            : 'bg-[#E11D48]/15 text-[#E11D48]'
                        }`}
                        title="Broker B-Book P&L"
                      >
                        Book {formatCompactUsd(row.brokerBookPnlCents, true)}
                      </span>
                    </div>
                  </div>

                  {/* Diverging Buy vs Sell Ratio Bar */}
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full overflow-hidden flex bg-zinc-200 dark:bg-white/[0.08]">
                      <div
                        className="h-full bg-[#089981] transition-all duration-300"
                        style={{ width: `${totalOpen > 0 ? buyPct : 0}%` }}
                      />
                      <div
                        className="h-full bg-[#E11D48] transition-all duration-300"
                        style={{ width: `${totalOpen > 0 ? sellPct : 0}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                      <span className="text-[#089981]">
                        BUY {row.openBuyLots.toFixed(2)} L ({totalOpen > 0 ? buyPct : 0}%)
                      </span>
                      <span className="text-[#E11D48]">
                        SELL {row.openSellLots.toFixed(2)} L ({totalOpen > 0 ? sellPct : 0}%)
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. ANALYTICS & DEALING DESK WORKSPACE (Dedicated 'analytics' section)
 * ============================================================================ */
type SymbolSortKey =
  | 'totalVolumeLots'
  | 'netExposureLots'
  | 'openPositions'
  | 'brokerBookPnlCents'
  | 'commissionCents';

export function AnalyticsDealingDeskWorkspace({
  analytics,
  syncing = false,
  compact = false,
  onRefresh,
  onInspectUser,
}: {
  analytics: AdminAnalyticsPayload | null;
  syncing?: boolean;
  compact?: boolean;
  onRefresh: () => void;
  onInspectUser: (userId: string) => void;
}) {
  const [symbolSearch, setSymbolSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SymbolSortKey>('totalVolumeLots');
  const [sortDesc, setSortDesc] = useState(true);
  const [chartMode, setChartMode] = useState<'CASHFLOW' | 'VOLUME'>('VOLUME');

  const cellPy = compact ? 'py-2' : 'py-3';

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const s of analytics?.symbolBook ?? []) set.add(s.category);
    return ['ALL', ...Array.from(set)];
  }, [analytics?.symbolBook]);

  const filteredBook = useMemo(() => {
    const q = symbolSearch.trim().toLowerCase();
    const rows = (analytics?.symbolBook ?? []).filter((r) => {
      if (catFilter !== 'ALL' && r.category !== catFilter) return false;
      if (!q) return true;
      return (
        r.symbol.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
    return [...rows].sort((a, b) => {
      const av = sortBy === 'netExposureLots' ? Math.abs(a[sortBy]) : a[sortBy];
      const bv = sortBy === 'netExposureLots' ? Math.abs(b[sortBy]) : b[sortBy];
      return sortDesc ? bv - av : av - bv;
    });
  }, [analytics?.symbolBook, symbolSearch, catFilter, sortBy, sortDesc]);

  const toggleSort = (key: SymbolSortKey) => {
    if (sortBy === key) setSortDesc((d) => !d);
    else {
      setSortBy(key);
      setSortDesc(true);
    }
  };

  if (!analytics) {
    return (
      <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-12 text-center space-y-3">
        <div className="h-8 w-8 rounded-full border-2 border-zinc-700 border-t-[#947840] dark:border-t-[#C8AC70] animate-spin mx-auto" />
        <div className="text-xs font-semibold text-zinc-500">
          Loading Institutional Dealing-Desk Intelligence…
        </div>
      </div>
    );
  }

  const { summary, cashflow14d, pnlDistribution, cohorts, topProfitableTraders, topVolumeTraders } =
    analytics;

  const funnelStages = [
    {
      label: 'Total Registered Users',
      count: cohorts.totalUsers,
      color: 'from-[#806633] to-[#C8AC70]',
      textTone: 'text-[#947840] dark:text-[#C8AC70]',
    },
    {
      label: 'Email Verified',
      count: cohorts.emailVerified,
      color: 'from-[#947840] to-[#D8BE86]',
      textTone: 'text-[#947840] dark:text-[#D8BE86]',
    },
    {
      label: 'KYC Approved',
      count: cohorts.kycApproved,
      color: 'from-[#3D8B6A] to-[#089981]',
      textTone: 'text-[#089981]',
    },
    {
      label: 'Real Account Funded',
      count: cohorts.withRealAccounts,
      color: 'from-[#C8AC70] to-[#E5C98D]',
      textTone: 'text-[#947840] dark:text-[#E5C98D]',
    },
    {
      label: 'Actively Trading (Open Pos)',
      count: cohorts.withOpenPositions,
      color: 'from-[#089981] to-[#6DD3A7]',
      textTone: 'text-[#6DD3A7]',
    },
  ];
  const baseFunnel = Math.max(1, cohorts.totalUsers);

  return (
    <div className="space-y-6">
      {/* Workspace Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics &amp; Dealing Desk</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Real-time B-Book P&amp;L exposure, 14-day treasury flows, trader P&amp;L distribution, conversion cohorts, and live symbol book.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportCsv(
                `goltree-symbol-book-${new Date().toISOString().slice(0, 10)}.csv`,
                [
                  'Symbol',
                  'Name',
                  'Category',
                  'Open Buy Lots',
                  'Open Sell Lots',
                  'Net Exposure Lots',
                  'Open Positions',
                  'Closed Trades',
                  'Total Volume Lots',
                  'Client Realized USD',
                  'Client Floating USD',
                  'Broker Book PnL USD',
                  'Commissions USD',
                ],
                filteredBook.map((r) => [
                  r.symbol,
                  r.name,
                  r.category,
                  r.openBuyLots,
                  r.openSellLots,
                  r.netExposureLots,
                  r.openPositions,
                  r.closedTrades,
                  r.totalVolumeLots,
                  (r.clientRealizedPnlCents / 100).toFixed(2),
                  (r.clientFloatingPnlCents / 100).toFixed(2),
                  (r.brokerBookPnlCents / 100).toFixed(2),
                  (r.commissionCents / 100).toFixed(2),
                ])
              )
            }
            className="h-9 px-3.5 rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-[#FCFBFA] dark:bg-[#131317] hover:border-[#947840]/60 dark:hover:border-[#C8AC70]/60 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" /> Export Book CSV
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="goltree-gold-btn h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            Sync Desk
          </button>
        </div>
      </div>

      {/* 6-Card Dealing-Desk KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {[
          {
            label: 'Net Cashflow',
            value: formatUsdCents(summary.netFlowCents, { sign: true }),
            sub: `Dep ${formatCompactUsd(summary.totalDepositsCents)} · Wdr ${formatCompactUsd(summary.totalWithdrawalsCents)}`,
            tone: summary.netFlowCents >= 0 ? 'text-[#089981]' : 'text-[#E11D48]',
            icon: Scale,
            highlight: false,
          },
          {
            label: 'Gross Volume',
            value: `${summary.totalVolumeLots.toFixed(2)} L`,
            sub: `${summary.openPositionsCount} open · ${summary.closedPositionsCount} closed`,
            tone: 'text-zinc-900 dark:text-white',
            icon: Activity,
            highlight: false,
          },
          {
            label: 'Client Realized P&L',
            value: formatUsdCents(summary.totalClientRealizedCents, { sign: true }),
            sub: 'Settled trader outcomes',
            tone: summary.totalClientRealizedCents >= 0 ? 'text-[#089981]' : 'text-[#E11D48]',
            icon: TrendingUp,
            highlight: false,
          },
          {
            label: 'Client Floating P&L',
            value: formatUsdCents(summary.totalClientFloatingCents, { sign: true }),
            sub: 'Live mark-to-market',
            tone: summary.totalClientFloatingCents >= 0 ? 'text-[#089981]' : 'text-[#E11D48]',
            icon: Flame,
            highlight: false,
          },
          {
            label: 'Broker Net B-Book P&L',
            value: formatUsdCents(summary.brokerNetPnlCents, { sign: true }),
            sub: 'Desk P&L + commissions',
            tone: summary.brokerNetPnlCents >= 0 ? 'text-[#947840] dark:text-[#D8BE86]' : 'text-[#E11D48]',
            icon: Crown,
            highlight: true,
          },
          {
            label: 'Commissions Earned',
            value: formatUsdCents(summary.totalCommissionsCents),
            sub: 'Realized fee revenue',
            tone: 'text-[#089981]',
            icon: Coins,
            highlight: false,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={`rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] p-4 shadow-sm border ${
                kpi.highlight
                  ? 'border-[#947840]/50 dark:border-[#C8AC70]/50 ring-1 ring-[#947840]/15 dark:ring-[#C8AC70]/15'
                  : 'border-zinc-200 dark:border-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">
                  {kpi.label}
                </span>
                <Icon className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86] shrink-0" />
              </div>
              <div className={`text-lg font-mono font-bold mt-2 tabular-nums truncate ${kpi.tone}`}>
                {kpi.value}
              </div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-1 truncate">
                {kpi.sub}
              </div>
            </div>
          );
        })}
      </div>

      {/* Full 14-Day Cashflow & Trade Volume Dual Chart + Trader P&L Distribution Histogram */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                14-Day Cashflow &amp; Trade Volume Dual Chart
              </h2>
              <p className="text-[11px] text-zinc-500">
                Daily deposits &amp; withdrawals paired with {chartMode === 'VOLUME' ? 'trading volume (lots)' : 'net cashflow line'}
              </p>
            </div>
            <div className="inline-flex rounded-xl p-1 bg-zinc-100 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => setChartMode('VOLUME')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  chartMode === 'VOLUME'
                    ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                + Volume Overlay
              </button>
              <button
                type="button"
                onClick={() => setChartMode('CASHFLOW')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  chartMode === 'CASHFLOW'
                    ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                + Net Flow Line
              </button>
            </div>
          </div>
          <Cashflow14dSvgChart days={cashflow14d} showVolumeOverlay={chartMode === 'VOLUME'} />
        </div>

        <div className="xl:col-span-5 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                Trader P&amp;L Distribution Histogram
              </h2>
              <p className="text-[11px] text-zinc-500">
                Net combined (realized + floating) P&amp;L distribution across all clients
              </p>
            </div>
          </div>
          <PnlDistributionHistogram buckets={pnlDistribution} />
          <div className="grid grid-cols-3 gap-2 pt-1 text-center text-[11px]">
            <div className="p-2 rounded-xl bg-[#E11D48]/10 border border-[#E11D48]/20">
              <div className="text-[10px] text-zinc-400">Net Negative</div>
              <div className="font-mono font-bold text-[#E11D48]">
                {pnlDistribution.filter((b) => b.tone === 'down').reduce((s, b) => s + b.count, 0)}
              </div>
            </div>
            <div className="p-2 rounded-xl bg-[#947840]/10 dark:bg-[#C8AC70]/10 border border-[#947840]/20 dark:border-[#C8AC70]/20">
              <div className="text-[10px] text-zinc-400">Flat ($0)</div>
              <div className="font-mono font-bold text-[#947840] dark:text-[#D8BE86]">
                {pnlDistribution.filter((b) => b.tone === 'neutral').reduce((s, b) => s + b.count, 0)}
              </div>
            </div>
            <div className="p-2 rounded-xl bg-[#089981]/10 border border-[#089981]/20">
              <div className="text-[10px] text-zinc-400">Net Profitable</div>
              <div className="font-mono font-bold text-[#089981]">
                {pnlDistribution.filter((b) => b.tone === 'up').reduce((s, b) => s + b.count, 0)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Trader Funnel & Cohort Breakdown + Asset Class Volume */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Users className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                Trader Acquisition Funnel &amp; Cohort Conversion
              </h2>
              <p className="text-[11px] text-zinc-500">
                Lifecycle progression from signup to verified, funded, and actively trading
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
              <span className="px-2 py-0.5 rounded-full bg-[#089981]/15 text-[#089981]">
                +{cohorts.newLast7d} New 7d
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86]">
                {cohorts.kycPending} KYC Pending
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#E11D48]/15 text-[#E11D48]">
                {cohorts.suspended} Suspended
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {funnelStages.map((stage, idx) => {
              const overallPct = (stage.count / baseFunnel) * 100;
              const prevCount = idx > 0 ? funnelStages[idx - 1].count : stage.count;
              const stepPct = prevCount > 0 ? (stage.count / prevCount) * 100 : 0;
              return (
                <div key={stage.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="h-5 w-5 rounded-md bg-zinc-100 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08] font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-semibold truncate">{stage.label}</span>
                    </div>
                    <div className="flex items-center gap-2.5 font-mono shrink-0 tabular-nums">
                      {idx > 0 && (
                        <span className="hidden sm:inline text-[10px] text-zinc-500">
                          Step {stepPct.toFixed(0)}%
                        </span>
                      )}
                      <span className={`font-bold ${stage.textTone}`}>{stage.count}</span>
                      <span className="w-11 text-right text-[11px] text-zinc-500">
                        {overallPct.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-zinc-100 dark:bg-[#0E0E12] overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${stage.color} transition-all duration-500`}
                      style={{ width: `${Math.max(stage.count > 0 ? 4 : 0, Math.min(100, overallPct))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
              Asset Class Revenue &amp; Lot Mix
            </h2>
            <p className="text-[11px] text-zinc-500">
              Volume share and brokerage commission breakdown by market sector
            </p>
          </div>
          <AssetClassDonut breakdown={analytics.assetClassBreakdown} />
        </div>
      </div>

      {/* Live Dealing-Desk Symbol Book Table */}
      <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
        <div className="p-4 sm:p-5 border-b border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
              Live Dealing-Desk Symbol Book ({filteredBook.length})
            </h2>
            <p className="text-[11px] text-zinc-500">
              Click column headers to sort by volume, net exposure, open count, broker P&amp;L, or commissions
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={symbolSearch}
                onChange={(e) => setSymbolSearch(e.target.value)}
                placeholder="Search symbol…"
                className="h-8 pl-8 pr-3 w-40 sm:w-48 rounded-lg bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-colors ${
                    catFilter === cat
                      ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                      : 'bg-zinc-100 dark:bg-[#0E0E12] text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-zinc-50 dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-white/[0.08]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Symbol</th>
                <th className="text-left px-3 py-2.5 font-semibold">Category</th>
                <th className="text-right px-3 py-2.5 font-semibold">Open Buy</th>
                <th className="text-right px-3 py-2.5 font-semibold">Open Sell</th>
                <th className="text-right px-3 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('netExposureLots')}
                    className="inline-flex items-center gap-1 hover:text-[#947840] dark:hover:text-[#D8BE86]"
                  >
                    Net Exposure <ArrowDownUp className="w-3 h-3" />
                  </button>
                </th>
                <th className="text-right px-3 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('openPositions')}
                    className="inline-flex items-center gap-1 hover:text-[#947840] dark:hover:text-[#D8BE86]"
                  >
                    Open <ArrowDownUp className="w-3 h-3" />
                  </button>
                </th>
                <th className="text-right px-3 py-2.5 font-semibold">Closed</th>
                <th className="text-right px-3 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('totalVolumeLots')}
                    className="inline-flex items-center gap-1 hover:text-[#947840] dark:hover:text-[#D8BE86]"
                  >
                    Total Vol <ArrowDownUp className="w-3 h-3" />
                  </button>
                </th>
                <th className="text-right px-3 py-2.5 font-semibold">Client P&amp;L</th>
                <th className="text-right px-3 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('brokerBookPnlCents')}
                    className="inline-flex items-center gap-1 hover:text-[#947840] dark:hover:text-[#D8BE86]"
                  >
                    Broker Book <ArrowDownUp className="w-3 h-3" />
                  </button>
                </th>
                <th className="text-right px-4 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('commissionCents')}
                    className="inline-flex items-center gap-1 hover:text-[#947840] dark:hover:text-[#D8BE86]"
                  >
                    Comms <ArrowDownUp className="w-3 h-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
              {filteredBook.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-zinc-500">
                    No matching symbols in the dealing desk book.
                  </td>
                </tr>
              ) : (
                filteredBook.map((row: AdminSymbolBookRow) => {
                  const clientNetPnl = row.clientRealizedPnlCents + row.clientFloatingPnlCents;
                  const bias =
                    row.netExposureLots > 0.001
                      ? 'LONG'
                      : row.netExposureLots < -0.001
                      ? 'SHORT'
                      : 'FLAT';
                  return (
                    <tr
                      key={row.symbol}
                      className="hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className={`px-4 ${cellPy} whitespace-nowrap`}>
                        <div className="flex items-center gap-2">
                          <InstrumentIcon symbol={row.symbol} category={row.category} size="xs" />
                          <div>
                            <div className="font-mono font-bold">{row.symbol}</div>
                            <div className="text-[10px] text-zinc-500 truncate max-w-[130px]">
                              {row.name}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className={`px-3 ${cellPy} whitespace-nowrap`}>
                        <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/[0.06] text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-300">
                          {row.category}
                        </span>
                      </td>
                      <td className={`px-3 ${cellPy} text-right font-mono text-[#089981] tabular-nums`}>
                        {row.openBuyLots.toFixed(2)}
                      </td>
                      <td className={`px-3 ${cellPy} text-right font-mono text-[#E11D48] tabular-nums`}>
                        {row.openSellLots.toFixed(2)}
                      </td>
                      <td className={`px-3 ${cellPy} text-right whitespace-nowrap`}>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold tabular-nums ${
                            bias === 'LONG'
                              ? 'bg-[#089981]/15 text-[#089981]'
                              : bias === 'SHORT'
                              ? 'bg-[#E11D48]/15 text-[#E11D48]'
                              : 'bg-zinc-200 dark:bg-white/[0.08] text-zinc-500'
                          }`}
                        >
                          {row.netExposureLots > 0 ? '+' : ''}
                          {row.netExposureLots.toFixed(2)} {bias}
                        </span>
                      </td>
                      <td className={`px-3 ${cellPy} text-right font-mono font-semibold tabular-nums`}>
                        {row.openPositions}
                      </td>
                      <td className={`px-3 ${cellPy} text-right font-mono text-zinc-500 tabular-nums`}>
                        {row.closedTrades}
                      </td>
                      <td className={`px-3 ${cellPy} text-right font-mono font-bold tabular-nums`}>
                        {row.totalVolumeLots.toFixed(2)} L
                      </td>
                      <td
                        className={`px-3 ${cellPy} text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          clientNetPnl >= 0 ? 'text-[#089981]' : 'text-[#E11D48]'
                        }`}
                      >
                        {formatUsdCents(clientNetPnl, { sign: true })}
                      </td>
                      <td
                        className={`px-3 ${cellPy} text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          row.brokerBookPnlCents >= 0 ? 'text-[#947840] dark:text-[#D8BE86]' : 'text-[#E11D48]'
                        }`}
                      >
                        {formatUsdCents(row.brokerBookPnlCents, { sign: true })}
                      </td>
                      <td className={`px-4 ${cellPy} text-right font-mono text-[#089981] tabular-nums whitespace-nowrap`}>
                        {formatUsdCents(row.commissionCents)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dual Leaderboards: Top 10 Profitable Traders & Top 10 Highest-Volume Traders */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <LeaderboardCard
          title="Top 10 Profitable Traders"
          subtitle="Ranked by combined realized + floating P&L · Click any row for User 360"
          icon={Crown}
          rows={topProfitableTraders}
          mode="PNL"
          onInspectUser={onInspectUser}
        />
        <LeaderboardCard
          title="Top 10 Highest-Volume Traders"
          subtitle="Ranked by cumulative traded lots · Click any row for User 360"
          icon={Award}
          rows={topVolumeTraders}
          mode="VOLUME"
          onInspectUser={onInspectUser}
        />
      </div>
    </div>
  );
}

function LeaderboardCard({
  title,
  subtitle,
  icon: Icon,
  rows,
  mode,
  onInspectUser,
}: {
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  rows: AdminTraderLeaderboardRow[];
  mode: 'PNL' | 'VOLUME';
  onInspectUser: (userId: string) => void;
}) {
  return (
    <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
      <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Icon className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
            {title}
          </h3>
          <p className="text-[11px] text-zinc-500">{subtitle}</p>
        </div>
      </div>

      <div className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
        {rows.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-500">
            No trader leaderboard activity yet.
          </div>
        ) : (
          rows.map((t, idx) => {
            const totalPnl = t.realizedPnlCents + t.floatingPnlCents;
            const winRate = t.trades > 0 ? Math.round((t.wins / t.trades) * 100) : 0;
            return (
              <button
                key={t.userId}
                type="button"
                onClick={() => onInspectUser(t.userId)}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-white/[0.04] transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`h-7 w-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                        : idx === 1
                        ? 'bg-zinc-300 dark:bg-zinc-700 text-zinc-900 dark:text-white'
                        : idx === 2
                        ? 'bg-[#947840]/35 dark:bg-[#C8AC70]/35 text-[#947840] dark:text-[#D8BE86]'
                        : 'bg-zinc-100 dark:bg-[#0E0E12] text-zinc-500'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate flex items-center gap-1.5">
                      <span className="truncate">{t.name}</span>
                      {t.kycStatus === 'APPROVED' && (
                        <span className="px-1.5 py-0.2 rounded bg-[#089981]/15 text-[#089981] text-[9px] font-bold shrink-0">
                          KYC
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">
                      {t.email} · {t.trades}t ({winRate}% WR) · {t.openCount} open
                    </div>
                  </div>
                </div>

                <div className="text-right font-mono shrink-0 tabular-nums">
                  {mode === 'PNL' ? (
                    <>
                      <div
                        className={`text-xs font-bold ${
                          totalPnl >= 0 ? 'text-[#089981]' : 'text-[#E11D48]'
                        }`}
                      >
                        {formatUsdCents(totalPnl, { sign: true })}
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        {t.volumeLots.toFixed(2)} L · Bal {formatCompactUsd(t.totalBalanceCents)}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-xs font-bold text-[#947840] dark:text-[#D8BE86]">
                        {t.volumeLots.toFixed(2)} lots
                      </div>
                      <div
                        className={`text-[10px] ${
                          totalPnl >= 0 ? 'text-[#089981]' : 'text-[#E11D48]'
                        }`}
                      >
                        P&amp;L {formatUsdCents(totalPnl, { sign: true })}
                      </div>
                    </>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
