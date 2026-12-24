import { ApiError, handle, ok } from '@/lib/api';
import { ensureFeedStarted, getInstrument, getQuote, getRawQuote } from '@/lib/market/feed';
import type { AccountType } from '@/lib/types';

export const dynamic = 'force-dynamic';

const BINANCE_INTERVALS: Record<string, string> = {
  '1m': '1m',
  '3m': '3m',
  '5m': '5m',
  '15m': '15m',
  '30m': '30m',
  '1H': '1h',
  '2H': '2h',
  '4H': '4h',
  '1D': '1d',
  '1W': '1w',
  '1M': '1M',
};

const YAHOO_MAP: Record<string, { interval: string; range: string; bucketSec?: number; maxLookbackSec: number }> = {
  '1m': { interval: '1m', range: '5d', maxLookbackSec: 7 * 86400 },
  '3m': { interval: '1m', range: '5d', bucketSec: 180, maxLookbackSec: 7 * 86400 },
  '5m': { interval: '5m', range: '1mo', maxLookbackSec: 55 * 86400 },
  '15m': { interval: '15m', range: '1mo', maxLookbackSec: 55 * 86400 },
  '30m': { interval: '30m', range: '1mo', maxLookbackSec: 55 * 86400 },
  '1H': { interval: '60m', range: '6mo', maxLookbackSec: 700 * 86400 },
  '2H': { interval: '60m', range: '6mo', bucketSec: 7200, maxLookbackSec: 700 * 86400 },
  '4H': { interval: '60m', range: '1y', bucketSec: 14400, maxLookbackSec: 700 * 86400 },
  '1D': { interval: '1d', range: '5y', maxLookbackSec: 10 * 365 * 86400 },
  '1W': { interval: '1wk', range: '5y', maxLookbackSec: 15 * 365 * 86400 },
  '1M': { interval: '1mo', range: '10y', maxLookbackSec: 25 * 365 * 86400 },
};

interface CandleRow {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

function normalizeCandles(raw: CandleRow[], bucketSec?: number): CandleRow[] {
  const byTime = new Map<number, CandleRow>();
  for (const c of raw) {
    if (
      !Number.isFinite(c.time) ||
      !Number.isFinite(c.open) ||
      !Number.isFinite(c.high) ||
      !Number.isFinite(c.low) ||
      !Number.isFinite(c.close) ||
      c.open <= 0 ||
      c.close <= 0
    ) {
      continue;
    }
    const t = bucketSec ? Math.floor(c.time / bucketSec) * bucketSec : Math.floor(c.time);
    const prev = byTime.get(t);
    if (!prev) {
      byTime.set(t, {
        time: t,
        open: c.open,
        high: Math.max(c.open, c.high, c.low, c.close),
        low: Math.min(c.open, c.high, c.low, c.close),
        close: c.close,
        volume: c.volume ?? 0,
      });
    } else {
      prev.high = Math.max(prev.high, c.high, c.open, c.close);
      prev.low = Math.min(prev.low, c.low, c.open, c.close);
      prev.close = c.close;
      prev.volume = (prev.volume ?? 0) + (c.volume ?? 0);
    }
  }
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

export const GET = handle(async (req: Request) => {
  await ensureFeedStarted();
  const url = new URL(req.url);
  const symbol = (url.searchParams.get('symbol') || 'XAUUSD').replace(/^GOLTREE:/i, '').toUpperCase();
  const tf = url.searchParams.get('tf') || '15m';
  const accountType = (url.searchParams.get('accountType') || 'STANDARD') as AccountType;
  const priceType = url.searchParams.get('priceType') === 'ask' ? 'ask' : 'bid';
  const fromParam = Number(url.searchParams.get('from') || '0');
  const toParam = Number(url.searchParams.get('to') || '0');
  const countBackParam = Number(url.searchParams.get('countBack') || '0');
  const firstDataRequest = url.searchParams.get('first') === '1';

  const inst = getInstrument(symbol);
  if (!inst) throw new ApiError(404, `Unknown symbol ${symbol}`);

  let candles: CandleRow[] = [];

  if (inst.source === 'BINANCE') {
    const interval = BINANCE_INTERVALS[tf] || '15m';
    const limit =
      countBackParam > 0
        ? Math.min(1000, Math.max(100, Math.ceil(countBackParam) + 20))
        : 500;
    const qs = new URLSearchParams({
      symbol: inst.sourceSymbol,
      interval,
      limit: String(limit),
    });
    if (!firstDataRequest && Number.isFinite(toParam) && toParam > 0) {
      qs.set('endTime', String(Math.floor(toParam * 1000)));
    }
    const res = await fetch(`https://api.binance.com/api/v3/klines?${qs.toString()}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new ApiError(502, `Binance klines failed for ${symbol}`);
    const rows = (await res.json()) as [number, string, string, string, string, string][];
    candles = normalizeCandles(
      rows.map((r) => ({
        time: Math.floor(r[0] / 1000),
        open: Number(r[1]),
        high: Number(r[2]),
        low: Number(r[3]),
        close: Number(r[4]),
        volume: Number(r[5]),
      }))
    );
  } else {
    const y = YAHOO_MAP[tf] || YAHOO_MAP['15m'];
    const nowSec = Math.floor(Date.now() / 1000);
    let yahooUrl: string;
    if (Number.isFinite(fromParam) && fromParam > 0 && Number.isFinite(toParam) && toParam > fromParam && !firstDataRequest) {
      const clampedFrom = Math.max(nowSec - y.maxLookbackSec, Math.floor(fromParam));
      const clampedTo = Math.min(nowSec + 60, Math.floor(toParam));
      if (clampedTo <= clampedFrom) {
        return ok({ symbol, tf, priceType, candles: [] });
      }
      yahooUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(inst.sourceSymbol)}?interval=${y.interval}&period1=${clampedFrom}&period2=${clampedTo}`;
    } else {
      yahooUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(inst.sourceSymbol)}?interval=${y.interval}&range=${y.range}`;
    }

    const res = await fetch(yahooUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Goltree chart)' },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new ApiError(502, `Yahoo chart failed for ${symbol}`);
    const data = await res.json();
    const result = data?.chart?.result?.[0];
    const timestamps: number[] = result?.timestamp ?? [];
    const quote = result?.indicators?.quote?.[0] ?? {};
    const raw: CandleRow[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i];
      if (o != null && h != null && l != null && c != null) {
        raw.push({ time: timestamps[i], open: o, high: h, low: l, close: c, volume: v ?? 0 });
      }
    }
    candles = normalizeCandles(raw, y.bucketSec);
  }

  // Align spot price basis for Swissquote-priced metals/FX (e.g., XAUUSD PAXGUSDT klines -> live spot XAU/USD!)
  // and shift Bid/Ask cleanly so Exness-style Bid <-> Ask chart switch reflects exact execution prices.
  if (candles.length > 0) {
    const liveQ = getQuote(symbol, accountType);
    const rawQ = getRawQuote(symbol);
    const last = candles[candles.length - 1];
    let shift = 0;

    if (liveQ && rawQ?.feedOrigin === 'SWISSQUOTE') {
      const targetSpot = priceType === 'ask' ? liveQ.ask : liveQ.bid;
      // For metals (XAUUSD priced via PAXGUSDT klines, XAGUSD via SI=F futures klines),
      // shift historical basis seamlessly to real live spot so candles never jump at live edge.
      if (symbol === 'XAUUSD' || symbol === 'XAGUSD') {
        shift = targetSpot - last.close;
      } else if (priceType === 'ask') {
        shift = liveQ.spread;
      }
    } else if (liveQ && priceType === 'ask') {
      shift = liveQ.spread;
    }

    if (shift !== 0) {
      const d = inst.digits;
      candles = candles.map((c) => {
        const o = Number((c.open + shift).toFixed(d));
        const h = Number((c.high + shift).toFixed(d));
        const l = Number((c.low + shift).toFixed(d));
        const cl = Number((c.close + shift).toFixed(d));
        return {
          time: c.time,
          open: Math.max(Math.pow(10, -d), o),
          high: Math.max(Math.pow(10, -d), h, o, cl),
          low: Math.max(Math.pow(10, -d), Math.min(l, o, cl)),
          close: Math.max(Math.pow(10, -d), cl),
          volume: c.volume,
        };
      });
    }
  }

  return ok({ symbol, tf, priceType, candles });
});
