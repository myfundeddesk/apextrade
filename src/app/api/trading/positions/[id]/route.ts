import { z } from 'zod';
import { handle, ok, parseJson } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { closePosition, modifyPosition } from '@/lib/trading/engine';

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
  return ok({ position: closed });
});
