'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  GripHorizontal,
  Lock,
  Minus,
  Plus,
  Shield,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { InstrumentIcon } from '@/components/InstrumentIcon';
import { formatUsdCents } from '@/lib/client-api';
import type { Side } from '@/lib/types';
import {
  getPipSize,
  getPriceStep,
  type OpenPositionItem,
  type QuoteItem,
  type TerminalControls,
} from './ProToolsPanels';

const SCALPER_LOT_PRESETS = ['0.01', '0.05', '0.10', '0.50', '1.00'] as const;

interface SplitPrice {
  prefix: string;
  pips: string;
  pipette: string;
}

function splitPriceDigits(price: number, digits: number): SplitPrice {
  const formatted = price.toFixed(digits);
  if (digits >= 5) {
    // e.g. 1.08425 -> "1.08" + "42" + "5"
    return {
      prefix: formatted.slice(0, -3),
      pips: formatted.slice(-3, -1),
      pipette: formatted.slice(-1),
    };
  }
  if (digits === 3) {
    // e.g. 152.425 -> "152." + "42" + "5"
    return {
      prefix: formatted.slice(0, -3),
      pips: formatted.slice(-3, -1),
      pipette: formatted.slice(-1),
    };
  }
  if (digits === 2) {
    // e.g. 2645.82 -> "2645." + "82"
    return {
      prefix: formatted.slice(0, -2),
      pips: formatted.slice(-2),
      pipette: '',
    };
  }
  return { prefix: formatted, pips: '', pipette: '' };
}

interface ScalperPadProps {
  open: boolean;
  onClose: () => void;
  activeSymbol: string;
  activeQuote: QuoteItem | null;
  tickFlash?: 'up' | 'down';
  volume: string;
  onVolumeChange: (next: string) => void;
  maxAllowedLots: number;
  estMarginCents?: number;
  estPipValueUsd?: number;
  terminalControls: TerminalControls;
  authRequired: boolean;
  submitting: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  symbolPositions: OpenPositionItem[];
  onQuickExecute: (payload: {
    side: Side;
    volume: number;
    stopLoss: number | null;
    takeProfit: number | null;
  }) => Promise<void>;
  onBreakEvenSymbol: () => Promise<void>;
  onReverseSymbol: () => Promise<void>;
  onFlattenSymbol: () => Promise<void>;
}

export const ScalperPad = React.memo(function ScalperPad({
  open,
  onClose,
  activeSymbol,
  activeQuote,
  tickFlash,
  volume,
  onVolumeChange,
  maxAllowedLots,
  estMarginCents = 0,
  estPipValueUsd = 0,
  terminalControls,
  authRequired,
  submitting,
  soundEnabled,
  onToggleSound,
  symbolPositions,
  onQuickExecute,
  onBreakEvenSymbol,
  onReverseSymbol,
  onFlattenSymbol,
}: ScalperPadProps) {
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 76, y: 74 });
  const [isDesktop, setIsDesktop] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [riskOpen, setRiskOpen] = useState(false);
  const [riskUnit, setRiskUnit] = useState<'PIPS' | 'PRICE'>('PIPS');
  const [slInput, setSlInput] = useState('20');
  const [tpInput, setTpInput] = useState('40');
  const [busyAction, setBusyAction] = useState<'BE' | 'REV' | 'FLAT' | null>(null);

  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const padRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const syncViewport = () => {
      if (typeof window === 'undefined') return;
      setIsDesktop(window.innerWidth >= 768);
      const w = padRef.current?.offsetWidth ?? 316;
      const h = padRef.current?.offsetHeight ?? 240;
      setPos((prev) => ({
        x: Math.max(8, Math.min(window.innerWidth - w - 8, prev.x)),
        y: Math.max(48, Math.min(window.innerHeight - h - 8, prev.y)),
      }));
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, [minimized, riskOpen]);

  // Reset price inputs cleanly when switching unit mode or symbol
  useEffect(() => {
    if (riskUnit === 'PIPS') {
      setSlInput('20');
      setTpInput('40');
    } else if (activeQuote) {
      setSlInput('');
      setTpInput('');
    }
  }, [riskUnit, activeSymbol, activeQuote?.digits]);

  const digits = activeQuote?.digits ?? 2;
  const pipSize = getPipSize(activeSymbol, digits, activeQuote?.category);
  const spreadPips = activeQuote ? activeQuote.spread / pipSize : 0;
  const parsedVol = Math.max(0.01, Number(volume) || 0.01);

  const bidParts = useMemo(
    () => (activeQuote ? splitPriceDigits(activeQuote.bid, digits) : null),
    [activeQuote, digits]
  );
  const askParts = useMemo(
    () => (activeQuote ? splitPriceDigits(activeQuote.ask, digits) : null),
    [activeQuote, digits]
  );

  const symbolStats = useMemo(() => {
    let buyLots = 0;
    let sellLots = 0;
    let pnlCents = 0;
    let winningCount = 0;
    for (const p of symbolPositions) {
      if (p.side === 'BUY') buyLots += p.volume;
      else sellLots += p.volume;
      pnlCents += p.profitCents;
      if (p.profitCents > 0) winningCount += 1;
    }
    const netLots = Number((buyLots - sellLots).toFixed(2));
    return {
      count: symbolPositions.length,
      netLots,
      pnlCents,
      winningCount,
    };
  }, [symbolPositions]);

  const riskPreview = useMemo(() => {
    if (!riskOpen || !activeQuote) return { slUsd: null as number | null, tpUsd: null as number | null };
    const slVal = Number(slInput);
    const tpVal = Number(tpInput);
    if (riskUnit === 'PIPS') {
      const slUsd =
        slInput.trim() !== '' && Number.isFinite(slVal) && slVal > 0
          ? slVal * estPipValueUsd
          : null;
      const tpUsd =
        tpInput.trim() !== '' && Number.isFinite(tpVal) && tpVal > 0
          ? tpVal * estPipValueUsd
          : null;
      return { slUsd, tpUsd };
    }
    const slPipsDist =
      slInput.trim() !== '' && Number.isFinite(slVal) && slVal > 0
        ? Math.abs(activeQuote.mid - slVal) / pipSize
        : null;
    const tpPipsDist =
      tpInput.trim() !== '' && Number.isFinite(tpVal) && tpVal > 0
        ? Math.abs(tpVal - activeQuote.mid) / pipSize
        : null;
    return {
      slUsd: slPipsDist !== null ? slPipsDist * estPipValueUsd : null,
      tpUsd: tpPipsDist !== null ? tpPipsDist * estPipValueUsd : null,
    };
  }, [riskOpen, activeQuote, slInput, tpInput, riskUnit, estPipValueUsd, pipSize]);

  if (!open) return null;

  const buyDisabled =
    submitting || authRequired || !terminalControls.ordersEnabled || !terminalControls.buyEnabled;
  const sellDisabled =
    submitting || authRequired || !terminalControls.ordersEnabled || !terminalControls.sellEnabled;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) return;
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOffsetRef.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const w = padRef.current?.offsetWidth ?? 316;
    const h = padRef.current?.offsetHeight ?? 240;
    setPos({
      x: Math.max(8, Math.min(window.innerWidth - w - 8, e.clientX - dragOffsetRef.current.dx)),
      y: Math.max(48, Math.min(window.innerHeight - h - 8, e.clientY - dragOffsetRef.current.dy)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    setDragging(false);
  };

  const stepLot = (delta: number) => {
    const next = Math.min(maxAllowedLots, Math.max(0.01, Number((parsedVol + delta).toFixed(2))));
    onVolumeChange(next.toFixed(2));
  };

  const triggerSide = async (execSide: Side) => {
    if (!activeQuote) return;
    const entry = execSide === 'BUY' ? activeQuote.ask : activeQuote.bid;
    const minPrice = getPriceStep(digits);
    let sl: number | null = null;
    let tp: number | null = null;

    if (riskOpen) {
      const slNum = Number(slInput);
      const tpNum = Number(tpInput);
      if (riskUnit === 'PIPS') {
        if (slInput.trim() !== '' && Number.isFinite(slNum) && slNum > 0) {
          const rawSl = execSide === 'BUY' ? entry - slNum * pipSize : entry + slNum * pipSize;
          sl = Number(Math.max(minPrice, rawSl).toFixed(digits));
        }
        if (tpInput.trim() !== '' && Number.isFinite(tpNum) && tpNum > 0) {
          const rawTp = execSide === 'BUY' ? entry + tpNum * pipSize : entry - tpNum * pipSize;
          tp = Number(Math.max(minPrice, rawTp).toFixed(digits));
        }
      } else {
        if (slInput.trim() !== '' && Number.isFinite(slNum) && slNum > 0) {
          sl = Number(slNum.toFixed(digits));
        }
        if (tpInput.trim() !== '' && Number.isFinite(tpNum) && tpNum > 0) {
          tp = Number(tpNum.toFixed(digits));
        }
      }
    }

    await onQuickExecute({
      side: execSide,
      volume: parsedVol,
      stopLoss: sl,
      takeProfit: tp,
    });
  };

  const runSymbolControl = async (kind: 'BE' | 'REV' | 'FLAT', fn: () => Promise<void>) => {
    if (busyAction) return;
    setBusyAction(kind);
    try {
      await fn();
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <>
      {/* Mobile backdrop */}
      <div
        onClick={onClose}
        className="md:hidden fixed inset-0 z-[790] bg-[#0A0A0C]/55 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      {/* Crisp floating Matte Obsidian & Brushed Champagne-Gold card on desktop; floating card above capsule on phone */}
      <div
        ref={padRef}
        role="dialog"
        aria-label="Scalper"
        style={isDesktop ? { left: `${pos.x}px`, top: `${pos.y}px` } : undefined}
        className="fixed z-[800] left-2 right-2 bottom-[calc(60px+env(safe-area-inset-bottom,0px))] md:left-auto md:right-auto md:bottom-auto md:w-[318px] rounded-2xl md:rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] shadow-[0_14px_38px_rgba(23,22,20,0.16)] dark:shadow-[0_20px_52px_rgba(0,0,0,0.72)] overflow-hidden select-none text-[#171614] dark:text-[#F4F2EC]"
      >
        {/* Compact Drag Header */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`h-[36px] pl-2.5 pr-1.5 flex items-center gap-1.5 border-b border-[#E2DDD2] dark:border-[#24242C] bg-[#EFECE4] dark:bg-[#0A0A0C] ${
            dragging ? 'md:cursor-grabbing' : 'md:cursor-move'
          }`}
        >
          <GripHorizontal className="hidden md:block w-3.5 h-3.5 text-[#9E9A90] shrink-0" />
          <Zap className="w-3.5 h-3.5 text-[#947840] dark:text-[#C8AC70] fill-current shrink-0" />
          <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="xs" />
          <span className="text-[12.5px] font-display font-bold tracking-tight truncate">{activeSymbol}</span>
          <span className="px-1.5 py-0.5 rounded bg-[#FCFBFA] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-[#24242C] text-[10px] font-mono font-semibold text-[#5F5B52] dark:text-[#9E9A90] tabular-nums shrink-0">
            {spreadPips.toFixed(1)}p
          </span>

          {symbolStats.count > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums shrink-0 ${
                symbolStats.pnlCents >= 0
                  ? 'bg-[#089981]/[0.12] text-[#089981]'
                  : 'bg-[#F23645]/[0.12] text-[#F23645]'
              }`}
              title={`${symbolStats.count} open position(s) on ${activeSymbol}`}
            >
              {formatUsdCents(symbolStats.pnlCents, { sign: true })}
            </span>
          )}

          <span className="flex-1" />

          <button
            type="button"
            onClick={onToggleSound}
            className="w-6 h-6 rounded-md flex items-center justify-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#E6E1D6] dark:hover:bg-[#24242C] transition-colors"
            title={soundEnabled ? 'Mute chimes' : 'Enable chimes'}
            aria-label="Toggle sound"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-[#947840] dark:text-[#C8AC70]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            className="hidden md:flex w-6 h-6 rounded-md items-center justify-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#E6E1D6] dark:hover:bg-[#24242C] hover:text-[#171614] dark:hover:text-[#F4F2EC] transition-colors"
            title={minimized ? 'Expand scalper' : 'Minimize scalper'}
            aria-label={minimized ? 'Expand scalper' : 'Minimize scalper'}
          >
            {minimized ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-6 h-6 rounded-md flex items-center justify-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#E6E1D6] dark:hover:bg-[#24242C] hover:text-[#171614] dark:hover:text-[#F4F2EC] transition-colors"
            title="Close (Esc)"
            aria-label="Close scalper"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Body */}
        {!minimized && (
          <div className="p-2.5 space-y-2.5">
            {/* Crisp Split SELL (Bid) & BUY (Ask) Execution Buttons */}
            <div className="relative grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={sellDisabled}
                onClick={() => void triggerSide('SELL')}
                className={`h-[58px] rounded-lg bg-[#F23645] hover:bg-[#D62839] active:scale-[0.985] text-white px-2.5 flex flex-col items-start justify-center transition-all disabled:opacity-45 disabled:cursor-not-allowed shadow-sm ${
                  tickFlash === 'down'
                    ? 'ring-2 ring-[#F23645]/50 brightness-110'
                    : ''
                }`}
              >
                <span className="text-[10px] font-bold tracking-wider uppercase opacity-90 flex items-center gap-1">
                  {!terminalControls.sellEnabled && <Lock className="w-2.5 h-2.5" />}
                  SELL
                </span>
                <span className="font-mono font-bold tabular-nums leading-none mt-0.5 flex items-baseline">
                  {bidParts ? (
                    <>
                      <span className="text-[12px] opacity-90">{bidParts.prefix}</span>
                      <span className="text-[18px] tracking-tight">{bidParts.pips}</span>
                      {bidParts.pipette && (
                        <sup className="text-[10px] font-bold ml-0.5 -top-[5px]">
                          {bidParts.pipette}
                        </sup>
                      )}
                    </>
                  ) : (
                    <span className="text-[15px]">—</span>
                  )}
                </span>
              </button>

              <button
                type="button"
                disabled={buyDisabled}
                onClick={() => void triggerSide('BUY')}
                className={`h-[58px] rounded-lg bg-[#089981] hover:bg-[#067A66] active:scale-[0.985] text-white px-2.5 flex flex-col items-end justify-center transition-all disabled:opacity-45 disabled:cursor-not-allowed shadow-sm ${
                  tickFlash === 'up'
                    ? 'ring-2 ring-[#089981]/50 brightness-110'
                    : ''
                }`}
              >
                <span className="text-[10px] font-bold tracking-wider uppercase opacity-90 flex items-center gap-1">
                  BUY
                  {!terminalControls.buyEnabled && <Lock className="w-2.5 h-2.5" />}
                </span>
                <span className="font-mono font-bold tabular-nums leading-none mt-0.5 flex items-baseline">
                  {askParts ? (
                    <>
                      <span className="text-[12px] opacity-90">{askParts.prefix}</span>
                      <span className="text-[18px] tracking-tight">{askParts.pips}</span>
                      {askParts.pipette && (
                        <sup className="text-[10px] font-bold ml-0.5 -top-[5px]">
                          {askParts.pipette}
                        </sup>
                      )}
                    </>
                  ) : (
                    <span className="text-[15px]">—</span>
                  )}
                </span>
              </button>

              {/* Floating center spread badge */}
              <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#C8AC70]/30 text-[9.5px] font-mono font-bold text-[#745B2B] dark:text-[#D8BE86] tabular-nums shadow-sm">
                {spreadPips.toFixed(1)}
              </span>
            </div>

            {/* Compact Lot Size Row + Margin Readout */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="flex items-center flex-1 h-[30px] rounded-md border border-[#CFC8B8] dark:border-[#2E2E38] bg-[#EFECE4] dark:bg-[#0A0A0C] overflow-hidden focus-within:border-[#947840] dark:focus-within:border-[#C8AC70]">
                  <button
                    type="button"
                    onClick={() => stepLot(-0.01)}
                    className="w-[28px] h-full flex items-center justify-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#E6E1D6] dark:hover:bg-[#24242C]"
                    aria-label="Decrease lots"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={maxAllowedLots}
                    value={volume}
                    onChange={(e) => onVolumeChange(e.target.value)}
                    className="flex-1 min-w-0 w-0 h-full bg-transparent text-center font-mono text-[13px] font-bold tabular-nums outline-none"
                    aria-label="Scalper lots"
                  />
                  <button
                    type="button"
                    onClick={() => stepLot(0.01)}
                    className="w-[28px] h-full flex items-center justify-center text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#E6E1D6] dark:hover:bg-[#24242C]"
                    aria-label="Increase lots"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <div className="text-right shrink-0 leading-tight">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-[#7C776D] dark:text-[#9E9A90]">
                    Req. Margin
                  </div>
                  <div className="text-[11.5px] font-mono font-bold tabular-nums text-[#171614] dark:text-[#F4F2EC]">
                    {estMarginCents > 0 ? formatUsdCents(estMarginCents) : '—'}
                  </div>
                </div>
              </div>

              {/* 5 1-Tap Lot Presets */}
              <div className="grid grid-cols-5 gap-1">
                {SCALPER_LOT_PRESETS.map((preset) => {
                  const over = Number(preset) > maxAllowedLots;
                  const active = Number(volume) === Number(preset);
                  return (
                    <button
                      key={preset}
                      type="button"
                      disabled={over}
                      onClick={() => onVolumeChange(preset)}
                      className={`h-[24px] rounded-md font-mono text-[10.5px] font-semibold tabular-nums transition-colors disabled:opacity-35 ${
                        active
                          ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] shadow-xs'
                          : 'bg-[#EFECE4] dark:bg-[#1A1A20] text-[#5F5B52] dark:text-[#9E9A90] border border-[#E2DDD2] dark:border-[#24242C] hover:border-[#947840]/50 dark:hover:border-[#C8AC70]/50 hover:text-[#171614] dark:hover:text-[#F4F2EC]'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Collapsible Risk (SL / TP) Micro-Row */}
            <div className="rounded-lg border border-[#E2DDD2] dark:border-[#24242C] bg-[#EFECE4]/75 dark:bg-[#0A0A0C]/70 overflow-hidden">
              <div className="h-[28px] px-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={riskOpen}
                  onClick={() => setRiskOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC]"
                >
                  <SlidersHorizontal className="w-3 h-3 text-[#947840] dark:text-[#C8AC70]" />
                  <span>Risk (SL / TP)</span>
                  <span
                    className={`w-[24px] h-[14px] rounded-full relative transition-colors ${
                      riskOpen
                        ? 'bg-[#947840] dark:bg-[#C8AC70]'
                        : 'bg-[#D4CEC2] dark:bg-[#2E2E38]'
                    }`}
                  >
                    <span
                      className={`absolute top-[2px] left-[2px] w-[10px] h-[10px] rounded-full bg-white shadow-sm transition-transform ${
                        riskOpen ? 'translate-x-[10px]' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>

                {riskOpen && (
                  <div className="inline-flex rounded bg-[#FCFBFA] dark:bg-[#131317] border border-[#E2DDD2] dark:border-[#24242C] p-[1px]">
                    {(['PIPS', 'PRICE'] as const).map((unit) => (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => setRiskUnit(unit)}
                        className={`px-1.5 py-0.5 rounded-[3px] text-[9px] font-bold transition-colors ${
                          riskUnit === unit
                            ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                            : 'text-[#7C776D] dark:text-[#9E9A90]'
                        }`}
                      >
                        {unit === 'PIPS' ? 'Pips' : 'Price'}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {riskOpen && (
                <div className="px-2 pb-2 pt-1 border-t border-[#E2DDD2] dark:border-[#24242C] space-y-1.5">
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="flex items-center gap-1 h-[26px] px-2 rounded-md border border-[#CFC8B8] dark:border-[#2E2E38] bg-[#FCFBFA] dark:bg-[#131317] focus-within:border-[#F23645]">
                      <span className="text-[9.5px] font-bold text-[#F23645] shrink-0">SL</span>
                      <input
                        type="number"
                        step={riskUnit === 'PIPS' ? '1' : 'any'}
                        min="0"
                        value={slInput}
                        onChange={(e) => setSlInput(e.target.value)}
                        placeholder={riskUnit === 'PIPS' ? '20' : 'Price'}
                        className="w-full min-w-0 bg-transparent text-right font-mono text-[11px] font-bold tabular-nums outline-none"
                      />
                      {riskUnit === 'PIPS' && (
                        <span className="text-[9px] text-[#7C776D] shrink-0">p</span>
                      )}
                    </label>
                    <label className="flex items-center gap-1 h-[26px] px-2 rounded-md border border-[#CFC8B8] dark:border-[#2E2E38] bg-[#FCFBFA] dark:bg-[#131317] focus-within:border-[#089981]">
                      <span className="text-[9.5px] font-bold text-[#089981] shrink-0">TP</span>
                      <input
                        type="number"
                        step={riskUnit === 'PIPS' ? '1' : 'any'}
                        min="0"
                        value={tpInput}
                        onChange={(e) => setTpInput(e.target.value)}
                        placeholder={riskUnit === 'PIPS' ? '40' : 'Price'}
                        className="w-full min-w-0 bg-transparent text-right font-mono text-[11px] font-bold tabular-nums outline-none"
                      />
                      {riskUnit === 'PIPS' && (
                        <span className="text-[9px] text-[#7C776D] shrink-0">p</span>
                      )}
                    </label>
                  </div>

                  {(riskPreview.slUsd !== null || riskPreview.tpUsd !== null) && (
                    <div className="flex items-center justify-between text-[10px] font-mono tabular-nums px-0.5">
                      <span className="text-[#F23645] font-semibold">
                        {riskPreview.slUsd !== null ? `Risk -$${riskPreview.slUsd.toFixed(2)}` : 'SL —'}
                      </span>
                      <span className="text-[#089981] font-semibold">
                        {riskPreview.tpUsd !== null ? `Target +$${riskPreview.tpUsd.toFixed(2)}` : 'TP —'}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 1-Tap Position Management Strip (shown only when positions exist on activeSymbol) */}
            {symbolStats.count > 0 && (
              <div className="pt-2 border-t border-[#E2DDD2] dark:border-[#24242C] space-y-1.5">
                <div className="flex items-center justify-between text-[10.5px] font-mono tabular-nums">
                  <span className="text-[#5F5B52] dark:text-[#9E9A90]">
                    {symbolStats.count} open · Net{' '}
                    <strong className="text-[#171614] dark:text-[#F4F2EC]">
                      {symbolStats.netLots > 0
                        ? `+${symbolStats.netLots.toFixed(2)}`
                        : symbolStats.netLots.toFixed(2)}
                    </strong>
                  </span>
                  <span
                    className={`font-bold ${
                      symbolStats.pnlCents >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                    }`}
                  >
                    {formatUsdCents(symbolStats.pnlCents, { sign: true })}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    disabled={symbolStats.winningCount === 0 || busyAction !== null}
                    onClick={() => void runSymbolControl('BE', onBreakEvenSymbol)}
                    className="h-[26px] rounded-md bg-[#947840]/10 dark:bg-[#C8AC70]/[0.14] border border-[#947840]/25 dark:border-[#C8AC70]/30 hover:bg-[#947840] hover:text-[#FCFBFA] dark:hover:bg-[#C8AC70] dark:hover:text-[#0B0B0E] text-[#745B2B] dark:text-[#D8BE86] text-[10px] font-bold inline-flex items-center justify-center gap-1 disabled:opacity-35 transition-colors"
                    title={`Move winning ${activeSymbol} trades to Breakeven`}
                  >
                    <Shield className="w-3 h-3 shrink-0" />
                    <span>{busyAction === 'BE' ? '…' : 'Breakeven'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={
                      symbolStats.netLots === 0 ||
                      busyAction !== null ||
                      !terminalControls.ordersEnabled
                    }
                    onClick={() => void runSymbolControl('REV', onReverseSymbol)}
                    className="h-[26px] rounded-md bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-[#2E2E38] hover:bg-[#947840] hover:border-[#947840] hover:text-[#FCFBFA] dark:hover:bg-[#C8AC70] dark:hover:border-[#C8AC70] dark:hover:text-[#0B0B0E] text-[#171614] dark:text-[#F4F2EC] text-[10px] font-bold inline-flex items-center justify-center gap-1 disabled:opacity-35 transition-colors"
                    title={`Close ${activeSymbol} net position and open opposite side`}
                  >
                    <ArrowLeftRight className="w-3 h-3 shrink-0" />
                    <span>{busyAction === 'REV' ? '…' : 'Reverse'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void runSymbolControl('FLAT', onFlattenSymbol)}
                    className="h-[26px] rounded-md bg-[#F23645]/[0.12] hover:bg-[#F23645] hover:text-white text-[#F23645] text-[10px] font-bold inline-flex items-center justify-center gap-1 disabled:opacity-35 transition-colors"
                    title={`Close all open ${activeSymbol} positions`}
                  >
                    <XCircle className="w-3 h-3 shrink-0" />
                    <span className="truncate">{busyAction === 'FLAT' ? '…' : `Close ${activeSymbol}`}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
});
