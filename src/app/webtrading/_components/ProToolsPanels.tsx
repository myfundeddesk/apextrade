'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  BellRing,
  Calculator,
  Calendar,
  Check,
  ExternalLink,
  Gauge,
  Keyboard,
  Newspaper,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { InstrumentIcon } from '@/components/InstrumentIcon';
import type { AccountMode, AccountType, Side } from '@/lib/types';

// ===== Shared Institutional Terminal Types =====

export interface InstrumentSpec {
  symbol: string;
  contractSize: number;
  quoteCurrency?: string;
  digits?: number;
  category?: string;
}

export interface QuoteItem {
  symbol: string;
  name: string;
  category: string;
  digits: number;
  contractSize?: number;
  bid: number;
  ask: number;
  mid: number;
  spread: number;
  changePct: number;
  high: number | null;
  low: number | null;
  marketOpen: boolean;
  updatedAt: number;
}

export interface AccountItem {
  id: string;
  number: number;
  type: AccountType;
  mode: AccountMode;
  leverage: number;
  balanceCents: number;
  nickname: string | null;
  metrics?: {
    equityCents: number;
    usedMarginCents: number;
    freeMarginCents: number;
    floatingCents: number;
    marginLevel: number | null;
  };
}

export interface OpenPositionItem {
  id: string;
  ticket: number;
  accountId: string;
  accountNumber: number;
  symbol: string;
  side: Side;
  volume: number;
  openPrice: number;
  currentPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  profitCents: number;
  commissionCents: number;
  marginCents: number;
  digits: number;
  openedAt: string;
}

export interface PendingOrderItem {
  id: string;
  ticket: number;
  accountId: string;
  symbol: string;
  side: Side;
  orderType: 'LIMIT' | 'STOP';
  price: number;
  volume: number;
  stopLoss: number | null;
  takeProfit: number | null;
  createdAt: string;
}

export interface ClosedPositionItem {
  id: string;
  ticket: number;
  accountId: string;
  symbol: string;
  side: Side;
  volume: number;
  openPrice: number;
  closePrice: number | null;
  profitCents: number;
  commissionCents?: number;
  closeReason: string | null;
  closedAt: string | null;
}

export interface TerminalControls {
  ordersEnabled: boolean;
  ordersOffMessage: string;
  buyEnabled: boolean;
  sellEnabled: boolean;
  pendingOrdersEnabled: boolean;
  maxLotsPerOrder: number | null;
}

export interface CalendarEventItem {
  title: string;
  country: string;
  date: string;
  impact: string;
  forecast: string;
  previous: string;
}

export interface NewsArticleItem {
  id: string;
  title: string;
  link: string;
  pubDate: string;
  source: string;
  summary: string;
  category: string;
}

export interface PriceAlertItem {
  id: string;
  symbol: string;
  condition: 'ABOVE' | 'BELOW';
  targetPrice: number;
  note: string;
  createdAt: number;
  triggeredAt: number | null;
}

export interface ActivityLogItem {
  id: string;
  time: number;
  kind: 'ORDER' | 'CLOSE' | 'MODIFY' | 'ALERT' | 'SYSTEM';
  level: 'ok' | 'err' | 'info';
  message: string;
  symbol?: string;
}

export interface TapePrint {
  id: string;
  symbol: string;
  price: number;
  size: number;
  side: Side;
  timeStr: string;
}

export type ChartLayoutMode = '1' | '2-v' | '2-h' | '4';
export type ChartInterval = '1' | '5' | '15' | '60' | '240' | '1D';

export interface ChartPane {
  id: string;
  symbol: string;
  interval: ChartInterval;
}

// ===== Shared Pure Math & Formatting Helpers =====

export function fallbackContractSize(symbol: string, category?: string): number {
  const sym = symbol.toUpperCase();
  if (sym === 'XAUUSD') return 100;
  if (sym === 'XAGUSD') return 5000;
  if (sym === 'USOIL' || sym === 'UKOIL' || category?.toUpperCase() === 'ENERGIES') return 1000;
  const cat = category?.toUpperCase();
  if (cat === 'CRYPTO' || cat === 'STOCKS' || cat === 'INDICES') return 1;
  return 100000;
}

export function inferQuoteCurrency(symbol: string, category?: string): string {
  const sym = symbol.toUpperCase();
  if (category?.toUpperCase() === 'FOREX' && sym.length === 6) {
    return sym.slice(3);
  }
  return 'USD';
}

export function convertToUsdClient(
  amount: number,
  currency: string,
  quoteMap: Map<string, QuoteItem>
): number | null {
  const ccy = (currency || 'USD').toUpperCase();
  if (ccy === 'USD') return amount;
  const direct = quoteMap.get(`${ccy}USD`);
  if (direct && direct.mid > 0) return amount * direct.mid;
  const inverse = quoteMap.get(`USD${ccy}`);
  if (inverse && inverse.mid > 0) return amount / inverse.mid;
  return null;
}

export function getPriceStep(digits: number): number {
  if (digits >= 5) return 0.0001;
  if (digits === 4) return 0.0001;
  if (digits === 3) return 0.01;
  if (digits === 2) return 0.1;
  return 1;
}

export function getPipSize(symbol: string, digits: number, category?: string): number {
  const sym = symbol.toUpperCase();
  const cat = category?.toUpperCase();
  if (sym.includes('JPY')) return 0.01;
  if (cat === 'FOREX') return digits >= 4 ? 0.0001 : 0.01;
  if (sym === 'XAUUSD') return 0.1;
  if (sym === 'XAGUSD') return 0.01;
  if (cat === 'CRYPTO') return digits >= 2 ? 1 : 0.1;
  if (cat === 'INDICES') return 1;
  if (cat === 'ENERGIES') return 0.01;
  return digits >= 4 ? 0.0001 : digits === 2 ? 0.1 : 1;
}

export function formatRelativeTime(dateStr: string): string {
  const ts = new Date(dateStr).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.round((Date.now() - ts) / 60000);
  if (diffMin < 0) {
    const ahead = Math.abs(diffMin);
    if (ahead < 60) return `in ${ahead}m`;
    if (ahead < 1440) return `in ${Math.round(ahead / 60)}h`;
    return `in ${Math.round(ahead / 1440)}d`;
  }
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffMin < 1440) return `${Math.round(diffMin / 60)}h ago`;
  return `${Math.round(diffMin / 1440)}d ago`;
}

// ===== 1. Risk % / Risk $ Auto-Lot Size Calculator =====

interface RiskCalculatorPanelProps {
  activeQuote: QuoteItem | null;
  activeSymbol: string;
  side: Side;
  equityCents: number;
  freeMarginCents: number;
  leverage: number;
  contractSize: number;
  quoteCurrency: string;
  quoteMap: Map<string, QuoteItem>;
  maxAllowedLots: number;
  currentSlPrice?: string;
  compact?: boolean;
  onApply: (payload: { lots: string; stopLoss?: string; takeProfit?: string }) => void;
}

export const RiskCalculatorPanel = React.memo(function RiskCalculatorPanel({
  activeQuote,
  activeSymbol,
  side,
  equityCents,
  freeMarginCents,
  leverage,
  contractSize,
  quoteCurrency,
  quoteMap,
  maxAllowedLots,
  currentSlPrice,
  compact = false,
  onApply,
}: RiskCalculatorPanelProps) {
  const [riskMode, setRiskMode] = useState<'PCT' | 'USD'>('PCT');
  const [riskPct, setRiskPct] = useState('1.0');
  const [riskDollars, setRiskDollars] = useState('100');
  const [slPips, setSlPips] = useState('25');
  const [tpPips, setTpPips] = useState('50');
  const [applyStops, setApplyStops] = useState(true);
  const [appliedFlash, setAppliedFlash] = useState(false);

  const digits = activeQuote?.digits ?? 2;
  const pipSize = getPipSize(activeSymbol, digits, activeQuote?.category);
  const entryPrice = activeQuote ? (side === 'BUY' ? activeQuote.ask : activeQuote.bid) : 0;
  const equityUsd = Math.max(100, equityCents > 0 ? equityCents / 100 : 10000);

  // Sync SL pips from ticket SL price if user clicks "Sync SL"
  const syncFromTicketSl = () => {
    const slNum = Number(currentSlPrice);
    if (entryPrice > 0 && Number.isFinite(slNum) && slNum > 0) {
      const distPips = Math.max(1, Math.round(Math.abs(entryPrice - slNum) / pipSize));
      setSlPips(String(distPips));
    }
  };

  const calc = useMemo(() => {
    const slP = Math.max(0.5, Number(slPips) || 0);
    const tpP = Math.max(0, Number(tpPips) || 0);
    const targetRiskUsd =
      riskMode === 'PCT'
        ? equityUsd * (Math.max(0.05, Math.min(100, Number(riskPct) || 1)) / 100)
        : Math.max(1, Number(riskDollars) || 0);

    // Value of 1 pip for 1.00 standard lot in USD
    const pipValQuotePerLot = pipSize * contractSize;
    const pipValUsdPerLot =
      convertToUsdClient(pipValQuotePerLot, quoteCurrency, quoteMap) ?? pipValQuotePerLot;

    const rawLots =
      slP > 0 && pipValUsdPerLot > 0 ? targetRiskUsd / (slP * pipValUsdPerLot) : 0.01;
    const flooredLots = Math.floor(rawLots * 100) / 100;
    const optimalLots = Math.min(maxAllowedLots, Math.max(0.01, flooredLots));

    const pipValueForLots = pipValUsdPerLot * optimalLots;
    const estRiskUsd = slP * pipValueForLots;
    const estRewardUsd = tpP * pipValueForLots;
    const rrRatio = slP > 0 && tpP > 0 ? tpP / slP : null;

    const estMarginUsd =
      entryPrice > 0 && leverage > 0
        ? (optimalLots * contractSize * entryPrice) / leverage
        : 0;
    const freeMarginUsd = Math.max(0, freeMarginCents / 100);
    const marginUsagePct = freeMarginUsd > 0 ? (estMarginUsd / freeMarginUsd) * 100 : 0;

    const computedSlPrice =
      entryPrice > 0 && slP > 0
        ? Math.max(
            getPriceStep(digits),
            side === 'BUY' ? entryPrice - slP * pipSize : entryPrice + slP * pipSize
          )
        : null;
    const computedTpPrice =
      entryPrice > 0 && tpP > 0
        ? Math.max(
            getPriceStep(digits),
            side === 'BUY' ? entryPrice + tpP * pipSize : entryPrice - tpP * pipSize
          )
        : null;

    return {
      optimalLots,
      pipValueForLots,
      pipValUsdPerLot,
      estRiskUsd,
      estRewardUsd,
      rrRatio,
      estMarginUsd,
      marginUsagePct,
      computedSlPrice,
      computedTpPrice,
    };
  }, [
    slPips,
    tpPips,
    riskMode,
    equityUsd,
    riskPct,
    riskDollars,
    pipSize,
    contractSize,
    quoteCurrency,
    quoteMap,
    maxAllowedLots,
    entryPrice,
    leverage,
    freeMarginCents,
    digits,
    side,
  ]);

  const handleApply = () => {
    onApply({
      lots: calc.optimalLots.toFixed(2),
      stopLoss:
        applyStops && calc.computedSlPrice !== null
          ? calc.computedSlPrice.toFixed(digits)
          : undefined,
      takeProfit:
        applyStops && calc.computedTpPrice !== null
          ? calc.computedTpPrice.toFixed(digits)
          : undefined,
    });
    setAppliedFlash(true);
    setTimeout(() => setAppliedFlash(false), 1200);
  };

  return (
    <div className={compact ? 'space-y-2.5 text-[#171614] dark:text-[#F4F2EC]' : 'p-3 space-y-3 bg-[#FCFBFA] dark:bg-[#131317] text-[#171614] dark:text-[#F4F2EC]'}>
      {!compact && (
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2DDD2] dark:border-[#24242C]">
          <div className="flex items-center gap-2 min-w-0">
            <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="sm" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#171614] dark:text-[#F4F2EC] truncate">
                {activeSymbol} Position Sizer
              </div>
              <div className="text-[10px] font-mono tabular-nums text-[#5F5B52] dark:text-[#9E9A90] truncate">
                Eq ${equityUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })} · 1:{leverage}
              </div>
            </div>
          </div>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
              side === 'BUY'
                ? 'bg-[#089981]/[0.12] text-[#089981]'
                : 'bg-[#F23645]/[0.12] text-[#F23645]'
            }`}
          >
            {side}
          </span>
        </div>
      )}

      {/* Risk Mode Switcher (% vs $) */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-[#24242C]">
          <button
            type="button"
            onClick={() => setRiskMode('PCT')}
            className={`h-7 rounded-md text-[11px] font-bold transition-colors ${
              riskMode === 'PCT'
                ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                : 'text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
            }`}
          >
            Risk % Equity
          </button>
          <button
            type="button"
            onClick={() => setRiskMode('USD')}
            className={`h-7 rounded-md text-[11px] font-bold transition-colors ${
              riskMode === 'USD'
                ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                : 'text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
            }`}
          >
            Risk $ Fixed
          </button>
        </div>

        {riskMode === 'PCT' ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-semibold text-[#5F5B52] dark:text-[#9E9A90]">Risk Percent</span>
              <span className="font-mono font-bold tabular-nums text-[#947840] dark:text-[#D8BE86]">
                ≈ ${(equityUsd * ((Number(riskPct) || 0) / 100)).toFixed(2)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <input
                  type="number"
                  step="0.25"
                  min="0.1"
                  max="50"
                  value={riskPct}
                  onChange={(e) => setRiskPct(e.target.value)}
                  className="w-full h-8 pl-2.5 pr-6 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#CFC8B8] dark:border-[#2E2E38] font-mono text-xs font-bold tabular-nums outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[#7C776D]">
                  %
                </span>
              </div>
              <div className="flex items-center gap-1">
                {['0.5', '1', '2', '3'].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setRiskPct(p)}
                    className={`h-8 px-2 rounded-lg text-[10px] font-mono font-bold tabular-nums transition-colors ${
                      Number(riskPct) === Number(p)
                        ? 'bg-[#947840]/[0.12] text-[#745B2B] dark:bg-[#C8AC70]/20 dark:text-[#D8BE86] border border-[#947840]/45 dark:border-[#C8AC70]/50'
                        : 'bg-[#EFECE4] dark:bg-[#0A0A0C] text-[#5F5B52] dark:text-[#9E9A90] border border-[#E2DDD2] dark:border-[#24242C]'
                    }`}
                  >
                    {p}%
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-semibold text-[#5F5B52] dark:text-[#9E9A90]">Risk Amount ($)</span>
              <span className="font-mono font-bold tabular-nums text-[#947840] dark:text-[#D8BE86]">
                {(((Number(riskDollars) || 0) / equityUsd) * 100).toFixed(2)}% of Eq
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[#7C776D]">
                  $
                </span>
                <input
                  type="number"
                  step="10"
                  min="1"
                  value={riskDollars}
                  onChange={(e) => setRiskDollars(e.target.value)}
                  className="w-full h-8 pl-6 pr-2 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#CFC8B8] dark:border-[#2E2E38] font-mono text-xs font-bold tabular-nums outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
                />
              </div>
              <div className="flex items-center gap-1">
                {['50', '100', '250'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setRiskDollars(d)}
                    className={`h-8 px-2 rounded-lg text-[10px] font-mono font-bold tabular-nums transition-colors ${
                      Number(riskDollars) === Number(d)
                        ? 'bg-[#947840]/[0.12] text-[#745B2B] dark:bg-[#C8AC70]/20 dark:text-[#D8BE86] border border-[#947840]/45 dark:border-[#C8AC70]/50'
                        : 'bg-[#EFECE4] dark:bg-[#0A0A0C] text-[#5F5B52] dark:text-[#9E9A90] border border-[#E2DDD2] dark:border-[#24242C]'
                    }`}
                  >
                    ${d}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* SL & TP in Pips */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-semibold text-[#F23645]">SL (pips)</span>
            {currentSlPrice && (
              <button
                type="button"
                onClick={syncFromTicketSl}
                className="text-[9px] font-bold text-[#947840] dark:text-[#D8BE86] hover:underline"
              >
                Sync SL
              </button>
            )}
          </div>
          <input
            type="number"
            step="1"
            min="1"
            value={slPips}
            onChange={(e) => setSlPips(e.target.value)}
            className="w-full h-8 px-2.5 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#CFC8B8] dark:border-[#2E2E38] font-mono text-xs font-bold tabular-nums outline-none focus:border-[#F23645]"
          />
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-semibold text-[#089981]">TP (pips)</span>
            <button
              type="button"
              onClick={() => setTpPips(String(Math.round((Number(slPips) || 20) * 2)))}
              className="text-[9px] font-bold text-[#947840] dark:text-[#D8BE86] hover:underline"
            >
              1:2 RR
            </button>
          </div>
          <input
            type="number"
            step="1"
            min="0"
            value={tpPips}
            onChange={(e) => setTpPips(e.target.value)}
            className="w-full h-8 px-2.5 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#CFC8B8] dark:border-[#2E2E38] font-mono text-xs font-bold tabular-nums outline-none focus:border-[#089981]"
          />
        </div>
      </div>

      {/* Computed Institutional Result Card */}
      <div className="p-2.5 rounded-xl bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#947840]/25 dark:border-[#C8AC70]/30 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#5F5B52] dark:text-[#9E9A90]">
            Optimal Lot Size
          </span>
          <span className="text-lg font-mono font-extrabold tabular-nums text-[#947840] dark:text-[#D8BE86]">
            {calc.optimalLots.toFixed(2)}{' '}
            <span className="text-[10px] font-semibold opacity-75">lots</span>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-1.5 border-t border-[#E2DDD2] dark:border-[#24242C] text-[10px] font-mono tabular-nums">
          <div className="flex justify-between">
            <span className="font-sans text-[#5F5B52] dark:text-[#9E9A90]">Pip Value</span>
            <span className="font-bold text-[#171614] dark:text-[#F4F2EC]">
              ${calc.pipValueForLots.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-sans text-[#5F5B52] dark:text-[#9E9A90]">Req Margin</span>
            <span className="font-bold text-[#171614] dark:text-[#F4F2EC]">
              ${calc.estMarginUsd.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-sans text-[#5F5B52] dark:text-[#9E9A90]">Est Risk</span>
            <span className="font-bold text-[#F23645]">-${calc.estRiskUsd.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="font-sans text-[#5F5B52] dark:text-[#9E9A90]">Est Reward</span>
            <span className="font-bold text-[#089981]">
              +${calc.estRewardUsd.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-sans text-[#5F5B52] dark:text-[#9E9A90]">Risk : Reward</span>
            <span className="font-bold text-[#947840] dark:text-[#D8BE86]">
              {calc.rrRatio ? `1 : ${calc.rrRatio.toFixed(2)}` : '—'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-sans text-[#5F5B52] dark:text-[#9E9A90]">Margin %</span>
            <span
              className={`font-bold ${
                calc.marginUsagePct > 80 ? 'text-[#F23645]' : 'text-[#171614] dark:text-[#F4F2EC]'
              }`}
            >
              {calc.marginUsagePct.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* Sync SL/TP Checkbox + Apply Button */}
      <div className="flex items-center justify-between gap-2">
        <label className="inline-flex items-center gap-1.5 text-[10px] font-medium text-[#5F5B52] dark:text-[#9E9A90] cursor-pointer">
          <input
            type="checkbox"
            checked={applyStops}
            onChange={(e) => setApplyStops(e.target.checked)}
            className="rounded accent-[#947840] dark:accent-[#C8AC70]"
          />
          Also fill SL &amp; TP prices
        </label>
        <button
          type="button"
          onClick={handleApply}
          className="h-8 px-3 rounded-lg bg-[#947840] hover:bg-[#806633] dark:bg-[#C8AC70] dark:hover:bg-[#D8BE86] text-[#FCFBFA] dark:text-[#0B0B0E] text-[11px] font-bold inline-flex items-center gap-1.5 transition-all active:scale-[0.98]"
        >
          {appliedFlash ? <Check className="w-3.5 h-3.5" /> : <Calculator className="w-3.5 h-3.5" />}
          {appliedFlash ? 'Applied!' : 'Apply Lots'}
        </button>
      </div>
    </div>
  );
});

// ===== 2. Interactive 10-Level DOM + Live Time & Sales Tape =====

interface DepthLevel {
  price: number;
  size: number;
  cumSize: number;
  pct: number;
}

function build10LevelDepth(quote: QuoteItem | null): {
  asks: DepthLevel[];
  bids: DepthLevel[];
  bidRatio: number;
} {
  if (!quote) return { asks: [], bids: [], bidRatio: 50 };
  const step = Math.max(quote.spread * 0.45, getPriceStep(quote.digits));
  const seedBase = quote.symbol.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const tickPulse = Math.floor((quote.bid * Math.pow(10, Math.min(quote.digits, 4))) % 97);

  const rawAsks: { price: number; size: number }[] = [];
  const rawBids: { price: number; size: number }[] = [];

  for (let i = 0; i < 5; i++) {
    const waveA = Math.abs(Math.sin(seedBase * 0.13 + i * 1.47 + tickPulse * 0.17));
    const waveB = Math.abs(Math.cos(seedBase * 0.19 + i * 1.31 + tickPulse * 0.11));
    const askSize = Number((0.45 + waveA * 7.2 + i * 1.15).toFixed(2));
    const bidSize = Number((0.45 + waveB * 7.2 + i * 1.15).toFixed(2));
    rawAsks.push({ price: quote.ask + step * i, size: askSize });
    rawBids.push({ price: Math.max(0.00001, quote.bid - step * i), size: bidSize });
  }

  let askCum = 0;
  const asksWithCum = rawAsks.map((lvl) => {
    askCum += lvl.size;
    return { ...lvl, cumSize: Number(askCum.toFixed(2)) };
  });

  let bidCum = 0;
  const bidsWithCum = rawBids.map((lvl) => {
    bidCum += lvl.size;
    return { ...lvl, cumSize: Number(bidCum.toFixed(2)) };
  });

  const maxCum = Math.max(askCum, bidCum, 1);
  const asks: DepthLevel[] = asksWithCum
    .map((lvl) => ({ ...lvl, pct: Math.min(100, Math.round((lvl.cumSize / maxCum) * 100)) }))
    .reverse();
  const bids: DepthLevel[] = bidsWithCum.map((lvl) => ({
    ...lvl,
    pct: Math.min(100, Math.round((lvl.cumSize / maxCum) * 100)),
  }));

  const bidRatio = Math.round((bidCum / Math.max(askCum + bidCum, 0.01)) * 100);
  return { asks, bids, bidRatio };
}

interface DomAndTapePanelProps {
  activeQuote: QuoteItem | null;
  activeSymbol: string;
  tapePrints: TapePrint[];
  pendingOrdersEnabled: boolean;
  onSelectPriceLevel: (payload: { price: string; side: Side; orderType: 'LIMIT' | 'STOP' }) => void;
}

export const DomAndTapePanel = React.memo(function DomAndTapePanel({
  activeQuote,
  activeSymbol,
  tapePrints,
  pendingOrdersEnabled,
  onSelectPriceLevel,
}: DomAndTapePanelProps) {
  const [clickOrderType, setClickOrderType] = useState<'LIMIT' | 'STOP'>('LIMIT');
  const digits = activeQuote?.digits ?? 2;
  const pipSize = getPipSize(activeSymbol, digits, activeQuote?.category);
  const spreadPips = activeQuote ? activeQuote.spread / pipSize : 0;
  const depth = useMemo(() => build10LevelDepth(activeQuote), [activeQuote]);

  const symbolPrints = useMemo(() => {
    const filtered = tapePrints.filter((t) => t.symbol === activeSymbol).slice(0, 16);
    if (filtered.length > 0 || !activeQuote) return filtered;
    // Seed 6 realistic prints immediately when switching to a fresh symbol
    const now = Date.now();
    const step = getPriceStep(digits);
    return Array.from({ length: 6 }, (_, i) => {
      const isBuy = i % 2 === 0;
      const dt = new Date(now - i * 1400);
      return {
        id: `seed-${activeSymbol}-${i}`,
        symbol: activeSymbol,
        price: isBuy ? activeQuote.ask : activeQuote.bid - (i % 3) * step * 0.5,
        size: Number((0.15 + ((i * 7 + activeSymbol.charCodeAt(0)) % 25) * 0.12).toFixed(2)),
        side: isBuy ? ('BUY' as Side) : ('SELL' as Side),
        timeStr: dt.toTimeString().slice(0, 8),
      };
    });
  }, [tapePrints, activeSymbol, activeQuote, digits]);

  return (
    <div className="p-3 space-y-3 bg-[#FCFBFA] dark:bg-[#131317] text-[#171614] dark:text-[#F4F2EC]">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2DDD2] dark:border-[#24242C]">
        <div className="flex items-center gap-2 min-w-0">
          <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="sm" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#171614] dark:text-[#F4F2EC] truncate">
              {activeSymbol} Depth (10L)
            </div>
            <div className="text-[10px] text-[#5F5B52] dark:text-[#9E9A90] truncate">
              Click any price for {clickOrderType}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-[#24242C] shrink-0">
          {(['LIMIT', 'STOP'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setClickOrderType(t)}
              className={`px-1.5 py-0.5 rounded text-[9px] font-bold transition-colors ${
                clickOrderType === t
                  ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                  : 'text-[#5F5B52] dark:text-[#9E9A90]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Imbalance Bar */}
      <div className="space-y-1">
        <div className="h-1.5 w-full rounded-full overflow-hidden flex gap-0.5 bg-[#E2DDD2] dark:bg-[#24242C]">
          <div
            className="h-full bg-[#089981] transition-all duration-300"
            style={{ width: `${depth.bidRatio}%` }}
          />
          <div
            className="h-full bg-[#F23645] transition-all duration-300"
            style={{ width: `${100 - depth.bidRatio}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono font-semibold tabular-nums">
          <span className="text-[#089981]">Bids {depth.bidRatio}%</span>
          <span className="text-[#7C776D] dark:text-[#9E9A90]">{spreadPips.toFixed(1)} pips</span>
          <span className="text-[#F23645]">Asks {100 - depth.bidRatio}%</span>
        </div>
      </div>

      {/* Column Header */}
      <div className="grid grid-cols-3 text-[10px] font-semibold uppercase tracking-wider text-[#7C776D] dark:text-[#9E9A90] px-1">
        <span>Price</span>
        <span className="text-right">Size</span>
        <span className="text-right">Cum.</span>
      </div>

      {/* 5 Ask Levels */}
      <div className="space-y-0.5">
        {depth.asks.map((lvl, idx) => (
          <button
            key={`ask-${idx}`}
            type="button"
            disabled={!pendingOrdersEnabled}
            onClick={() =>
              onSelectPriceLevel({
                price: lvl.price.toFixed(digits),
                side: clickOrderType === 'LIMIT' ? 'SELL' : 'BUY',
                orderType: clickOrderType,
              })
            }
            className="relative w-full h-6 px-1.5 rounded overflow-hidden grid grid-cols-3 items-center font-mono text-[11px] tabular-nums hover:ring-1 hover:ring-[#F23645]/60 transition-all disabled:opacity-60"
            title={`Pre-fill ${clickOrderType === 'LIMIT' ? 'SELL LIMIT' : 'BUY STOP'} @ ${lvl.price.toFixed(digits)}`}
          >
            <span
              className="pointer-events-none absolute right-0 top-0 bottom-0 bg-[#F23645]/[0.12] dark:bg-[#F23645]/20 transition-all duration-300"
              style={{ width: `${lvl.pct}%` }}
            />
            <span className="relative text-left font-semibold text-[#F23645]">
              {lvl.price.toFixed(digits)}
            </span>
            <span className="relative text-right text-[#171614] dark:text-[#F4F2EC]">
              {lvl.size.toFixed(2)}
            </span>
            <span className="relative text-right text-[#7C776D] dark:text-[#9E9A90]">
              {lvl.cumSize.toFixed(2)}
            </span>
          </button>
        ))}
      </div>

      {/* Spread Mid Strip */}
      <div className="py-1.5 px-2.5 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-[#24242C] flex items-center justify-between font-mono text-[11px] tabular-nums">
        <span className="font-bold text-[#171614] dark:text-[#F4F2EC]">
          Mid {activeQuote ? activeQuote.mid.toFixed(digits) : '—'}
        </span>
        <span className="text-[#947840] dark:text-[#D8BE86] font-semibold">
          Spr {activeQuote ? activeQuote.spread.toFixed(digits) : '—'}
        </span>
      </div>

      {/* 5 Bid Levels */}
      <div className="space-y-0.5">
        {depth.bids.map((lvl, idx) => (
          <button
            key={`bid-${idx}`}
            type="button"
            disabled={!pendingOrdersEnabled}
            onClick={() =>
              onSelectPriceLevel({
                price: lvl.price.toFixed(digits),
                side: clickOrderType === 'LIMIT' ? 'BUY' : 'SELL',
                orderType: clickOrderType,
              })
            }
            className="relative w-full h-6 px-1.5 rounded overflow-hidden grid grid-cols-3 items-center font-mono text-[11px] tabular-nums hover:ring-1 hover:ring-[#089981]/60 transition-all disabled:opacity-60"
            title={`Pre-fill ${clickOrderType === 'LIMIT' ? 'BUY LIMIT' : 'SELL STOP'} @ ${lvl.price.toFixed(digits)}`}
          >
            <span
              className="pointer-events-none absolute right-0 top-0 bottom-0 bg-[#089981]/[0.12] dark:bg-[#089981]/20 transition-all duration-300"
              style={{ width: `${lvl.pct}%` }}
            />
            <span className="relative text-left font-semibold text-[#089981]">
              {lvl.price.toFixed(digits)}
            </span>
            <span className="relative text-right text-[#171614] dark:text-[#F4F2EC]">
              {lvl.size.toFixed(2)}
            </span>
            <span className="relative text-right text-[#7C776D] dark:text-[#9E9A90]">
              {lvl.cumSize.toFixed(2)}
            </span>
          </button>
        ))}
      </div>

      {/* Live Time & Sales Tape */}
      <div className="pt-2 border-t border-[#E2DDD2] dark:border-[#24242C] space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#5F5B52] dark:text-[#9E9A90] flex items-center gap-1.5">
            <Activity className="w-3 h-3 text-[#947840] dark:text-[#C8AC70]" />
            Time &amp; Sales Tape
          </span>
          <span className="px-1.5 py-0.5 rounded bg-[#089981]/[0.12] text-[#089981] text-[9px] font-bold">
            STREAMING
          </span>
        </div>

        <div className="rounded-xl bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-[#24242C] overflow-hidden">
          <div className="grid grid-cols-[56px_minmax(0,1fr)_44px_34px] gap-1 px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-[#7C776D] dark:text-[#9E9A90] border-b border-[#E2DDD2] dark:border-[#24242C]">
            <span>Time</span>
            <span className="text-right">Price</span>
            <span className="text-right">Lots</span>
            <span className="text-right">Side</span>
          </div>
          <div className="max-h-[168px] overflow-y-auto divide-y divide-[#E2DDD2]/70 dark:divide-[#24242C] font-mono text-[10px] tabular-nums">
            {symbolPrints.map((pr) => (
              <div
                key={pr.id}
                className="grid grid-cols-[56px_minmax(0,1fr)_44px_34px] gap-1 px-2 py-1 items-center"
              >
                <span className="text-[#7C776D] dark:text-[#9E9A90]">{pr.timeStr}</span>
                <span
                  className={`text-right font-semibold ${
                    pr.side === 'BUY' ? 'text-[#089981]' : 'text-[#F23645]'
                  }`}
                >
                  {pr.price.toFixed(digits)}
                </span>
                <span className="text-right text-[#171614] dark:text-[#F4F2EC]">
                  {pr.size.toFixed(2)}
                </span>
                <span
                  className={`text-right text-[9px] font-bold ${
                    pr.side === 'BUY' ? 'text-[#089981]' : 'text-[#F23645]'
                  }`}
                >
                  {pr.side === 'BUY' ? 'B' : 'S'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

// ===== 3. Multi-Timeframe Technical Consensus, Signals, Calendar & News =====

interface TechnicalSnapshot {
  tf: 'M5' | 'M15' | 'H1' | 'H4' | 'D1';
  rsi: number;
  macdHist: number;
  ema20: number;
  ema50: number;
  pivot: number;
  r1: number;
  s1: number;
  r2: number;
  s2: number;
  buys: number;
  neutrals: number;
  sells: number;
  rating: 'Strong Buy' | 'Buy' | 'Neutral' | 'Sell' | 'Strong Sell';
  score: number; // -100 to +100
}

const TF_LIST = ['M5', 'M15', 'H1', 'H4', 'D1'] as const;
const TF_TO_API: Record<(typeof TF_LIST)[number], string> = {
  M5: '5m',
  M15: '15m',
  H1: '1H',
  H4: '4H',
  D1: '1D',
};

function computeEma(values: number[], period: number): number {
  if (!values.length) return 0;
  const k = 2 / (period + 1);
  let ema = values[0];
  for (let i = 1; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
  }
  return ema;
}

function computeRsi(closes: number[], period = 14): number {
  if (closes.length < 3) return 50;
  const start = Math.max(1, closes.length - period);
  let gains = 0;
  let losses = 0;
  for (let i = start; i < closes.length; i++) {
    const delta = closes[i] - closes[i - 1];
    if (delta >= 0) gains += delta;
    else losses += Math.abs(delta);
  }
  const avgGain = gains / Math.max(1, closes.length - start);
  const avgLoss = losses / Math.max(1, closes.length - start);
  if (avgLoss === 0) return 75;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function ratingFromScore(score: number): TechnicalSnapshot['rating'] {
  if (score >= 45) return 'Strong Buy';
  if (score >= 15) return 'Buy';
  if (score <= -45) return 'Strong Sell';
  if (score <= -15) return 'Sell';
  return 'Neutral';
}

function buildTechnicalFromCandlesOrQuote(
  tf: (typeof TF_LIST)[number],
  quote: QuoteItem | null,
  candles?: { open: number; high: number; low: number; close: number }[]
): TechnicalSnapshot {
  const price = quote?.bid ?? 100;
  const tfOffset = TF_LIST.indexOf(tf);

  if (candles && candles.length >= 20) {
    const closes = candles.map((c) => c.close);
    const last = candles[candles.length - 1];
    const prev = candles[candles.length - 2] || last;
    const rsi = computeRsi(closes, 14);
    const ema12 = computeEma(closes, 12);
    const ema26 = computeEma(closes, 26);
    const ema20 = computeEma(closes, 20);
    const ema50 = computeEma(closes, 50);
    const macd = ema12 - ema26;
    const macdSignal = computeEma(closes.slice(-15), 9) - ema26;
    const macdHist = macd - macdSignal * 0.25;

    const pivot = (prev.high + prev.low + prev.close) / 3;
    const range = Math.max(prev.high - prev.low, price * 0.002);
    const r1 = 2 * pivot - prev.low;
    const s1 = 2 * pivot - prev.high;
    const r2 = pivot + range;
    const s2 = pivot - range;

    let buys = 0;
    let sells = 0;
    let neutrals = 0;
    const vote = (v: number) => {
      if (v > 0) buys += 1;
      else if (v < 0) sells += 1;
      else neutrals += 1;
    };

    vote(rsi > 55 && rsi < 75 ? 1 : rsi < 45 && rsi > 25 ? -1 : 0);
    vote(macdHist > 0 ? 1 : macdHist < 0 ? -1 : 0);
    vote(last.close > ema20 ? 1 : last.close < ema20 ? -1 : 0);
    vote(last.close > ema50 ? 1 : last.close < ema50 ? -1 : 0);
    vote(ema20 > ema50 ? 1 : ema20 < ema50 ? -1 : 0);
    vote(last.close > pivot ? 1 : last.close < pivot ? -1 : 0);

    const score = Math.round(((buys - sells) / 6) * 100);
    return {
      tf,
      rsi,
      macdHist,
      ema20,
      ema50,
      pivot,
      r1,
      s1,
      r2,
      s2,
      buys,
      neutrals,
      sells,
      rating: ratingFromScore(score),
      score,
    };
  }

  // Deterministic live fallback from quote OHLC & changePct
  const chg = quote?.changePct ?? 0;
  const wave = Math.sin((price * 0.07 + tfOffset * 1.15) % 6.28);
  const bias = chg * 12 + wave * 24;
  const rsi = Math.min(82, Math.max(18, 50 + bias * 0.45));
  const ema20 = price * (1 - (chg * 0.0025 + wave * 0.0008));
  const ema50 = price * (1 - (chg * 0.0045 - wave * 0.0005));
  const macdHist = (price - ema20) * 0.4;
  const hi = quote?.high && quote.high > price ? quote.high : price * (1 + 0.0045 * (tfOffset + 1));
  const lo = quote?.low && quote.low < price ? quote.low : price * (1 - 0.0045 * (tfOffset + 1));
  const pivot = (hi + lo + price) / 3;
  const r1 = 2 * pivot - lo;
  const s1 = 2 * pivot - hi;
  const r2 = pivot + (hi - lo);
  const s2 = pivot - (hi - lo);

  let buys = 0;
  let sells = 0;
  let neutrals = 0;
  const vote = (v: number) => {
    if (v > 0) buys += 1;
    else if (v < 0) sells += 1;
    else neutrals += 1;
  };
  vote(rsi > 54 ? 1 : rsi < 46 ? -1 : 0);
  vote(macdHist > 0 ? 1 : macdHist < 0 ? -1 : 0);
  vote(price > ema20 ? 1 : price < ema20 ? -1 : 0);
  vote(price > ema50 ? 1 : price < ema50 ? -1 : 0);
  vote(ema20 > ema50 ? 1 : ema20 < ema50 ? -1 : 0);
  vote(price > pivot ? 1 : price < pivot ? -1 : 0);

  const score = Math.round(((buys - sells) / 6) * 100);
  return {
    tf,
    rsi,
    macdHist,
    ema20,
    ema50,
    pivot,
    r1,
    s1,
    r2,
    s2,
    buys,
    neutrals,
    sells,
    rating: ratingFromScore(score),
    score,
  };
}

interface TechnicalSignalsCalendarPanelProps {
  activeQuote: QuoteItem | null;
  activeSymbol: string;
  calendarEvents: CalendarEventItem[];
  newsArticles: NewsArticleItem[];
  feedLoading: boolean;
  onRefreshFeeds: () => void;
  onUseLevelPrice: (price: string) => void;
}

export const TechnicalSignalsCalendarPanel = React.memo(function TechnicalSignalsCalendarPanel({
  activeQuote,
  activeSymbol,
  calendarEvents,
  newsArticles,
  feedLoading,
  onRefreshFeeds,
  onUseLevelPrice,
}: TechnicalSignalsCalendarPanelProps) {
  const [subTab, setSubTab] = useState<'SIGNALS' | 'CALENDAR' | 'NEWS'>('SIGNALS');
  const [selectedTf, setSelectedTf] = useState<(typeof TF_LIST)[number]>('M15');
  const [impactFilter, setImpactFilter] = useState<'ALL' | 'HIGH'>('ALL');
  const [candlesByKey, setCandlesByKey] = useState<
    Record<string, { open: number; high: number; low: number; close: number }[]>
  >({});

  // Fetch real candles for activeSymbol + selectedTf
  useEffect(() => {
    if (subTab !== 'SIGNALS' || !activeSymbol) return;
    const key = `${activeSymbol}::${selectedTf}`;
    if (candlesByKey[key]) return;
    let active = true;
    fetch(
      `/api/market/candles?symbol=${encodeURIComponent(activeSymbol)}&tf=${encodeURIComponent(
        TF_TO_API[selectedTf]
      )}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { candles?: { open: number; high: number; low: number; close: number }[] } | null) => {
        if (active && d?.candles && Array.isArray(d.candles) && d.candles.length > 0) {
          setCandlesByKey((prev) => ({ ...prev, [key]: d.candles! }));
        }
      })
      .catch(() => {
        /* fallback handles smoothly */
      });
    return () => {
      active = false;
    };
  }, [subTab, activeSymbol, selectedTf, candlesByKey]);

  const allTfSnapshots = useMemo(() => {
    return TF_LIST.map((tf) => {
      const key = `${activeSymbol}::${tf}`;
      return buildTechnicalFromCandlesOrQuote(tf, activeQuote, candlesByKey[key]);
    });
  }, [activeSymbol, activeQuote, candlesByKey]);

  const currentSnap = useMemo(
    () => allTfSnapshots.find((s) => s.tf === selectedTf) || allTfSnapshots[1],
    [allTfSnapshots, selectedTf]
  );

  const digits = activeQuote?.digits ?? 2;
  const needleAngle = (currentSnap.score / 100) * 76; // -76deg to +76deg

  const ratingColor =
    currentSnap.rating === 'Strong Buy' || currentSnap.rating === 'Buy'
      ? 'text-[#089981]'
      : currentSnap.rating === 'Strong Sell' || currentSnap.rating === 'Sell'
        ? 'text-[#F23645]'
        : 'text-[#947840] dark:text-[#D8BE86]';

  const visibleEvents = useMemo(
    () =>
      calendarEvents
        .filter((ev) => (impactFilter === 'HIGH' ? ev.impact.toLowerCase() === 'high' : true))
        .slice(0, 30),
    [calendarEvents, impactFilter]
  );

  return (
    <div className="p-3 space-y-2.5 bg-[#FCFBFA] dark:bg-[#131317] text-[#171614] dark:text-[#F4F2EC]">
      {/* Sub-tabs */}
      <div className="flex items-center gap-1.5">
        <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-[#24242C] flex-1">
          {(
            [
              { id: 'SIGNALS', label: 'Signals', icon: Gauge },
              { id: 'CALENDAR', label: 'Calendar', icon: Calendar },
              { id: 'NEWS', label: 'News', icon: Newspaper },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`h-7 rounded-md text-[10px] font-bold flex items-center justify-center gap-1 transition-colors ${
                  subTab === t.id
                    ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                    : 'text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
        {subTab !== 'SIGNALS' && (
          <button
            type="button"
            onClick={onRefreshFeeds}
            disabled={feedLoading}
            className="w-8 h-8 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-[#24242C] flex items-center justify-center text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-white shrink-0"
            title="Refresh feeds"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${feedLoading ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>

      {subTab === 'SIGNALS' && (
        <div className="space-y-2.5">
          {/* Timeframe Selector */}
          <div className="grid grid-cols-5 gap-1">
            {TF_LIST.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setSelectedTf(tf)}
                className={`h-7 rounded-md text-[10px] font-mono font-bold transition-colors ${
                  selectedTf === tf
                    ? 'bg-[#947840]/[0.12] text-[#745B2B] dark:bg-[#C8AC70]/20 dark:text-[#D8BE86] border border-[#947840]/45 dark:border-[#C8AC70]/50'
                    : 'bg-[#EFECE4] dark:bg-[#0A0A0C] text-[#5F5B52] dark:text-[#9E9A90] border border-[#E2DDD2] dark:border-[#24242C]'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          {/* TradingView-style Speedometer Gauge */}
          <div className="p-3 rounded-xl bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-[#24242C] flex flex-col items-center">
            <div className="flex items-center justify-between w-full mb-1">
              <span className="text-[10px] font-bold text-[#5F5B52] dark:text-[#9E9A90] uppercase tracking-wider">
                {activeSymbol} · {selectedTf}
              </span>
              <span className="text-[10px] font-mono tabular-nums text-[#7C776D] dark:text-[#9E9A90]">
                Score {currentSnap.score > 0 ? `+${currentSnap.score}` : currentSnap.score}
              </span>
            </div>

            <svg viewBox="0 0 200 108" className="w-44 h-24 overflow-visible">
              {/* 5-segment arc */}
              <path
                d="M 20 96 A 80 80 0 0 1 48 35"
                fill="none"
                stroke="#F23645"
                strokeWidth="10"
                strokeLinecap="round"
                opacity="0.88"
              />
              <path
                d="M 54 30 A 80 80 0 0 1 83 18"
                fill="none"
                stroke="#F43F5E"
                strokeWidth="10"
                strokeLinecap="round"
                opacity="0.75"
              />
              <path
                d="M 89 17 A 80 80 0 0 1 111 17"
                fill="none"
                stroke="#947840"
                strokeWidth="10"
                strokeLinecap="round"
                opacity="0.82"
              />
              <path
                d="M 117 18 A 80 80 0 0 1 146 30"
                fill="none"
                stroke="#10B981"
                strokeWidth="10"
                strokeLinecap="round"
                opacity="0.75"
              />
              <path
                d="M 152 35 A 80 80 0 0 1 180 96"
                fill="none"
                stroke="#089981"
                strokeWidth="10"
                strokeLinecap="round"
                opacity="0.92"
              />
              {/* Needle */}
              <g
                transform={`translate(100, 96) rotate(${needleAngle})`}
                style={{ transition: 'transform 400ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="-66"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="text-[#171614] dark:text-[#F4F2EC]"
                />
                <circle r="5" fill="#947840" />
              </g>
            </svg>

            <div className={`text-sm font-extrabold tracking-tight -mt-1 ${ratingColor}`}>
              {currentSnap.rating}
            </div>
            <div className="grid grid-cols-3 gap-3 mt-2 w-full text-center font-mono text-[10px] tabular-nums">
              <div>
                <div className="text-[#F23645] font-bold">{currentSnap.sells}</div>
                <div className="font-sans text-[#7C776D] dark:text-[#9E9A90]">Sell</div>
              </div>
              <div>
                <div className="text-[#947840] dark:text-[#D8BE86] font-bold">
                  {currentSnap.neutrals}
                </div>
                <div className="font-sans text-[#7C776D] dark:text-[#9E9A90]">Neutral</div>
              </div>
              <div>
                <div className="text-[#089981] font-bold">
                  {currentSnap.buys}
                </div>
                <div className="font-sans text-[#7C776D] dark:text-[#9E9A90]">Buy</div>
              </div>
            </div>
          </div>

          {/* All-TF Matrix Strip */}
          <div className="grid grid-cols-5 gap-1">
            {allTfSnapshots.map((s) => {
              const bull = s.score >= 15;
              const bear = s.score <= -15;
              return (
                <button
                  key={s.tf}
                  type="button"
                  onClick={() => setSelectedTf(s.tf)}
                  className={`p-1.5 rounded-lg border text-center transition-colors ${
                    selectedTf === s.tf
                      ? 'border-[#947840] dark:border-[#C8AC70] bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14]'
                      : 'border-[#E2DDD2] dark:border-[#24242C] bg-[#EFECE4] dark:bg-[#0A0A0C]'
                  }`}
                >
                  <div className="text-[9px] font-mono font-bold text-[#5F5B52] dark:text-[#9E9A90]">{s.tf}</div>
                  <div
                    className={`text-[9px] font-bold truncate ${
                      bull
                        ? 'text-[#089981]'
                        : bear
                          ? 'text-[#F23645]'
                          : 'text-[#947840] dark:text-[#D8BE86]'
                    }`}
                  >
                    {bull ? 'BUY' : bear ? 'SELL' : 'NEUT'}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Indicator Readouts */}
          <div className="rounded-xl bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-[#24242C] divide-y divide-[#E2DDD2] dark:divide-[#24242C] text-[11px] font-mono tabular-nums">
            <div className="px-2.5 py-1.5 flex items-center justify-between">
              <span className="font-sans text-[#5F5B52] dark:text-[#9E9A90]">RSI (14)</span>
              <span className="font-bold text-[#171614] dark:text-[#F4F2EC]">
                {currentSnap.rsi.toFixed(1)}{' '}
                <span
                  className={`text-[9px] ml-1 ${
                    currentSnap.rsi > 70
                      ? 'text-[#F23645]'
                      : currentSnap.rsi < 30
                        ? 'text-[#089981]'
                        : 'text-[#7C776D]'
                  }`}
                >
                  {currentSnap.rsi > 70 ? 'OB' : currentSnap.rsi < 30 ? 'OS' : 'OK'}
                </span>
              </span>
            </div>
            <div className="px-2.5 py-1.5 flex items-center justify-between">
              <span className="font-sans text-[#5F5B52] dark:text-[#9E9A90]">MACD Hist</span>
              <span
                className={`font-bold ${
                  currentSnap.macdHist >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                }`}
              >
                {currentSnap.macdHist >= 0 ? '+' : ''}
                {currentSnap.macdHist.toFixed(Math.min(digits, 4))}
              </span>
            </div>
            <div className="px-2.5 py-1.5 flex items-center justify-between">
              <span className="font-sans text-[#5F5B52] dark:text-[#9E9A90]">EMA 20 / 50</span>
              <span className="font-bold text-[#171614] dark:text-[#F4F2EC]">
                {currentSnap.ema20.toFixed(digits)} / {currentSnap.ema50.toFixed(digits)}
              </span>
            </div>
          </div>

          {/* Classic Floor Pivots (Click to Pre-Fill Ticket) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold uppercase tracking-wider text-[#7C776D] dark:text-[#9E9A90]">
                Pivot Levels
              </span>
              <span className="text-[#7C776D] dark:text-[#9E9A90]">Click to fill entry</span>
            </div>
            <div className="grid grid-cols-5 gap-1 font-mono text-[10px] tabular-nums">
              {(
                [
                  { label: 'S2', val: currentSnap.s2, tone: 'text-[#089981]' },
                  { label: 'S1', val: currentSnap.s1, tone: 'text-[#089981]' },
                  { label: 'P', val: currentSnap.pivot, tone: 'text-[#947840] dark:text-[#D8BE86]' },
                  { label: 'R1', val: currentSnap.r1, tone: 'text-[#F23645]' },
                  { label: 'R2', val: currentSnap.r2, tone: 'text-[#F23645]' },
                ] as const
              ).map((lv) => (
                <button
                  key={lv.label}
                  type="button"
                  onClick={() => onUseLevelPrice(lv.val.toFixed(digits))}
                  className="p-1.5 rounded-lg bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-[#24242C] hover:border-[#947840] dark:hover:border-[#C8AC70] text-center transition-colors"
                  title={`Use ${lv.label} (${lv.val.toFixed(digits)})`}
                >
                  <div className={`font-bold ${lv.tone}`}>{lv.label}</div>
                  <div className="text-[9px] text-[#5F5B52] dark:text-[#9E9A90] truncate">
                    {lv.val.toFixed(digits > 3 ? 3 : digits)}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'CALENDAR' && (
        <div className="space-y-2">
          <div className="flex items-center gap-1">
            {(['ALL', 'HIGH'] as const).map((flt) => (
              <button
                key={flt}
                type="button"
                onClick={() => setImpactFilter(flt)}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                  impactFilter === flt
                    ? 'bg-[#947840]/[0.12] text-[#745B2B] dark:bg-[#C8AC70]/20 dark:text-[#D8BE86]'
                    : 'bg-[#EFECE4] dark:bg-[#0A0A0C] text-[#5F5B52] dark:text-[#9E9A90]'
                }`}
              >
                {flt === 'ALL' ? 'All Events' : 'High Impact'}
              </button>
            ))}
          </div>

          {feedLoading && !calendarEvents.length ? (
            <div className="py-10 text-center text-xs text-[#5F5B52] dark:text-[#9E9A90]">
              Loading economic calendar…
            </div>
          ) : visibleEvents.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#5F5B52] dark:text-[#9E9A90]">
              No scheduled events found.
            </div>
          ) : (
            <div className="space-y-1.5">
              {visibleEvents.map((ev, idx) => {
                const imp = ev.impact.toLowerCase();
                const dotColor =
                  imp === 'high'
                    ? 'bg-[#F23645]'
                    : imp === 'medium'
                      ? 'bg-amber-500'
                      : 'bg-[#9E9A90]';
                return (
                  <div
                    key={`${ev.title}-${ev.date}-${idx}`}
                    className="p-2 rounded-xl bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-[#24242C] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-1.5 text-[10px]">
                      <span className="inline-flex items-center gap-1.5 font-bold">
                        <span className={`w-2 h-2 rounded-full ${dotColor}`} />
                        <span className="px-1.5 py-0.5 rounded bg-[#E6E1D6] dark:bg-[#24242C] font-mono">
                          {ev.country}
                        </span>
                        <span className="uppercase text-[#5F5B52] dark:text-[#9E9A90]">{ev.impact}</span>
                      </span>
                      <span className="font-mono text-[#7C776D] dark:text-[#9E9A90]">
                        {formatRelativeTime(ev.date)}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#171614] dark:text-[#F4F2EC] leading-snug">
                      {ev.title}
                    </div>
                    {(ev.forecast || ev.previous) && (
                      <div className="flex items-center gap-3 text-[10px] font-mono tabular-nums text-[#5F5B52] dark:text-[#9E9A90]">
                        {ev.forecast && <span>Fcst: {ev.forecast}</span>}
                        {ev.previous && <span>Prev: {ev.previous}</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'NEWS' && (
        <div className="space-y-2">
          {feedLoading && !newsArticles.length ? (
            <div className="py-10 text-center text-xs text-[#5F5B52] dark:text-[#9E9A90]">Loading live headlines…</div>
          ) : newsArticles.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#5F5B52] dark:text-[#9E9A90]">
              No market headlines available right now.
            </div>
          ) : (
            newsArticles.slice(0, 20).map((art) => (
              <a
                key={art.id}
                href={art.link}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-2.5 rounded-xl bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-[#24242C] hover:border-[#947840]/60 dark:hover:border-[#C8AC70]/60 transition-colors space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="px-1.5 py-0.5 rounded bg-[#947840]/[0.12] text-[#745B2B] dark:bg-[#C8AC70]/[0.14] dark:text-[#D8BE86] font-bold">
                    {art.source}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[#7C776D] dark:text-[#9E9A90]">
                    {formatRelativeTime(art.pubDate)}
                    <ExternalLink className="w-2.5 h-2.5" />
                  </span>
                </div>
                <div className="text-xs font-bold text-[#171614] dark:text-[#F4F2EC] leading-snug">
                  {art.title}
                </div>
                {art.summary && (
                  <p className="text-[11px] text-[#5F5B52] dark:text-[#9E9A90] line-clamp-2 leading-relaxed">
                    {art.summary}
                  </p>
                )}
              </a>
            ))
          )}
        </div>
      )}
    </div>
  );
});

// ===== 4. Live Price Alerts Manager =====

interface PriceAlertsPanelProps {
  activeSymbol: string;
  activeQuote: QuoteItem | null;
  quoteMap: Map<string, QuoteItem>;
  alerts: PriceAlertItem[];
  onCreateAlert: (alert: Omit<PriceAlertItem, 'id' | 'createdAt' | 'triggeredAt'>) => void;
  onDeleteAlert: (id: string) => void;
  onResetAlert: (id: string) => void;
  onSelectSymbol: (sym: string) => void;
}

export const PriceAlertsPanel = React.memo(function PriceAlertsPanel({
  activeSymbol,
  activeQuote,
  quoteMap,
  alerts,
  onCreateAlert,
  onDeleteAlert,
  onResetAlert,
  onSelectSymbol,
}: PriceAlertsPanelProps) {
  const [condition, setCondition] = useState<'ABOVE' | 'BELOW'>('ABOVE');
  const [targetPrice, setTargetPrice] = useState('');
  const [note, setNote] = useState('');

  const digits = activeQuote?.digits ?? 2;

  useEffect(() => {
    if (activeQuote) {
      const offset = activeQuote.mid * (condition === 'ABOVE' ? 1.002 : 0.998);
      setTargetPrice(offset.toFixed(activeQuote.digits));
    }
  }, [activeSymbol, condition, activeQuote?.digits]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(targetPrice);
    if (!Number.isFinite(num) || num <= 0) return;
    onCreateAlert({
      symbol: activeSymbol,
      condition,
      targetPrice: num,
      note: note.trim(),
    });
    setNote('');
  };

  const activeAlerts = alerts.filter((a) => !a.triggeredAt);
  const triggeredAlerts = alerts.filter((a) => Boolean(a.triggeredAt));

  return (
    <div className="p-3 space-y-3 bg-[#FCFBFA] dark:bg-[#131317] text-[#171614] dark:text-[#F4F2EC]">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-[#E2DDD2] dark:border-[#24242C]">
        <div className="flex items-center gap-2">
          <BellRing className="w-4 h-4 text-[#947840] dark:text-[#C8AC70]" />
          <span className="text-xs font-bold text-[#171614] dark:text-[#F4F2EC]">
            Live Price Alerts
          </span>
        </div>
        <span className="px-1.5 py-0.5 rounded bg-[#947840]/[0.12] dark:bg-[#C8AC70]/[0.14] text-[10px] font-mono font-bold tabular-nums text-[#745B2B] dark:text-[#D8BE86]">
          {activeAlerts.length} Active
        </span>
      </div>

      {/* Create Alert Form */}
      <form
        onSubmit={handleSubmit}
        className="p-2.5 rounded-xl bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-[#24242C] space-y-2"
      >
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-bold flex items-center gap-1.5">
            <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="xs" />
            {activeSymbol}
          </span>
          <span className="font-mono text-[10px] tabular-nums text-[#5F5B52] dark:text-[#9E9A90]">
            Live: {activeQuote ? activeQuote.bid.toFixed(digits) : '—'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setCondition('ABOVE')}
            className={`h-7 rounded-md text-[10px] font-bold flex items-center justify-center gap-1 transition-colors ${
              condition === 'ABOVE'
                ? 'bg-[#089981] text-white'
                : 'bg-[#FCFBFA] dark:bg-[#131317] text-[#5F5B52] dark:text-[#9E9A90] border border-[#E2DDD2] dark:border-[#24242C]'
            }`}
          >
            <TrendingUp className="w-3 h-3" />
            Cross Above ≥
          </button>
          <button
            type="button"
            onClick={() => setCondition('BELOW')}
            className={`h-7 rounded-md text-[10px] font-bold flex items-center justify-center gap-1 transition-colors ${
              condition === 'BELOW'
                ? 'bg-[#F23645] text-white'
                : 'bg-[#FCFBFA] dark:bg-[#131317] text-[#5F5B52] dark:text-[#9E9A90] border border-[#E2DDD2] dark:border-[#24242C]'
            }`}
          >
            <TrendingDown className="w-3 h-3" />
            Cross Below ≤
          </button>
        </div>

        <div className="space-y-1">
          <input
            type="number"
            step="any"
            required
            value={targetPrice}
            onChange={(e) => setTargetPrice(e.target.value)}
            placeholder="Target price"
            className="w-full h-8 px-2.5 rounded-lg bg-[#FCFBFA] dark:bg-[#131317] border border-[#CFC8B8] dark:border-[#2E2E38] font-mono text-xs font-bold tabular-nums outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
          />
          {activeQuote && (
            <div className="grid grid-cols-3 gap-1">
              {[
                { label: '-0.5%', mul: 0.995 },
                { label: 'Spot', mul: 1 },
                { label: '+0.5%', mul: 1.005 },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={() => setTargetPrice((activeQuote.mid * b.mul).toFixed(digits))}
                  className="h-6 rounded bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] text-[9px] font-mono font-semibold text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-white"
                >
                  {b.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional note (e.g. Breakout level)..."
          maxLength={60}
          className="w-full h-8 px-2.5 rounded-lg bg-[#FCFBFA] dark:bg-[#131317] border border-[#CFC8B8] dark:border-[#2E2E38] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
        />

        <button
          type="submit"
          className="w-full h-8 rounded-lg bg-[#947840] hover:bg-[#806633] dark:bg-[#C8AC70] dark:hover:bg-[#D8BE86] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Price Alert
        </button>
      </form>

      {/* Active Alerts List */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-[#7C776D] dark:text-[#9E9A90]">
          Watching ({activeAlerts.length})
        </div>
        {activeAlerts.length === 0 ? (
          <div className="py-5 text-center text-xs text-[#5F5B52] dark:text-[#9E9A90] rounded-xl bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-[#24242C]">
            No active alerts. Create one above to get audio &amp; toast notifications.
          </div>
        ) : (
          activeAlerts.map((a) => {
            const q = quoteMap.get(a.symbol);
            const live = q?.mid ?? 0;
            const d = q?.digits ?? 2;
            const distPct = live > 0 ? ((a.targetPrice - live) / live) * 100 : 0;
            return (
              <div
                key={a.id}
                className="p-2 rounded-xl bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#E2DDD2] dark:border-[#24242C] flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => onSelectSymbol(a.symbol)}
                  className="text-left min-w-0 flex-1"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold">{a.symbol}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold tabular-nums ${
                        a.condition === 'ABOVE'
                          ? 'bg-[#089981]/[0.12] text-[#089981]'
                          : 'bg-[#F23645]/[0.12] text-[#F23645]'
                      }`}
                    >
                      {a.condition === 'ABOVE' ? '≥' : '≤'} {a.targetPrice.toFixed(d)}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-[#5F5B52] dark:text-[#9E9A90] truncate mt-0.5">
                    {live > 0 ? `${distPct >= 0 ? '+' : ''}${distPct.toFixed(2)}% away` : 'Watching'}
                    {a.note ? ` · ${a.note}` : ''}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteAlert(a.id)}
                  className="w-7 h-7 rounded-lg hover:bg-[#F23645]/[0.12] text-[#7C776D] hover:text-[#F23645] flex items-center justify-center shrink-0"
                  aria-label="Delete alert"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Triggered Alerts */}
      {triggeredAlerts.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#7C776D] dark:text-[#9E9A90]">
            Triggered ({triggeredAlerts.length})
          </div>
          {triggeredAlerts.map((a) => {
            const q = quoteMap.get(a.symbol);
            const d = q?.digits ?? 2;
            return (
              <div
                key={a.id}
                className="p-2 rounded-xl bg-[#947840]/[0.08] dark:bg-[#C8AC70]/[0.14] border border-[#947840]/25 dark:border-[#C8AC70]/30 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <Bell className="w-3 h-3 text-[#947840] dark:text-[#D8BE86]" />
                    <span>{a.symbol}</span>
                    <span className="font-mono text-[10px] tabular-nums">
                      {a.condition === 'ABOVE' ? '≥' : '≤'} {a.targetPrice.toFixed(d)}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#5F5B52] dark:text-[#9E9A90] truncate">
                    Hit {a.triggeredAt ? new Date(a.triggeredAt).toLocaleTimeString() : ''}
                    {a.note ? ` · ${a.note}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onResetAlert(a.id)}
                    className="w-7 h-7 rounded-lg hover:bg-[#E2DDD2] dark:hover:bg-[#24242C] text-[#5F5B52] dark:text-[#9E9A90] flex items-center justify-center"
                    title="Re-arm alert"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAlert(a.id)}
                    className="w-7 h-7 rounded-lg hover:bg-[#F23645]/[0.12] text-[#7C776D] hover:text-[#F23645] flex items-center justify-center"
                    title="Delete alert"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

// ===== 5. Pro Keyboard Shortcuts Overlay Modal =====

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_ITEMS = [
  { keys: ['P'], desc: 'Toggle Floating 1-Click Scalper Pad' },
  { keys: ['Shift', 'F'], desc: 'Toggle Fullscreen Terminal' },
  { keys: ['1'], desc: 'Single Full-Bleed Chart Layout' },
  { keys: ['2'], desc: '2-Chart Split Vertical Layout' },
  { keys: ['3'], desc: '2-Chart Stacked Horizontal Layout' },
  { keys: ['4'], desc: '4-Chart Institutional Quad Grid' },
  { keys: ['B'], desc: 'Focus BUY Side in Order Ticket' },
  { keys: ['S'], desc: 'Focus SELL Side in Order Ticket' },
  { keys: ['?'], desc: 'Open / Close Keyboard Shortcuts' },
  { keys: ['Esc'], desc: 'Close Active Modals & Menus' },
] as const;

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-[#0A0A0C]/55 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] shadow-2xl overflow-hidden text-[#171614] dark:text-[#F4F2EC]"
      >
        <div className="px-4 py-3 border-b border-[#E2DDD2] dark:border-[#24242C] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#947840] dark:text-[#C8AC70]" />
            <h2 className="text-sm font-display font-bold text-[#171614] dark:text-[#F4F2EC]">
              Pro Terminal Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] flex items-center justify-center text-[#5F5B52] dark:text-[#9E9A90]"
            aria-label="Close shortcuts"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 divide-y divide-[#E2DDD2] dark:divide-[#24242C] max-h-[70vh] overflow-y-auto">
          {SHORTCUT_ITEMS.map((item) => (
            <div key={item.desc} className="py-2 flex items-center justify-between gap-3">
              <span className="text-xs text-[#5F5B52] dark:text-[#9E9A90]">{item.desc}</span>
              <div className="flex items-center gap-1 shrink-0">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className="px-2 py-0.5 rounded-md bg-[#EFECE4] dark:bg-[#0A0A0C] border border-[#CFC8B8] dark:border-[#2E2E38] font-mono text-[11px] font-bold text-[#947840] dark:text-[#D8BE86] shadow-xs"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="px-4 py-2.5 bg-[#EFECE4] dark:bg-[#0A0A0C] border-t border-[#E2DDD2] dark:border-[#24242C] text-[10px] text-[#5F5B52] dark:text-[#9E9A90] flex items-center justify-between">
          <span>Disabled automatically while typing in inputs</span>
          <span className="font-mono font-semibold text-[#947840] dark:text-[#D8BE86]">Goltree TV Pro</span>
        </div>
      </div>
    </div>
  );
}
