'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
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
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 70, y: 84 });
  const [isDesktop, setIsDesktop] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [autoBracket, setAutoBracket] = useState(false);
  const [slPips, setSlPips] = useState('20');
  const [tpPips, setTpPips] = useState('40');
  const [busyAction, setBusyAction] = useState<'BE' | 'REV' | 'FLAT' | null>(null);

  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const padRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const syncViewport = () => {
      if (typeof window === 'undefined') return;
      setIsDesktop(window.innerWidth >= 768);
      const w = padRef.current?.offsetWidth ?? 330;
      const h = padRef.current?.offsetHeight ?? 280;
      setPos((prev) => ({
        x: Math.max(8, Math.min(window.innerWidth - w - 8, prev.x)),
        y: Math.max(46, Math.min(window.innerHeight - h - 8, prev.y)),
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
    const w = padRef.current?.offsetWidth ?? 330;
    const h = padRef.current?.offsetHeight ?? 280;
    setPos({
      x: Math.max(8, Math.min(window.innerWidth - w - 8, e.clientX - dragOffsetRef.current.dx)),
      y: Math.max(46, Math.min(window.innerHeight - h - 8, e.clientY - dragOffsetRef.current.dy)),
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
      {/* Subtle mobile backdrop */}
      <div
        onClick={onClose}
        className="md:hidden fixed inset-0 z-[790] bg-black/45"
        aria-hidden="true"
      />

      {/* Floating matte obsidian-gold card on desktop, sleek bottom sheet on phone (modeled on MFD .scalper) */}
      <div
        ref={padRef}
        role="dialog"
        aria-label="Scalper"
        style={isDesktop ? { left: `${pos.x}px`, top: `${pos.y}px` } : undefined}
        className="fixed z-[800] left-0 right-0 bottom-[calc(56px+env(safe-area-inset-bottom,0px))] md:left-auto md:right-auto md:bottom-auto md:w-[330px] rounded-t-xl md:rounded-lg bg-[#FFFFFF] dark:bg-[#16161B] border border-[#D8D5CD] dark:border-[#2E2E38] shadow-[0_8px_28px_rgba(0,0,0,0.22)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.65)] overflow-hidden select-none"
      >
        {/* Drag Header (matches MFD .scalper-hd 34px) */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`h-[36px] pl-3 pr-1.5 flex items-center gap-1.5 border-b border-[#E5E3DC] dark:border-[#23232A] bg-[#FAF9F7] dark:bg-[#121216] ${
            dragging ? 'md:cursor-grabbing' : 'md:cursor-move'
          }`}
        >
          <Zap className="w-3.5 h-3.5 text-[#9A8050] dark:text-[#C2A773] shrink-0" />
          <InstrumentIcon symbol={activeSymbol} category={activeQuote?.category} size="xs" />
          <span className="text-[13px] font-bold tracking-tight text-[#181715] dark:text-[#E5E3DC] truncate">
            {activeSymbol}
          </span>
          <span className="text-[10px] font-mono text-[#625F58] dark:text-[#8C8A83] tabular-nums shrink-0">
            · {spreadPips.toFixed(1)}p
          </span>
          <span className="flex-1" />
          <button
            type="button"
            onClick={onToggleSound}
            className="w-7 h-7 rounded flex items-center justify-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
            title={soundEnabled ? 'Mute sound' : 'Enable sound'}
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
            className="w-7 h-7 rounded flex items-center justify-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#23232A] hover:text-[#181715] dark:hover:text-[#F1F0EC]"
            title="Close (Esc)"
            aria-label="Close scalper"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body (modeled on MFD .sc-trade 3-column execution strip) */}
        <div className="p-3 space-y-2.5">
          <div className="grid grid-cols-[1fr_102px_1fr] gap-2 items-stretch">
            <button
              type="button"
              disabled={sellDisabled}
              onClick={() => void triggerSide('SELL')}
              className={`min-h-[60px] rounded-[6px] bg-[#F23645] hover:bg-[#D92D3B] active:scale-[0.98] text-white px-2.5 flex flex-col items-center justify-center gap-0.5 transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                tickFlash === 'down' ? 'ring-2 ring-[#F23645]/60' : ''
              }`}
            >
              <span className="text-[11px] font-bold tracking-wider uppercase flex items-center gap-1">
                {!terminalControls.sellEnabled && <Lock className="w-2.5 h-2.5" />}
                SELL
              </span>
              <span className="text-[13px] font-mono font-bold tabular-nums leading-none">
                {activeQuote ? activeQuote.bid.toFixed(digits) : '—'}
              </span>
            </button>

            <div className="flex flex-col items-center justify-between gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#625F58] dark:text-[#8C8A83]">
                Lots
              </span>
              <div className="flex items-center w-full h-[30px] rounded-[4px] border border-[#D4D1C9] dark:border-[#34343F] bg-[#FAF9F7] dark:bg-[#0C0C0E] overflow-hidden focus-within:border-[#9A8050] dark:focus-within:border-[#C2A773]">
                <button
                  type="button"
                  onClick={() => stepLot(-0.01)}
                  className="w-[24px] h-full flex items-center justify-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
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
                  className="w-[24px] h-full flex items-center justify-center text-[#625F58] dark:text-[#8C8A83] hover:bg-[#ECEAE4] dark:hover:bg-[#23232A]"
                  aria-label="Increase lots"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
              <span className="text-[9px] font-mono text-[#8C8A83] tabular-nums">
                {autoBracket ? `SL ${slPips} / TP ${tpPips}` : 'Market'}
              </span>
            </div>

            <button
              type="button"
              disabled={buyDisabled}
              onClick={() => void triggerSide('BUY')}
              className={`min-h-[60px] rounded-[6px] bg-[#089981] hover:bg-[#06806B] active:scale-[0.98] text-white px-2.5 flex flex-col items-center justify-center gap-0.5 transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                tickFlash === 'up' ? 'ring-2 ring-[#089981]/60' : ''
              }`}
            >
              <span className="text-[11px] font-bold tracking-wider uppercase flex items-center gap-1">
                {!terminalControls.buyEnabled && <Lock className="w-2.5 h-2.5" />}
                BUY
              </span>
              <span className="text-[13px] font-mono font-bold tabular-nums leading-none">
                {activeQuote ? activeQuote.ask.toFixed(digits) : '—'}
              </span>
            </button>
          </div>

          {/* 8-Preset Lot Chips */}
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
                  className={`h-[24px] rounded-[4px] font-mono text-[10px] font-semibold transition-colors disabled:opacity-35 ${
                    active
                      ? 'bg-[#9A8050] text-[#FAF9F6] dark:bg-[#C2A773] dark:text-[#0C0C0E]'
                      : 'bg-[#ECEAE4] dark:bg-[#0C0C0E] text-[#625F58] dark:text-[#8C8A83] hover:text-[#181715] dark:hover:text-[#F1F0EC]'
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>

          {/* Auto SL / TP in Pips */}
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              role="switch"
              aria-checked={autoBracket}
              onClick={() => setAutoBracket((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#625F58] dark:text-[#8C8A83] shrink-0"
            >
              <span
                className={`w-[28px] h-[16px] rounded-full relative transition-colors ${
                  autoBracket
                    ? 'bg-[#9A8050] dark:bg-[#C2A773]'
                    : 'bg-[#D8D5CD] dark:bg-[#2E2E38]'
                }`}
              >
                <span
                  className={`absolute top-[2px] left-[2px] w-[12px] h-[12px] rounded-full bg-white shadow-sm transition-transform ${
                    autoBracket ? 'translate-x-[12px]' : 'translate-x-0'
                  }`}
                />
              </span>
              <span>Auto SL/TP</span>
            </button>

            {autoBracket && (
              <div className="flex-1 grid grid-cols-2 gap-1.5">
                <label className="flex items-center gap-1 h-[24px] px-1.5 rounded-[4px] border border-[#D4D1C9] dark:border-[#34343F] bg-[#FAF9F7] dark:bg-[#0C0C0E]">
                  <span className="text-[9px] font-bold text-[#F23645]">SL</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={slPips}
                    onChange={(e) => setSlPips(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-right font-mono text-[11px] font-bold outline-none"
                  />
                  <span className="text-[9px] text-[#8C8A83]">p</span>
                </label>
                <label className="flex items-center gap-1 h-[24px] px-1.5 rounded-[4px] border border-[#D4D1C9] dark:border-[#34343F] bg-[#FAF9F7] dark:bg-[#0C0C0E]">
                  <span className="text-[9px] font-bold text-[#089981]">TP</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={tpPips}
                    onChange={(e) => setTpPips(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-right font-mono text-[11px] font-bold outline-none"
                  />
                  <span className="text-[9px] text-[#8C8A83]">p</span>
                </label>
              </div>
            )}
          </div>

          {/* Exposure + BE All / Reverse / Flatten */}
          <div className="pt-2 border-t border-[#E5E3DC] dark:border-[#23232A] space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
              <span className="text-[#625F58] dark:text-[#8C8A83]">
                {symbolStats.count} pos · Net{' '}
                <strong className="text-[#181715] dark:text-[#E5E3DC]">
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
                className="h-[26px] rounded-[4px] bg-[#9A8050]/14 dark:bg-[#C2A773]/16 hover:bg-[#9A8050] hover:text-white dark:hover:bg-[#C2A773] dark:hover:text-[#0C0C0E] text-[#856D41] dark:text-[#C2A773] text-[10px] font-bold inline-flex items-center justify-center gap-1 disabled:opacity-35 transition-colors"
                title="Move winning trades on this symbol to Break-Even"
              >
                <Shield className="w-3 h-3 shrink-0" />
                <span>{busyAction === 'BE' ? '…' : 'BE All'}</span>
              </button>

              <button
                type="button"
                disabled={
                  symbolStats.count === 0 ||
                  symbolStats.netLots === 0 ||
                  busyAction !== null ||
                  !terminalControls.ordersEnabled
                }
                onClick={() => void runSymbolControl('REV', onReverseSymbol)}
                className="h-[26px] rounded-[4px] bg-[#ECEAE4] dark:bg-[#23232A] hover:bg-[#9A8050] hover:text-white dark:hover:bg-[#C2A773] dark:hover:text-[#0C0C0E] text-[#181715] dark:text-[#E5E3DC] text-[10px] font-bold inline-flex items-center justify-center gap-1 disabled:opacity-35 transition-colors"
                title="Close net position and open opposite side"
              >
                <ArrowLeftRight className="w-3 h-3 shrink-0" />
                <span>{busyAction === 'REV' ? '…' : 'Reverse'}</span>
              </button>

              <button
                type="button"
                disabled={symbolStats.count === 0 || busyAction !== null}
                onClick={() => void runSymbolControl('FLAT', onFlattenSymbol)}
                className="h-[26px] rounded-[4px] bg-[#F23645]/14 hover:bg-[#F23645] hover:text-white text-[#F23645] text-[10px] font-bold inline-flex items-center justify-center gap-1 disabled:opacity-35 transition-colors"
                title="Close all open positions on this symbol"
              >
                <XCircle className="w-3 h-3 shrink-0" />
                <span>{busyAction === 'FLAT' ? '…' : 'Flatten'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
});
