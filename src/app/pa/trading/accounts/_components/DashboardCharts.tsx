'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  PieChart,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { formatUsdCents } from '@/lib/client-api';

export interface EquityCurvePoint {
  date: string;
  balanceCents: number;
  equityCents: number;
  dailyPnlCents: number;
  trades: number;
}

export interface DailyCalendarDay {
  date: string;
  pnlCents: number;
  trades: number;
  wins: number;
  losses: number;
  volume: number;
}

export interface AssetExposureItem {
  category: string;
  openLots: number;
  closedLots: number;
  realizedPnlCents: number;
  floatingPnlCents: number;
  trades: number;
}

export interface DashboardKpis {
  totalBalanceCents: number;
  totalEquityCents: number;
  totalFloatingPnlCents: number;
  totalRealizedCents: number;
  todayPnlCents: number;
  winRate: number;
  profitFactor: number;
  avgWinCents: number;
  avgLossCents: number;
  expectancyCents: number;
  bestTradeCents: number;
  worstTradeCents: number;
  totalTrades: number;
  wins: number;
  losses: number;
  totalClosedLots: number;
  totalOpenVolumeLots: number;
  avgHoldMinutes: number;
  maxDrawdownPct: number;
  openPositionsCount: number;
}

interface DashboardChartsProps {
  equityCurve: EquityCurvePoint[];
  dailyCalendar: DailyCalendarDay[];
  assetExposure: AssetExposureItem[];
  kpis: DashboardKpis;
  hideBalance: boolean;
  loading?: boolean;
}

const SURFACE =
  'bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/75 dark:border-white/[0.075] rounded-2xl shadow-[0_1px_2px_rgba(24,23,21,0.04),0_8px_24px_-18px_rgba(24,23,21,0.14)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.35),0_12px_28px_-18px_rgba(0,0,0,0.65)]';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A773]/60';

const CATEGORY_COLORS: Record<string, { hex: string; label: string }> = {
  FOREX: { hex: '#C2A773', label: 'Forex' },
  METALS: { hex: '#4DA37E', label: 'Metals' },
  CRYPTO: { hex: '#6A8AB8', label: 'Crypto' },
  INDICES: { hex: '#8B78B5', label: 'Indices' },
  ENERGIES: { hex: '#C2865B', label: 'Energies' },
  STOCKS: { hex: '#6499A8', label: 'Stocks' },
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function formatShortDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

function formatCompactUsd(cents: number, hide: boolean, signed = false): string {
  if (hide) return '•••';
  const val = cents / 100;
  const abs = Math.abs(val);
  const prefix = signed ? (val > 0 ? '+' : val < 0 ? '-' : '') : val < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${prefix}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${prefix}$${(abs / 1_000).toFixed(1)}k`;
  if (abs >= 1_000) return `${prefix}$${(abs / 1_000).toFixed(2)}k`;
  return `${prefix}$${abs.toFixed(abs >= 100 ? 0 : 2)}`;
}

function formatHoldDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return '—';
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  return h > 0 ? `${d}d ${h}h` : `${d}d`;
}

function buildSmoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

/* ============================================================================
   1. Interactive Portfolio Equity Curve
   ============================================================================ */
function EquityCurveCard({
  equityCurve,
  hideBalance,
  loading,
}: {
  equityCurve: EquityCurvePoint[];
  hideBalance: boolean;
  loading?: boolean;
}) {
  const [range, setRange] = useState<7 | 14 | 30>(30);
  const [series, setSeries] = useState<'equity' | 'balance'>('equity');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const visible = useMemo(() => {
    if (!equityCurve.length) return [];
    return equityCurve.slice(-range);
  }, [equityCurve, range]);

  const chartData = useMemo(() => {
    const W = 720;
    const H = 240;
    const padL = 12;
    const padR = 12;
    const padT = 24;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    if (visible.length === 0) {
      return {
        W,
        H,
        padL,
        padR,
        padT,
        padB,
        plotW,
        plotH,
        points: [] as { x: number; y: number; valueCents: number; row: EquityCurvePoint }[],
        linePath: '',
        areaPath: '',
        minVal: 0,
        maxVal: 100,
        peakCents: 0,
        peakY: padT,
        deltaCents: 0,
        deltaPct: 0,
        gridLines: [] as { y: number; val: number }[],
      };
    }

    const values = visible.map((d) => (series === 'equity' ? d.equityCents : d.balanceCents));
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const peakCents = rawMax;
    const spread = rawMax - rawMin;
    const margin = spread > 0 ? Math.max(spread * 0.16, 100) : Math.max(Math.abs(rawMax) * 0.08, 5000);
    const minVal = Math.max(0, rawMin - margin);
    const maxVal = rawMax + margin;
    const denom = Math.max(1, maxVal - minVal);

    const points = visible.map((row, i) => {
      const valueCents = series === 'equity' ? row.equityCents : row.balanceCents;
      const x = visible.length === 1 ? padL + plotW / 2 : padL + (i / (visible.length - 1)) * plotW;
      const y = padT + (1 - (valueCents - minVal) / denom) * plotH;
      return { x, y, valueCents, row };
    });

    const linePath = buildSmoothPath(points);
    const baselineY = padT + plotH;
    const areaPath =
      points.length > 1
        ? `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${baselineY} L ${points[0].x.toFixed(2)} ${baselineY} Z`
        : '';

    const peakY = padT + (1 - (peakCents - minVal) / denom) * plotH;
    const firstVal = values[0] ?? 0;
    const lastVal = values[values.length - 1] ?? 0;
    const deltaCents = lastVal - firstVal;
    const deltaPct = firstVal > 0 ? (deltaCents / firstVal) * 100 : 0;

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((frac) => ({
      y: padT + frac * plotH,
      val: maxVal - frac * (maxVal - minVal),
    }));

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      points,
      linePath,
      areaPath,
      minVal,
      maxVal,
      peakCents,
      peakY,
      deltaCents,
      deltaPct,
      gridLines,
    };
  }, [visible, series]);

  const activePoint =
    hoverIdx !== null && chartData.points[hoverIdx] ? chartData.points[hoverIdx] : null;
  const isPositive = chartData.deltaCents >= 0;
  const strokeColor = series === 'equity' ? (isPositive ? '#C2A773' : '#C9626A') : '#4DA37E';

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!chartData.points.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * chartData.W;
    let closest = 0;
    let bestDist = Infinity;
    for (let i = 0; i < chartData.points.length; i++) {
      const dist = Math.abs(chartData.points[i].x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        closest = i;
      }
    }
    setHoverIdx(closest);
  };

  const tooltipLeftPct = activePoint ? (activePoint.x / chartData.W) * 100 : 50;
  const alignRight = tooltipLeftPct > 65;

  return (
    <div className={`${SURFACE} p-4 sm:p-5 flex flex-col justify-between min-w-0`}>
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="h-7 w-7 rounded-lg bg-[#9E8453]/15 border border-[#9E8453]/25 text-[#9A8050] dark:text-[#C2A773] inline-flex items-center justify-center shrink-0">
              <Activity className="w-3.5 h-3.5" />
            </span>
            <h3 className="text-sm font-bold tracking-tight text-stone-900 dark:text-[#F1F0EC]">
              Portfolio {series === 'equity' ? 'Equity' : 'Balance'} Curve
            </h3>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                isPositive
                  ? 'bg-[#4DA37E]/14 text-[#347D5F] dark:text-[#6AB896] border border-[#4DA37E]/25'
                  : 'bg-[#C9626A]/14 text-[#A1454D] dark:text-[#D98289] border border-[#C9626A]/25'
              }`}
            >
              {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              <span>
                {formatUsdCents(chartData.deltaCents, { hide: hideBalance, sign: true })}
              </span>
              {!hideBalance && (
                <span className="opacity-80">
                  ({chartData.deltaPct >= 0 ? '+' : ''}
                  {chartData.deltaPct.toFixed(2)}%)
                </span>
              )}
            </span>
          </div>
          <p className="text-[11px] text-stone-500 dark:text-[#98968F] mt-1">
            Hover or tap timeline to inspect daily net liquidity &amp; realized performance
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Equity vs Balance Toggle */}
          <div className="inline-flex items-center p-0.5 rounded-xl bg-stone-200/80 dark:bg-[#1A1A21] border border-stone-300/75 dark:border-white/[0.08]">
            {(['equity', 'balance'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSeries(mode)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition-all cursor-pointer ${FOCUS_RING} ${
                  series === mode
                    ? 'bg-[#9A8050] text-[#FAF9F6] shadow-sm'
                    : 'text-stone-600 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* 7D | 14D | 30D Range Pills */}
          <div className="inline-flex items-center p-0.5 rounded-xl bg-stone-200/80 dark:bg-[#1A1A21] border border-stone-300/75 dark:border-white/[0.08]">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setRange(d);
                  setHoverIdx(null);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold tabular-nums transition-all cursor-pointer ${FOCUS_RING} ${
                  range === d
                    ? 'bg-[#FAF9F7] dark:bg-[#272730] text-stone-900 dark:text-[#F1F0EC] shadow-sm border border-stone-300/70 dark:border-white/[0.09]'
                    : 'text-stone-600 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
                }`}
              >
                {d}D
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SVG Chart Area */}
      {loading && visible.length === 0 ? (
        <div className="h-[240px] rounded-xl bg-stone-200/60 dark:bg-white/[0.03] animate-pulse" />
      ) : visible.length === 0 ? (
        <div className="h-[240px] rounded-xl border border-dashed border-stone-300 dark:border-white/[0.08] flex flex-col items-center justify-center text-center px-4">
          <BarChart3 className="w-6 h-6 text-stone-400 dark:text-[#6E6C66] mb-2" />
          <p className="text-xs font-medium text-stone-500 dark:text-[#98968F]">
            No equity telemetry available for this scope yet.
          </p>
        </div>
      ) : (
        <div className="relative w-full select-none">
          {/* Peak Watermark Pill */}
          <div className="flex items-center justify-between text-[10.5px] mb-1.5 px-1">
            <span className="inline-flex items-center gap-1.5 text-stone-500 dark:text-[#98968F] font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C2A773]" />
              <span>
                Peak {series === 'equity' ? 'Equity' : 'Balance'}:{' '}
                <strong className="text-stone-900 dark:text-[#F1F0EC] tabular-nums">
                  {formatUsdCents(chartData.peakCents, { hide: hideBalance })}
                </strong>
              </span>
            </span>
            <span className="text-stone-400 dark:text-[#7A7872] tabular-nums">
              {formatShortDate(visible[0].date)} — {formatShortDate(visible[visible.length - 1].date)}
            </span>
          </div>

          <div className="relative h-[220px] sm:h-[245px] w-full">
            <svg
              viewBox={`0 0 ${chartData.W} ${chartData.H}`}
              className="w-full h-full overflow-visible touch-none cursor-crosshair"
              onPointerMove={handlePointerMove}
              onPointerDown={handlePointerMove}
              onPointerLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id="gtEquityGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokeColor} stopOpacity="0.32" />
                  <stop offset="75%" stopColor={strokeColor} stopOpacity="0.06" />
                  <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines & Y labels */}
              {chartData.gridLines.map((gl, idx) => (
                <g key={idx}>
                  <line
                    x1={chartData.padL}
                    x2={chartData.W - chartData.padR}
                    y1={gl.y}
                    y2={gl.y}
                    className="stroke-stone-300/60 dark:stroke-white/[0.06]"
                    strokeDasharray="3 4"
                    strokeWidth="1"
                  />
                  <text
                    x={chartData.W - chartData.padR}
                    y={gl.y - 4}
                    textAnchor="end"
                    className="fill-stone-400 dark:fill-[#7D7B75] text-[9.5px] font-medium tabular-nums"
                  >
                    {formatCompactUsd(gl.val, hideBalance)}
                  </text>
                </g>
              ))}

              {/* Peak Reference Hairline */}
              <line
                x1={chartData.padL}
                x2={chartData.W - chartData.padR}
                y1={chartData.peakY}
                y2={chartData.peakY}
                stroke="#C2A773"
                strokeOpacity="0.45"
                strokeDasharray="5 5"
                strokeWidth="1"
              />

              {/* Area Fill */}
              {chartData.areaPath && (
                <path d={chartData.areaPath} fill="url(#gtEquityGrad)" />
              )}

              {/* Smooth Curve Line */}
              {chartData.linePath && (
                <path
                  d={chartData.linePath}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* End Live Dot */}
              {chartData.points.length > 0 && (
                <g>
                  <circle
                    cx={chartData.points[chartData.points.length - 1].x}
                    cy={chartData.points[chartData.points.length - 1].y}
                    r="6"
                    fill={strokeColor}
                    fillOpacity="0.22"
                  />
                  <circle
                    cx={chartData.points[chartData.points.length - 1].x}
                    cy={chartData.points[chartData.points.length - 1].y}
                    r="3.2"
                    fill={strokeColor}
                  />
                </g>
              )}

              {/* Interactive Hover Crosshair */}
              {activePoint && (
                <g>
                  <line
                    x1={activePoint.x}
                    x2={activePoint.x}
                    y1={chartData.padT}
                    y2={chartData.padT + chartData.plotH}
                    stroke="#C2A773"
                    strokeOpacity="0.7"
                    strokeDasharray="3 3"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r="8"
                    fill={strokeColor}
                    fillOpacity="0.24"
                  />
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r="4"
                    fill={strokeColor}
                    stroke="#141418"
                    strokeWidth="1.5"
                  />
                </g>
              )}

              {/* Bottom X-axis Date Ticks */}
              {chartData.points
                .filter((_, idx, arr) => {
                  if (arr.length <= 7) return true;
                  const step = Math.ceil(arr.length / 6);
                  return idx === 0 || idx === arr.length - 1 || idx % step === 0;
                })
                .map((pt) => (
                  <text
                    key={pt.row.date}
                    x={pt.x}
                    y={chartData.H - 4}
                    textAnchor="middle"
                    className="fill-stone-400 dark:fill-[#7D7B75] text-[9.5px] font-medium"
                  >
                    {formatShortDate(pt.row.date)}
                  </text>
                ))}
            </svg>

            {/* Hover Floating Tooltip */}
            {activePoint && (
              <div
                style={{
                  left: `${Math.min(Math.max(tooltipLeftPct, 6), 94)}%`,
                  transform: alignRight ? 'translateX(-105%)' : 'translateX(8px)',
                }}
                className="pointer-events-none absolute top-2 z-20 min-w-[172px] rounded-xl bg-[#141418]/95 dark:bg-[#0C0C0E]/95 text-[#F1F0EC] border border-[#C2A773]/35 shadow-xl px-3 py-2.5 backdrop-blur-md"
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#C2A773]">
                  {formatShortDate(activePoint.row.date)} · {activePoint.row.date}
                </div>
                <div className="mt-1.5 space-y-1 text-[11px]">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#98968F]">Equity</span>
                    <span className="font-bold tabular-nums">
                      {formatUsdCents(activePoint.row.equityCents, { hide: hideBalance })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#98968F]">Balance</span>
                    <span className="font-semibold tabular-nums text-[#D8D5CD]">
                      {formatUsdCents(activePoint.row.balanceCents, { hide: hideBalance })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-1 border-t border-white/[0.08]">
                    <span className="text-[#98968F]">Daily P&amp;L</span>
                    <span
                      className={`font-bold tabular-nums ${
                        activePoint.row.dailyPnlCents > 0
                          ? 'text-[#6AB896]'
                          : activePoint.row.dailyPnlCents < 0
                          ? 'text-[#D98289]'
                          : 'text-[#D8D5CD]'
                      }`}
                    >
                      {formatUsdCents(activePoint.row.dailyPnlCents, { hide: hideBalance, sign: true })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#98968F]">Trades</span>
                    <span className="font-semibold tabular-nums">{activePoint.row.trades}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   2. Monthly P&L Calendar Heatmap
   ============================================================================ */
function MonthlyCalendarCard({
  dailyCalendar,
  hideBalance,
}: {
  dailyCalendar: DailyCalendarDay[];
  hideBalance: boolean;
}) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getUTCFullYear());
  const [viewMonth, setViewMonth] = useState(now.getUTCMonth()); // 0-indexed
  const [selectedDay, setSelectedDay] = useState<DailyCalendarDay | null>(null);

  const dayMap = useMemo(() => {
    const m = new Map<string, DailyCalendarDay>();
    for (const d of dailyCalendar) m.set(d.date, d);
    return m;
  }, [dailyCalendar]);

  const monthData = useMemo(() => {
    const first = new Date(Date.UTC(viewYear, viewMonth, 1));
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    // Convert JS Sunday=0 to Monday=0
    const startOffset = (first.getUTCDay() + 6) % 7;

    const cells: ({ day: number; iso: string; data: DailyCalendarDay | null } | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);

    let monthPnlCents = 0;
    let greenDays = 0;
    let redDays = 0;
    let maxAbs = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(viewMonth + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      const iso = `${viewYear}-${mm}-${dd}`;
      const info = dayMap.get(iso) || null;
      if (info) {
        monthPnlCents += info.pnlCents;
        if (info.pnlCents > 0) greenDays += 1;
        else if (info.pnlCents < 0) redDays += 1;
        maxAbs = Math.max(maxAbs, Math.abs(info.pnlCents));
      }
      cells.push({ day: d, iso, data: info });
    }

    const label = new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(first);

    return { cells, monthPnlCents, greenDays, redDays, maxAbs, label };
  }, [viewYear, viewMonth, dayMap]);

  const todayIso = now.toISOString().slice(0, 10);

  const goPrev = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
    setSelectedDay(null);
  };

  const goNext = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
    setSelectedDay(null);
  };

  const getCellStyle = (data: DailyCalendarDay | null) => {
    if (!data || data.trades === 0) {
      return 'bg-stone-100/75 dark:bg-[#19191F] border-stone-200/80 dark:border-white/[0.05] text-stone-500 dark:text-[#7E7C76]';
    }
    const ratio = monthData.maxAbs > 0 ? Math.abs(data.pnlCents) / monthData.maxAbs : 0.5;
    if (data.pnlCents > 0) {
      if (ratio >= 0.66) {
        return 'bg-[#3B8C6B]/28 dark:bg-[#4DA37E]/30 border-[#4DA37E]/50 text-[#1F5C43] dark:text-[#86D9B4]';
      }
      if (ratio >= 0.3) {
        return 'bg-[#3B8C6B]/18 dark:bg-[#4DA37E]/18 border-[#4DA37E]/35 text-[#286C50] dark:text-[#6AB896]';
      }
      return 'bg-[#3B8C6B]/10 dark:bg-[#4DA37E]/10 border-[#4DA37E]/22 text-[#347D5F] dark:text-[#6AB896]';
    }
    if (data.pnlCents < 0) {
      if (ratio >= 0.66) {
        return 'bg-[#C9626A]/28 dark:bg-[#C9626A]/30 border-[#C9626A]/50 text-[#862F37] dark:text-[#F09EA5]';
      }
      if (ratio >= 0.3) {
        return 'bg-[#C9626A]/18 dark:bg-[#C9626A]/18 border-[#C9626A]/35 text-[#983B43] dark:text-[#DF8990]';
      }
      return 'bg-[#C9626A]/10 dark:bg-[#C9626A]/10 border-[#C9626A]/22 text-[#A1454D] dark:text-[#D98289]';
    }
    return 'bg-[#9E8453]/12 border-[#9E8453]/30 text-[#856D41] dark:text-[#C2A773]';
  };

  return (
    <div className={`${SURFACE} p-4 sm:p-5 flex flex-col justify-between min-w-0`}>
      <div>
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-7 w-7 rounded-lg bg-[#9E8453]/15 border border-[#9E8453]/25 text-[#9A8050] dark:text-[#C2A773] inline-flex items-center justify-center shrink-0">
              <CalendarIcon className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold tracking-tight text-stone-900 dark:text-[#F1F0EC] truncate">
                Monthly P&amp;L Heatmap
              </h3>
              <div className="flex items-center gap-2 text-[10.5px] text-stone-500 dark:text-[#98968F]">
                <span className="tabular-nums font-semibold text-[#347D5F] dark:text-[#6AB896]">
                  {monthData.greenDays}W
                </span>
                <span>·</span>
                <span className="tabular-nums font-semibold text-[#A1454D] dark:text-[#D98289]">
                  {monthData.redDays}L
                </span>
                <span>·</span>
                <span
                  className={`tabular-nums font-bold ${
                    monthData.monthPnlCents >= 0
                      ? 'text-[#347D5F] dark:text-[#6AB896]'
                      : 'text-[#A1454D] dark:text-[#D98289]'
                  }`}
                >
                  {formatUsdCents(monthData.monthPnlCents, { hide: hideBalance, sign: true })}
                </span>
              </div>
            </div>
          </div>

          {/* Month Nav */}
          <div className="inline-flex items-center gap-1 rounded-xl bg-stone-200/75 dark:bg-[#1A1A21] border border-stone-300/75 dark:border-white/[0.08] p-0.5 shrink-0">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous month"
              className={`h-7 w-7 rounded-lg inline-flex items-center justify-center text-stone-600 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC] hover:bg-stone-300/60 dark:hover:bg-white/[0.07] transition-colors cursor-pointer ${FOCUS_RING}`}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-bold text-stone-900 dark:text-[#F1F0EC] whitespace-nowrap">
              {monthData.label}
            </span>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next month"
              className={`h-7 w-7 rounded-lg inline-flex items-center justify-center text-stone-600 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC] hover:bg-stone-300/60 dark:hover:bg-white/[0.07] transition-colors cursor-pointer ${FOCUS_RING}`}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Weekday Labels */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5 mb-1.5">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className="text-center text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-[#7D7B75] py-0.5"
            >
              {wd}
            </div>
          ))}
        </div>

        {/* Day Cells */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {monthData.cells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="h-[46px] sm:h-[52px]" />;
            }
            const isToday = cell.iso === todayIso;
            const isSelected = selectedDay?.date === cell.iso;
            const hasTrades = Boolean(cell.data && cell.data.trades > 0);
            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() =>
                  setSelectedDay(
                    cell.data ?? {
                      date: cell.iso,
                      pnlCents: 0,
                      trades: 0,
                      wins: 0,
                      losses: 0,
                      volume: 0,
                    }
                  )
                }
                className={`h-[46px] sm:h-[52px] rounded-xl border p-1 flex flex-col justify-between text-left transition-all cursor-pointer overflow-hidden ${FOCUS_RING} ${getCellStyle(
                  cell.data
                )} ${isToday ? 'ring-1 ring-[#C2A773]' : ''} ${
                  isSelected ? 'ring-2 ring-[#C2A773] scale-[1.02]' : 'hover:border-[#C2A773]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-0.5 leading-none">
                  <span className="text-[10px] font-bold tabular-nums opacity-85">{cell.day}</span>
                  {hasTrades && (
                    <span className="text-[8.5px] font-semibold tabular-nums opacity-75 hidden sm:inline">
                      {cell.data!.trades}t
                    </span>
                  )}
                </div>
                {hasTrades ? (
                  <div className="text-[9px] sm:text-[10px] font-extrabold tabular-nums truncate leading-tight">
                    {formatCompactUsd(cell.data!.pnlCents, hideBalance, true)}
                  </div>
                ) : (
                  <div className="text-[9px] opacity-30 leading-tight">—</div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline Selected Day Detail Bar */}
      {selectedDay && (
        <div className="mt-3.5 rounded-xl bg-stone-200/70 dark:bg-[#191920] border border-[#C2A773]/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
            <span className="font-bold text-[#856D41] dark:text-[#C2A773] tabular-nums">
              {formatShortDate(selectedDay.date)}
            </span>
            <span
              className={`font-extrabold tabular-nums ${
                selectedDay.pnlCents > 0
                  ? 'text-[#347D5F] dark:text-[#6AB896]'
                  : selectedDay.pnlCents < 0
                  ? 'text-[#A1454D] dark:text-[#D98289]'
                  : 'text-stone-600 dark:text-[#98968F]'
              }`}
            >
              {formatUsdCents(selectedDay.pnlCents, { hide: hideBalance, sign: true })}
            </span>
            <span className="text-stone-600 dark:text-[#B5B2AA] tabular-nums">
              {selectedDay.trades} {selectedDay.trades === 1 ? 'trade' : 'trades'} ({selectedDay.wins}W / {selectedDay.losses}L)
            </span>
            <span className="text-stone-500 dark:text-[#98968F] tabular-nums">
              {selectedDay.volume.toFixed(2)} lots
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedDay(null)}
            aria-label="Close day detail"
            className={`h-6 w-6 rounded-full hover:bg-stone-300/70 dark:hover:bg-white/[0.08] inline-flex items-center justify-center text-stone-500 dark:text-[#98968F] cursor-pointer ${FOCUS_RING}`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   3. Asset Class Exposure Donut & Institutional Risk/Reward Scorecard
   ============================================================================ */
function ExposureAndScorecard({
  assetExposure,
  kpis,
  hideBalance,
}: {
  assetExposure: AssetExposureItem[];
  kpis: DashboardKpis;
  hideBalance: boolean;
}) {
  const [hoveredCat, setHoveredCat] = useState<string | null>(null);

  const slices = useMemo(() => {
    const weighted = assetExposure
      .map((item) => ({
        ...item,
        totalLots: Number((item.openLots + item.closedLots).toFixed(2)),
        meta: CATEGORY_COLORS[item.category] || { hex: '#9A8050', label: item.category },
      }))
      .filter((item) => item.totalLots > 0 || item.trades > 0)
      .sort((a, b) => b.totalLots - a.totalLots);

    const sumLots = weighted.reduce((s, item) => s + Math.max(item.totalLots, 0.01), 0);
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    return {
      radius,
      circumference,
      totalLots: weighted.reduce((s, i) => s + i.totalLots, 0),
      items: weighted.map((item) => {
        const share = sumLots > 0 ? Math.max(item.totalLots, 0.01) / sumLots : 0;
        const dash = share * circumference;
        const sliceOffset = offset;
        offset += dash;
        return {
          ...item,
          pct: Number((share * 100).toFixed(1)),
          dash,
          offset: sliceOffset,
        };
      }),
    };
  }, [assetExposure]);

  const activeSlice =
    slices.items.find((s) => s.category === hoveredCat) || null;

  const avgWin = Math.max(0, kpis.avgWinCents);
  const avgLoss = Math.max(0, kpis.avgLossCents);
  const avgSum = avgWin + avgLoss;
  const winBarPct = avgSum > 0 ? (avgWin / avgSum) * 100 : 50;
  const rrRatio = avgLoss > 0 ? (avgWin / avgLoss).toFixed(2) : avgWin > 0 ? '∞' : '0.00';

  const ddClamped = Math.min(100, Math.max(0, kpis.maxDrawdownPct));
  const ddColor =
    ddClamped >= 15
      ? 'bg-[#C9626A]'
      : ddClamped >= 7
      ? 'bg-[#C2A773]'
      : 'bg-[#4DA37E]';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Left: Asset Class Exposure Donut */}
      <div className={`${SURFACE} p-4 sm:p-5 flex flex-col justify-between min-w-0`}>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-7 w-7 rounded-lg bg-[#9E8453]/15 border border-[#9E8453]/25 text-[#9A8050] dark:text-[#C2A773] inline-flex items-center justify-center shrink-0">
              <PieChart className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold tracking-tight text-stone-900 dark:text-[#F1F0EC] truncate">
                Asset Class Exposure
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-[#98968F] truncate">
                Volume distribution &amp; realized P&amp;L by instrument class
              </p>
            </div>
          </div>
          <span className="text-[11px] font-bold tabular-nums text-stone-500 dark:text-[#98968F] shrink-0">
            {slices.totalLots.toFixed(2)} lots
          </span>
        </div>

        {slices.items.length === 0 ? (
          <div className="flex-1 min-h-[175px] rounded-xl border border-dashed border-stone-300 dark:border-white/[0.08] flex flex-col items-center justify-center text-center px-4">
            <PieChart className="w-6 h-6 text-stone-400 dark:text-[#6E6C66] mb-2" />
            <p className="text-xs text-stone-500 dark:text-[#98968F]">
              No asset exposure recorded yet. Open or close a trade to view breakdown.
            </p>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-5">
            {/* SVG Donut */}
            <div className="relative h-[164px] w-[164px] shrink-0">
              <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r={slices.radius}
                  fill="none"
                  className="stroke-stone-200 dark:stroke-white/[0.06]"
                  strokeWidth="18"
                />
                {slices.items.map((sl) => {
                  const active = hoveredCat === sl.category;
                  return (
                    <circle
                      key={sl.category}
                      cx="80"
                      cy="80"
                      r={slices.radius}
                      fill="none"
                      stroke={sl.meta.hex}
                      strokeWidth={active ? 22 : 18}
                      strokeDasharray={`${Math.max(0, sl.dash - 2)} ${slices.circumference}`}
                      strokeDashoffset={-sl.offset}
                      strokeLinecap="butt"
                      className="transition-all duration-200 cursor-pointer"
                      onMouseEnter={() => setHoveredCat(sl.category)}
                      onMouseLeave={() => setHoveredCat(null)}
                      onClick={() =>
                        setHoveredCat((prev) => (prev === sl.category ? null : sl.category))
                      }
                    />
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                {activeSlice ? (
                  <>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                      {activeSlice.meta.label}
                    </span>
                    <span className="text-lg font-extrabold tabular-nums text-stone-900 dark:text-[#F1F0EC]">
                      {activeSlice.pct}%
                    </span>
                    <span className="text-[10px] font-semibold tabular-nums text-stone-500 dark:text-[#98968F]">
                      {activeSlice.totalLots.toFixed(2)} lots
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                      Total Vol
                    </span>
                    <span className="text-lg font-extrabold tabular-nums text-stone-900 dark:text-[#F1F0EC]">
                      {slices.totalLots.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-stone-500 dark:text-[#98968F]">
                      {slices.items.length} {slices.items.length === 1 ? 'class' : 'classes'}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Interactive Legend */}
            <div className="flex-1 w-full space-y-2 min-w-0">
              {slices.items.map((sl) => {
                const active = hoveredCat === sl.category;
                const pnl = sl.realizedPnlCents;
                return (
                  <button
                    key={sl.category}
                    type="button"
                    onMouseEnter={() => setHoveredCat(sl.category)}
                    onMouseLeave={() => setHoveredCat(null)}
                    onClick={() =>
                      setHoveredCat((prev) => (prev === sl.category ? null : sl.category))
                    }
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${FOCUS_RING} ${
                      active
                        ? 'bg-stone-200/75 dark:bg-white/[0.06] border-[#C2A773]/45'
                        : 'bg-stone-100/60 dark:bg-[#19191F]/80 border-stone-200/75 dark:border-white/[0.05] hover:border-stone-300 dark:hover:border-white/[0.1]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: sl.meta.hex }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-stone-900 dark:text-[#F1F0EC] truncate">
                          {sl.meta.label}
                        </div>
                        <div className="text-[10px] text-stone-500 dark:text-[#98968F] tabular-nums">
                          {sl.totalLots.toFixed(2)} lots · {sl.trades} {sl.trades === 1 ? 'trade' : 'trades'}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-bold tabular-nums text-stone-900 dark:text-[#F1F0EC]">
                        {sl.pct}%
                      </div>
                      <div
                        className={`text-[10.5px] font-semibold tabular-nums ${
                          pnl > 0
                            ? 'text-[#347D5F] dark:text-[#6AB896]'
                            : pnl < 0
                            ? 'text-[#A1454D] dark:text-[#D98289]'
                            : 'text-stone-500 dark:text-[#98968F]'
                        }`}
                      >
                        {formatUsdCents(pnl, { hide: hideBalance, sign: true })}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Right: Institutional Risk/Reward Performance Scorecard */}
      <div className={`${SURFACE} p-4 sm:p-5 flex flex-col justify-between min-w-0`}>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-7 w-7 rounded-lg bg-[#9E8453]/15 border border-[#9E8453]/25 text-[#9A8050] dark:text-[#C2A773] inline-flex items-center justify-center shrink-0">
              <Award className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold tracking-tight text-stone-900 dark:text-[#F1F0EC] truncate">
                Risk &amp; Performance Telemetry
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-[#98968F] truncate">
                Execution quality across {kpis.totalTrades} closed {kpis.totalTrades === 1 ? 'trade' : 'trades'}
              </p>
            </div>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#9E8453]/15 text-[#856D41] dark:text-[#C2A773] border border-[#9E8453]/30 tabular-nums shrink-0">
            PF {kpis.profitFactor.toFixed(2)}
          </span>
        </div>

        <div className="space-y-3.5">
          {/* Win / Loss Visual Bar */}
          <div className="rounded-xl bg-stone-100/75 dark:bg-[#19191F] border border-stone-200/80 dark:border-white/[0.06] p-3">
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="font-semibold text-[#347D5F] dark:text-[#6AB896] tabular-nums">
                Wins: {kpis.wins} ({kpis.winRate.toFixed(1)}%)
              </span>
              <span className="font-semibold text-[#A1454D] dark:text-[#D98289] tabular-nums">
                Losses: {kpis.losses} ({kpis.totalTrades > 0 ? (100 - kpis.winRate).toFixed(1) : '0.0'}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-stone-300/70 dark:bg-white/[0.08] overflow-hidden flex">
              <div
                className="h-full bg-[#4DA37E] transition-all duration-300"
                style={{ width: `${kpis.totalTrades > 0 ? kpis.winRate : 50}%` }}
              />
              <div
                className="h-full bg-[#C9626A] transition-all duration-300"
                style={{ width: `${kpis.totalTrades > 0 ? Math.max(0, 100 - kpis.winRate) : 50}%` }}
              />
            </div>
          </div>

          {/* Avg Win vs Avg Loss Bar */}
          <div className="rounded-xl bg-stone-100/75 dark:bg-[#19191F] border border-stone-200/80 dark:border-white/[0.06] p-3">
            <div className="flex items-center justify-between text-[11px] mb-1.5 gap-2">
              <span className="text-stone-500 dark:text-[#98968F] font-medium">
                Avg Win:{' '}
                <strong className="text-[#347D5F] dark:text-[#6AB896] tabular-nums">
                  {formatUsdCents(avgWin, { hide: hideBalance, sign: true })}
                </strong>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A8050] dark:text-[#C2A773] tabular-nums">
                R:R {rrRatio}
              </span>
              <span className="text-stone-500 dark:text-[#98968F] font-medium">
                Avg Loss:{' '}
                <strong className="text-[#A1454D] dark:text-[#D98289] tabular-nums">
                  {formatUsdCents(-avgLoss, { hide: hideBalance })}
                </strong>
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-stone-300/70 dark:bg-white/[0.08] overflow-hidden flex">
              <div
                className="h-full bg-gradient-to-r from-[#4DA37E] to-[#6AB896]"
                style={{ width: `${winBarPct}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-[#C9626A] to-[#A1454D]"
                style={{ width: `${100 - winBarPct}%` }}
              />
            </div>
          </div>

          {/* 4-Tile Metrics Matrix */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-stone-100/75 dark:bg-[#19191F] border border-stone-200/80 dark:border-white/[0.06] p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                Expectancy / Trade
              </div>
              <div
                className={`text-sm font-extrabold tabular-nums mt-0.5 ${
                  kpis.expectancyCents >= 0
                    ? 'text-[#347D5F] dark:text-[#6AB896]'
                    : 'text-[#A1454D] dark:text-[#D98289]'
                }`}
              >
                {formatUsdCents(kpis.expectancyCents, { hide: hideBalance, sign: true })}
              </div>
            </div>

            <div className="rounded-xl bg-stone-100/75 dark:bg-[#19191F] border border-stone-200/80 dark:border-white/[0.06] p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                <Clock className="w-3 h-3" />
                <span>Avg Hold Time</span>
              </div>
              <div className="text-sm font-extrabold tabular-nums text-stone-900 dark:text-[#F1F0EC] mt-0.5">
                {formatHoldDuration(kpis.avgHoldMinutes)}
              </div>
            </div>

            <div className="rounded-xl bg-stone-100/75 dark:bg-[#19191F] border border-stone-200/80 dark:border-white/[0.06] p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                Best / Worst Trade
              </div>
              <div className="flex items-center gap-1.5 text-xs font-extrabold tabular-nums mt-0.5 flex-wrap">
                <span className="text-[#347D5F] dark:text-[#6AB896]">
                  {formatCompactUsd(kpis.bestTradeCents, hideBalance, true)}
                </span>
                <span className="text-stone-400">/</span>
                <span className="text-[#A1454D] dark:text-[#D98289]">
                  {formatCompactUsd(kpis.worstTradeCents, hideBalance, true)}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-stone-100/75 dark:bg-[#19191F] border border-stone-200/80 dark:border-white/[0.06] p-2.5">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                <span className="inline-flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3" />
                  <span>Max Drawdown</span>
                </span>
                <span className="tabular-nums font-bold text-stone-900 dark:text-[#F1F0EC]">
                  {kpis.maxDrawdownPct.toFixed(2)}%
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-stone-300/70 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${ddColor}`}
                  style={{ width: `${Math.max(4, ddClamped)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DashboardCharts({
  equityCurve,
  dailyCalendar,
  assetExposure,
  kpis,
  hideBalance,
  loading,
}: DashboardChartsProps) {
  return (
    <div className="space-y-4 min-w-0">
      <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-4">
        <EquityCurveCard equityCurve={equityCurve} hideBalance={hideBalance} loading={loading} />
        <MonthlyCalendarCard dailyCalendar={dailyCalendar} hideBalance={hideBalance} />
      </div>
      <ExposureAndScorecard assetExposure={assetExposure} kpis={kpis} hideBalance={hideBalance} />
    </div>
  );
}
