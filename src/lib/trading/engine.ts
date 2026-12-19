import 'server-only';
import type { Instrument, Position, PendingOrder, TradingAccount } from '@prisma/client';
import { db, type Tx } from '@/lib/db';
import { ApiError } from '@/lib/api';
import {
  ACCOUNT_TYPES,
  CATEGORY_MAX_LEVERAGE,
  type AccountType,
  type CloseReason,
  type InstrumentCategory,
  type Side,
} from '@/lib/types';
import { convertToUsd, ensureFeedStarted, getInstrument, getQuote, type Quote } from '@/lib/market/feed';
import { getSetting } from '@/lib/settings';
import { notify } from '@/lib/ledger';

/**
 * Server-side execution engine.
 * All prices come from the live feed. Margin, commission and P/L are calculated here and written to the
 * database inside transactions. The risk worker (startRiskWorker) enforces SL/TP, pending orders and stop-out.
 */

export function effectiveContractSize(inst: Instrument, accountType: string) {
  return accountType === 'STANDARD_CENT' ? inst.contractSize / 100 : inst.contractSize;
}

export function effectiveLeverage(account: Pick<TradingAccount, 'leverage'>, inst: Instrument) {
  return Math.min(account.leverage, CATEGORY_MAX_LEVERAGE[inst.category as InstrumentCategory] ?? 100);
}

export function commissionPerSideCents(accountType: string, volume: number) {
  const spec = ACCOUNT_TYPES[accountType as AccountType] ?? ACCOUNT_TYPES.STANDARD;
  return Math.round(spec.commissionPerLotCents * volume);
}

/** Margin required in USD cents to open `volume` lots at `price`. */
export function requiredMarginCents(
  account: Pick<TradingAccount, 'leverage' | 'type'>,
  inst: Instrument,
  volume: number,
  price: number
) {
  const notionalQuote = volume * effectiveContractSize(inst, account.type) * price;
  const notionalUsd = convertToUsd(notionalQuote, inst.quoteCurrency);
  return Math.ceil((notionalUsd / effectiveLeverage(account, inst)) * 100);
}

/** Floating P/L in USD cents for an open position at the current quote. */
export function floatingProfitCents(
  pos: Pick<Position, 'side' | 'volume' | 'openPrice'>,
  inst: Instrument,
  quote: Quote,
  accountType: string
) {
  const closePrice = pos.side === 'BUY' ? quote.bid : quote.ask;
  const diff = (closePrice - pos.openPrice) * (pos.side === 'BUY' ? 1 : -1);
  const plQuote = diff * pos.volume * effectiveContractSize(inst, accountType);
  return Math.round(convertToUsd(plQuote, inst.quoteCurrency) * 100);
}

export interface PositionView {
  id: string;
  ticket: number;
  symbol: string;
  side: Side;
  volume: number;
  openPrice: number;
  currentPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  profitCents: number;
  commissionCents: number;
  swapCents: number;
  marginCents: number;
  digits: number;
  openedAt: string;
  marketOpen: boolean;
}

export interface AccountMetrics {
  balanceCents: number;
  equityCents: number;
  floatingCents: number;
  usedMarginCents: number;
  freeMarginCents: number;
  marginLevel: number | null; // percent
  positions: PositionView[];
}

export function computeMetrics(
  account: Pick<TradingAccount, 'balanceCents' | 'type'>,
  openPositions: Position[]
): AccountMetrics {
  let floating = 0;
  let used = 0;
  const positions: PositionView[] = [];
  for (const p of openPositions) {
    const inst = getInstrument(p.symbol);
    const quote = getQuote(p.symbol, account.type as AccountType);
    let pl = 0;
    if (inst && quote) {
      try {
        pl = floatingProfitCents(p, inst, quote, account.type);
      } catch {
        pl = 0;
      }
    }
    floating += pl;
    used += p.marginCents;
    positions.push({
      id: p.id,
      ticket: p.ticket,
      symbol: p.symbol,
      side: p.side as Side,
      volume: p.volume,
      openPrice: p.openPrice,
      currentPrice: quote ? (p.side === 'BUY' ? quote.bid : quote.ask) : null,
      stopLoss: p.stopLoss,
      takeProfit: p.takeProfit,
      profitCents: pl,
      commissionCents: p.commissionCents,
      swapCents: p.swapCents,
      marginCents: p.marginCents,
      digits: inst?.digits ?? 5,
      openedAt: p.openedAt.toISOString(),
      marketOpen: quote?.marketOpen ?? false,
    });
  }
  const equity = account.balanceCents + floating;
  return {
    balanceCents: account.balanceCents,
    equityCents: equity,
    floatingCents: floating,
    usedMarginCents: used,
    freeMarginCents: equity - used,
    marginLevel: used > 0 ? (equity / used) * 100 : null,
    positions,
  };
}

/** Loads an account owned by `userId` (or any account if userId is null) with live metrics. */
export async function getAccountWithMetrics(accountId: string, userId: string | null) {
  await ensureFeedStarted();
  const account = await db.tradingAccount.findFirst({
    where: { id: accountId, ...(userId ? { userId } : {}) },
  });
  if (!account) throw new ApiError(404, 'Trading account not found.');
  const open = await db.position.findMany({
    where: { accountId, status: 'OPEN' },
    orderBy: { openedAt: 'desc' },
  });
  return { account, metrics: computeMetrics(account, open) };
}

async function nextTicket(tx: Tx, kind: 'position' | 'order') {
  for (let i = 0; i < 10; i++) {
    const ticket = 10_000_000 + Math.floor(Math.random() * 89_999_999);
    const exists =
      kind === 'position'
        ? await tx.position.findUnique({ where: { ticket } })
        : await tx.pendingOrder.findUnique({ where: { ticket } });
    if (!exists) return ticket;
  }
  throw new Error('Could not allocate ticket');
}

function roundToStep(volume: number, step: number) {
  return Math.round(volume / step) * step;
}

function validateVolume(inst: Instrument, volume: number) {
  if (!Number.isFinite(volume) || volume <= 0) throw new ApiError(400, 'Volume must be greater than zero.');
  if (volume < inst.minLot) throw new ApiError(400, `Minimum volume for ${inst.symbol} is ${inst.minLot} lots.`);
  if (volume > inst.maxLot) throw new ApiError(400, `Maximum volume for ${inst.symbol} is ${inst.maxLot} lots.`);
  const stepped = roundToStep(volume, inst.lotStep);
  if (Math.abs(stepped - volume) > 1e-9) {
    throw new ApiError(400, `Volume must be a multiple of ${inst.lotStep}.`);
  }
}

function validateStops(side: Side, price: number, sl?: number | null, tp?: number | null) {
  if (sl != null) {
    if (side === 'BUY' && sl >= price) throw new ApiError(400, 'Stop loss for a buy must be below the entry price.');
    if (side === 'SELL' && sl <= price) throw new ApiError(400, 'Stop loss for a sell must be above the entry price.');
  }
  if (tp != null) {
    if (side === 'BUY' && tp <= price) throw new ApiError(400, 'Take profit for a buy must be above the entry price.');
    if (side === 'SELL' && tp >= price) throw new ApiError(400, 'Take profit for a sell must be below the entry price.');
  }
}

async function loadTradableAccount(tx: Tx, accountId: string, userId: string | null) {
  const account = await tx.tradingAccount.findFirst({
    where: { id: accountId, ...(userId ? { userId } : {}) },
  });
  if (!account) throw new ApiError(404, 'Trading account not found.');
  if (account.status !== 'ACTIVE') throw new ApiError(400, 'This account is archived.');
  return account;
}

function requireLiveQuote(symbol: string, accountType: string) {
  const inst = getInstrument(symbol);
  if (!inst) throw new ApiError(404, `Unknown instrument ${symbol}.`);
  const quote = getQuote(symbol, accountType as AccountType);
  if (!quote) throw new ApiError(503, `No price available for ${symbol} yet. Try again in a moment.`);
  if (!quote.marketOpen) throw new ApiError(400, `The market for ${symbol} is closed.`);
  return { inst, quote };
}

export interface OpenInput {
  userId: string | null;
  accountId: string;
  symbol: string;
  side: Side;
  volume: number;
  stopLoss?: number | null;
  takeProfit?: number | null;
}

async function enforceTerminalSwitches(
  tx: Tx,
  opts: { accountId: string; side: Side; volume: number; isPending: boolean; openCount?: number }
) {
  const [
    ordersEnabled,
    ordersOffMessage,
    buyEnabled,
    sellEnabled,
    pendingOrdersEnabled,
    maxLotsPerOrder,
    maxOpenPositionsPerAccount,
  ] = await Promise.all([
    getSetting<boolean>('terminal.ordersEnabled', true, tx),
    getSetting<string>(
      'terminal.ordersOffMessage',
      'New order placement is temporarily disabled by the brokerage desk.',
      tx
    ),
    getSetting<boolean>('terminal.buyEnabled', true, tx),
    getSetting<boolean>('terminal.sellEnabled', true, tx),
    getSetting<boolean>('terminal.pendingOrdersEnabled', true, tx),
    getSetting<number>('terminal.maxLotsPerOrder', 100, tx),
    getSetting<number>('terminal.maxOpenPositionsPerAccount', 200, tx),
  ]);

  if (!ordersEnabled) {
    throw new ApiError(
      403,
      ordersOffMessage?.trim() || 'New order placement is temporarily disabled by the brokerage desk.'
    );
  }
  if (opts.isPending && !pendingOrdersEnabled) {
    throw new ApiError(403, 'Pending orders are currently disabled by the brokerage desk.');
  }
  if (opts.side === 'BUY' && !buyEnabled) {
    throw new ApiError(403, 'BUY orders are currently disabled by the brokerage desk.');
  }
  if (opts.side === 'SELL' && !sellEnabled) {
    throw new ApiError(403, 'SELL orders are currently disabled by the brokerage desk.');
  }
  if (Number.isFinite(maxLotsPerOrder) && maxLotsPerOrder > 0 && opts.volume > maxLotsPerOrder) {
    throw new ApiError(400, `Maximum volume per order is ${maxLotsPerOrder} lots.`);
  }
  if (Number.isFinite(maxOpenPositionsPerAccount) && maxOpenPositionsPerAccount > 0) {
    const openCount =
      opts.openCount ??
      (await tx.position.count({ where: { accountId: opts.accountId, status: 'OPEN' } }));
    if (openCount >= maxOpenPositionsPerAccount) {
      throw new ApiError(
        400,
        `Maximum open positions limit (${maxOpenPositionsPerAccount}) reached for this account.`
      );
    }
  }
}

/** Opens a market position at the current live price. */
export async function openMarketPosition(input: OpenInput) {
  await ensureFeedStarted();
  const result = await db.$transaction(async (tx) => {
    const account = await loadTradableAccount(tx, input.accountId, input.userId);
    const { inst, quote } = requireLiveQuote(input.symbol, account.type);
    validateVolume(inst, input.volume);
    const open = await tx.position.findMany({ where: { accountId: account.id, status: 'OPEN' } });
    await enforceTerminalSwitches(tx, {
      accountId: account.id,
      side: input.side,
      volume: input.volume,
      isPending: false,
      openCount: open.length,
    });
    const price = input.side === 'BUY' ? quote.ask : quote.bid;
    validateStops(input.side, price, input.stopLoss, input.takeProfit);

    const margin = requiredMarginCents(account, inst, input.volume, price);
    const commission = commissionPerSideCents(account.type, input.volume);
    const metrics = computeMetrics(account, open);
    if (metrics.freeMarginCents < margin + commission) {
      throw new ApiError(
        400,
        `Not enough free margin. Required $${((margin + commission) / 100).toFixed(2)}, available $${(
          metrics.freeMarginCents / 100
        ).toFixed(2)}.`
      );
    }
    const ticket = await nextTicket(tx, 'position');
    const position = await tx.position.create({
      data: {
        accountId: account.id,
        ticket,
        symbol: inst.symbol,
        side: input.side,
        volume: input.volume,
        openPrice: price,
        stopLoss: input.stopLoss ?? null,
        takeProfit: input.takeProfit ?? null,
        marginCents: margin,
        commissionCents: commission,
      },
    });
    if (commission > 0) {
      await tx.tradingAccount.update({
        where: { id: account.id },
        data: { balanceCents: { decrement: commission } },
      });
    }
    return position;
  });
  return result;
}

/** Closes an open position at the current live price (or a forced price for SL/TP/stop-out). */
export async function closePosition(
  positionId: string,
  opts: { userId: string | null; reason?: CloseReason }
) {
  await ensureFeedStarted();
  const reason = opts.reason ?? 'MANUAL';
  const closed = await db.$transaction(async (tx) => {
    const pos = await tx.position.findUnique({ where: { id: positionId }, include: { account: true } });
    if (!pos || (opts.userId && pos.account.userId !== opts.userId)) {
      throw new ApiError(404, 'Position not found.');
    }
    if (pos.status !== 'OPEN') throw new ApiError(400, 'Position is already closed.');
    const { inst, quote } = requireLiveQuote(pos.symbol, pos.account.type);
    const closePrice = pos.side === 'BUY' ? quote.bid : quote.ask;
    const profit = floatingProfitCents(pos, inst, quote, pos.account.type);
    const closeCommission = commissionPerSideCents(pos.account.type, pos.volume);

    const upd = await tx.position.updateMany({
      where: { id: pos.id, status: 'OPEN' },
      data: {
        status: 'CLOSED',
        closePrice,
        closeReason: reason,
        profitCents: profit,
        commissionCents: pos.commissionCents + closeCommission,
        closedAt: new Date(),
      },
    });
    if (upd.count === 0) throw new ApiError(409, 'Position was closed by another request.');

    let newBalance = pos.account.balanceCents + profit - closeCommission;
    // Negative balance protection for real accounts.
    if (newBalance < 0 && pos.account.mode === 'REAL') newBalance = 0;
    await tx.tradingAccount.update({ where: { id: pos.accountId }, data: { balanceCents: newBalance } });

    // Partner commission for real accounts of referred clients.
    if (pos.account.mode === 'REAL') {
      const owner = await tx.user.findUnique({ where: { id: pos.account.userId } });
      if (owner?.referredById) {
        const perLot = await getSetting<number>('partner.commissionPerLotCents', 300, tx);
        const amount = Math.round(perLot * pos.volume);
        if (amount > 0) {
          await tx.referralCommission.create({
            data: {
              partnerId: owner.referredById,
              referredUserId: owner.id,
              positionTicket: pos.ticket,
              volume: pos.volume,
              amountCents: amount,
            },
          });
        }
      }
    }
    return { ...pos, closePrice, profitCents: profit, closeReason: reason };
  });

  if (reason !== 'MANUAL') {
    const label = reason === 'STOP_LOSS' ? 'Stop loss' : reason === 'TAKE_PROFIT' ? 'Take profit' : 'Stop out';
    await notify(
      closed.account.userId,
      `${label} triggered on ${closed.symbol}`,
      `Position #${closed.ticket} (${closed.side} ${closed.volume}) closed at ${closed.closePrice}. Result: ${
        closed.profitCents >= 0 ? '+' : '−'
      }$${(Math.abs(closed.profitCents) / 100).toFixed(2)}.`,
      `/pa/order-history`
    ).catch(() => undefined);
  }
  return closed;
}

export async function modifyPosition(
  positionId: string,
  userId: string | null,
  stopLoss: number | null,
  takeProfit: number | null
) {
  await ensureFeedStarted();
  const pos = await db.position.findUnique({ where: { id: positionId }, include: { account: true } });
  if (!pos || (userId && pos.account.userId !== userId)) throw new ApiError(404, 'Position not found.');
  if (pos.status !== 'OPEN') throw new ApiError(400, 'Position is closed.');
  const quote = getQuote(pos.symbol, pos.account.type as AccountType);
  const ref = quote ? (pos.side === 'BUY' ? quote.bid : quote.ask) : pos.openPrice;
  validateStops(pos.side as Side, ref, stopLoss, takeProfit);
  return db.position.update({ where: { id: pos.id }, data: { stopLoss, takeProfit } });
}

export interface PendingInput extends OpenInput {
  orderType: 'LIMIT' | 'STOP';
  price: number;
}

export async function placePendingOrder(input: PendingInput) {
  await ensureFeedStarted();
  return db.$transaction(async (tx) => {
    const account = await loadTradableAccount(tx, input.accountId, input.userId);
    const inst = getInstrument(input.symbol);
    if (!inst) throw new ApiError(404, `Unknown instrument ${input.symbol}.`);
    validateVolume(inst, input.volume);
    await enforceTerminalSwitches(tx, {
      accountId: account.id,
      side: input.side,
      volume: input.volume,
      isPending: true,
    });
    const quote = getQuote(input.symbol, account.type as AccountType);
    if (!quote) throw new ApiError(503, `No price available for ${input.symbol} yet.`);
    const market = input.side === 'BUY' ? quote.ask : quote.bid;
    const p = input.price;
    if (!(p > 0)) throw new ApiError(400, 'Order price must be positive.');
    if (input.orderType === 'LIMIT') {
      if (input.side === 'BUY' && p >= market) throw new ApiError(400, 'Buy limit price must be below the current ask.');
      if (input.side === 'SELL' && p <= market) throw new ApiError(400, 'Sell limit price must be above the current bid.');
    } else {
      if (input.side === 'BUY' && p <= market) throw new ApiError(400, 'Buy stop price must be above the current ask.');
      if (input.side === 'SELL' && p >= market) throw new ApiError(400, 'Sell stop price must be below the current bid.');
    }
    validateStops(input.side, p, input.stopLoss, input.takeProfit);
    const ticket = await nextTicket(tx, 'order');
    return tx.pendingOrder.create({
      data: {
        accountId: account.id,
        ticket,
        symbol: inst.symbol,
        side: input.side,
        orderType: input.orderType,
        price: Number(p.toFixed(inst.digits)),
        volume: input.volume,
        stopLoss: input.stopLoss ?? null,
        takeProfit: input.takeProfit ?? null,
      },
    });
  });
}

export async function cancelPendingOrder(orderId: string, userId: string | null) {
  const order = await db.pendingOrder.findUnique({ where: { id: orderId }, include: { account: true } });
  if (!order || (userId && order.account.userId !== userId)) throw new ApiError(404, 'Order not found.');
  if (order.status !== 'PENDING') throw new ApiError(400, 'Order is no longer pending.');
  return db.pendingOrder.update({ where: { id: order.id }, data: { status: 'CANCELLED' } });
}

// ---------------------------------------------------------------------------------------------------------
// Risk worker
// ---------------------------------------------------------------------------------------------------------

const rw = globalThis as unknown as { __apxRisk?: { started: boolean; running: boolean } };

function hitStops(pos: Position, quote: Quote): CloseReason | null {
  const price = pos.side === 'BUY' ? quote.bid : quote.ask;
  if (pos.side === 'BUY') {
    if (pos.stopLoss != null && price <= pos.stopLoss) return 'STOP_LOSS';
    if (pos.takeProfit != null && price >= pos.takeProfit) return 'TAKE_PROFIT';
  } else {
    if (pos.stopLoss != null && price >= pos.stopLoss) return 'STOP_LOSS';
    if (pos.takeProfit != null && price <= pos.takeProfit) return 'TAKE_PROFIT';
  }
  return null;
}

function pendingTriggered(order: PendingOrder, quote: Quote) {
  if (order.side === 'BUY') {
    return order.orderType === 'LIMIT' ? quote.ask <= order.price : quote.ask >= order.price;
  }
  return order.orderType === 'LIMIT' ? quote.bid >= order.price : quote.bid <= order.price;
}

async function riskTick() {
  const open = await db.position.findMany({ where: { status: 'OPEN' }, include: { account: true } });

  // 1) Stop loss / take profit
  for (const pos of open) {
    const quote = getQuote(pos.symbol, pos.account.type as AccountType);
    if (!quote || !quote.marketOpen) continue;
    const reason = hitStops(pos, quote);
    if (reason) {
      await closePosition(pos.id, { userId: null, reason }).catch((e) =>
        console.warn('[risk] close failed', pos.ticket, e?.message)
      );
    }
  }

  // 2) Pending orders
  const pending = await db.pendingOrder.findMany({ where: { status: 'PENDING' }, include: { account: true } });
  for (const order of pending) {
    const quote = getQuote(order.symbol, order.account.type as AccountType);
    if (!quote || !quote.marketOpen || !pendingTriggered(order, quote)) continue;
    try {
      const pos = await openMarketPosition({
        userId: null,
        accountId: order.accountId,
        symbol: order.symbol,
        side: order.side as Side,
        volume: order.volume,
        stopLoss: order.stopLoss,
        takeProfit: order.takeProfit,
      });
      await db.pendingOrder.update({ where: { id: order.id }, data: { status: 'FILLED', positionId: pos.id } });
      await notify(
        order.account.userId,
        `Order filled: ${order.symbol}`,
        `${order.side} ${order.orderType} #${order.ticket} filled at ${pos.openPrice}.`,
        '/webtrading'
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Rejected';
      await db.pendingOrder.update({ where: { id: order.id }, data: { status: 'REJECTED', rejectReason: msg } });
      await notify(order.account.userId, `Order rejected: ${order.symbol}`, msg, '/webtrading');
    }
  }

  // 3) Stop-out
  const stopOutLevel = await getSetting<number>('risk.stopOutLevel', 20);
  const stillOpen = await db.position.findMany({ where: { status: 'OPEN' }, include: { account: true } });
  const byAccount = new Map<string, typeof stillOpen>();
  for (const p of stillOpen) {
    const arr = byAccount.get(p.accountId) ?? [];
    arr.push(p);
    byAccount.set(p.accountId, arr);
  }
  for (const [, positions] of byAccount) {
    const account = positions[0].account;
    let metrics = computeMetrics(account, positions);
    let remaining = [...positions];
    let guard = 0;
    while (metrics.marginLevel !== null && metrics.marginLevel < stopOutLevel && remaining.length && guard < 50) {
      guard++;
      const worst = [...metrics.positions].sort((a, b) => a.profitCents - b.profitCents)[0];
      if (!worst || !worst.marketOpen) break;
      await closePosition(worst.id, { userId: null, reason: 'STOP_OUT' }).catch(() => undefined);
      const fresh = await db.tradingAccount.findUnique({ where: { id: account.id } });
      remaining = remaining.filter((p) => p.id !== worst.id);
      if (!fresh) break;
      metrics = computeMetrics(fresh, remaining);
    }
  }
}

export function startRiskWorker() {
  if (!rw.__apxRisk) rw.__apxRisk = { started: false, running: false };
  const s = rw.__apxRisk;
  if (s.started) return;
  s.started = true;
  setInterval(async () => {
    if (s.running) return;
    s.running = true;
    try {
      await riskTick();
    } catch (e) {
      console.error('[risk] tick failed', e);
    } finally {
      s.running = false;
    }
  }, 1000);
  console.log('[risk] worker started');
}
