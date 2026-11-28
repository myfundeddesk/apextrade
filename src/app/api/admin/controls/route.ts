import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import { audit, notify } from '@/lib/ledger';
import { closePosition } from '@/lib/trading/engine';
import { LEVERAGE_OPTIONS } from '@/lib/types';

const Schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('FORCE_CLOSE_POSITION'),
    positionId: z.string().min(1),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal('CANCEL_PENDING_ORDER'),
    orderId: z.string().min(1),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal('TOGGLE_INSTRUMENT'),
    symbol: z.string().min(1),
    enabled: z.boolean().optional(),
    baseSpread: z.number().min(0).optional(),
    minLot: z.number().positive().optional(),
    maxLot: z.number().positive().optional(),
  }),
  z.object({
    action: z.literal('UPDATE_PAYMENT_METHOD'),
    id: z.string().min(1),
    depositEnabled: z.boolean().optional(),
    withdrawEnabled: z.boolean().optional(),
    minCents: z.number().int().min(0).optional(),
    maxCents: z.number().int().min(100).optional(),
    feePercent: z.number().min(0).max(20).optional(),
    processingTime: z.string().trim().max(60).optional(),
  }),
  z.object({
    action: z.literal('UPDATE_TICKET_STATUS'),
    ticketId: z.string().min(1),
    status: z.enum(['OPEN', 'IN_PROGRESS', 'AWAITING_CLIENT', 'RESOLVED', 'CLOSED']),
  }),
  z.object({
    action: z.literal('REPLY_TICKET'),
    ticketId: z.string().min(1),
    body: z.string().trim().min(1).max(3000),
    status: z.enum(['OPEN', 'IN_PROGRESS', 'AWAITING_CLIENT', 'RESOLVED', 'CLOSED']).optional(),
  }),
  z.object({
    action: z.literal('UPDATE_TRADING_ACCOUNT'),
    accountId: z.string().min(1),
    balanceUsd: z.number().min(0).max(100_000_000).optional(),
    leverage: z.number().int().optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED', 'ARCHIVED']).optional(),
  }),
  z.object({
    action: z.literal('BROADCAST_NOTIFICATION'),
    targetUserId: z.string().min(1), // 'ALL' or specific userId
    title: z.string().trim().min(2).max(100),
    body: z.string().trim().min(2).max(500),
  }),
]);

export const POST = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const data = await parseJson(req, Schema);

  if (data.action === 'FORCE_CLOSE_POSITION') {
    const pos = await db.position.findUnique({
      where: { id: data.positionId },
      include: { account: { select: { userId: true, number: true } } },
    });
    const closed = await closePosition(data.positionId, { userId: null, reason: 'MANUAL' });
    if (pos) {
      await notify(
        pos.account.userId,
        `Position #${closed.ticket} (${closed.symbol}) force-closed`,
        `An administrator closed your position on account #${pos.account.number}${
          data.reason ? `: ${data.reason}` : '.'
        }`,
        '/webtrading'
      );
    }
    await audit(admin.id, 'ADMIN_FORCE_CLOSE', {
      ticket: closed.ticket,
      symbol: closed.symbol,
      profitCents: closed.profitCents,
      reason: data.reason || null,
    });
    return ok({ ok: true, position: closed });
  }

  if (data.action === 'CANCEL_PENDING_ORDER') {
    const order = await db.pendingOrder.findUnique({
      where: { id: data.orderId },
      include: { account: { select: { userId: true, number: true } } },
    });
    if (!order) throw new ApiError(404, 'Pending order not found.');
    if (order.status !== 'PENDING') throw new ApiError(400, 'Order is no longer pending.');
    const updated = await db.pendingOrder.update({
      where: { id: order.id },
      data: { status: 'CANCELLED', rejectReason: data.reason || 'Cancelled by admin' },
    });
    await notify(
      order.account.userId,
      `Order #${order.ticket} (${order.symbol}) cancelled`,
      `Your pending ${order.side} ${order.orderType} order on account #${order.account.number} was cancelled${
        data.reason ? `: ${data.reason}` : '.'
      }`,
      '/webtrading'
    );
    await audit(admin.id, 'ADMIN_CANCEL_ORDER', {
      orderId: order.id,
      ticket: order.ticket,
      symbol: order.symbol,
      reason: data.reason || null,
    });
    return ok({ ok: true, order: updated });
  }

  if (data.action === 'TOGGLE_INSTRUMENT') {
    const inst = await db.instrument.update({
      where: { symbol: data.symbol },
      data: {
        ...(data.enabled !== undefined ? { enabled: data.enabled } : {}),
        ...(data.baseSpread !== undefined ? { baseSpread: data.baseSpread } : {}),
        ...(data.minLot !== undefined ? { minLot: data.minLot } : {}),
        ...(data.maxLot !== undefined ? { maxLot: data.maxLot } : {}),
      },
    });
    await audit(admin.id, 'ADMIN_UPDATE_INSTRUMENT', {
      symbol: data.symbol,
      enabled: data.enabled,
      baseSpread: data.baseSpread,
      minLot: data.minLot,
      maxLot: data.maxLot,
    });
    return ok({ ok: true, instrument: inst });
  }

  if (data.action === 'UPDATE_PAYMENT_METHOD') {
    const pm = await db.paymentMethod.update({
      where: { id: data.id },
      data: {
        ...(data.depositEnabled !== undefined ? { depositEnabled: data.depositEnabled } : {}),
        ...(data.withdrawEnabled !== undefined ? { withdrawEnabled: data.withdrawEnabled } : {}),
        ...(data.minCents !== undefined ? { minCents: data.minCents } : {}),
        ...(data.maxCents !== undefined ? { maxCents: data.maxCents } : {}),
        ...(data.feePercent !== undefined ? { feePercent: data.feePercent } : {}),
        ...(data.processingTime !== undefined ? { processingTime: data.processingTime } : {}),
      },
    });
    await audit(admin.id, 'ADMIN_UPDATE_PAYMENT_METHOD', {
      id: data.id,
      depositEnabled: data.depositEnabled,
      withdrawEnabled: data.withdrawEnabled,
      minCents: data.minCents,
      maxCents: data.maxCents,
      feePercent: data.feePercent,
    });
    return ok({ ok: true, paymentMethod: pm });
  }

  if (data.action === 'UPDATE_TICKET_STATUS') {
    const ticket = await db.supportTicket.findUnique({ where: { id: data.ticketId } });
    if (!ticket) throw new ApiError(404, 'Ticket not found.');
    const updated = await db.supportTicket.update({
      where: { id: data.ticketId },
      data: { status: data.status },
    });
    await notify(
      ticket.userId,
      `Support ticket #${ticket.number} updated`,
      `Status changed to ${data.status}.`,
      '/pa/support'
    );
    await audit(admin.id, 'ADMIN_UPDATE_TICKET', {
      ticketId: data.ticketId,
      number: ticket.number,
      status: data.status,
    });
    return ok({ ok: true, ticket: updated });
  }

  if (data.action === 'REPLY_TICKET') {
    const ticket = await db.supportTicket.findUnique({ where: { id: data.ticketId } });
    if (!ticket) throw new ApiError(404, 'Ticket not found.');
    const nextStatus = data.status ?? 'IN_PROGRESS';
    const msg = await db.$transaction(async (tx) => {
      const created = await tx.ticketMessage.create({
        data: {
          ticketId: ticket.id,
          authorId: admin.id,
          isStaff: true,
          body: data.body,
        },
      });
      await tx.supportTicket.update({
        where: { id: ticket.id },
        data: { status: nextStatus },
      });
      await notify(
        ticket.userId,
        `New staff reply on ticket #${ticket.number}`,
        data.body.slice(0, 140),
        '/pa/support',
        tx
      );
      await audit(
        admin.id,
        'ADMIN_REPLY_TICKET',
        { ticketId: ticket.id, number: ticket.number, status: nextStatus },
        undefined,
        tx
      );
      return created;
    });
    return ok({ ok: true, message: msg });
  }

  if (data.action === 'UPDATE_TRADING_ACCOUNT') {
    const acc = await db.tradingAccount.findUnique({ where: { id: data.accountId } });
    if (!acc) throw new ApiError(404, 'Trading account not found.');
    if (
      data.leverage !== undefined &&
      !LEVERAGE_OPTIONS.includes(data.leverage as (typeof LEVERAGE_OPTIONS)[number])
    ) {
      throw new ApiError(400, 'Invalid leverage.');
    }
    const updated = await db.tradingAccount.update({
      where: { id: acc.id },
      data: {
        ...(data.balanceUsd !== undefined ? { balanceCents: Math.round(data.balanceUsd * 100) } : {}),
        ...(data.leverage !== undefined ? { leverage: data.leverage } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
      },
    });
    await notify(
      acc.userId,
      `Account #${acc.number} updated`,
      `An administrator updated your account settings${
        data.balanceUsd !== undefined ? ` (Balance: $${data.balanceUsd.toFixed(2)})` : ''
      }${data.status !== undefined ? ` (Status: ${data.status})` : ''}.`,
      '/pa/trading/accounts'
    );
    await audit(admin.id, 'ADMIN_UPDATE_ACCOUNT', {
      accountId: acc.id,
      number: acc.number,
      balanceUsd: data.balanceUsd,
      leverage: data.leverage,
      status: data.status,
    });
    return ok({ ok: true, account: updated });
  }

  if (data.action === 'BROADCAST_NOTIFICATION') {
    if (data.targetUserId === 'ALL') {
      const allUsers = await db.user.findMany({ select: { id: true } });
      await db.notification.createMany({
        data: allUsers.map((u) => ({
          userId: u.id,
          title: data.title,
          body: data.body,
          link: '/pa/trading/accounts',
        })),
      });
      await audit(admin.id, 'ADMIN_BROADCAST_ALL', { count: allUsers.length, title: data.title });
      return ok({ ok: true, sentCount: allUsers.length });
    }
    await notify(data.targetUserId, data.title, data.body, '/pa/trading/accounts');
    await audit(admin.id, 'ADMIN_NOTIFY_USER', { targetUserId: data.targetUserId, title: data.title });
    return ok({ ok: true, sentCount: 1 });
  }

  throw new ApiError(400, 'Unsupported admin action.');
});
