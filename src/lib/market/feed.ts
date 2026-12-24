import 'server-only';
import type { Instrument } from '@prisma/client';
import { db } from '@/lib/db';
import { ACCOUNT_TYPES, type AccountType } from '@/lib/types';

/**
 * Server-side real-time tick-by-tick market data feed:
 * - Crypto (BTC, ETH, SOL, ...): Binance live WebSocket combined @bookTicker stream
 *   (millisecond real order-book bid/ask ticks) with automatic reconnect + REST fallback.
 * - Gold, Silver & all 10 Forex pairs: Swissquote institutional public BBO feed
 *   (real spot bid/ask every ~650ms, zero API key, e.g. XAU/USD matches live spot gold).
 * - Indices, Oil & US Stocks: Yahoo Finance v8 chart quotes polled fast.
 * Every incoming tick notifies subscribed SSE listeners immediately via an in-process bus.
 */

export interface RawQuote {
  mid: number;
  sourceBid?: number;
  sourceAsk?: number;
  sourceTime: number; // ms epoch of the last trade/quote at the source
  receivedAt: number; // ms epoch when we fetched it
  prevClose?: number;
  high?: number;
  low?: number;
  changePct?: number;
  feedOrigin?: 'BINANCE_WS' | 'BINANCE_REST' | 'SWISSQUOTE' | 'YAHOO';
}

export interface Quote {
  symbol: string;
  name: string;
  category: string;
  digits: number;
  bid: number;
  ask: number;
  mid: number;
  spread: number;
  changePct: number;
  high: number | null;
  low: number | null;
  marketOpen: boolean;
  updatedAt: number;
  contractSize?: number;
  feedOrigin?: string;
}

type TickListener = (symbols: string[]) => void;

interface FeedState {
  started: boolean;
  instruments: Instrument[];
  raw: Map<string, RawQuote>;
  lastInstrumentLoad: number;
  timers: NodeJS.Timeout[];
  listeners: Set<TickListener>;
  pendingDirty: Set<string>;
  emitScheduled: boolean;
  ws: WebSocket | null;
  wsClosing: boolean;
  wsRetryMs: number;
  wsReconnectTimer: NodeJS.Timeout | null;
  sqBusy: boolean;
  dailySeededAt: number;
}

// Live Swissquote institutional spot BBO symbol map (no DB migration required)
export const SWISSQUOTE_PAIRS: Record<string, string> = {
  EURUSD: 'EUR/USD',
  GBPUSD: 'GBP/USD',
  USDJPY: 'USD/JPY',
  AUDUSD: 'AUD/USD',
  USDCAD: 'USD/CAD',
  USDCHF: 'USD/CHF',
  NZDUSD: 'NZD/USD',
  EURGBP: 'EUR/GBP',
  EURJPY: 'EUR/JPY',
  GBPJPY: 'GBP/JPY',
  XAUUSD: 'XAU/USD',
  XAGUSD: 'XAG/USD',
};

const g = globalThis as unknown as { __apxFeedV2?: FeedState };

function state(): FeedState {
  if (!g.__apxFeedV2) {
    g.__apxFeedV2 = {
      started: false,
      instruments: [],
      raw: new Map(),
      lastInstrumentLoad: 0,
      timers: [],
      listeners: new Set(),
      pendingDirty: new Set(),
      emitScheduled: false,
      ws: null,
      wsClosing: false,
      wsRetryMs: 1000,
      wsReconnectTimer: null,
      sqBusy: false,
      dailySeededAt: 0,
    };
  }
  return g.__apxFeedV2;
}

const UA = { 'User-Agent': 'Mozilla/5.0 (Goltree live price feed)' };

function queueTickEmit(symbol: string) {
  const s = state();
  if (!s.listeners.size) return;
  s.pendingDirty.add(symbol);
  if (s.emitScheduled) return;
  s.emitScheduled = true;
  // Coalesce burst ticks within 80ms so ultra-fast crypto ticks stay silky smooth at 60fps
  setTimeout(() => {
    s.emitScheduled = false;
    if (!s.pendingDirty.size) return;
    const changed = Array.from(s.pendingDirty);
    s.pendingDirty.clear();
    for (const fn of s.listeners) {
      try {
        fn(changed);
      } catch {
        /* ignore subscriber error */
      }
    }
  }, 80);
}

export function subscribeTicks(listener: TickListener): () => void {
  const s = state();
  s.listeners.add(listener);
  return () => {
    s.listeners.delete(listener);
  };
}

function applyRawUpdate(symbol: string, next: RawQuote) {
  const s = state();
  const prev = s.raw.get(symbol);
  s.raw.set(symbol, {
    ...prev,
    ...next,
    prevClose: next.prevClose ?? prev?.prevClose,
    high: next.high ?? (prev?.high != null ? Math.max(prev.high, next.mid) : undefined),
    low: next.low ?? (prev?.low != null ? Math.min(prev.low, next.mid) : undefined),
    changePct:
      next.changePct ??
      (next.prevClose ?? prev?.prevClose
        ? ((next.mid - (next.prevClose ?? prev!.prevClose!)) / (next.prevClose ?? prev!.prevClose!)) * 100
        : prev?.changePct),
  });
  if (!prev || prev.mid !== next.mid || prev.sourceBid !== next.sourceBid || prev.sourceAsk !== next.sourceAsk) {
    queueTickEmit(symbol);
  }
}

async function loadInstruments() {
  const s = state();
  s.instruments = await db.instrument.findMany({ where: { enabled: true }, orderBy: { sortOrder: 'asc' } });
  s.lastInstrumentLoad = Date.now();
}

function connectBinanceWebSocket() {
  const s = state();
  if (typeof WebSocket === 'undefined') return;
  if (s.ws && (s.ws.readyState === WebSocket.OPEN || s.ws.readyState === WebSocket.CONNECTING)) return;

  // Subscribe to all BINANCE crypto symbols EXCEPT symbols actively covered by Swissquote
  const cryptoList = s.instruments.filter(
    (i) => i.source === 'BINANCE' && !(i.symbol in SWISSQUOTE_PAIRS)
  );
  if (!cryptoList.length) return;

  const streamNames = cryptoList.map((i) => `${i.sourceSymbol.toLowerCase()}@bookTicker`);
  const bySource = new Map<string, Instrument>();
  for (const i of cryptoList) bySource.set(i.sourceSymbol.toUpperCase(), i);

  const wsUrl = `wss://stream.binance.com:9443/stream?streams=${streamNames.join('/')}`;
  try {
    const ws = new WebSocket(wsUrl);
    s.ws = ws;
    ws.onopen = () => {
      s.wsRetryMs = 1000;
      console.log(`[feed] Binance live WebSocket connected (${cryptoList.length} streams)`);
    };
    ws.onmessage = (ev) => {
      try {
        const rawText = typeof ev.data === 'string' ? ev.data : '';
        if (!rawText) return;
        const msg = JSON.parse(rawText) as {
          stream?: string;
          data?: { s?: string; b?: string; a?: string };
        };
        const d = msg?.data;
        if (!d?.s || !d.b || !d.a) return;
        const inst = bySource.get(d.s.toUpperCase());
        if (!inst) return;
        const bid = Number(d.b);
        const ask = Number(d.a);
        if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0 || ask <= 0) return;
        const now = Date.now();
        applyRawUpdate(inst.symbol, {
          mid: (bid + ask) / 2,
          sourceBid: bid,
          sourceAsk: ask,
          sourceTime: now,
          receivedAt: now,
          feedOrigin: 'BINANCE_WS',
        });
      } catch {
        /* ignore malformed ws message */
      }
    };
    const scheduleReconnect = () => {
      if (s.ws === ws) s.ws = null;
      if (s.wsClosing || s.wsReconnectTimer) return;
      const wait = Math.min(s.wsRetryMs, 15_000);
      s.wsRetryMs = Math.min(s.wsRetryMs * 2, 15_000);
      s.wsReconnectTimer = setTimeout(() => {
        s.wsReconnectTimer = null;
        connectBinanceWebSocket();
      }, wait);
    };
    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        /* ignore */
      }
    };
    ws.onclose = scheduleReconnect;
  } catch {
    /* WebSocket unavailable — REST fallback handles quotes */
  }
}

async function pollBinanceBookFallback() {
  const s = state();
  // Only poll REST when WS isn't actively delivering fresh ticks for non-Swissquote Binance symbols
  const wsOpen = typeof WebSocket !== 'undefined' && s.ws && s.ws.readyState === WebSocket.OPEN;
  const now = Date.now();
  const list = s.instruments.filter((i) => {
    if (i.source !== 'BINANCE') return false;
    if (i.symbol in SWISSQUOTE_PAIRS) {
      const existing = s.raw.get(i.symbol);
      // Only fall back to PAXGUSDT if Swissquote gold quote is missing or stale (>15s)
      return !existing || existing.feedOrigin !== 'SWISSQUOTE' || now - existing.receivedAt > 15_000;
    }
    if (wsOpen) {
      const existing = s.raw.get(i.symbol);
      return !existing || now - existing.receivedAt > 5_000;
    }
    return true;
  });
  if (!list.length) return;
  const symbols = JSON.stringify(list.map((i) => i.sourceSymbol));
  try {
    const res = await fetch(
      `https://api.binance.com/api/v3/ticker/bookTicker?symbols=${encodeURIComponent(symbols)}`,
      { cache: 'no-store', signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return;
    const rows = (await res.json()) as { symbol: string; bidPrice: string; askPrice: string }[];
    const ts = Date.now();
    for (const row of rows) {
      const inst = list.find((i) => i.sourceSymbol === row.symbol);
      if (!inst) continue;
      const bid = Number(row.bidPrice);
      const ask = Number(row.askPrice);
      if (!bid || !ask) continue;
      applyRawUpdate(inst.symbol, {
        mid: (bid + ask) / 2,
        sourceBid: bid,
        sourceAsk: ask,
        sourceTime: ts,
        receivedAt: ts,
        feedOrigin: 'BINANCE_REST',
      });
    }
  } catch {
    /* ignore */
  }
}

async function pollBinanceDaily() {
  const s = state();
  const list = s.instruments.filter((i) => i.source === 'BINANCE');
  if (!list.length) return;
  const symbols = JSON.stringify(list.map((i) => i.sourceSymbol));
  try {
    const res = await fetch(
      `https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(symbols)}`,
      { cache: 'no-store', signal: AbortSignal.timeout(6000) }
    );
    if (!res.ok) return;
    const rows = (await res.json()) as {
      symbol: string;
      priceChangePercent: string;
      highPrice: string;
      lowPrice: string;
      prevClosePrice: string;
    }[];
    for (const row of rows) {
      const inst = list.find((i) => i.sourceSymbol === row.symbol);
      if (!inst) continue;
      const prev = s.raw.get(inst.symbol);
      if (!prev) continue;
      if (inst.symbol in SWISSQUOTE_PAIRS && prev.feedOrigin === 'SWISSQUOTE') {
        // Keep Swissquote spot high/low/prevClose if available; only seed changePct if missing
        if (prev.changePct == null) {
          s.raw.set(inst.symbol, { ...prev, changePct: Number(row.priceChangePercent) });
        }
        continue;
      }
      s.raw.set(inst.symbol, {
        ...prev,
        changePct: Number(row.priceChangePercent),
        high: Number(row.highPrice),
        low: Number(row.lowPrice),
        prevClose: Number(row.prevClosePrice),
      });
    }
  } catch {
    /* ignore */
  }
}

interface SwissquoteEntry {
  spreadProfilePrices?: {
    spreadProfile?: string;
    bid?: number;
    ask?: number;
  }[];
  ts?: number;
}

async function fetchSwissquote(symbol: string, pair: string) {
  try {
    const res = await fetch(
      `https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/${pair}`,
      { cache: 'no-store', headers: UA, signal: AbortSignal.timeout(3500) }
    );
    if (!res.ok) return;
    const data = (await res.json()) as SwissquoteEntry[];
    if (!Array.isArray(data) || !data.length) return;
    const prices = data[0]?.spreadProfilePrices;
    if (!Array.isArray(prices) || !prices.length) return;
    // Pick tightest institutional BBO profile (elite -> prime -> premium -> first)
    const best =
      prices.find((p) => p.spreadProfile === 'elite') ||
      prices.find((p) => p.spreadProfile === 'prime') ||
      prices.find((p) => p.spreadProfile === 'premium') ||
      prices[0];
    const bid = Number(best?.bid);
    const ask = Number(best?.ask);
    if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0 || ask <= 0 || ask < bid) return;
    const now = Date.now();
    const rawTs = Number(data[0]?.ts);
    const sourceTime = Number.isFinite(rawTs) && rawTs > 1_000_000_000_000 ? rawTs : now;
    applyRawUpdate(symbol, {
      mid: (bid + ask) / 2,
      sourceBid: bid,
      sourceAsk: ask,
      sourceTime,
      receivedAt: now,
      feedOrigin: 'SWISSQUOTE',
    });
  } catch {
    /* transient error — keep last quote */
  }
}

async function pollSwissquoteBatch() {
  const s = state();
  if (s.sqBusy) return;
  s.sqBusy = true;
  try {
    const active = s.instruments.filter((i) => i.symbol in SWISSQUOTE_PAIRS);
    if (!active.length) return;
    await Promise.allSettled(
      active.map((inst) => fetchSwissquote(inst.symbol, SWISSQUOTE_PAIRS[inst.symbol]))
    );
  } finally {
    s.sqBusy = false;
  }
}

async function fetchYahoo(inst: Instrument, metadataOnlyIfSwissquote = false) {
  const s = state();
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(inst.sourceSymbol)}?interval=1m&range=1d`,
      { cache: 'no-store', headers: UA, signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return;
    const json = await res.json();
    const meta = json?.chart?.result?.[0]?.meta;
    if (!meta?.regularMarketPrice) return;
    const price = Number(meta.regularMarketPrice);
    const prevClose = Number(meta.chartPreviousClose ?? meta.previousClose ?? price);
    const existing = s.raw.get(inst.symbol);
    if (metadataOnlyIfSwissquote && existing?.feedOrigin === 'SWISSQUOTE') {
      // Only update daily reference metadata without overwriting live Swissquote spot price
      s.raw.set(inst.symbol, {
        ...existing,
        prevClose,
        high: meta.regularMarketDayHigh ? Number(meta.regularMarketDayHigh) : existing.high,
        low: meta.regularMarketDayLow ? Number(meta.regularMarketDayLow) : existing.low,
        changePct: prevClose ? ((existing.mid - prevClose) / prevClose) * 100 : existing.changePct,
      });
      return;
    }
    applyRawUpdate(inst.symbol, {
      mid: price,
      sourceTime: Number(meta.regularMarketTime) * 1000,
      receivedAt: Date.now(),
      prevClose,
      high: meta.regularMarketDayHigh ? Number(meta.regularMarketDayHigh) : undefined,
      low: meta.regularMarketDayLow ? Number(meta.regularMarketDayLow) : undefined,
      changePct: prevClose ? ((price - prevClose) / prevClose) * 100 : 0,
      feedOrigin: 'YAHOO',
    });
  } catch {
    /* ignore */
  }
}

let yahooCursor = 0;

async function pollYahooNonSwissquote() {
  const list = state().instruments.filter(
    (i) => i.source === 'YAHOO' && !(i.symbol in SWISSQUOTE_PAIRS)
  );
  if (!list.length) return;
  // Refresh 3 non-Swissquote symbols per tick (Oil, Indices, US Stocks rotate fast)
  const batch: Instrument[] = [];
  for (let k = 0; k < Math.min(3, list.length); k++) {
    batch.push(list[yahooCursor % list.length]);
    yahooCursor++;
  }
  await Promise.allSettled(batch.map((inst) => fetchYahoo(inst, false)));
}

async function seedDailyMetaForSwissquote() {
  const s = state();
  const list = s.instruments.filter((i) => i.source === 'YAHOO' && i.symbol in SWISSQUOTE_PAIRS);
  await Promise.allSettled(list.map((inst) => fetchYahoo(inst, true)));
  s.dailySeededAt = Date.now();
}

/** Maximum quote age before the market is considered closed. */
function stalenessLimitMs(inst: Instrument) {
  if (inst.symbol in SWISSQUOTE_PAIRS) {
    // Spot FX & Gold/Silver on Swissquote trade 24/5 (weekend gaps exceed 10 min)
    return 10 * 60_000;
  }
  if (inst.source === 'BINANCE') return 30_000;
  if (inst.category === 'FOREX') return 10 * 60_000;
  if (inst.sourceSymbol.endsWith('=F')) return 30 * 60_000;
  return 15 * 60_000;
}

export async function ensureFeedStarted() {
  const s = state();
  if (s.started) {
    if (Date.now() - s.lastInstrumentLoad > 60_000) loadInstruments().catch(() => undefined);
    connectBinanceWebSocket();
    return;
  }
  s.started = true;
  try {
    await loadInstruments();
  } catch (err) {
    console.error('[feed] could not load instruments (has the database been seeded?)', err);
    s.started = false;
    return;
  }

  // Prime all live feeds immediately in parallel
  await Promise.allSettled([pollSwissquoteBatch(), pollBinanceBookFallback(), pollBinanceDaily()]);
  connectBinanceWebSocket();

  // Seed daily change/high/low metadata and non-Swissquote symbols in background
  void (async () => {
    await seedDailyMetaForSwissquote();
    const rest = s.instruments.filter(
      (i) => i.source === 'YAHOO' && !(i.symbol in SWISSQUOTE_PAIRS)
    );
    await Promise.allSettled(rest.map((inst) => fetchYahoo(inst, false)));
  })().catch(() => undefined);

  // Swissquote institutional live spot BBO: every 650ms for real-time Gold, Silver & all 10 FX pairs
  s.timers.push(setInterval(() => void pollSwissquoteBatch(), 650));
  // Binance WS fallback REST check every 2s (no-op while WS delivers ticks)
  s.timers.push(setInterval(() => void pollBinanceBookFallback(), 2000));
  // Binance 24h metadata every 30s
  s.timers.push(setInterval(() => void pollBinanceDaily(), 30_000));
  // Yahoo Indices, Oil & US Stocks every 2s (3 parallel per tick)
  s.timers.push(setInterval(() => void pollYahooNonSwissquote(), 2000));
  // Refresh Swissquote daily high/low/prevClose metadata every 60s
  s.timers.push(setInterval(() => void seedDailyMetaForSwissquote(), 60_000));
  // Reload instruments catalog every 60s
  s.timers.push(setInterval(() => void loadInstruments().catch(() => undefined), 60_000));
  console.log(`[feed] started v2 tick-by-tick engine with ${s.instruments.length} instruments`);
}

export function getInstruments() {
  return state().instruments;
}

export function getInstrument(symbol: string) {
  return state().instruments.find((i) => i.symbol === symbol) ?? null;
}

export function getRawQuote(symbol: string): RawQuote | null {
  return state().raw.get(symbol.toUpperCase()) ?? null;
}

function buildQuote(inst: Instrument, raw: RawQuote, accountType: AccountType): Quote {
  const spec = ACCOUNT_TYPES[accountType] ?? ACCOUNT_TYPES.STANDARD;
  const tick = Math.pow(10, -inst.digits);
  const sourceSpread = raw.sourceBid && raw.sourceAsk ? raw.sourceAsk - raw.sourceBid : 0;
  // For RAW/ZERO accounts with institutional Swissquote BBO, preserve true tight spread; otherwise scale around mid
  const spread = Math.max(inst.baseSpread * spec.spreadMultiplier, sourceSpread, tick);
  const half = spread / 2;
  const round = (n: number) => Number(n.toFixed(inst.digits));
  const now = Date.now();
  const marketOpen =
    now - raw.sourceTime < stalenessLimitMs(inst) && now - raw.receivedAt < 60_000;
  return {
    symbol: inst.symbol,
    name: inst.name,
    category: inst.category,
    digits: inst.digits,
    bid: round(raw.mid - half),
    ask: round(raw.mid + half),
    mid: raw.mid,
    spread: round(spread),
    changePct: raw.changePct ?? 0,
    high: raw.high ?? null,
    low: raw.low ?? null,
    marketOpen,
    updatedAt: raw.sourceTime,
    contractSize: inst.contractSize,
    feedOrigin: raw.feedOrigin,
  };
}

export function getQuote(symbol: string, accountType: AccountType = 'STANDARD'): Quote | null {
  const inst = getInstrument(symbol);
  const raw = state().raw.get(symbol);
  if (!inst || !raw) return null;
  return buildQuote(inst, raw, accountType);
}

export function getAllQuotes(accountType: AccountType = 'STANDARD'): Quote[] {
  const s = state();
  const out: Quote[] = [];
  for (const inst of s.instruments) {
    const raw = s.raw.get(inst.symbol);
    if (raw) out.push(buildQuote(inst, raw, accountType));
  }
  return out;
}

/** Mid price of a currency pair if we have it, used for converting P/L to USD. */
function midOf(symbol: string) {
  return state().raw.get(symbol)?.mid ?? null;
}

/** Converts an amount denominated in `currency` into USD using live FX quotes. */
export function convertToUsd(amount: number, currency: string): number {
  if (currency === 'USD') return amount;
  const direct = midOf(`${currency}USD`);
  if (direct) return amount * direct;
  const inverse = midOf(`USD${currency}`);
  if (inverse) return amount / inverse;
  throw new Error(`No conversion rate for ${currency}/USD`);
}
