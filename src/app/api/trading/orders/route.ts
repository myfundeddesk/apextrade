import { z } from 'zod';
import { db } from '@/lib/db';
import { handle, ok, parseJson } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { ensureFeedStarted } from '@/lib/market/feed';
import {
  computeMetrics,
  openMarketPosition,
  placePendingOrder,
} from '@/lib/trading/engine';
import { getAppUrl, sendEmailSafe } from '@/lib/mail';
import { tradeConfirmationEmail } from '@/lib/email/templates';
import { notify } from '@/lib/ledger';

export const dynamic = 'force-dynamic';

export const GET = handle(async (req: Request) => {
  await ensureFeedStarted();
  const user = await requireUser();
  const url = new URL(req.url);
  const accountId = url.searchParams.get('accountId');

  const accounts = await db.tradingAccount.findMany({
    where: { userId: user.id, ...(accountId ? { id: accountId } : {}) },
  });
  const accIds = accounts.map((a) => a.id);

  const [openRaw, closedRaw, pendingRaw] = await Promise.all([
    db.position.findMany({
      where: { accountId: { in: accIds }, status: 'OPEN' },
      include: { account: { select: { id: true, number: true, type: true, mode: true } } },
      orderBy: { openedAt: 'desc' },
    }),
    db.position.findMany({
      where: { accountId: { in: accIds }, status: 'CLOSED' },
      include: { account: { select: { id: true, number: true, type: true, mode: true } } },
      orderBy: { closedAt: 'desc' },
      take: 200,
    }),
    db.pendingOrder.findMany({
      where: { accountId: { in: accIds }, status: 'PENDING' },
      include: { account: { select: { id: true, number: true, type: true, mode: true } } },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  // Compute live P/L per open position using each account's spread type
  const openPositions = openRaw.map((p) => {
    const metrics = computeMetrics(
      { balanceCents: 0, type: p.account.type },
      [p]
    );
    return {
      ...metrics.positions[0],
      accountId: p.account.id,
      accountNumber: p.account.number,
      accountMode: p.account.mode,
    };
  });

  const closedPositions = closedRaw.map((p) => ({
    id: p.id,
    ticket: p.ticket,
    accountId: p.account.id,
    accountNumber: p.account.number,
    accountMode: p.account.mode,
    symbol: p.symbol,
    side: p.side,
    volume: p.volume,
    openPrice: p.openPrice,
    closePrice: p.closePrice,
    stopLoss: p.stopLoss,
    takeProfit: p.takeProfit,
    profitCents: p.profitCents,
    commissionCents: p.commissionCents,
    swapCents: p.swapCents,
    closeReason: p.closeReason,
    openedAt: p.openedAt.toISOString(),
    closedAt: p.closedAt?.toISOString() ?? null,
  }));

  const pendingOrders = pendingRaw.map((o) => ({
    ...o,
    accountNumber: o.account.number,
    accountMode: o.account.mode,
    createdAt: o.createdAt.toISOString(),
  }));

  return ok({ openPositions, closedPositions, pendingOrders });
});

const OrderSchema = z.object({
  accountId: z.string().min(1),
  symbol: z.string().min(1),
  side: z.enum(['BUY', 'SELL']),
  volume: z.number().positive(),
  orderType: z.enum(['MARKET', 'LIMIT', 'STOP']).default('MARKET'),
  price: z.number().positive().optional(),
  stopLoss: z.number().positive().optional().nullable(),
  takeProfit: z.number().positive().optional().nullable(),
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const data = await parseJson(req, OrderSchema);

  if (data.orderType === 'MARKET') {
    const position = await openMarketPosition({
      userId: user.id,
      accountId: data.accountId,
      symbol: data.symbol,
      side: data.side,
      volume: data.volume,
      stopLoss: data.stopLoss ?? null,
      takeProfit: data.takeProfit ?? null,
    });
    void notify(
      user.id,
      `${position.side} ${position.symbol} Filled`,
      `Ticket #${position.ticket} · ${position.volume} lot${position.volume === 1 ? '' : 's'} opened at ${position.openPrice}.`,
      '/webtrading'
    ).catch(() => undefined);
    void (async () => {
      try {
        const acc = await db.tradingAccount.findUnique({
          where: { id: position.accountId },
          select: { number: true },
        });
        const mail = tradeConfirmationEmail({
          firstName: user.firstName,
          action: 'OPEN',
          ticket: position.ticket,
          symbol: position.symbol,
          side: position.side,
          volume: position.volume,
          price: position.openPrice,
          pnlUsd: null,
          accountNumber: acc?.number ?? position.accountId,
          terminalUrl: `${getAppUrl()}/webtrading`,
        });
        await sendEmailSafe({
          to: user.email,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
        });
      } catch (err) {
        console.error('[mail:trade-open]', err);
      }
    })();
    return ok({ kind: 'POSITION', position }, { status: 201 });
  }

  const order = await placePendingOrder({
    userId: user.id,
    accountId: data.accountId,
    symbol: data.symbol,
    side: data.side,
    orderType: data.orderType,
    price: data.price ?? 0,
    volume: data.volume,
    stopLoss: data.stopLoss ?? null,
    takeProfit: data.takeProfit ?? null,
  });
  void notify(
    user.id,
    `${order.side} ${order.orderType} Placed · ${order.symbol}`,
    `Order #${order.ticket} for ${order.volume} lots placed at ${order.price}.`,
    '/webtrading'
  ).catch(() => undefined);
  return ok({ kind: 'PENDING', order }, { status: 201 });
});
