'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  GripHorizontal,
  Lock,
  Minus,
  Plus,
  Shield,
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

const SCALPER_LOT_PRESETS = ['0.01', '0.05', '0.10', '0.25', '0.50', '1.00', '2.00', '5.00'] as const;

interface ScalperPadProps {
  open: boolean;
  onClose: () => void;
  activeSymbol: string;
  activeQuote: QuoteItem | null;
  tickFlash?: 'up' | 'down';
  volume: string;
  onVolumeChange: (next: string) => void;
  maxAllowedLots: number;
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
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 84, y: 76 });
  const [isDesktop, setIsDesktop] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [autoBracket, setAutoBracket] = useState(false);
  const [slPips, setSlPips] = useState('20');
  const [tpPips, setTpPips] = useState('40');
  const [busyAction, setBusyAction] = useState<'BE' | 'REV' | 'FLAT' | null>(null);

  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const padRef = useRef<HTMLDivElement | null>(null);

  // Track desktop breakpoint & clamp position inside viewport when window resizes
  useEffect(() => {
    const syncViewport = () => {
      if (typeof window === 'undefined') return;
      setIsDesktop(window.innerWidth >= 768);
      const w = padRef.current?.offsetWidth ?? 316;
      const h = padRef.current?.offsetHeight ?? 400;
      setPos((prev) => ({
        x: Math.max(8, Math.min(window.innerWidth - w - 8, prev.x)),
        y: Math.max(54, Math.min(window.innerHeight - h - 8, prev.y)),
      }));
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  const digits = activeQuote?.digits ?? 2;
  const pipSize = getPipSize(activeSymbol, digits, activeQuote?.category);
  const spreadPips = activeQuote ? activeQuote.spread / pipSize : 0;
  const parsedVol = Math.max(0.01, Number(volume) || 0.01);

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
      buyLots,
      sellLots,
      netLots,
      pnlCents,
      winningCount,
    };
  }, [symbolPositions]);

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
    const h = padRef.current?.offsetHeight ?? 400;
    const nextX = Math.max(8, Math.min(window.innerWidth - w - 8, e.clientX - dragOffsetRef.current.dx));
    const nextY = Math.max(54, Math.min(window.innerHeight - h - 8, e.clientY - dragOffsetRef.current.dy));
    setPos({ x: nextX, y: nextY });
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

    if (autoBracket) {
      const slP = Number(slPips);
      const tpP = Number(tpPips);
      if (Number.isFinite(slP) && slP > 0) {
        const rawSl = execSide === 'BUY' ? entry - slP * pipSize : entry + slP * pipSize;
        sl = Number(Math.max(minPrice, rawSl).toFixed(digits));
      }
      if (Number.isFinite(tpP) && tpP > 0) {
        const rawTp = execSide === 'BUY' ? entry + tpP * pipSize : entry - tpP * pipSize;
        tp = Number(Math.max(minPrice, rawTp).toFixed(digits));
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
      {/* Mobile subtle backdrop */}
      <div
        onClick={onClose}
        className="md:hidden fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px]"
        aria-hidden="true"
      />

      <div
        ref={padRef}
        style={isDesktop ? { left: `${pos.x}px`, top: `${pos.y}px` } : undefined}
        className="fixed z-50 left-2 right-2 bottom-[66px] md:left-auto md:right-auto md:bottom-auto md:w-[318px] rounded-2xl bg-[#FAF9F7]/96 dark:bg-[#141418]/94 backdrop-blur-xl border border-stone-300/90 dark:border-[#C2A773]/30 shadow-2xl overflow-hidden select-none"
      >
        {/* Matte-Obsidian Glass Drag Header */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`px-3 py-2 bg-[#ECEAE4]/90 dark:bg-[#0C0C0E]/90 border-b border-stone-300/70 dark:border-white/[0.08] flex items-center justify-between gap-2 ${
            dragging ? 'md:cursor-grabbing' : 'md:cursor-grab'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <GripHorizontal className="hidden md:block w-3.5 h-3.5 text-stone-400 shrink-0" />
            <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="xs" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-extrabold tracking-tight text-stone-900 dark:text-[#F1F0EC] truncate">
                  {activeSymbol}
                </span>
                <span className="px-1.5 py-0.2 rounded bg-[#9A8050]/18 dark:bg-[#C2A773]/18 text-[#856D41] dark:text-[#C2A773] text-[9px] font-mono font-bold">
                  SCALPER
                </span>
              </div>
              <div className="text-[10px] font-mono text-stone-500 dark:text-[#8E8C85] tabular-nums">
                Spr {spreadPips.toFixed(1)}p ({activeQuote ? activeQuote.spread.toFixed(digits) : '—'})
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              className="w-7 h-7 rounded-lg hover:bg-stone-300/60 dark:hover:bg-white/[0.08] flex items-center justify-center text-stone-500 dark:text-[#98968F]"
              title={soundEnabled ? 'Mute execution chime' : 'Enable execution chime'}
              aria-label="Toggle sound"
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773]" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-lg hover:bg-stone-300/60 dark:hover:bg-white/[0.08] flex items-center justify-center text-stone-500 dark:text-[#98968F]"
              title="Close Scalper Pad (P)"
              aria-label="Close Scalper Pad"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-2.5 space-y-2.5">
          {/* Quick Lot Stepper + 8-Preset Grid */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <div className="flex items-center h-8 flex-1 rounded-lg bg-[#ECEAE4] dark:bg-[#0C0C0E] border border-stone-300/70 dark:border-white/[0.1] overflow-hidden">
                <button
                  type="button"
                  onClick={() => stepLot(-0.01)}
                  className="w-8 h-full flex items-center justify-center text-stone-500 hover:bg-stone-300/60 dark:hover:bg-white/[0.08]"
                  aria-label="Decrease scalper lots"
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
                  className="flex-1 min-w-0 h-full bg-transparent text-center font-mono text-xs font-bold tabular-nums outline-none"
                  aria-label="Scalper lot volume"
                />
                <button
                  type="button"
                  onClick={() => stepLot(0.01)}
                  className="w-8 h-full flex items-center justify-center text-stone-500 hover:bg-stone-300/60 dark:hover:bg-white/[0.08]"
                  aria-label="Increase scalper lots"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
              <span className="text-[10px] font-bold uppercase text-stone-400 shrink-0">Lots</span>
            </div>

            <div className="grid grid-cols-4 gap-1">
              {SCALPER_LOT_PRESETS.map((preset) => {
                const over = Number(preset) > maxAllowedLots;
                const active = Number(volume) === Number(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={over}
                    onClick={() => onVolumeChange(preset)}
                    className={`h-6 rounded-md font-mono text-[10px] font-bold transition-colors disabled:opacity-35 ${
                      active
                        ? 'bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                        : 'bg-[#ECEAE4] dark:bg-[#0C0C0E] text-stone-600 dark:text-[#98968F] hover:bg-stone-300/70 dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Auto-Bracket SL/TP in Pips Toggle */}
          <div className="p-2 rounded-xl bg-[#ECEAE4]/70 dark:bg-[#0C0C0E] border border-stone-300/60 dark:border-white/[0.07] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-600 dark:text-[#D5D2CA] flex items-center gap-1">
                <Shield className="w-3 h-3 text-[#9A8050] dark:text-[#C2A773]" />
                Auto-Bracket SL / TP
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={autoBracket}
                onClick={() => setAutoBracket((v) => !v)}
                className={`w-8 h-4 rounded-full relative transition-colors ${
                  autoBracket ? 'bg-[#10B981]' : 'bg-stone-300 dark:bg-white/[0.15]'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform ${
                    autoBracket ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {autoBracket && (
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <label className="flex items-center gap-1 h-7 px-2 rounded-lg bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.09]">
                  <span className="text-[10px] font-bold text-[#E11D48]">SL</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={slPips}
                    onChange={(e) => setSlPips(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-right font-mono text-[11px] font-bold outline-none"
                  />
                  <span className="text-[9px] text-stone-400">p</span>
                </label>
                <label className="flex items-center gap-1 h-7 px-2 rounded-lg bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/70 dark:border-white/[0.09]">
                  <span className="text-[10px] font-bold text-[#10B981]">TP</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={tpPips}
                    onChange={(e) => setTpPips(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-right font-mono text-[11px] font-bold outline-none"
                  />
                  <span className="text-[9px] text-stone-400">p</span>
                </label>
              </div>
            )}
          </div>

          {/* Giant Tactile SELL @ Bid & BUY @ Ask Buttons */}
          <div className="relative grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={sellDisabled}
              onClick={() => void triggerSide('SELL')}
              className={`min-h-[68px] px-3 py-2 rounded-xl bg-gradient-to-br from-[#E11D48] to-[#BE123C] hover:brightness-110 active:scale-[0.98] text-white text-left flex flex-col justify-between shadow-lg shadow-[#E11D48]/20 disabled:opacity-45 disabled:cursor-not-allowed transition-all ${
                tickFlash === 'down' ? 'ring-2 ring-[#FB7185]' : ''
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                  SELL
                  {!terminalControls.sellEnabled && <Lock className="w-2.5 h-2.5" />}
                </span>
                <Zap className="w-3 h-3 fill-white/80 opacity-90" />
              </div>
              <span className="text-base font-mono font-extrabold tabular-nums leading-none">
                {activeQuote ? activeQuote.bid.toFixed(digits) : '—'}
              </span>
              <span className="text-[9px] font-mono opacity-85">
                {parsedVol.toFixed(2)} lots{autoBracket ? ` · SL ${slPips}p` : ''}
              </span>
            </button>

            <button
              type="button"
              disabled={buyDisabled}
              onClick={() => void triggerSide('BUY')}
              className={`min-h-[68px] px-3 py-2 rounded-xl bg-gradient-to-br from-[#10B981] to-[#059669] hover:brightness-110 active:scale-[0.98] text-white text-right flex flex-col justify-between items-end shadow-lg shadow-[#10B981]/20 disabled:opacity-45 disabled:cursor-not-allowed transition-all ${
                tickFlash === 'up' ? 'ring-2 ring-[#34D399]' : ''
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <Zap className="w-3 h-3 fill-white/80 opacity-90" />
                <span className="text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                  {!terminalControls.buyEnabled && <Lock className="w-2.5 h-2.5" />}
                  BUY
                </span>
              </div>
              <span className="text-base font-mono font-extrabold tabular-nums leading-none">
                {activeQuote ? activeQuote.ask.toFixed(digits) : '—'}
              </span>
              <span className="text-[9px] font-mono opacity-85">
                {parsedVol.toFixed(2)} lots{autoBracket ? ` · TP ${tpPips}p` : ''}
              </span>
            </button>

            <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.15] text-[9px] font-mono font-bold text-[#9A8050] dark:text-[#C2A773] shadow">
              {spreadPips.toFixed(1)}p
            </div>
          </div>

          {/* Active Symbol Exposure + 3 Pro Instant Controls */}
          <div className="pt-1.5 border-t border-stone-200/80 dark:border-white/[0.07] space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
              <span className="text-stone-500 dark:text-[#98968F]">
                {activeSymbol}: {symbolStats.count} pos · Net{' '}
                <strong className="text-stone-900 dark:text-[#F1F0EC]">
                  {symbolStats.netLots > 0 ? `+${symbolStats.netLots.toFixed(2)}` : symbolStats.netLots.toFixed(2)}
                </strong>
              </span>
              <span
                className={`font-bold ${
                  symbolStats.pnlCents >= 0
                    ? 'text-[#059669] dark:text-[#2BD391]'
                    : 'text-[#E11D48]'
                }`}
              >
                {formatUsdCents(symbolStats.pnlCents, { sign: true })}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                disabled={symbolStats.winningCount === 0 || busyAction !== null}
                onClick={() => void runSymbolControl('BE', onBreakEvenSymbol)}
                className="h-7 px-1.5 rounded-lg bg-[#9A8050]/15 dark:bg-[#C2A773]/16 hover:bg-[#9A8050] hover:text-white dark:hover:bg-[#C2A773] dark:hover:text-[#0C0C0E] text-[#856D41] dark:text-[#C2A773] text-[10px] font-bold inline-flex items-center justify-center gap-1 disabled:opacity-35 transition-colors"
                title="Move Stop Loss of winning trades on this symbol to Break-Even"
              >
                <Shield className="w-3 h-3 shrink-0" />
                <span className="truncate">{busyAction === 'BE' ? '…' : 'BE All'}</span>
              </button>

              <button
                type="button"
                disabled={symbolStats.count === 0 || symbolStats.netLots === 0 || busyAction !== null || !terminalControls.ordersEnabled}
                onClick={() => void runSymbolControl('REV', onReverseSymbol)}
                className="h-7 px-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 hover:text-white text-amber-700 dark:text-amber-300 text-[10px] font-bold inline-flex items-center justify-center gap-1 disabled:opacity-35 transition-colors"
                title="Close active symbol net position and open opposite side"
              >
                <ArrowLeftRight className="w-3 h-3 shrink-0" />
                <span className="truncate">{busyAction === 'REV' ? '…' : 'Reverse'}</span>
              </button>

              <button
                type="button"
                disabled={symbolStats.count === 0 || busyAction !== null}
                onClick={() => void runSymbolControl('FLAT', onFlattenSymbol)}
                className="h-7 px-1.5 rounded-lg bg-[#E11D48]/15 hover:bg-[#E11D48] hover:text-white text-[#BE123C] dark:text-[#FB7185] text-[10px] font-bold inline-flex items-center justify-center gap-1 disabled:opacity-35 transition-colors"
                title="Close all open positions on active symbol"
              >
                <XCircle className="w-3 h-3 shrink-0" />
                <span className="truncate">{busyAction === 'FLAT' ? '…' : 'Flatten'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
});
