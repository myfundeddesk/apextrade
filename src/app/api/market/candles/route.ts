import { ApiError, handle, ok } from '@/lib/api';
import { ensureFeedStarted, getInstrument } from '@/lib/market/feed';

export const dynamic = 'force-dynamic';

const BINANCE_INTERVALS: Record<string, string> = {
  '1m': '1m',
  '5m': '5m',
  '15m': '15m',
  '1H': '1h',
  '4H': '4h',
  '1D': '1d',
};

const YAHOO_MAP: Record<string, { interval: string; range: string }> = {
  '1m': { interval: '1m', range: '1d' },
  '5m': { interval: '5m', range: '5d' },
  '15m': { interval: '15m', range: '5d' },
  '1H': { interval: '60m', range: '1mo' },
  '4H': { interval: '60m', range: '3mo' },
  '1D': { interval: '1d', range: '1y' },
};

export const GET = handle(async (req: Request) => {
  await ensureFeedStarted();
  const url = new URL(req.url);
  const symbol = url.searchParams.get('symbol') || 'BTCUSD';
  const tf = url.searchParams.get('tf') || '15m';

  const inst = getInstrument(symbol);
  if (!inst) throw new ApiError(404, `Unknown symbol ${symbol}`);

  if (inst.source === 'BINANCE') {
    const interval = BINANCE_INTERVALS[tf] || '15m';
    const res = await fetch(
      `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(inst.sourceSymbol)}&interval=${interval}&limit=160`,
      { cache: 'no-store', signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) throw new ApiError(502, `Binance klines failed for ${symbol}`);
    const rows = (await res.json()) as [number, string, string, string, string, string][];
    const candles = rows.map((r) => ({
      time: Math.floor(r[0] / 1000),
      open: Number(r[1]),
      high: Number(r[2]),
      low: Number(r[3]),
      close: Number(r[4]),
      volume: Number(r[5]),
    }));
    return ok({ symbol, tf, candles });
  }

  const y = YAHOO_MAP[tf] || YAHOO_MAP['15m'];
  const res = await fetch(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(inst.sourceSymbol)}?interval=${y.interval}&range=${y.range}`,
    {
      headers: { 'User-Agent': 'Mozilla/5.0 (ApexTrade chart)' },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    }
  );
  if (!res.ok) throw new ApiError(502, `Yahoo chart failed for ${symbol}`);
  const data = await res.json();
  const result = data?.chart?.result?.[0];
  const timestamps: number[] = result?.timestamp ?? [];
  const quote = result?.indicators?.quote?.[0] ?? {};
  const candles = [];
  for (let i = 0; i < timestamps.length; i++) {
    const o = quote.open?.[i];
    const h = quote.high?.[i];
    const l = quote.low?.[i];
    const c = quote.close?.[i];
    if (o != null && h != null && l != null && c != null) {
      candles.push({ time: timestamps[i], open: o, high: h, low: l, close: c });
    }
  }
  return ok({ symbol, tf, candles });
});
