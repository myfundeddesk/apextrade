import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { getAccountWithMetrics } from '@/lib/trading/engine';
import { LEVERAGE_OPTIONS } from '@/lib/types';
import { getSetting } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const { account, metrics } = await getAccountWithMetrics(id, user.id);
  return ok({ account, metrics });
});

const PatchSchema = z.object({
  nickname: z.string().trim().max(40).optional().nullable(),
  leverage: z.number().int().optional(),
  status: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
  demoBalanceUsd: z.number().min(0).max(1_000_000).optional(),
  topUpDemoUsd: z.number().positive().max(1_000_000).optional(),
});

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const data = await parseJson(req, PatchSchema);

  const account = await db.tradingAccount.findFirst({ where: { id, userId: user.id } });
  if (!account) throw new ApiError(404, 'Trading account not found.');

  if (
    data.leverage !== undefined &&
    !LEVERAGE_OPTIONS.includes(data.leverage as (typeof LEVERAGE_OPTIONS)[number])
  ) {
    throw new ApiError(400, 'Invalid leverage value.');
  }

  let nextBalance = account.balanceCents;
  if (data.demoBalanceUsd !== undefined) {
    if (account.mode !== 'DEMO') {
      throw new ApiError(400, 'Only demo accounts can set balance directly.');
    }
    const maxDemo = await getSetting<number>('demo.maxBalanceCents', 100_000_000);
    nextBalance = Math.min(Math.round(data.demoBalanceUsd * 100), maxDemo);
  }
  if (data.topUpDemoUsd !== undefined) {
    if (account.mode !== 'DEMO') {
      throw new ApiError(400, 'Only demo accounts can be topped up.');
    }
    const maxDemo = await getSetting<number>('demo.maxBalanceCents', 100_000_000);
    nextBalance = Math.min(nextBalance + Math.round(data.topUpDemoUsd * 100), maxDemo);
  }

  if (data.status === 'ARCHIVED') {
    const openCount = await db.position.count({ where: { accountId: account.id, status: 'OPEN' } });
    if (openCount > 0) {
      throw new ApiError(400, 'Close all open positions before archiving this account.');
    }
  }

  const updated = await db.tradingAccount.update({
    where: { id: account.id },
    data: {
      nickname: data.nickname === undefined ? account.nickname : data.nickname,
      leverage: data.leverage ?? account.leverage,
      status: data.status ?? account.status,
      balanceCents: nextBalance,
    },
  });

  return ok({ account: updated });
});
