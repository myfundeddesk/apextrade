'use client';

import React, { useEffect, useRef } from 'react';

interface TradingViewChartProps {
  symbol: string;
  interval?: string; // '1' | '5' | '15' | '60' | '240' | '1D'
  theme: 'light' | 'dark';
  accountType?: string;
  onSymbolChange?: (symbol: string) => void;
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
      widget: new (options: Record<string, unknown>) => {
        onChartReady: (cb: () => void) => void;
        changeTheme: (theme: 'light' | 'dark') => void;
        activeChart: () => {
          setSymbol: (symbol: string, cb?: () => void) => void;
          onSymbolChanged: () => { subscribe: (ctx: null, cb: () => void) => void };
          symbol: () => string;
        };
        remove: () => void;
      };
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

export function TradingViewChart({
  symbol,
  interval = '15',
  theme,
  accountType = 'STANDARD',
  onSymbolChange,
}: TradingViewChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetRef = useRef<ReturnType<NonNullable<typeof window.TradingView>['widget']['prototype']['constructor']> | null>(null);
  const chartReadyRef = useRef(false);
  const onSymbolChangeRef = useRef(onSymbolChange);
  onSymbolChangeRef.current = onSymbolChange;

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
              exchanges: [{ value: 'APEXTRADE', name: 'ApexTrade', desc: 'ApexTrade Live Feed' }],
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
            full_name: `APEXTRADE:${q.symbol}`,
            description: q.name,
            exchange: 'ApexTrade',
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
        const clean = symbolName.replace(/^APEXTRADE:/i, '');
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
            exchange: 'ApexTrade',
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
          'paneProperties.background': theme === 'dark' ? '#1C1C1E' : '#FFFFFF',
          'paneProperties.backgroundType': 'solid',
        },
      });
      widgetRef.current = w as unknown as typeof widgetRef.current;
      w.onChartReady(() => {
        if (disposed) return;
        chartReadyRef.current = true;
        try {
          w.activeChart()
            .onSymbolChanged()
            .subscribe(null, () => {
              const s = w.activeChart().symbol().replace(/^APEXTRADE:/i, '');
              onSymbolChangeRef.current?.(s);
            });
        } catch {
          /* ignore */
        }
      });
    });

    return () => {
      disposed = true;
      chartReadyRef.current = false;
      if (sse) {
        sse.close();
        sse = null;
      }
      if (widgetRef.current) {
        try {
          (widgetRef.current as unknown as { remove: () => void }).remove();
        } catch {
          /* ignore */
        }
        widgetRef.current = null;
      }
    };
  }, [accountType]);

  // Update symbol when clicked in watchlist
  useEffect(() => {
    const w = widgetRef.current as unknown as {
      activeChart?: () => { symbol: () => string; setSymbol: (s: string) => void };
    } | null;
    if (!w || !chartReadyRef.current || !w.activeChart) return;
    try {
      const current = w.activeChart().symbol().replace(/^APEXTRADE:/i, '');
      if (current !== symbol) {
        w.activeChart().setSymbol(symbol);
      }
    } catch {
      /* ignore */
    }
  }, [symbol]);

  // Sync Light/Dark theme live
  useEffect(() => {
    const w = widgetRef.current as unknown as {
      changeTheme?: (t: 'light' | 'dark') => void;
    } | null;
    if (!w || !chartReadyRef.current || !w.changeTheme) return;
    try {
      w.changeTheme(theme === 'dark' ? 'dark' : 'light');
    } catch {
      /* ignore */
    }
  }, [theme]);

  return <div ref={containerRef} className="w-full h-full min-h-[380px]" />;
}
