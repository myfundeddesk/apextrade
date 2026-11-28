import { handle, ok } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { cancelPendingOrder } from '@/lib/trading/engine';

export const DELETE = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const cancelled = await cancelPendingOrder(id, user.id);
  return ok({ order: cancelled });
});
