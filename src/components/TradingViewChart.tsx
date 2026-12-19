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
    s.onerror = () => reject(new Error('Failed to load TradingView Charting Library'));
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

export function TradingViewChart({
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
  const lineHandlesRef = useRef<Array<{ remove: () => void }>>([]);
  const [chartReadyTick, setChartReadyTick] = useState(0);

  const onSymbolChangeRef = useRef(onSymbolChange);
  onSymbolChangeRef.current = onSymbolChange;
  const onClosePositionRef = useRef(onClosePosition);
  onClosePositionRef.current = onClosePosition;
  const onCancelOrderRef = useRef(onCancelOrder);
  onCancelOrderRef.current = onCancelOrder;

  const clearLines = () => {
    const existing = lineHandlesRef.current;
    lineHandlesRef.current = [];
    for (const handle of existing) {
      try {
        handle.remove();
      } catch {
        /* ignore stale line removal error */
      }
    }
  };

  useEffect(() => {
    let disposed = false;
    const subscribers = new Map<
      string,
      {
        symbol: string;
        resolution: string;
        lastBar: { time: number; open: number; high: number; low: number; close: number; volume: number } | null;
        callback: (bar: { time: number; open: number; high: number; low: number; close: number; volume: number }) => void;
      }
    >();
    let sse: EventSource | null = null;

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
        const clean = symbolName.replace(/^GOLTREE:/i, '');
        try {
          const res = await fetch(`/api/market/quotes?accountType=${encodeURIComponent(accountType)}`);
          const data = (await res.json()) as { quotes?: ApiQuote[] };
          const q = (data.quotes || []).find((item) => item.symbol === clean);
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
        onHistory: (bars: Record<string, unknown>[], meta: { noData: boolean }) => void,
        onError: (reason: string) => void
      ) => {
        try {
          const sym = symbolInfo.ticker || symbolInfo.name;
          const tf = RES_TO_TF[resolution] || '15m';
          const res = await fetch(
            `/api/market/candles?symbol=${encodeURIComponent(sym)}&tf=${encodeURIComponent(tf)}`
          );
          if (!res.ok) {
            onHistory([], { noData: true });
            return;
          }
          const data = (await res.json()) as { candles?: ApiCandle[] };
          const raw = (data.candles || []).sort((a, b) => a.time - b.time);
          const filtered = periodParams.firstDataRequest
            ? raw
            : raw.filter((c) => c.time >= periodParams.from && c.time <= periodParams.to);

          if (!filtered.length) {
            onHistory([], { noData: true });
            return;
          }

          const bars = filtered.map((c) => ({
            time: c.time * 1000,
            open: c.open,
            high: c.high,
            low: c.low,
            close: c.close,
            volume: c.volume ?? 0,
          }));

          // Seed lastBar for active subscribers
          const latest = bars[bars.length - 1];
          for (const sub of subscribers.values()) {
            if (sub.symbol === sym && sub.resolution === resolution) {
              sub.lastBar = latest;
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
        onRealtime: (bar: { time: number; open: number; high: number; low: number; close: number; volume: number }) => void,
        subscriberUID: string
      ) => {
        const sym = symbolInfo.ticker || symbolInfo.name;
        subscribers.set(subscriberUID, {
          symbol: sym,
          resolution,
          lastBar: null,
          callback: onRealtime,
        });

        if (!sse) {
          sse = new EventSource(`/api/market/stream?accountType=${encodeURIComponent(accountType)}`);
          sse.onmessage = (ev) => {
            try {
              const payload = JSON.parse(ev.data) as { quotes?: ApiQuote[] };
              const quotes = payload.quotes || [];
              const nowSec = Math.floor(Date.now() / 1000);
              for (const sub of subscribers.values()) {
                const q = quotes.find((item) => item.symbol === sub.symbol);
                if (!q) continue;
                const bucketSec =
                  Math.floor(nowSec / (RES_SECONDS[sub.resolution] || 900)) *
                  (RES_SECONDS[sub.resolution] || 900);
                const bucketMs = bucketSec * 1000;
                const price = q.bid;
                if (!sub.lastBar || bucketMs > sub.lastBar.time) {
                  sub.lastBar = {
                    time: bucketMs,
                    open: price,
                    high: price,
                    low: price,
                    close: price,
                    volume: 1,
                  };
                } else {
                  sub.lastBar = {
                    ...sub.lastBar,
                    high: Math.max(sub.lastBar.high, price),
                    low: Math.min(sub.lastBar.low, price),
                    close: price,
                    volume: sub.lastBar.volume + 1,
                  };
                }
                sub.callback(sub.lastBar);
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

    loadChartingLibrary().then(() => {
      if (disposed || !containerRef.current || !window.TradingView?.widget) return;
      const w = new window.TradingView.widget({
        symbol,
        interval,
        container: containerRef.current,
        datafeed,
        library_path: '/charting_library/',
        locale: 'en',
        autosize: true,
        theme: theme === 'dark' ? 'dark' : 'light',
        disabled_features: ['use_localstorage_for_settings', 'header_saveload'],
        overrides: {
          'paneProperties.background': theme === 'dark' ? '#141418' : '#FFFFFF',
          'paneProperties.backgroundType': 'solid',
        },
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
              const s = w.activeChart().symbol().replace(/^GOLTREE:/i, '');
              onSymbolChangeRef.current?.(s);
              setChartReadyTick((n) => n + 1);
            });
        } catch {
          /* ignore */
        }
      });
    });

    return () => {
      disposed = true;
      chartReadyRef.current = false;
      clearLines();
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

  // Update symbol when clicked in watchlist
  useEffect(() => {
    const w = widgetRef.current;
    if (!w || !chartReadyRef.current) return;
    try {
      const current = w.activeChart().symbol().replace(/^GOLTREE:/i, '');
      if (current !== symbol) {
        w.activeChart().setSymbol(symbol, () => {
          setChartReadyTick((n) => n + 1);
        });
      }
    } catch {
      /* ignore */
    }
  }, [symbol]);

  // Sync Light/Dark theme live
  useEffect(() => {
    const w = widgetRef.current;
    if (!w || !chartReadyRef.current) return;
    try {
      w.changeTheme(theme === 'dark' ? 'dark' : 'light');
      w.applyOverrides?.({
        'paneProperties.background': theme === 'dark' ? '#141418' : '#FFFFFF',
        'paneProperties.backgroundType': 'solid',
      });
    } catch {
      /* ignore */
    }
  }, [theme]);

  // Draw live on-chart position lines, SL/TP lines, and pending order lines
  useEffect(() => {
    const w = widgetRef.current;
    if (!w || !chartReadyRef.current) return;

    let stale = false;
    clearLines();

    const targetSym = symbol.toUpperCase();
    const matchingPositions = positions.filter((p) => p.symbol.toUpperCase() === targetSym);
    const matchingPending = pendingOrders.filter((o) => o.symbol.toUpperCase() === targetSym);

    if (!matchingPositions.length && !matchingPending.length) {
      return () => {
        stale = true;
      };
    }

    const drawLines = async () => {
      let chart: TVActiveChart;
      try {
        chart = w.activeChart();
      } catch {
        return;
      }

      const isDark = theme === 'dark';
      const panelBg = isDark ? '#141418' : '#FFFFFF';

      // 1. Open Positions + attached SL & TP lines
      for (const pos of matchingPositions) {
        if (stale) return;
        const isBuy = pos.side === 'BUY';
        const color = isBuy ? '#10B981' : '#E11D48';
        const pnlText = formatPnlLabel(pos.profitCents);

        // Main position entry line
        if (typeof chart.createPositionLine === 'function') {
          try {
            const line = await Promise.resolve(chart.createPositionLine());
            if (stale) {
              try {
                line?.remove();
              } catch {
                /* ignore */
              }
              return;
            }
            if (line) {
              try {
                line.setPrice?.(pos.openPrice);
                line.setText?.(`${pos.side} ${pos.volume.toFixed(2)} · ${pnlText}`);
                line.setQuantity?.(`${pos.volume.toFixed(2)}`);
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
                line.setTooltip?.(`#${pos.ticket} ${pos.side} ${pos.volume.toFixed(2)} @ ${pos.openPrice}`);
                if (onClosePositionRef.current && typeof line.onClose === 'function') {
                  line.onClose(() => {
                    onClosePositionRef.current?.(pos.id);
                  });
                }
              } catch {
                /* ignore optional setter error */
              }
              lineHandlesRef.current.push(line);
            }
          } catch {
            /* ignore if chart library cannot render position line */
          }
        }

        // Stop Loss dashed red line
        if (pos.stopLoss !== null && pos.stopLoss > 0 && typeof chart.createOrderLine === 'function') {
          try {
            const slLine = await Promise.resolve(chart.createOrderLine());
            if (stale) {
              try {
                slLine?.remove();
              } catch {
                /* ignore */
              }
              return;
            }
            if (slLine) {
              try {
                slLine.setPrice?.(pos.stopLoss);
                slLine.setText?.(`SL #${pos.ticket}`);
                slLine.setQuantity?.(`${pos.volume.toFixed(2)}`);
                slLine.setLineColor?.('#E11D48');
                slLine.setLineWidth?.(1);
                slLine.setLineStyle?.(2); // dashed
                slLine.setExtendLeft?.(true);
                slLine.setBodyBackgroundColor?.(isDark ? '#2A1219' : '#FFF1F2');
                slLine.setBodyBorderColor?.('#E11D48');
                slLine.setBodyTextColor?.('#E11D48');
                slLine.setQuantityBackgroundColor?.('#E11D48');
                slLine.setQuantityBorderColor?.('#E11D48');
                slLine.setQuantityTextColor?.('#FFFFFF');
                slLine.setCancellable?.(false);
                slLine.setEditable?.(false);
                slLine.setTooltip?.(`Stop Loss for #${pos.ticket} @ ${pos.stopLoss}`);
              } catch {
                /* ignore optional setter error */
              }
              lineHandlesRef.current.push(slLine);
            }
          } catch {
            /* ignore */
          }
        }

        // Take Profit dashed green line
        if (pos.takeProfit !== null && pos.takeProfit > 0 && typeof chart.createOrderLine === 'function') {
          try {
            const tpLine = await Promise.resolve(chart.createOrderLine());
            if (stale) {
              try {
                tpLine?.remove();
              } catch {
                /* ignore */
              }
              return;
            }
            if (tpLine) {
              try {
                tpLine.setPrice?.(pos.takeProfit);
                tpLine.setText?.(`TP #${pos.ticket}`);
                tpLine.setQuantity?.(`${pos.volume.toFixed(2)}`);
                tpLine.setLineColor?.('#10B981');
                tpLine.setLineWidth?.(1);
                tpLine.setLineStyle?.(2); // dashed
                tpLine.setExtendLeft?.(true);
                tpLine.setBodyBackgroundColor?.(isDark ? '#0D261E' : '#ECFDF5');
                tpLine.setBodyBorderColor?.('#10B981');
                tpLine.setBodyTextColor?.('#10B981');
                tpLine.setQuantityBackgroundColor?.('#10B981');
                tpLine.setQuantityBorderColor?.('#10B981');
                tpLine.setQuantityTextColor?.('#FFFFFF');
                tpLine.setCancellable?.(false);
                tpLine.setEditable?.(false);
                tpLine.setTooltip?.(`Take Profit for #${pos.ticket} @ ${pos.takeProfit}`);
              } catch {
                /* ignore optional setter error */
              }
              lineHandlesRef.current.push(tpLine);
            }
          } catch {
            /* ignore */
          }
        }
      }

      // 2. Pending Limit / Stop Orders
      for (const ord of matchingPending) {
        if (stale) return;
        if (typeof chart.createOrderLine !== 'function') continue;

        const isBuy = ord.side === 'BUY';
        const color = isBuy ? '#10B981' : '#E11D48';

        try {
          const ordLine = await Promise.resolve(chart.createOrderLine());
          if (stale) {
            try {
              ordLine?.remove();
            } catch {
              /* ignore */
            }
            return;
          }
          if (ordLine) {
            try {
              ordLine.setPrice?.(ord.price);
              ordLine.setText?.(`${ord.side} ${ord.orderType} ${ord.volume.toFixed(2)}`);
              ordLine.setQuantity?.(`${ord.volume.toFixed(2)}`);
              ordLine.setLineColor?.(color);
              ordLine.setLineWidth?.(1);
              ordLine.setLineStyle?.(2);
              ordLine.setExtendLeft?.(true);
              ordLine.setBodyBackgroundColor?.(panelBg);
              ordLine.setBodyBorderColor?.(color);
              ordLine.setBodyTextColor?.(color);
              ordLine.setQuantityBackgroundColor?.(color);
              ordLine.setQuantityBorderColor?.(color);
              ordLine.setQuantityTextColor?.('#FFFFFF');
              ordLine.setCancelButtonBackgroundColor?.(panelBg);
              ordLine.setCancelButtonBorderColor?.(color);
              ordLine.setCancelButtonIconColor?.(color);
              ordLine.setCancelTooltip?.(`Cancel #${ord.ticket} (${ord.side} ${ord.orderType})`);
              ordLine.setTooltip?.(`Pending #${ord.ticket} ${ord.side} ${ord.orderType} ${ord.volume.toFixed(2)} @ ${ord.price}`);
              ordLine.setEditable?.(false);
              if (onCancelOrderRef.current && typeof ordLine.onCancel === 'function') {
                ordLine.setCancellable?.(true);
                ordLine.onCancel(() => {
                  onCancelOrderRef.current?.(ord.id);
                });
              }
            } catch {
              /* ignore optional setter error */
            }
            lineHandlesRef.current.push(ordLine);
          }
        } catch {
          /* ignore */
        }
      }
    };

    void drawLines();

    return () => {
      stale = true;
      clearLines();
    };
  }, [symbol, positions, pendingOrders, theme, chartReadyTick]);

  return <div ref={containerRef} className="w-full h-full min-h-0" />;
}
