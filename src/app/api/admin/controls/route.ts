import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import { audit } from '@/lib/ledger';
import { closePosition } from '@/lib/trading/engine';

const Schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('FORCE_CLOSE_POSITION'),
    positionId: z.string().min(1),
  }),
  z.object({
    action: z.literal('TOGGLE_INSTRUMENT'),
    symbol: z.string().min(1),
    enabled: z.boolean(),
    baseSpread: z.number().positive().optional(),
  }),
  z.object({
    action: z.literal('UPDATE_PAYMENT_METHOD'),
    id: z.string().min(1),
    depositEnabled: z.boolean().optional(),
    withdrawEnabled: z.boolean().optional(),
    feePercent: z.number().min(0).max(20).optional(),
    processingTime: z.string().trim().max(60).optional(),
  }),
  z.object({
    action: z.literal('UPDATE_TICKET_STATUS'),
    ticketId: z.string().min(1),
    status: z.enum(['OPEN', 'AWAITING_CLIENT', 'RESOLVED', 'CLOSED']),
  }),
]);

export const POST = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const data = await parseJson(req, Schema);

  if (data.action === 'FORCE_CLOSE_POSITION') {
    const closed = await closePosition(data.positionId, { userId: null, reason: 'MANUAL' });
    await audit(admin.id, 'ADMIN_FORCE_CLOSE', {
      ticket: closed.ticket,
      symbol: closed.symbol,
      profitCents: closed.profitCents,
    });
    return ok({ ok: true, position: closed });
  }

  if (data.action === 'TOGGLE_INSTRUMENT') {
    const inst = await db.instrument.update({
      where: { symbol: data.symbol },
      data: {
        enabled: data.enabled,
        ...(data.baseSpread !== undefined ? { baseSpread: data.baseSpread } : {}),
      },
    });
    await audit(admin.id, 'ADMIN_UPDATE_INSTRUMENT', { symbol: data.symbol, enabled: data.enabled });
    return ok({ ok: true, instrument: inst });
  }

  if (data.action === 'UPDATE_PAYMENT_METHOD') {
    const pm = await db.paymentMethod.update({
      where: { id: data.id },
      data: {
        ...(data.depositEnabled !== undefined ? { depositEnabled: data.depositEnabled } : {}),
        ...(data.withdrawEnabled !== undefined ? { withdrawEnabled: data.withdrawEnabled } : {}),
        ...(data.feePercent !== undefined ? { feePercent: data.feePercent } : {}),
        ...(data.processingTime !== undefined ? { processingTime: data.processingTime } : {}),
      },
    });
    await audit(admin.id, 'ADMIN_UPDATE_PAYMENT_METHOD', { id: data.id });
    return ok({ ok: true, paymentMethod: pm });
  }

  if (data.action === 'UPDATE_TICKET_STATUS') {
    const ticket = await db.supportTicket.findUnique({ where: { id: data.ticketId } });
    if (!ticket) throw new ApiError(404, 'Ticket not found.');
    const updated = await db.supportTicket.update({
      where: { id: data.ticketId },
      data: { status: data.status },
    });
    await audit(admin.id, 'ADMIN_UPDATE_TICKET', { ticketId: data.ticketId, status: data.status });
    return ok({ ok: true, ticket: updated });
  }

  throw new ApiError(400, 'Unsupported admin action.');
});
