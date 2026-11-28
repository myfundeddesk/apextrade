import 'server-only';
import type { Instrument } from '@prisma/client';
import { db } from '@/lib/db';
import { ACCOUNT_TYPES, type AccountType } from '@/lib/types';

/**
 * Server-side market data feed.
 * - Binance: polls /api/v3/ticker/bookTicker for all BINANCE instruments every second (real bid/ask),
 *   and /api/v3/ticker/24hr every 30 s for daily change/high/low.
 * - Yahoo:   polls the v8 chart endpoint per symbol (forex every ~5 s, others every ~20 s).
 * Quotes older than the instrument's staleness threshold are flagged marketOpen=false and cannot be traded.
 * The account-type spread is applied around the source mid price.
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
}

interface FeedState {
  started: boolean;
  instruments: Instrument[];
  raw: Map<string, RawQuote>;
  lastInstrumentLoad: number;
  timers: NodeJS.Timeout[];
}

const g = globalThis as unknown as { __apxFeed?: FeedState };

function state(): FeedState {
  if (!g.__apxFeed) {
    g.__apxFeed = { started: false, instruments: [], raw: new Map(), lastInstrumentLoad: 0, timers: [] };
  }
  return g.__apxFeed;
}

const UA = { 'User-Agent': 'Mozilla/5.0 (ApexTrade price feed)' };

async function loadInstruments() {
  const s = state();
  s.instruments = await db.instrument.findMany({ where: { enabled: true }, orderBy: { sortOrder: 'asc' } });
  s.lastInstrumentLoad = Date.now();
}

async function pollBinanceBook() {
  const s = state();
  const list = s.instruments.filter((i) => i.source === 'BINANCE');
  if (!list.length) return;
  const symbols = JSON.stringify(list.map((i) => i.sourceSymbol));
  try {
    const res = await fetch(
      `https://api.binance.com/api/v3/ticker/bookTicker?symbols=${encodeURIComponent(symbols)}`,
      { cache: 'no-store', signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return;
    const rows = (await res.json()) as { symbol: string; bidPrice: string; askPrice: string }[];
    const now = Date.now();
    for (const row of rows) {
      const inst = list.find((i) => i.sourceSymbol === row.symbol);
      if (!inst) continue;
      const bid = Number(row.bidPrice);
      const ask = Number(row.askPrice);
      if (!bid || !ask) continue;
      const prev = s.raw.get(inst.symbol);
      s.raw.set(inst.symbol, {
        ...prev,
        mid: (bid + ask) / 2,
        sourceBid: bid,
        sourceAsk: ask,
        sourceTime: now,
        receivedAt: now,
      });
    }
  } catch {
    /* network hiccup — keep last quote, staleness check will flag it */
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

async function fetchYahoo(inst: Instrument) {
  const s = state();
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(inst.sourceSymbol)}?interval=1m&range=1d`,
      { cache: 'no-store', headers: UA, signal: AbortSignal.timeout(6000) }
    );
    if (!res.ok) return;
    const json = await res.json();
    const meta = json?.chart?.result?.[0]?.meta;
    if (!meta?.regularMarketPrice) return;
    const price = Number(meta.regularMarketPrice);
    const prevClose = Number(meta.chartPreviousClose ?? meta.previousClose ?? price);
    s.raw.set(inst.symbol, {
      mid: price,
      sourceTime: Number(meta.regularMarketTime) * 1000,
      receivedAt: Date.now(),
      prevClose,
      high: meta.regularMarketDayHigh ? Number(meta.regularMarketDayHigh) : undefined,
      low: meta.regularMarketDayLow ? Number(meta.regularMarketDayLow) : undefined,
      changePct: prevClose ? ((price - prevClose) / prevClose) * 100 : 0,
    });
  } catch {
    /* ignore */
  }
}

let yahooCursorFast = 0;
let yahooCursorSlow = 0;

async function pollYahooFast() {
  const list = state().instruments.filter((i) => i.source === 'YAHOO' && i.category === 'FOREX');
  if (!list.length) return;
  // two symbols per tick, tick every 1 s -> each forex pair refreshed roughly every 5 s
  for (let k = 0; k < 2; k++) {
    const inst = list[yahooCursorFast % list.length];
    yahooCursorFast++;
    await fetchYahoo(inst);
  }
}

async function pollYahooSlow() {
  const list = state().instruments.filter((i) => i.source === 'YAHOO' && i.category !== 'FOREX');
  if (!list.length) return;
  const inst = list[yahooCursorSlow % list.length];
  yahooCursorSlow++;
  await fetchYahoo(inst);
}

/** Maximum quote age before the market is considered closed. */
function stalenessLimitMs(inst: Instrument) {
  if (inst.source === 'BINANCE') return 30_000;
  if (inst.category === 'FOREX') return 10 * 60_000;
  if (inst.sourceSymbol.endsWith('=F')) return 30 * 60_000; // futures are delayed ~10 min by Yahoo
  return 15 * 60_000;
}

export async function ensureFeedStarted() {
  const s = state();
  if (s.started) {
    if (Date.now() - s.lastInstrumentLoad > 60_000) loadInstruments().catch(() => undefined);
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
  await Promise.all([pollBinanceBook(), pollBinanceDaily()]);
  // prime yahoo quotes in the background
  (async () => {
    for (const inst of s.instruments.filter((i) => i.source === 'YAHOO')) await fetchYahoo(inst);
  })().catch(() => undefined);

  s.timers.push(setInterval(() => void pollBinanceBook(), 1000));
  s.timers.push(setInterval(() => void pollBinanceDaily(), 30_000));
  s.timers.push(setInterval(() => void pollYahooFast(), 1000));
  s.timers.push(setInterval(() => void pollYahooSlow(), 1500));
  s.timers.push(setInterval(() => void loadInstruments().catch(() => undefined), 60_000));
  console.log(`[feed] started with ${s.instruments.length} instruments`);
}

export function getInstruments() {
  return state().instruments;
}

export function getInstrument(symbol: string) {
  return state().instruments.find((i) => i.symbol === symbol) ?? null;
}

function buildQuote(inst: Instrument, raw: RawQuote, accountType: AccountType): Quote {
  const spec = ACCOUNT_TYPES[accountType] ?? ACCOUNT_TYPES.STANDARD;
  const tick = Math.pow(10, -inst.digits);
  const sourceSpread = raw.sourceBid && raw.sourceAsk ? raw.sourceAsk - raw.sourceBid : 0;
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
  const direct = midOf(`${currency}USD`); // e.g. GBPUSD
  if (direct) return amount * direct;
  const inverse = midOf(`USD${currency}`); // e.g. USDJPY
  if (inverse) return amount / inverse;
  throw new Error(`No conversion rate for ${currency}/USD`);
}
