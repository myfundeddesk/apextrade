import { ApiError, handle, ok } from '@/lib/api';
import { ensureFeedStarted, getInstrument } from '@/lib/market/feed';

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

const YAHOO_MAP: Record<string, { interval: string; range: string; bucketSec?: number }> = {
  '1m': { interval: '1m', range: '1d' },
  '3m': { interval: '1m', range: '5d', bucketSec: 180 },
  '5m': { interval: '5m', range: '5d' },
  '15m': { interval: '15m', range: '1mo' },
  '30m': { interval: '30m', range: '1mo' },
  '1H': { interval: '60m', range: '3mo' },
  '2H': { interval: '60m', range: '3mo', bucketSec: 7200 },
  '4H': { interval: '60m', range: '6mo', bucketSec: 14400 },
  '1D': { interval: '1d', range: '2y' },
  '1W': { interval: '1wk', range: '5y' },
  '1M': { interval: '1mo', range: '10y' },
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
  const symbol = (url.searchParams.get('symbol') || 'BTCUSD').replace(/^GOLTREE:/i, '').toUpperCase();
  const tf = url.searchParams.get('tf') || '15m';

  const inst = getInstrument(symbol);
  if (!inst) throw new ApiError(404, `Unknown symbol ${symbol}`);

  if (inst.source === 'BINANCE') {
    const interval = BINANCE_INTERVALS[tf] || '15m';
    const res = await fetch(
      `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(inst.sourceSymbol)}&interval=${interval}&limit=320`,
      { cache: 'no-store', signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) throw new ApiError(502, `Binance klines failed for ${symbol}`);
    const rows = (await res.json()) as [number, string, string, string, string, string][];
    const candles = normalizeCandles(
      rows.map((r) => ({
        time: Math.floor(r[0] / 1000),
        open: Number(r[1]),
        high: Number(r[2]),
        low: Number(r[3]),
        close: Number(r[4]),
        volume: Number(r[5]),
      }))
    );
    return ok({ symbol, tf, candles });
  }

  const y = YAHOO_MAP[tf] || YAHOO_MAP['15m'];
  const res = await fetch(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(inst.sourceSymbol)}?interval=${y.interval}&range=${y.range}`,
    {
      headers: { 'User-Agent': 'Mozilla/5.0 (Goltree chart)' },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    }
  );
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
  const candles = normalizeCandles(raw, y.bucketSec);
  return ok({ symbol, tf, candles });
});
