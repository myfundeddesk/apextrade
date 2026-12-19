'use client';

import React, { useEffect, useRef, useState } from 'react';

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

interface TradingViewChartProps {
  symbol: string;
  interval?: string; // '1' | '5' | '15' | '60' | '240' | '1D'
  theme: 'light' | 'dark';
  accountType?: string;
  onSymbolChange?: (symbol: string) => void;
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

interface TVActiveChart {
  setSymbol: (symbol: string, cb?: () => void) => void;
  setResolution?: (resolution: string, cb?: () => void) => void;
  resolution?: () => string;
  onSymbolChanged: () => { subscribe: (ctx: null, cb: () => void) => void };
  symbol: () => string;
  createPositionLine?: () => Promise<TVPositionLine> | TVPositionLine;
  createOrderLine?: () => Promise<TVOrderLine> | TVOrderLine;
}

interface TVWidgetInstance {
  onChartReady: (cb: () => void) => void;
  changeTheme: (theme: 'light' | 'dark') => void;
  applyOverrides?: (overrides: Record<string, unknown>) => void;
  activeChart: () => TVActiveChart;
  remove: () => void;
}

const RES_TO_TF: Record<string, string> = {
  '1': '1m',
  '5': '5m',
  '15': '15m',
  '60': '1H',
  '240': '4H',
  '1D': '1D',
  D: '1D',
};

const RES_SECONDS: Record<string, number> = {
  '1': 60,
  '5': 300,
  '15': 900,
  '60': 3600,
  '240': 14400,
  '1D': 86400,
  D: 86400,
};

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

function getThemeOverrides(theme: 'light' | 'dark'): Record<string, unknown> {
  const isDark = theme === 'dark';
  return {
    'paneProperties.background': isDark ? '#141418' : '#FAF9F7',
    'paneProperties.backgroundType': 'solid',
    'paneProperties.vertGridProperties.color': isDark ? 'rgba(255,255,255,0.035)' : 'rgba(24,23,21,0.045)',
    'paneProperties.horzGridProperties.color': isDark ? 'rgba(255,255,255,0.035)' : 'rgba(24,23,21,0.045)',
    'scalesProperties.textColor': isDark ? '#98968F' : '#57534E',
    'scalesProperties.lineColor': isDark ? 'rgba(255,255,255,0.08)' : 'rgba(24,23,21,0.1)',
    'mainSeriesProperties.candleStyle.upColor': '#10B981',
    'mainSeriesProperties.candleStyle.downColor': '#E11D48',
    'mainSeriesProperties.candleStyle.borderUpColor': '#10B981',
    'mainSeriesProperties.candleStyle.borderDownColor': '#E11D48',
    'mainSeriesProperties.candleStyle.wickUpColor': '#10B981',
    'mainSeriesProperties.candleStyle.wickDownColor': '#E11D48',
  };
}

function safeRemoveLine(line: { remove: () => void } | null | undefined) {
  if (!line) return;
  try {
    line.remove();
  } catch {
    /* ignore stale line removal error */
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
  const color = isBuy ? '#10B981' : '#E11D48';
  const panelBg = isDark ? '#141418' : '#FAF9F7';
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
    line.setTooltip?.(`#${pos.ticket} ${pos.side} ${pos.volume.toFixed(2)} @ ${pos.openPrice} (${pnlText})`);
    if (bindCallback && onCloseRef.current && typeof line.onClose === 'function') {
      line.onClose(() => {
        onCloseRef.current?.(pos.id);
      });
    }
  } catch {
    /* ignore optional setter error */
  }
}

function applySlLineProps(line: TVOrderLine, pos: ChartPosition, stopLoss: number, isDark: boolean) {
  try {
    line.setPrice?.(stopLoss);
    line.setText?.(`SL #${pos.ticket}`);
    line.setQuantity?.(pos.volume.toFixed(2));
    line.setLineColor?.('#E11D48');
    line.setLineWidth?.(1);
    line.setLineStyle?.(2);
    line.setExtendLeft?.(true);
    line.setBodyBackgroundColor?.(isDark ? '#2A1219' : '#FFF1F2');
    line.setBodyBorderColor?.('#E11D48');
    line.setBodyTextColor?.('#E11D48');
    line.setQuantityBackgroundColor?.('#E11D48');
    line.setQuantityBorderColor?.('#E11D48');
    line.setQuantityTextColor?.('#FFFFFF');
    line.setCancellable?.(false);
    line.setEditable?.(false);
    line.setTooltip?.(`Stop Loss for #${pos.ticket} @ ${stopLoss}`);
  } catch {
    /* ignore optional setter error */
  }
}

function applyTpLineProps(line: TVOrderLine, pos: ChartPosition, takeProfit: number, isDark: boolean) {
  try {
    line.setPrice?.(takeProfit);
    line.setText?.(`TP #${pos.ticket}`);
    line.setQuantity?.(pos.volume.toFixed(2));
    line.setLineColor?.('#10B981');
    line.setLineWidth?.(1);
    line.setLineStyle?.(2);
    line.setExtendLeft?.(true);
    line.setBodyBackgroundColor?.(isDark ? '#0D261E' : '#ECFDF5');
    line.setBodyBorderColor?.('#10B981');
    line.setBodyTextColor?.('#10B981');
    line.setQuantityBackgroundColor?.('#10B981');
    line.setQuantityBorderColor?.('#10B981');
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
  const color = isBuy ? '#10B981' : '#E11D48';
  const panelBg = isDark ? '#141418' : '#FAF9F7';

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
    prev.theme !== next.theme ||
    prev.accountType !== next.accountType
  ) {
    return false;
  }
  return (
    activeSymbolOverlaySignature(prev.symbol, prev.positions, prev.pendingOrders) ===
    activeSymbolOverlaySignature(next.symbol, next.positions, next.pendingOrders)
  );
}

function TradingViewChartBase({
  symbol,
  interval = '15',
  theme,
  accountType = 'STANDARD',
  onSymbolChange,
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

  const [chartReadyTick, setChartReadyTick] = useState(0);

  const symbolRef = useRef(symbol);
  symbolRef.current = symbol;
  const intervalRef = useRef(interval);
  intervalRef.current = interval;
  const themeRef = useRef(theme);
  themeRef.current = theme;

  const onSymbolChangeRef = useRef(onSymbolChange);
  onSymbolChangeRef.current = onSymbolChange;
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

    const getCachedQuotes = async (): Promise<ApiQuote[]> => {
      const now = Date.now();
      if (cachedQuotes && now - cachedQuotesAt < 4000) return cachedQuotes;
      const res = await fetch(`/api/market/quotes?accountType=${encodeURIComponent(accountType)}`);
      const data = (await res.json()) as { quotes?: ApiQuote[] };
      cachedQuotes = data.quotes || [];
      cachedQuotesAt = now;
      return cachedQuotes;
    };

    const datafeed = {
      onReady: (cb: (cfg: Record<string, unknown>) => void) => {
        setTimeout(
          () =>
            cb({
              supported_resolutions: ['1', '5', '15', '60', '240', '1D'],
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
          const qs = new URLSearchParams({ accountType });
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
        onError: (reason: string) => void
      ) => {
        const clean = symbolName.replace(/^GOLTREE:/i, '').toUpperCase();
        try {
          const quotes = await getCachedQuotes();
          const q = quotes.find((item) => item.symbol.toUpperCase() === clean);
          const digits = q?.digits ?? 2;
          onResolve({
            name: clean,
            ticker: clean,
            description: q?.name ?? clean,
            type: (q?.category ?? 'crypto').toLowerCase(),
            session: '24x7',
            timezone: 'Etc/UTC',
            exchange: 'Goltree',
            minmov: 1,
            pricescale: Math.pow(10, digits),
            has_intraday: true,
            has_daily: true,
            has_weekly_and_monthly: false,
            supported_resolutions: ['1', '5', '15', '60', '240', '1D'],
            volume_precision: 2,
            data_status: 'streaming',
          });
        } catch {
          onError('Could not resolve symbol');
        }
      },

      getBars: async (
        symbolInfo: { ticker?: string; name: string },
        resolution: string,
        periodParams: { from: number; to: number; firstDataRequest: boolean },
        onHistory: (bars: TVBar[], meta: { noData: boolean }) => void,
        onError: (reason: string) => void
      ) => {
        try {
          const sym = (symbolInfo.ticker || symbolInfo.name).replace(/^GOLTREE:/i, '').toUpperCase();
          const tf = RES_TO_TF[resolution] || '15m';
          const res = await fetch(
            `/api/market/candles?symbol=${encodeURIComponent(sym)}&tf=${encodeURIComponent(tf)}`
          );
          if (!res.ok) {
            onHistory([], { noData: true });
            return;
          }
          const data = (await res.json()) as { candles?: ApiCandle[] };
          const raw = (data.candles || [])
            .filter(
              (c) =>
                Number.isFinite(c.time) &&
                Number.isFinite(c.open) &&
                Number.isFinite(c.high) &&
                Number.isFinite(c.low) &&
                Number.isFinite(c.close)
            )
            .sort((a, b) => a.time - b.time);

          const filtered = periodParams.firstDataRequest
            ? raw
            : raw.filter((c) => c.time >= periodParams.from && c.time <= periodParams.to);

          if (!filtered.length) {
            onHistory([], { noData: true });
            return;
          }

          // Deduplicate strictly monotonic bar timestamps
          const bars: TVBar[] = [];
          for (const c of filtered) {
            const timeMs = c.time * 1000;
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
            } else {
              bars.push(bar);
            }
          }

          const latest = bars[bars.length - 1];
          const cacheKey = `${sym}::${resolution}`;
          const prevCached = lastBarsCache.get(cacheKey);
          if (!prevCached || latest.time >= prevCached.time) {
            lastBarsCache.set(cacheKey, { ...latest });
          }

          // Seed any active subscriber for this symbol/resolution
          for (const sub of subscribers.values()) {
            if (sub.symbol === sym && sub.resolution === resolution) {
              if (!sub.lastBar || latest.time >= sub.lastBar.time) {
                sub.lastBar = { ...latest };
              }
            }
          }

          onHistory(bars, { noData: false });
        } catch (err) {
          onError(err instanceof Error ? err.message : 'Failed to load candles');
        }
      },

      subscribeBars: (
        symbolInfo: { ticker?: string; name: string },
        resolution: string,
        onRealtime: (bar: TVBar) => void,
        subscriberUID: string
      ) => {
        const sym = (symbolInfo.ticker || symbolInfo.name).replace(/^GOLTREE:/i, '').toUpperCase();
        const cacheKey = `${sym}::${resolution}`;
        const seeded = lastBarsCache.get(cacheKey);
        subscribers.set(subscriberUID, {
          symbol: sym,
          resolution,
          lastBar: seeded ? { ...seeded } : null,
          callback: onRealtime,
        });

        if (!sse) {
          sse = new EventSource(`/api/market/stream?accountType=${encodeURIComponent(accountType)}`);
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
                const price = q.bid;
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
                  // Seamless candle open from previous close on contiguous bar rollover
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
                  // Skip redundant repaints if OHLC did not change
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
        const w = new window.TradingView.widget({
          symbol: symbolRef.current,
          interval: intervalRef.current,
          container: containerRef.current,
          datafeed,
          library_path: '/charting_library/',
          locale: 'en',
          autosize: true,
          theme: initTheme === 'dark' ? 'dark' : 'light',
          disabled_features: ['use_localstorage_for_settings', 'header_saveload'],
          overrides: getThemeOverrides(initTheme),
        });
        widgetRef.current = w;
        w.onChartReady(() => {
          if (disposed) return;
          chartReadyRef.current = true;
          setChartReadyTick((n) => n + 1);
          try {
            w.activeChart()
              .onSymbolChanged()
              .subscribe(null, () => {
                if (disposed) return;
                clearAllLines();
                const s = w.activeChart().symbol().replace(/^GOLTREE:/i, '').toUpperCase();
                onSymbolChangeRef.current?.(s);
                setChartReadyTick((n) => n + 1);
              });
          } catch {
            /* ignore */
          }
        });
      })
      .catch(() => {
        /* ignore load rejection */
      });

    return () => {
      disposed = true;
      unmountedRef.current = true;
      chartReadyRef.current = false;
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
  }, [accountType]);

  // Switch symbol cleanly without destroying the widget
  useEffect(() => {
    const w = widgetRef.current;
    if (!w || !chartReadyRef.current) return;
    try {
      const current = w.activeChart().symbol().replace(/^GOLTREE:/i, '').toUpperCase();
      const target = symbol.toUpperCase();
      if (current !== target) {
        clearAllLines();
        w.activeChart().setSymbol(target, () => {
          if (!unmountedRef.current) {
            setChartReadyTick((n) => n + 1);
          }
        });
      }
    } catch {
      /* ignore */
    }
  }, [symbol]);

  // Sync interval if prop changes
  useEffect(() => {
    const w = widgetRef.current;
    if (!w || !chartReadyRef.current) return;
    try {
      const chart = w.activeChart();
      const currentRes = chart.resolution?.();
      if (currentRes && currentRes !== interval && typeof chart.setResolution === 'function') {
        chart.setResolution(interval);
      }
    } catch {
      /* ignore */
    }
  }, [interval]);

  // Sync Light/Dark theme live
  useEffect(() => {
    const w = widgetRef.current;
    if (!w || !chartReadyRef.current) return;
    try {
      w.changeTheme(theme === 'dark' ? 'dark' : 'light');
      w.applyOverrides?.(getThemeOverrides(theme));
    } catch {
      /* ignore */
    }
  }, [theme]);

  // Zero-flicker diffed overlay synchronization (Position, SL, TP, Pending Order lines)
  useEffect(() => {
    const w = widgetRef.current;
    if (!w || !chartReadyRef.current) return;

    const targetSym = symbol.toUpperCase();
    const isDark = theme === 'dark';
    const contextKey = `${targetSym}::${theme}::${chartReadyTick}`;

    // Full reset only when symbol, theme, or chart readiness changed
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

    // 1. Synchronously prune removed lines (zero orphaned handles)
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
      // Guard against creating lines while TradingView is mid-symbol transition
      const chartSym = chart.symbol().replace(/^GOLTREE:/i, '').toUpperCase();
      if (chartSym && chartSym !== targetSym) return;
    } catch {
      return;
    }

    const syncOverlays = async () => {
      // 2. Open positions + attached SL/TP
      for (const pos of matchingPositions) {
        if (gen !== drawGenRef.current || unmountedRef.current || !chartReadyRef.current) return;

        // Position entry line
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

        // Stop Loss line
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

        // Take Profit line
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

      // 3. Pending Limit / Stop orders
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

  return <div ref={containerRef} className="w-full h-full min-h-0" />;
}

export const TradingViewChart = React.memo(TradingViewChartBase, areChartPropsEqual);
TradingViewChart.displayName = 'TradingViewChart';
