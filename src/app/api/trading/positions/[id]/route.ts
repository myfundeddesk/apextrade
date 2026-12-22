import { z } from 'zod';
import { handle, ok, parseJson } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { closePosition, modifyPosition } from '@/lib/trading/engine';
import { getAppUrl, sendEmailSafe } from '@/lib/mail';
import { tradeConfirmationEmail } from '@/lib/email/templates';
import { notify } from '@/lib/ledger';

const PatchSchema = z.object({
  stopLoss: z.number().positive().nullable().optional(),
  takeProfit: z.number().positive().nullable().optional(),
});

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const data = await parseJson(req, PatchSchema);
  const updated = await modifyPosition(
    id,
    user.id,
    data.stopLoss === undefined ? null : data.stopLoss,
    data.takeProfit === undefined ? null : data.takeProfit
  );
  return ok({ position: updated });
});

export const DELETE = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const closed = await closePosition(id, { userId: user.id, reason: 'MANUAL' });
  const pnlSign = closed.profitCents >= 0 ? '+' : '-';
  const pnlText = `${pnlSign}$${(Math.abs(closed.profitCents) / 100).toFixed(2)}`;
  void notify(
    user.id,
    `${closed.symbol} Position Closed (${pnlText})`,
    `Ticket #${closed.ticket} · ${closed.side} ${closed.volume} lots closed at ${closed.closePrice}. Realized P&L: ${pnlText}.`,
    '/pa/trading/orders-history'
  ).catch(() => undefined);
  const mail = tradeConfirmationEmail({
    firstName: user.firstName,
    action: 'CLOSE',
    ticket: closed.ticket,
    symbol: closed.symbol,
    side: closed.side,
    volume: closed.volume,
    price: closed.closePrice,
    pnlUsd: closed.profitCents / 100,
    accountNumber: closed.account.number,
    terminalUrl: `${getAppUrl()}/pa/trading/orders-history`,
  });
  void sendEmailSafe({
    to: user.email,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
  });
  return ok({ position: closed });
});
