import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { ensureFeedStarted } from '@/lib/market/feed';
import { computeMetrics } from '@/lib/trading/engine';
import { LEVERAGE_OPTIONS } from '@/lib/types';
import { getSetting } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  await ensureFeedStarted();
  const user = await requireUser();
  const accounts = await db.tradingAccount.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
  });
  const openPositions = await db.position.findMany({
    where: { accountId: { in: accounts.map((a) => a.id) }, status: 'OPEN' },
    orderBy: { openedAt: 'desc' },
  });

  const enriched = accounts.map((acc) => {
    const pos = openPositions.filter((p) => p.accountId === acc.id);
    const metrics = computeMetrics(acc, pos);
    return {
      ...acc,
      createdAt: acc.createdAt.toISOString(),
      updatedAt: acc.updatedAt.toISOString(),
      metrics,
    };
  });

  return ok({ accounts: enriched });
});

const CreateSchema = z.object({
  type: z.enum(['STANDARD', 'STANDARD_CENT', 'PRO', 'RAW_SPREAD', 'ZERO']),
  mode: z.enum(['REAL', 'DEMO']),
  leverage: z.number().int(),
  nickname: z.string().trim().max(40).optional(),
  startingBalanceUsd: z.number().min(10).max(1_000_000).optional(),
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const data = await parseJson(req, CreateSchema);

  if (!LEVERAGE_OPTIONS.includes(data.leverage as (typeof LEVERAGE_OPTIONS)[number])) {
    throw new ApiError(400, 'Invalid leverage selection.');
  }

  let balanceCents = 0;
  if (data.mode === 'DEMO') {
    const maxDemo = await getSetting<number>('demo.maxBalanceCents', 100_000_000);
    balanceCents = Math.min(Math.round((data.startingBalanceUsd ?? 10000) * 100), maxDemo);
  }

  let number = 20_000_000 + Math.floor(Math.random() * 79_999_999);
  for (let i = 0; i < 10; i++) {
    const exists = await db.tradingAccount.findUnique({ where: { number } });
    if (!exists) break;
    number = 20_000_000 + Math.floor(Math.random() * 79_999_999);
  }

  const account = await db.tradingAccount.create({
    data: {
      userId: user.id,
      number,
      type: data.type,
      mode: data.mode,
      leverage: data.leverage,
      balanceCents,
      nickname: data.nickname || null,
    },
  });

  return ok({ account }, { status: 201 });
});
