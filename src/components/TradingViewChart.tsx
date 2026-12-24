'use client';

import React, { useEffect, useRef, useState } from 'react';
import { INSTRUMENTS } from '@/lib/market/instruments';
import { GoltreeLoader } from '@/components/ui/GoltreeLoader';

export interface ChartPosition {
  id: string;
  ticket: number;
  symbol: string;
  side: 'BUY' | 'SELL';
  volume: number;
  openPrice: number;
  stopLoss: number | null;
  takeProfit: number | null;
  profitCents: number;
}

export interface ChartPendingOrder {
  id: string;
  ticket: number;
  symbol: string;
  side: 'BUY' | 'SELL';
  orderType: 'LIMIT' | 'STOP';
  volume: number;
  price: number;
}

export interface TradingViewChartApi {
  openIndicators: () => void;
  openSettings: () => void;
  openCompare: () => void;
  openSymbolSearch: () => void;
  openGoToDate: () => void;
  openObjectTree: () => void;
  undo: () => void;
  redo: () => void;
  resetView: () => void;
  setChartType: (type: number) => void;
  getChartType: () => number;
  setResolution: (resolution: string) => void;
  getResolution: () => string;
  setVisibleRange: (range: { from: number; to: number }) => void;
  getVisibleRange: () => { from: number; to: number } | null;
  createStudyTemplate: () => object | null;
  applyStudyTemplate: (template: object) => void;
  applyStudies: (studies: { name: string; forceOverlay?: boolean; inputs?: Record<string, unknown> }[]) => Promise<void>;
  saveState: () => Promise<object | null>;
  loadState: (state: object) => Promise<void>;
  selectReplayBar: () => Promise<void>;
  playReplay: () => void;
  pauseReplay: () => void;
  stepReplay: () => Promise<void>;
  stopReplay: () => void;
  setReplaySpeed: (ms: number) => void;
  takeScreenshot: (symbolLabel?: string) => Promise<boolean>;
}

interface TradingViewChartProps {
  symbol: string;
  interval?: string; // '1' | '3' | '5' | '15' | '30' | '60' | '120' | '240' | '1D' | '1W' | '1M'
  chartType?: number; // TradingView SeriesType enum (1 = Candles)
  priceType?: 'bid' | 'ask';
  theme: 'light' | 'dark';
  accountType?: string;
  isMobile?: boolean;
  isMulti?: boolean;
  onSymbolChange?: (symbol: string) => void;
  onIntervalChange?: (interval: string) => void;
  onChartTypeChange?: (chartType: number) => void;
  onUndoRedoChange?: (state: { enableUndo: boolean; enableRedo: boolean }) => void;
  onVisibleRangeChange?: (range: { from: number; to: number }) => void;
  onCrosshairMove?: (timeSec: number | null) => void;
  onReplayStateChange?: (state: { active: boolean; playing: boolean }) => void;
  onPointerActivate?: () => void;
  onReady?: (api: TradingViewChartApi) => void;
  positions?: ChartPosition[];
  pendingOrders?: ChartPendingOrder[];
  onClosePosition?: (positionId: string) => void;
  onCancelOrder?: (orderId: string) => void;
}

interface ApiQuote {
  symbol: string;
  name: string;
  category: string;
  digits: number;
  bid: number;
  ask: number;
  mid: number;
}

interface ApiCandle {
  time: number; // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

interface TVBar {
  time: number; // unix ms
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface TVLineBase {
  remove: () => void;
  setPrice?: (value: number) => TVLineBase;
  setText?: (value: string) => TVLineBase;
  setTooltip?: (value: string) => TVLineBase;
  setQuantity?: (value: string) => TVLineBase;
  setLineColor?: (value: string) => TVLineBase;
  setLineWidth?: (value: number) => TVLineBase;
  setLineStyle?: (value: number) => TVLineBase;
  setExtendLeft?: (value: boolean) => TVLineBase;
  setBodyBorderColor?: (value: string) => TVLineBase;
  setBodyBackgroundColor?: (value: string) => TVLineBase;
  setBodyTextColor?: (value: string) => TVLineBase;
  setQuantityBorderColor?: (value: string) => TVLineBase;
  setQuantityBackgroundColor?: (value: string) => TVLineBase;
  setQuantityTextColor?: (value: string) => TVLineBase;
}

interface TVPositionLine extends TVLineBase {
  onClose?: (cb: () => void) => TVPositionLine;
  setCloseTooltip?: (value: string) => TVPositionLine;
  setCloseButtonBorderColor?: (value: string) => TVPositionLine;
  setCloseButtonBackgroundColor?: (value: string) => TVPositionLine;
  setCloseButtonIconColor?: (value: string) => TVPositionLine;
}

interface TVOrderLine extends TVLineBase {
  onCancel?: (cb: () => void) => TVOrderLine;
  setCancellable?: (value: boolean) => TVOrderLine;
  setEditable?: (value: boolean) => TVOrderLine;
  setCancelTooltip?: (value: string) => TVOrderLine;
  setCancelButtonBorderColor?: (value: string) => TVOrderLine;
  setCancelButtonBackgroundColor?: (value: string) => TVOrderLine;
  setCancelButtonIconColor?: (value: string) => TVOrderLine;
}

interface TVUndoRedoState {
  enableUndo?: boolean;
  enableRedo?: boolean;
}

interface TVActiveChart {
  setSymbol: (symbol: string, cb?: () => void) => void | Promise<void>;
  setResolution?: (resolution: string, cb?: () => void) => void | Promise<boolean>;
  resolution?: () => string;
  setChartType?: (type: number) => void | Promise<void>;
  chartType?: () => number;
  executeActionById?: (actionId: string) => void;
  resetData?: () => void;
  getVisibleRange?: () => { from: number; to: number };
  setVisibleRange?: (range: { from: number; to: number }, options?: { applyDefaultRightMargin?: boolean }) => Promise<void>;
  onVisibleRangeChanged?: () => { subscribe: (ctx: null, cb: (range: { from: number; to: number }) => void) => void };
  crossHairMoved?: () => { subscribe: (ctx: null, cb: (params: { time?: number }) => void) => void };
  onSymbolChanged: () => { subscribe: (ctx: null, cb: () => void) => void };
  onIntervalChanged?: () => { subscribe: (ctx: null, cb: (res: string) => void) => void };
  onChartTypeChanged?: () => { subscribe: (ctx: null, cb: (type: number) => void) => void };
  createStudyTemplate?: (options: { saveInterval?: boolean }) => object;
  applyStudyTemplate?: (template: object) => void;
  removeAllStudies?: () => void;
  createStudy?: (name: string, forceOverlay?: boolean, lock?: boolean, inputs?: Record<string, unknown>) => Promise<string> | string;
  symbol: () => string;
  symbolExt?: () => { ticker?: string; symbol?: string } | null;
  createPositionLine?: () => Promise<TVPositionLine> | TVPositionLine;
  createOrderLine?: () => Promise<TVOrderLine> | TVOrderLine;
}

interface TVReplayApi {
  isActive?: () => { value: () => boolean; subscribe: (cb: (v: boolean) => void) => void };
  isPlaying?: () => { value: () => boolean; subscribe: (cb: (v: boolean) => void) => void };
  selectStartPoint?: () => Promise<void>;
  cancelSelectStartPoint?: () => void;
  stop?: () => void;
  play?: () => void;
  pause?: () => void;
  step?: () => Promise<void>;
  setAutoplayDelay?: (ms: number) => void;
  onEndOfDataReached?: () => { subscribe: (ctx: null, cb: () => void) => void };
}

interface TVWidgetInstance {
  onChartReady: (cb: () => void) => void;
  chartReady?: () => Promise<void>;
  changeTheme: (theme: 'light' | 'dark', options?: { disableUndo?: boolean }) => void | Promise<void>;
  applyOverrides?: (overrides: Record<string, unknown>) => void;
  resetCache?: () => void;
  save?: (cb?: (state: object) => void) => Promise<object> | void;
  load?: (state: object) => Promise<void>;
  barReplay?: () => TVReplayApi;
  activeChart: () => TVActiveChart;
  subscribe?: (event: string, cb: (...args: unknown[]) => void) => void;
  undoRedoState?: () => TVUndoRedoState;
  takeClientScreenshot?: () => Promise<HTMLCanvasElement>;
  remove: () => void;
}

const SUPPORTED_RESOLUTIONS = ['1', '3', '5', '15', '30', '60', '120', '240', '1D', '1W', '1M'];

const RES_TO_TF: Record<string, string> = {
  '1': '1m',
  '3': '3m',
  '5': '5m',
  '15': '15m',
  '30': '30m',
  '60': '1H',
  '120': '2H',
  '240': '4H',
  '1D': '1D',
  D: '1D',
  '1W': '1W',
  W: '1W',
  '1M': '1M',
  M: '1M',
};

const RES_SECONDS: Record<string, number> = {
  '1': 60,
  '3': 180,
  '5': 300,
  '15': 900,
  '30': 1800,
  '60': 3600,
  '120': 7200,
  '240': 14400,
  '1D': 86400,
  D: 86400,
  '1W': 604800,
  W: 604800,
  '1M': 2592000,
  M: 2592000,
};

const BULL_COLOR = '#089981';
const BEAR_COLOR = '#F23645';
const DARK_BG = '#0A0A0C';
const LIGHT_BG = '#FCFBFA';
const DARK_GOLD = '#C8AC70';
const LIGHT_GOLD = '#947840';

function normalizeResolution(res?: string): string {
  if (!res) return '15';
  if (res === 'D') return '1D';
  if (res === 'W') return '1W';
  if (res === 'M') return '1M';
  return res;
}

declare global {
  interface Window {
    TradingView?: {
      widget: new (options: Record<string, unknown>) => TVWidgetInstance;
    };
  }
}

let scriptPromise: Promise<void> | null = null;
function loadChartingLibrary(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.TradingView?.widget) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '/charting_library/charting_library.standalone.js';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error('Failed to load TradingView Charting Library'));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

function formatPnlLabel(profitCents: number): string {
  const abs = (Math.abs(profitCents) / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${profitCents >= 0 ? '+' : '-'}$${abs}`;
}

function getThemeOverrides(theme: 'light' | 'dark', isPhone = false): Record<string, unknown> {
  const isDark = theme === 'dark';
  const gold = isDark ? DARK_GOLD : LIGHT_GOLD;
  return {
    'paneProperties.background': isDark ? DARK_BG : LIGHT_BG,
    'paneProperties.backgroundType': 'solid',
    'paneProperties.separatorColor': isDark ? '#24242C' : '#E2DDD2',
    'paneProperties.vertGridProperties.color': isDark
      ? 'rgba(255,255,255,0.032)'
      : 'rgba(24,23,21,0.045)',
    'paneProperties.horzGridProperties.color': isDark
      ? 'rgba(255,255,255,0.032)'
      : 'rgba(24,23,21,0.045)',
    'paneProperties.crossHairProperties.color': gold,
    'paneProperties.crossHairProperties.width': 1,
    'paneProperties.crossHairProperties.style': 2,
    'paneProperties.crossHairProperties.labelBackgroundColor': gold,
    'scalesProperties.backgroundColor': isDark ? DARK_BG : LIGHT_BG,
    'scalesProperties.textColor': isDark ? '#9E9A90' : '#5F5B52',
    'scalesProperties.lineColor': isDark ? '#24242C' : '#E2DDD2',
    'mainSeriesProperties.candleStyle.upColor': BULL_COLOR,
    'mainSeriesProperties.candleStyle.downColor': BEAR_COLOR,
    'mainSeriesProperties.candleStyle.borderUpColor': BULL_COLOR,
    'mainSeriesProperties.candleStyle.borderDownColor': BEAR_COLOR,
    'mainSeriesProperties.candleStyle.wickUpColor': BULL_COLOR,
    'mainSeriesProperties.candleStyle.wickDownColor': BEAR_COLOR,
    'mainSeriesProperties.hollowCandleStyle.upColor': BULL_COLOR,
    'mainSeriesProperties.hollowCandleStyle.downColor': BEAR_COLOR,
    'mainSeriesProperties.hollowCandleStyle.borderUpColor': BULL_COLOR,
    'mainSeriesProperties.hollowCandleStyle.borderDownColor': BEAR_COLOR,
    'mainSeriesProperties.hollowCandleStyle.wickUpColor': BULL_COLOR,
    'mainSeriesProperties.hollowCandleStyle.wickDownColor': BEAR_COLOR,
    'mainSeriesProperties.haStyle.upColor': BULL_COLOR,
    'mainSeriesProperties.haStyle.downColor': BEAR_COLOR,
    'mainSeriesProperties.haStyle.borderUpColor': BULL_COLOR,
    'mainSeriesProperties.haStyle.borderDownColor': BEAR_COLOR,
    'mainSeriesProperties.haStyle.wickUpColor': BULL_COLOR,
    'mainSeriesProperties.haStyle.wickDownColor': BEAR_COLOR,
    'mainSeriesProperties.barStyle.upColor': BULL_COLOR,
    'mainSeriesProperties.barStyle.downColor': BEAR_COLOR,
    'mainSeriesProperties.lineStyle.color': gold,
    'mainSeriesProperties.lineStyle.linewidth': 2,
    'mainSeriesProperties.areaStyle.color1': isDark
      ? 'rgba(200,172,112,0.22)'
      : 'rgba(148,120,64,0.18)',
    'mainSeriesProperties.areaStyle.color2': isDark
      ? 'rgba(200,172,112,0.01)'
      : 'rgba(148,120,64,0.01)',
    'mainSeriesProperties.areaStyle.linecolor': gold,
    'mainSeriesProperties.areaStyle.linewidth': 2,
    'mainSeriesProperties.baselineStyle.topLineColor': BULL_COLOR,
    'mainSeriesProperties.baselineStyle.bottomLineColor': BEAR_COLOR,
  };
}

function safeRemoveLine(line: { remove: () => void } | null | undefined) {
  if (!line) return;
  try {
    line.remove();
  } catch {
    /* ignore stale line removal */
  }
}

function applyPositionLineProps(
  line: TVPositionLine,
  pos: ChartPosition,
  isDark: boolean,
  bindCallback: boolean,
  onCloseRef: React.MutableRefObject<((positionId: string) => void) | undefined>
) {
  const isBuy = pos.side === 'BUY';
  const color = isBuy ? BULL_COLOR : BEAR_COLOR;
  const panelBg = isDark ? DARK_BG : LIGHT_BG;
  const pnlText = formatPnlLabel(pos.profitCents);

  try {
    line.setPrice?.(pos.openPrice);
    line.setText?.(`${pos.side} ${pos.volume.toFixed(2)} · ${pnlText}`);
    line.setQuantity?.(pos.volume.toFixed(2));
    line.setLineColor?.(color);
    line.setLineWidth?.(1);
    line.setLineStyle?.(0);
    line.setExtendLeft?.(true);
    line.setBodyBackgroundColor?.(color);
    line.setBodyBorderColor?.(color);
    line.setBodyTextColor?.('#FFFFFF');
    line.setQuantityBackgroundColor?.(panelBg);
    line.setQuantityBorderColor?.(color);
    line.setQuantityTextColor?.(color);
    line.setCloseButtonBackgroundColor?.(panelBg);
    line.setCloseButtonBorderColor?.(color);
    line.setCloseButtonIconColor?.(color);
    line.setCloseTooltip?.(`Close #${pos.ticket} (${pos.side} ${pos.volume.toFixed(2)})`);
    line.setTooltip?.(
      `#${pos.ticket} ${pos.side} ${pos.volume.toFixed(2)} @ ${pos.openPrice} (${pnlText})`
    );
    if (bindCallback && onCloseRef.current && typeof line.onClose === 'function') {
      line.onClose(() => {
        onCloseRef.current?.(pos.id);
      });
    }
  } catch {
    /* ignore optional setter error */
  }
}

function applySlLineProps(
  line: TVOrderLine,
  pos: ChartPosition,
  stopLoss: number,
  isDark: boolean
) {
  try {
    line.setPrice?.(stopLoss);
    line.setText?.(`SL #${pos.ticket}`);
    line.setQuantity?.(pos.volume.toFixed(2));
    line.setLineColor?.(BEAR_COLOR);
    line.setLineWidth?.(1);
    line.setLineStyle?.(2);
    line.setExtendLeft?.(true);
    line.setBodyBackgroundColor?.(isDark ? '#261317' : '#FFF1F2');
    line.setBodyBorderColor?.(BEAR_COLOR);
    line.setBodyTextColor?.(BEAR_COLOR);
    line.setQuantityBackgroundColor?.(BEAR_COLOR);
    line.setQuantityBorderColor?.(BEAR_COLOR);
    line.setQuantityTextColor?.('#FFFFFF');
    line.setCancellable?.(false);
    line.setEditable?.(false);
    line.setTooltip?.(`Stop Loss for #${pos.ticket} @ ${stopLoss}`);
  } catch {
    /* ignore optional setter error */
  }
}

function applyTpLineProps(
  line: TVOrderLine,
  pos: ChartPosition,
  takeProfit: number,
  isDark: boolean
) {
  try {
    line.setPrice?.(takeProfit);
    line.setText?.(`TP #${pos.ticket}`);
    line.setQuantity?.(pos.volume.toFixed(2));
    line.setLineColor?.(BULL_COLOR);
    line.setLineWidth?.(1);
    line.setLineStyle?.(2);
    line.setExtendLeft?.(true);
    line.setBodyBackgroundColor?.(isDark ? '#0D231F' : '#ECFDF5');
    line.setBodyBorderColor?.(BULL_COLOR);
    line.setBodyTextColor?.(BULL_COLOR);
    line.setQuantityBackgroundColor?.(BULL_COLOR);
    line.setQuantityBorderColor?.(BULL_COLOR);
    line.setQuantityTextColor?.('#FFFFFF');
    line.setCancellable?.(false);
    line.setEditable?.(false);
    line.setTooltip?.(`Take Profit for #${pos.ticket} @ ${takeProfit}`);
  } catch {
    /* ignore optional setter error */
  }
}

function applyPendingOrderLineProps(
  line: TVOrderLine,
  ord: ChartPendingOrder,
  isDark: boolean,
  bindCallback: boolean,
  onCancelRef: React.MutableRefObject<((orderId: string) => void) | undefined>
) {
  const isBuy = ord.side === 'BUY';
  const color = isBuy ? BULL_COLOR : BEAR_COLOR;
  const panelBg = isDark ? DARK_BG : LIGHT_BG;

  try {
    line.setPrice?.(ord.price);
    line.setText?.(`${ord.side} ${ord.orderType} ${ord.volume.toFixed(2)}`);
    line.setQuantity?.(ord.volume.toFixed(2));
    line.setLineColor?.(color);
    line.setLineWidth?.(1);
    line.setLineStyle?.(2);
    line.setExtendLeft?.(true);
    line.setBodyBackgroundColor?.(panelBg);
    line.setBodyBorderColor?.(color);
    line.setBodyTextColor?.(color);
    line.setQuantityBackgroundColor?.(color);
    line.setQuantityBorderColor?.(color);
    line.setQuantityTextColor?.('#FFFFFF');
    line.setCancelButtonBackgroundColor?.(panelBg);
    line.setCancelButtonBorderColor?.(color);
    line.setCancelButtonIconColor?.(color);
    line.setCancelTooltip?.(`Cancel #${ord.ticket} (${ord.side} ${ord.orderType})`);
    line.setTooltip?.(
      `Pending #${ord.ticket} ${ord.side} ${ord.orderType} ${ord.volume.toFixed(2)} @ ${ord.price}`
    );
    line.setEditable?.(false);
    if (bindCallback && onCancelRef.current && typeof line.onCancel === 'function') {
      line.setCancellable?.(true);
      line.onCancel(() => {
        onCancelRef.current?.(ord.id);
      });
    }
  } catch {
    /* ignore optional setter error */
  }
}

function activeSymbolOverlaySignature(
  symbol: string,
  positions?: ChartPosition[],
  pendingOrders?: ChartPendingOrder[]
): string {
  const target = symbol.toUpperCase();
  const posSig = (positions || [])
    .filter((p) => p.symbol.toUpperCase() === target)
    .map((p) => [
      p.id,
      p.ticket,
      p.side,
      p.volume,
      p.openPrice,
      p.stopLoss,
      p.takeProfit,
      p.profitCents,
    ]);
  const ordSig = (pendingOrders || [])
    .filter((o) => o.symbol.toUpperCase() === target)
    .map((o) => [o.id, o.ticket, o.side, o.orderType, o.volume, o.price]);
  return JSON.stringify([posSig, ordSig]);
}

function areChartPropsEqual(prev: TradingViewChartProps, next: TradingViewChartProps): boolean {
  if (
    prev.symbol !== next.symbol ||
    prev.interval !== next.interval ||
    prev.chartType !== next.chartType ||
    prev.priceType !== next.priceType ||
    prev.theme !== next.theme ||
    prev.accountType !== next.accountType ||
    prev.isMobile !== next.isMobile ||
    prev.isMulti !== next.isMulti
  ) {
    return false;
  }
  return (
    activeSymbolOverlaySignature(prev.symbol, prev.positions, prev.pendingOrders) ===
    activeSymbolOverlaySignature(next.symbol, next.positions, next.pendingOrders)
  );
}

function readCleanSymbol(chart: TVActiveChart): string {
  try {
    const ext = chart.symbolExt?.();
    const raw = (ext && (ext.ticker || ext.symbol)) || chart.symbol() || '';
    return raw.replace(/^GOLTREE:/i, '').toUpperCase();
  } catch {
    return '';
  }
}

function TradingViewChartBase({
  symbol,
  interval = '15',
  chartType = 1,
  priceType = 'bid',
  theme,
  accountType = 'STANDARD',
  isMobile,
  isMulti = false,
  onSymbolChange,
  onIntervalChange,
  onChartTypeChange,
  onUndoRedoChange,
  onVisibleRangeChange,
  onCrosshairMove,
  onReplayStateChange,
  onPointerActivate,
  onReady,
  positions = [],
  pendingOrders = [],
  onClosePosition,
  onCancelOrder,
}: TradingViewChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetRef = useRef<TVWidgetInstance | null>(null);
  const chartReadyRef = useRef(false);
  const unmountedRef = useRef(false);

  // Keyed overlay registries for zero-flicker in-place updates
  const posLinesRef = useRef<Map<string, TVPositionLine>>(new Map());
  const slLinesRef = useRef<Map<string, TVOrderLine>>(new Map());
  const tpLinesRef = useRef<Map<string, TVOrderLine>>(new Map());
  const ordLinesRef = useRef<Map<string, TVOrderLine>>(new Map());
  const drawGenRef = useRef(0);
  const lastFullContextRef = useRef<string>('');

  const [isLoading, setIsLoading] = useState(true);
  const [chartReadyTick, setChartReadyTick] = useState(0);

  const symbolRef = useRef(symbol);
  symbolRef.current = symbol;
  const intervalRef = useRef(normalizeResolution(interval));
  intervalRef.current = normalizeResolution(interval);
  const chartTypeRef = useRef(chartType);
  chartTypeRef.current = chartType;
  const priceTypeRef = useRef<'bid' | 'ask'>(priceType);
  const prevPriceTypeRef = useRef<'bid' | 'ask'>(priceType);
  priceTypeRef.current = priceType;
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const accountTypeRef = useRef(accountType);
  accountTypeRef.current = accountType;
  const isMobileRef = useRef(isMobile);
  isMobileRef.current = isMobile;
  const isMultiRef = useRef(isMulti);
  isMultiRef.current = isMulti;

  const onSymbolChangeRef = useRef(onSymbolChange);
  onSymbolChangeRef.current = onSymbolChange;
  const onIntervalChangeRef = useRef(onIntervalChange);
  onIntervalChangeRef.current = onIntervalChange;
  const onChartTypeChangeRef = useRef(onChartTypeChange);
  onChartTypeChangeRef.current = onChartTypeChange;
  const onUndoRedoChangeRef = useRef(onUndoRedoChange);
  onUndoRedoChangeRef.current = onUndoRedoChange;
  const onVisibleRangeChangeRef = useRef(onVisibleRangeChange);
  onVisibleRangeChangeRef.current = onVisibleRangeChange;
  const onCrosshairMoveRef = useRef(onCrosshairMove);
  onCrosshairMoveRef.current = onCrosshairMove;
  const onReplayStateChangeRef = useRef(onReplayStateChange);
  onReplayStateChangeRef.current = onReplayStateChange;
  const onPointerActivateRef = useRef(onPointerActivate);
  onPointerActivateRef.current = onPointerActivate;
  const suppressRangeSyncRef = useRef(false);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const onClosePositionRef = useRef(onClosePosition);
  onClosePositionRef.current = onClosePosition;
  const onCancelOrderRef = useRef(onCancelOrder);
  onCancelOrderRef.current = onCancelOrder;

  const clearAllLines = () => {
    drawGenRef.current += 1;
    for (const line of posLinesRef.current.values()) safeRemoveLine(line);
    posLinesRef.current.clear();
    for (const line of slLinesRef.current.values()) safeRemoveLine(line);
    slLinesRef.current.clear();
    for (const line of tpLinesRef.current.values()) safeRemoveLine(line);
    tpLinesRef.current.clear();
    for (const line of ordLinesRef.current.values()) safeRemoveLine(line);
    ordLinesRef.current.clear();
    lastFullContextRef.current = '';
  };

  useEffect(() => {
    unmountedRef.current = false;
    let disposed = false;
    setIsLoading(true);

    const lastBarsCache = new Map<string, TVBar>();
    const subscribers = new Map<
      string,
      {
        symbol: string;
        resolution: string;
        lastBar: TVBar | null;
        callback: (bar: TVBar) => void;
      }
    >();

    let sse: EventSource | null = null;
    let cachedQuotes: ApiQuote[] | null = null;
    let cachedQuotesAt = 0;
    let cachedCalEvents: { title: string; country: string; date: string; impact: string; forecast?: string; previous?: string }[] | null = null;
    let cachedCalAt = 0;

    // Safety fallback so mobile WebView never stays stuck on the loading overlay
    const loadingSafetyTimer = setTimeout(() => {
      if (!disposed) setIsLoading(false);
    }, 6000);

    const getCachedQuotes = async (): Promise<ApiQuote[]> => {
      const now = Date.now();
      if (cachedQuotes && now - cachedQuotesAt < 4000) return cachedQuotes;
      try {
        const res = await fetch(
          `/api/market/quotes?accountType=${encodeURIComponent(accountTypeRef.current)}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return cachedQuotes || [];
        const data = (await res.json()) as { quotes?: ApiQuote[] };
        cachedQuotes = data.quotes || [];
        cachedQuotesAt = now;
        return cachedQuotes;
      } catch {
        return cachedQuotes || [];
      }
    };

    const datafeed = {
      onReady: (cb: (cfg: Record<string, unknown>) => void) => {
        setTimeout(
          () =>
            cb({
              supported_resolutions: SUPPORTED_RESOLUTIONS,
              supports_timescale_marks: true,
              supports_marks: false,
              supports_time: true,
              exchanges: [{ value: 'GOLTREE', name: 'Goltree', desc: 'Goltree Live Feed' }],
              symbols_types: [
                { name: 'All', value: '' },
                { name: 'Crypto', value: 'CRYPTO' },
                { name: 'Forex', value: 'FOREX' },
                { name: 'Metals', value: 'METALS' },
                { name: 'Indices', value: 'INDICES' },
                { name: 'Stocks', value: 'STOCKS' },
                { name: 'Energies', value: 'ENERGIES' },
              ],
            }),
          0
        );
      },

      searchSymbols: async (
        userInput: string,
        _exchange: string,
        symbolType: string,
        onResult: (items: Record<string, unknown>[]) => void
      ) => {
        try {
          const qs = new URLSearchParams({ accountType: accountTypeRef.current });
          if (symbolType) qs.set('category', symbolType);
          if (userInput) qs.set('q', userInput);
          const res = await fetch(`/api/market/quotes?${qs.toString()}`);
          const data = (await res.json()) as { quotes?: ApiQuote[] };
          const list = (data.quotes || []).map((q) => ({
            symbol: q.symbol,
            full_name: `GOLTREE:${q.symbol}`,
            description: q.name,
            exchange: 'Goltree',
            ticker: q.symbol,
            type: q.category.toLowerCase(),
          }));
          onResult(list);
        } catch {
          onResult([]);
        }
      },

      resolveSymbol: async (
        symbolName: string,
        onResolve: (info: Record<string, unknown>) => void,
        _onError: (reason: string) => void
      ) => {
        const clean = symbolName.replace(/^GOLTREE:/i, '').toUpperCase();
        const fallbackInst = INSTRUMENTS.find((i) => i.symbol.toUpperCase() === clean);
        let q: ApiQuote | undefined;
        try {
          const quotes = await getCachedQuotes();
          q = quotes.find((item) => item.symbol.toUpperCase() === clean);
        } catch {
          q = undefined;
        }
        const digits = q?.digits ?? fallbackInst?.digits ?? (clean.includes('JPY') ? 3 : clean.endsWith('USD') && !clean.startsWith('XAU') && !clean.startsWith('BTC') && !clean.startsWith('ETH') && !clean.startsWith('SOL') && !clean.startsWith('BNB') && !clean.startsWith('LTC') ? 5 : 2);
        onResolve({
          name: clean,
          ticker: clean,
          description: q?.name ?? fallbackInst?.name ?? clean,
          type: (q?.category ?? fallbackInst?.category ?? 'crypto').toLowerCase(),
          session: '24x7',
          timezone: 'Etc/UTC',
          exchange: 'Goltree',
          minmov: 1,
          pricescale: Math.pow(10, digits),
          has_intraday: true,
          has_daily: true,
          has_weekly_and_monthly: true,
          supported_resolutions: SUPPORTED_RESOLUTIONS,
          volume_precision: 2,
          data_status: 'streaming',
        });
      },

      getTimescaleMarks: async (
        symbolInfo: { ticker?: string; name: string },
        from: number,
        to: number,
        onDataCallback: (marks: Record<string, unknown>[]) => void
      ) => {
        try {
          const now = Date.now();
          if (!cachedCalEvents || now - cachedCalAt > 5 * 60_000) {
            const res = await fetch('/api/market/calendar', { cache: 'no-store' });
            if (res.ok) {
              const json = (await res.json()) as { events?: typeof cachedCalEvents };
              cachedCalEvents = Array.isArray(json.events) ? json.events : [];
              cachedCalAt = now;
            }
          }
          const sym = (symbolInfo.ticker || symbolInfo.name).replace(/^GOLTREE:/i, '').toUpperCase();
          const relevantCcy = new Set<string>(['USD']);
          if (sym.length === 6 && !sym.endsWith('USDT')) {
            relevantCcy.add(sym.slice(0, 3));
            relevantCcy.add(sym.slice(3, 6));
          }
          const marks: Record<string, unknown>[] = [];
          (cachedCalEvents || []).forEach((ev, idx) => {
            if (ev.impact !== 'High' && ev.impact !== 'Medium') return;
            if (!relevantCcy.has((ev.country || '').toUpperCase())) return;
            const tsSec = Math.floor(Date.parse(ev.date) / 1000);
            if (!Number.isFinite(tsSec) || tsSec < from - 86400 || tsSec > to + 86400) return;
            const isHigh = ev.impact === 'High';
            marks.push({
              id: `econ-${idx}-${tsSec}`,
              time: tsSec,
              color: isHigh ? 'red' : 'orange',
              label: ev.country ? ev.country.slice(0, 2) : 'E',
              tooltip: [
                `${ev.country} · ${ev.impact} Impact`,
                ev.title,
                ev.forecast ? `Forecast: ${ev.forecast}` : '',
                ev.previous ? `Previous: ${ev.previous}` : '',
              ].filter(Boolean),
            });
          });
          onDataCallback(marks.slice(0, 40));
        } catch {
          onDataCallback([]);
        }
      },

      getBars: async (
        symbolInfo: { ticker?: string; name: string },
        resolution: string,
        periodParams: { from: number; to: number; countBack?: number; firstDataRequest: boolean },
        onHistory: (bars: TVBar[], meta: { noData: boolean }) => void,
        onError: (reason: string) => void
      ) => {
        try {
          if (disposed) return;
          const normRes = normalizeResolution(resolution);
          const sym = (symbolInfo.ticker || symbolInfo.name)
            .replace(/^GOLTREE:/i, '')
            .toUpperCase();
          const tf = RES_TO_TF[normRes] || '15m';
          const fetchCandles = async (): Promise<ApiCandle[]> => {
            const qs = new URLSearchParams({
              symbol: sym,
              tf,
              accountType: accountTypeRef.current,
              priceType: priceTypeRef.current,
              first: periodParams.firstDataRequest ? '1' : '0',
            });
            if (Number.isFinite(periodParams.from) && periodParams.from > 0) {
              qs.set('from', String(Math.floor(periodParams.from)));
            }
            if (Number.isFinite(periodParams.to) && periodParams.to > 0) {
              qs.set('to', String(Math.floor(periodParams.to)));
            }
            if (periodParams.countBack && periodParams.countBack > 0) {
              qs.set('countBack', String(Math.floor(periodParams.countBack)));
            }
            const res = await fetch(`/api/market/candles?${qs.toString()}`, { cache: 'no-store' });
            if (!res.ok) return [];
            const data = (await res.json()) as { candles?: ApiCandle[] };
            return data.candles || [];
          };

          let rawList = await fetchCandles();
          if (!rawList.length && !disposed) {
            await new Promise((r) => setTimeout(r, 350));
            if (disposed) return;
            rawList = await fetchCandles();
          }
          if (disposed) return;

          const raw = rawList
            .filter(
              (c) =>
                Number.isFinite(c.time) &&
                Number.isFinite(c.open) &&
                Number.isFinite(c.high) &&
                Number.isFinite(c.low) &&
                Number.isFinite(c.close) &&
                c.open > 0 &&
                c.close > 0
            )
            .sort((a, b) => a.time - b.time);

          const filtered = periodParams.firstDataRequest
            ? raw
            : raw.filter((c) => c.time >= periodParams.from && c.time <= periodParams.to);

          if (!filtered.length) {
            // If first request returned zero candles, seed a live quote bar so chart never stalls blank
            if (periodParams.firstDataRequest) {
              const quotes = await getCachedQuotes();
              const liveQ = quotes.find((item) => item.symbol.toUpperCase() === sym);
              if (liveQ && Number.isFinite(liveQ.bid) && liveQ.bid > 0) {
                const resSec = RES_SECONDS[normRes] || 900;
                const nowSec = Math.floor(Date.now() / 1000);
                const bucketMs = Math.floor(nowSec / resSec) * resSec * 1000;
                const seedBar: TVBar = {
                  time: bucketMs,
                  open: liveQ.bid,
                  high: liveQ.ask || liveQ.bid,
                  low: liveQ.bid,
                  close: liveQ.bid,
                  volume: 1,
                };
                lastBarsCache.set(`${sym}::${normRes}`, { ...seedBar });
                onHistory([seedBar], { noData: false });
                return;
              }
            }
            onHistory([], { noData: true });
            return;
          }

          // Strictly monotonic ascending bars
          const bars: TVBar[] = [];
          for (const c of filtered) {
            const timeMs = Math.floor(c.time) * 1000;
            const prev = bars[bars.length - 1];
            const bar: TVBar = {
              time: timeMs,
              open: c.open,
              high: Math.max(c.open, c.high, c.low, c.close),
              low: Math.min(c.open, c.high, c.low, c.close),
              close: c.close,
              volume: c.volume ?? 0,
            };
            if (prev && prev.time === timeMs) {
              bars[bars.length - 1] = bar;
            } else if (!prev || timeMs > prev.time) {
              bars.push(bar);
            }
          }

          if (!bars.length) {
            onHistory([], { noData: true });
            return;
          }

          const latest = bars[bars.length - 1];
          const cacheKey = `${sym}::${normRes}`;
          const prevCached = lastBarsCache.get(cacheKey);
          if (!prevCached || latest.time >= prevCached.time) {
            lastBarsCache.set(cacheKey, { ...latest });
          }

          // Seed any active subscriber for this symbol/resolution
          for (const sub of subscribers.values()) {
            if (sub.symbol === sym && sub.resolution === normRes) {
              if (!sub.lastBar || latest.time >= sub.lastBar.time) {
                sub.lastBar = { ...latest };
              }
            }
          }

          onHistory(bars, { noData: false });
        } catch (err) {
          if (!disposed) {
            onError(err instanceof Error ? err.message : 'Failed to load candles');
          }
        }
      },

      subscribeBars: (
        symbolInfo: { ticker?: string; name: string },
        resolution: string,
        onRealtime: (bar: TVBar) => void,
        subscriberUID: string
      ) => {
        const normRes = normalizeResolution(resolution);
        const sym = (symbolInfo.ticker || symbolInfo.name)
          .replace(/^GOLTREE:/i, '')
          .toUpperCase();
        const cacheKey = `${sym}::${normRes}`;
        const seeded = lastBarsCache.get(cacheKey);
        subscribers.set(subscriberUID, {
          symbol: sym,
          resolution: normRes,
          lastBar: seeded ? { ...seeded } : null,
          callback: onRealtime,
        });

        if (!sse) {
          sse = new EventSource(
            `/api/market/stream?accountType=${encodeURIComponent(accountTypeRef.current)}`
          );
          sse.onmessage = (ev) => {
            if (disposed) return;
            try {
              const payload = JSON.parse(ev.data) as { quotes?: ApiQuote[] };
              const quotes = payload.quotes || [];
              if (!quotes.length) return;
              cachedQuotes = quotes;
              cachedQuotesAt = Date.now();

              const nowSec = Math.floor(Date.now() / 1000);
              for (const sub of subscribers.values()) {
                const q = quotes.find((item) => item.symbol.toUpperCase() === sub.symbol);
                if (!q || !Number.isFinite(q.bid) || q.bid <= 0) continue;

                const resSec = RES_SECONDS[sub.resolution] || 900;
                const rawBucketMs = Math.floor(nowSec / resSec) * resSec * 1000;
                const price = priceTypeRef.current === 'ask' && q.ask > 0 ? q.ask : q.bid;
                const key = `${sub.symbol}::${sub.resolution}`;

                if (!sub.lastBar) {
                  const firstBar: TVBar = {
                    time: rawBucketMs,
                    open: price,
                    high: price,
                    low: price,
                    close: price,
                    volume: 1,
                  };
                  sub.lastBar = firstBar;
                  lastBarsCache.set(key, { ...firstBar });
                  sub.callback({ ...firstBar });
                  continue;
                }

                // Strictly monotonic bar timestamp: barTime >= lastBar.time
                const barTime = Math.max(rawBucketMs, sub.lastBar.time);

                if (barTime > sub.lastBar.time) {
                  const contiguous = barTime - sub.lastBar.time <= resSec * 1000;
                  const open = contiguous ? sub.lastBar.close : price;
                  const nextBar: TVBar = {
                    time: barTime,
                    open,
                    high: Math.max(open, price),
                    low: Math.min(open, price),
                    close: price,
                    volume: 1,
                  };
                  sub.lastBar = nextBar;
                  lastBarsCache.set(key, { ...nextBar });
                  sub.callback({ ...nextBar });
                } else {
                  const nextHigh = Math.max(sub.lastBar.high, price);
                  const nextLow = Math.min(sub.lastBar.low, price);
                  if (
                    price === sub.lastBar.close &&
                    nextHigh === sub.lastBar.high &&
                    nextLow === sub.lastBar.low
                  ) {
                    continue;
                  }
                  const updatedBar: TVBar = {
                    time: sub.lastBar.time,
                    open: sub.lastBar.open,
                    high: nextHigh,
                    low: nextLow,
                    close: price,
                    volume: sub.lastBar.volume + 1,
                  };
                  sub.lastBar = updatedBar;
                  lastBarsCache.set(key, { ...updatedBar });
                  sub.callback({ ...updatedBar });
                }
              }
            } catch {
              /* ignore malformed stream event */
            }
          };
        }
      },

      unsubscribeBars: (subscriberUID: string) => {
        subscribers.delete(subscriberUID);
        if (subscribers.size === 0 && sse) {
          sse.close();
          sse = null;
        }
      },
    };

    loadChartingLibrary()
      .then(() => {
        if (disposed || !containerRef.current || !window.TradingView?.widget) return;

        const initTheme = themeRef.current;
        const phone =
          Boolean(isMobileRef.current) ||
          (typeof window !== 'undefined' && window.innerWidth < 768);

        const enabledFeatures: string[] = [
          'study_templates',
          'bar_replay',
          'go_to_date',
          'timeframes_toolbar',
          'display_market_status',
          'countdown',
          'items_favoriting',
          'side_toolbar_in_fullscreen_mode',
          'create_volume_indicator_by_default',
          'chart_property_page_trading',
        ];
        // Collapse drawing tools cleanly on phones & multi-chart panes while keeping the native < / > handle visible
        if (phone || isMultiRef.current) {
          enabledFeatures.push('hide_left_toolbar_by_default');
        }

        // Disable only TradingView's duplicate top header so our single toolbar drives everything;
        // keep full left drawing tools (NOT in disabledFeatures), bottom timeframe bar, countdown, context menus, indicators, compare, and settings active!
        const disabledFeatures: string[] = [
          'header_widget',
          'use_localstorage_for_settings',
          'popup_hints',
        ];

        const w = new window.TradingView.widget({
          symbol: symbolRef.current,
          interval: intervalRef.current,
          container: containerRef.current,
          datafeed,
          library_path: '/charting_library/',
          locale: 'en',
          timezone: 'Etc/UTC',
          autosize: true,
          fullscreen: false,
          theme: initTheme === 'dark' ? 'dark' : 'light',
          loading_screen: {
            backgroundColor: initTheme === 'dark' ? DARK_BG : LIGHT_BG,
            foregroundColor: initTheme === 'dark' ? DARK_GOLD : LIGHT_GOLD,
          },
          disabled_features: disabledFeatures,
          enabled_features: enabledFeatures,
          // CRITICAL: TradingView requires /(\d+)(\w+)/ in every time_frames.text (never bare "all"!)
          time_frames: [
            { text: '1d', resolution: '1', description: '1 Day', title: '1D' },
            { text: '5d', resolution: '5', description: '5 Days', title: '5D' },
            { text: '1m', resolution: '30', description: '1 Month', title: '1M' },
            { text: '3m', resolution: '60', description: '3 Months', title: '3M' },
            { text: '6m', resolution: '120', description: '6 Months', title: '6M' },
            { text: '12m', resolution: '1D', description: '1 Year', title: '1Y' },
            { text: '5y', resolution: '1W', description: '5 Years', title: '5Y' },
            { text: '1000y', resolution: '1M', description: 'All', title: 'All' },
          ],
          overrides: getThemeOverrides(initTheme, phone),
        });
        widgetRef.current = w;

        const buildApi = (): TradingViewChartApi => ({
          openIndicators: () => {
            try {
              w.activeChart().executeActionById?.('insertIndicator');
            } catch {
              /* ignore */
            }
          },
          openSettings: () => {
            try {
              w.activeChart().executeActionById?.('chartProperties');
            } catch {
              /* ignore */
            }
          },
          openCompare: () => {
            try {
              w.activeChart().executeActionById?.('compareOrAdd');
            } catch {
              /* ignore */
            }
          },
          openSymbolSearch: () => {
            try {
              w.activeChart().executeActionById?.('symbolSearch');
            } catch {
              /* ignore */
            }
          },
          openGoToDate: () => {
            try {
              w.activeChart().executeActionById?.('Chart.Dialogs.ShowGoToDate');
            } catch {
              /* ignore */
            }
          },
          openObjectTree: () => {
            try {
              w.activeChart().executeActionById?.('paneObjectTree');
            } catch {
              /* ignore */
            }
          },
          undo: () => {
            try {
              w.activeChart().executeActionById?.('undo');
            } catch {
              /* ignore */
            }
          },
          redo: () => {
            try {
              w.activeChart().executeActionById?.('redo');
            } catch {
              /* ignore */
            }
          },
          resetView: () => {
            try {
              w.activeChart().executeActionById?.('chartReset');
            } catch {
              /* ignore */
            }
          },
          setChartType: (type: number) => {
            try {
              void Promise.resolve(w.activeChart().setChartType?.(type)).catch(() => {});
            } catch {
              /* ignore */
            }
          },
          getChartType: () => {
            try {
              return w.activeChart().chartType?.() ?? 1;
            } catch {
              return 1;
            }
          },
          setResolution: (res: string) => {
            try {
              const target = normalizeResolution(res);
              void Promise.resolve(w.activeChart().setResolution?.(target)).catch(() => {});
            } catch {
              /* ignore */
            }
          },
          getResolution: () => {
            try {
              return normalizeResolution(w.activeChart().resolution?.() ?? intervalRef.current);
            } catch {
              return intervalRef.current;
            }
          },
          setVisibleRange: (range: { from: number; to: number }) => {
            try {
              if (!Number.isFinite(range.from) || !Number.isFinite(range.to) || range.to <= range.from) return;
              suppressRangeSyncRef.current = true;
              void Promise.resolve(
                w.activeChart().setVisibleRange?.(range, { applyDefaultRightMargin: false })
              ).finally(() => {
                setTimeout(() => {
                  suppressRangeSyncRef.current = false;
                }, 120);
              });
            } catch {
              suppressRangeSyncRef.current = false;
            }
          },
          getVisibleRange: () => {
            try {
              return w.activeChart().getVisibleRange?.() ?? null;
            } catch {
              return null;
            }
          },
          createStudyTemplate: () => {
            try {
              return w.activeChart().createStudyTemplate?.({ saveInterval: false }) ?? null;
            } catch {
              return null;
            }
          },
          applyStudyTemplate: (template: object) => {
            try {
              w.activeChart().applyStudyTemplate?.(template);
            } catch {
              /* ignore */
            }
          },
          applyStudies: async (studies) => {
            try {
              const chart = w.activeChart();
              chart.removeAllStudies?.();
              for (const st of studies) {
                await Promise.resolve(
                  chart.createStudy?.(st.name, Boolean(st.forceOverlay), false, st.inputs)
                );
              }
            } catch {
              /* ignore */
            }
          },
          saveState: async () => {
            try {
              if (typeof w.save !== 'function') return null;
              return await new Promise<object | null>((resolve) => {
                let settled = false;
                const done = (st: object | null) => {
                  if (settled) return;
                  settled = true;
                  resolve(st);
                };
                try {
                  const maybe = w.save?.((st) => done(st));
                  if (maybe && typeof (maybe as Promise<object>).then === 'function') {
                    void (maybe as Promise<object>).then((st) => done(st)).catch(() => done(null));
                  }
                } catch {
                  done(null);
                }
                setTimeout(() => done(null), 1500);
              });
            } catch {
              return null;
            }
          },
          loadState: async (state: object) => {
            try {
              await Promise.resolve(w.load?.(state));
            } catch {
              /* ignore */
            }
          },
          selectReplayBar: async () => {
            try {
              const r = w.barReplay?.();
              if (r?.selectStartPoint) {
                await r.selectStartPoint();
              }
            } catch {
              /* user cancelled selection */
            }
          },
          playReplay: () => {
            try {
              w.barReplay?.().play?.();
            } catch {
              /* ignore */
            }
          },
          pauseReplay: () => {
            try {
              w.barReplay?.().pause?.();
            } catch {
              /* ignore */
            }
          },
          stepReplay: async () => {
            try {
              await w.barReplay?.().step?.();
            } catch {
              /* ignore */
            }
          },
          stopReplay: () => {
            try {
              w.barReplay?.().cancelSelectStartPoint?.();
              w.barReplay?.().stop?.();
            } catch {
              /* ignore */
            }
          },
          setReplaySpeed: (ms: number) => {
            try {
              w.barReplay?.().setAutoplayDelay?.(ms);
            } catch {
              /* ignore */
            }
          },
          takeScreenshot: async (symbolLabel?: string) => {
            if (typeof w.takeClientScreenshot !== 'function') return false;
            try {
              const canvas = await w.takeClientScreenshot();
              const safeSym = (symbolLabel || readCleanSymbol(w.activeChart()) || 'chart').replace(
                /[^A-Za-z0-9_-]+/g,
                '_'
              );
              const ts = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
              const fileName = `goltree-${safeSym}-${ts}.png`;

              // Native Android bridge -> saves directly into Pictures/Goltree via MediaStore
              if (typeof window !== 'undefined' && typeof window.GoltreeNative?.saveSnapshot === 'function') {
                const dataUrl = canvas.toDataURL('image/png');
                const saved = window.GoltreeNative.saveSnapshot(dataUrl, fileName);
                return saved !== false;
              }

              // Native iOS WKWebView bridge -> saves directly into Photos library
              if (
                typeof window !== 'undefined' &&
                window.webkit?.messageHandlers?.goltreeNative
              ) {
                const dataUrl = canvas.toDataURL('image/png');
                window.webkit.messageHandlers.goltreeNative.postMessage({
                  action: 'saveSnapshot',
                  dataUrl,
                  fileName,
                });
                return true;
              }

              // Standard web browser download
              await new Promise<void>((resolve) => {
                canvas.toBlob((blob) => {
                  if (blob) {
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = fileName;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
                  }
                  resolve();
                }, 'image/png');
              });
              return true;
            } catch {
              return false;
            }
          },
        });

        const onReadyHandler = () => {
          if (disposed) return;
          chartReadyRef.current = true;
          setIsLoading(false);

          try {
            const chart = w.activeChart();

            // Re-apply theme overrides explicitly so every surface matches cleanly
            const readyPhone =
              Boolean(isMobileRef.current) ||
              (typeof window !== 'undefined' && window.innerWidth < 768);
            void Promise.resolve(
              w.changeTheme(themeRef.current === 'dark' ? 'dark' : 'light', { disableUndo: true })
            ).catch(() => {});
            w.applyOverrides?.(getThemeOverrides(themeRef.current, readyPhone));

            // Apply initial chartType if non-default
            if (chartTypeRef.current !== 1 && typeof chart.setChartType === 'function') {
              void Promise.resolve(chart.setChartType(chartTypeRef.current)).catch(() => {});
            }

            chart.onSymbolChanged().subscribe(null, () => {
              if (disposed) return;
              clearAllLines();
              const s = readCleanSymbol(chart);
              if (s) onSymbolChangeRef.current?.(s);
              setChartReadyTick((n) => n + 1);
            });

            chart.onIntervalChanged?.().subscribe(null, (res) => {
              if (disposed) return;
              const norm = normalizeResolution(res);
              onIntervalChangeRef.current?.(norm);
            });

            chart.onChartTypeChanged?.().subscribe(null, (type) => {
              if (disposed) return;
              onChartTypeChangeRef.current?.(type);
            });

            chart.onVisibleRangeChanged?.().subscribe(null, (range) => {
              if (disposed || suppressRangeSyncRef.current) return;
              if (range && Number.isFinite(range.from) && Number.isFinite(range.to)) {
                onVisibleRangeChangeRef.current?.(range);
              }
            });

            chart.crossHairMoved?.().subscribe(null, (params) => {
              if (disposed) return;
              onCrosshairMoveRef.current?.(
                typeof params?.time === 'number' && Number.isFinite(params.time) ? params.time : null
              );
            });

            try {
              const replay = w.barReplay?.();
              if (replay) {
                const emitReplay = () => {
                  if (disposed) return;
                  onReplayStateChangeRef.current?.({
                    active: Boolean(replay.isActive?.().value()),
                    playing: Boolean(replay.isPlaying?.().value()),
                  });
                };
                replay.isActive?.().subscribe(emitReplay);
                replay.isPlaying?.().subscribe(emitReplay);
                replay.onEndOfDataReached?.().subscribe(null, emitReplay);
              }
            } catch {
              /* ignore replay event binding */
            }

            w.subscribe?.('mouse_down', () => {
              if (!disposed) onPointerActivateRef.current?.();
            });

            w.subscribe?.('undo_redo_state_changed', (rawState) => {
              if (disposed) return;
              const st = rawState as TVUndoRedoState | undefined;
              onUndoRedoChangeRef.current?.({
                enableUndo: Boolean(st?.enableUndo),
                enableRedo: Boolean(st?.enableRedo),
              });
            });

            const initialUr = w.undoRedoState?.();
            if (initialUr) {
              onUndoRedoChangeRef.current?.({
                enableUndo: Boolean(initialUr.enableUndo),
                enableRedo: Boolean(initialUr.enableRedo),
              });
            }
          } catch {
            /* ignore optional subscriptions */
          }

          onReadyRef.current?.(buildApi());
          setChartReadyTick((n) => n + 1);
        };

        if (typeof w.chartReady === 'function') {
          void w.chartReady().then(onReadyHandler).catch(() => {
            if (!disposed) setIsLoading(false);
          });
        } else {
          w.onChartReady(onReadyHandler);
        }
      })
      .catch(() => {
        if (!disposed) setIsLoading(false);
      });

    return () => {
      disposed = true;
      unmountedRef.current = true;
      chartReadyRef.current = false;
      clearTimeout(loadingSafetyTimer);
      clearAllLines();
      if (sse) {
        sse.close();
        sse = null;
      }
      if (widgetRef.current) {
        try {
          widgetRef.current.remove();
        } catch {
          /* ignore */
        }
        widgetRef.current = null;
      }
    };
  }, []);

  // Switch symbol cleanly without destroying the widget
  useEffect(() => {
    const w = widgetRef.current;
    if (!w || !chartReadyRef.current) return;
    try {
      const chart = w.activeChart();
      const current = readCleanSymbol(chart);
      const target = symbol.toUpperCase();
      if (current !== target) {
        clearAllLines();
        void Promise.resolve(
          chart.setSymbol(target, () => {
            if (!unmountedRef.current) {
              setChartReadyTick((n) => n + 1);
            }
          })
        ).then(() => {
          if (!unmountedRef.current) {
            setChartReadyTick((n) => n + 1);
          }
        }).catch(() => {});
      }
    } catch {
      /* ignore */
    }
  }, [symbol]);

  // Sync interval live without destroying the widget
  useEffect(() => {
    const w = widgetRef.current;
    if (!w || !chartReadyRef.current) return;
    try {
      const chart = w.activeChart();
      const target = normalizeResolution(interval);
      const currentRes = normalizeResolution(chart.resolution?.());
      if (currentRes && currentRes !== target && typeof chart.setResolution === 'function') {
        void Promise.resolve(chart.setResolution(target)).catch(() => {});
      }
    } catch {
      /* ignore */
    }
  }, [interval]);

  // Sync chartType live without destroying the widget
  useEffect(() => {
    const w = widgetRef.current;
    if (!w || !chartReadyRef.current) return;
    try {
      const chart = w.activeChart();
      const currentType = chart.chartType?.();
      if (
        typeof currentType === 'number' &&
        currentType !== chartType &&
        typeof chart.setChartType === 'function'
      ) {
        void Promise.resolve(chart.setChartType(chartType)).catch(() => {});
      }
    } catch {
      /* ignore */
    }
  }, [chartType]);

  // Sync Bid / Ask chart price basis cleanly without destroying the widget
  useEffect(() => {
    const w = widgetRef.current;
    if (!w || !chartReadyRef.current) return;
    if (prevPriceTypeRef.current === priceType) return;
    prevPriceTypeRef.current = priceType;
    try {
      w.resetCache?.();
      w.activeChart().resetData?.();
    } catch {
      /* ignore */
    }
  }, [priceType]);

  // Sync Light/Dark theme live without destroying the widget (drawing toolbar, canvas, scales all update immediately)
  useEffect(() => {
    const w = widgetRef.current;
    if (!w || !chartReadyRef.current) return;
    const targetTheme = theme === 'dark' ? 'dark' : 'light';
    const overrides = getThemeOverrides(theme, false);
    let cancelled = false;
    try {
      void Promise.resolve(w.changeTheme(targetTheme, { disableUndo: true }))
        .then(() => {
          if (!cancelled && !unmountedRef.current) {
            w.applyOverrides?.(overrides);
          }
        })
        .catch(() => {
          if (!cancelled && !unmountedRef.current) {
            w.applyOverrides?.(overrides);
          }
        });
    } catch {
      try {
        w.applyOverrides?.(overrides);
      } catch {
        /* ignore */
      }
    }
    return () => {
      cancelled = true;
    };
  }, [theme]);

  // Zero-flicker diffed overlay synchronization (Position, SL, TP, Pending Order lines)
  useEffect(() => {
    const w = widgetRef.current;
    if (!w || !chartReadyRef.current) return;

    const targetSym = symbol.toUpperCase();
    const isDark = theme === 'dark';
    const contextKey = `${targetSym}::${theme}::${chartReadyTick}`;

    if (lastFullContextRef.current !== contextKey) {
      clearAllLines();
      lastFullContextRef.current = contextKey;
    }

    const gen = ++drawGenRef.current;
    const matchingPositions = positions.filter((p) => p.symbol.toUpperCase() === targetSym);
    const matchingPending = pendingOrders.filter((o) => o.symbol.toUpperCase() === targetSym);

    const activePosIds = new Set(matchingPositions.map((p) => p.id));
    const activeSlIds = new Set(
      matchingPositions.filter((p) => p.stopLoss !== null && p.stopLoss > 0).map((p) => p.id)
    );
    const activeTpIds = new Set(
      matchingPositions.filter((p) => p.takeProfit !== null && p.takeProfit > 0).map((p) => p.id)
    );
    const activeOrdIds = new Set(matchingPending.map((o) => o.id));

    for (const [id, line] of posLinesRef.current.entries()) {
      if (!activePosIds.has(id)) {
        safeRemoveLine(line);
        posLinesRef.current.delete(id);
      }
    }
    for (const [id, line] of slLinesRef.current.entries()) {
      if (!activeSlIds.has(id)) {
        safeRemoveLine(line);
        slLinesRef.current.delete(id);
      }
    }
    for (const [id, line] of tpLinesRef.current.entries()) {
      if (!activeTpIds.has(id)) {
        safeRemoveLine(line);
        tpLinesRef.current.delete(id);
      }
    }
    for (const [id, line] of ordLinesRef.current.entries()) {
      if (!activeOrdIds.has(id)) {
        safeRemoveLine(line);
        ordLinesRef.current.delete(id);
      }
    }

    if (!matchingPositions.length && !matchingPending.length) return;

    let chart: TVActiveChart;
    try {
      chart = w.activeChart();
      const chartSym = readCleanSymbol(chart);
      if (chartSym && chartSym !== targetSym) return;
    } catch {
      return;
    }

    const syncOverlays = async () => {
      for (const pos of matchingPositions) {
        if (gen !== drawGenRef.current || unmountedRef.current || !chartReadyRef.current) return;

        const existingPos = posLinesRef.current.get(pos.id);
        if (existingPos) {
          applyPositionLineProps(existingPos, pos, isDark, false, onClosePositionRef);
        } else if (typeof chart.createPositionLine === 'function') {
          try {
            const line = await Promise.resolve(chart.createPositionLine());
            if (gen !== drawGenRef.current || unmountedRef.current || !chartReadyRef.current) {
              safeRemoveLine(line);
              return;
            }
            if (line) {
              applyPositionLineProps(line, pos, isDark, true, onClosePositionRef);
              posLinesRef.current.set(pos.id, line);
            }
          } catch {
            /* ignore */
          }
        }

        if (pos.stopLoss !== null && pos.stopLoss > 0) {
          const existingSl = slLinesRef.current.get(pos.id);
          if (existingSl) {
            applySlLineProps(existingSl, pos, pos.stopLoss, isDark);
          } else if (typeof chart.createOrderLine === 'function') {
            try {
              const slLine = await Promise.resolve(chart.createOrderLine());
              if (gen !== drawGenRef.current || unmountedRef.current || !chartReadyRef.current) {
                safeRemoveLine(slLine);
                return;
              }
              if (slLine) {
                applySlLineProps(slLine, pos, pos.stopLoss, isDark);
                slLinesRef.current.set(pos.id, slLine);
              }
            } catch {
              /* ignore */
            }
          }
        }

        if (pos.takeProfit !== null && pos.takeProfit > 0) {
          const existingTp = tpLinesRef.current.get(pos.id);
          if (existingTp) {
            applyTpLineProps(existingTp, pos, pos.takeProfit, isDark);
          } else if (typeof chart.createOrderLine === 'function') {
            try {
              const tpLine = await Promise.resolve(chart.createOrderLine());
              if (gen !== drawGenRef.current || unmountedRef.current || !chartReadyRef.current) {
                safeRemoveLine(tpLine);
                return;
              }
              if (tpLine) {
                applyTpLineProps(tpLine, pos, pos.takeProfit, isDark);
                tpLinesRef.current.set(pos.id, tpLine);
              }
            } catch {
              /* ignore */
            }
          }
        }
      }

      for (const ord of matchingPending) {
        if (gen !== drawGenRef.current || unmountedRef.current || !chartReadyRef.current) return;

        const existingOrd = ordLinesRef.current.get(ord.id);
        if (existingOrd) {
          applyPendingOrderLineProps(existingOrd, ord, isDark, false, onCancelOrderRef);
        } else if (typeof chart.createOrderLine === 'function') {
          try {
            const ordLine = await Promise.resolve(chart.createOrderLine());
            if (gen !== drawGenRef.current || unmountedRef.current || !chartReadyRef.current) {
              safeRemoveLine(ordLine);
              return;
            }
            if (ordLine) {
              applyPendingOrderLineProps(ordLine, ord, isDark, true, onCancelOrderRef);
              ordLinesRef.current.set(ord.id, ordLine);
            }
          } catch {
            /* ignore */
          }
        }
      }
    };

    void syncOverlays();
  }, [symbol, positions, pendingOrders, theme, chartReadyTick]);

  return (
    <div className="relative w-full h-full min-h-0 min-w-0 overflow-hidden bg-[#FCFBFA] dark:bg-[#0A0A0C]">
      <div ref={containerRef} className="absolute inset-0" />
      {isLoading && (
        <div
          aria-live="polite"
          className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#FCFBFA] dark:bg-[#0A0A0C] pointer-events-none"
        >
          <GoltreeLoader size="md" showCrest label={`Loading ${symbol}…`} />
        </div>
      )}
    </div>
  );
}

export const TradingViewChart = React.memo(TradingViewChartBase, areChartPropsEqual);
TradingViewChart.displayName = 'TradingViewChart';
