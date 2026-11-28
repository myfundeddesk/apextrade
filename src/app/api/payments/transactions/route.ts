import { db } from '@/lib/db';
import { handle, ok } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const GET = handle(async (req: Request) => {
  const user = await requireUser();
  const url = new URL(req.url);
  const type = url.searchParams.get('type');
  const status = url.searchParams.get('status');

  const rows = await db.transaction.findMany({
    where: {
      userId: user.id,
      ...(type && type !== 'ALL' ? { type } : {}),
      ...(status && status !== 'ALL' ? { status } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  return ok({
    transactions: rows.map((r) => ({
      ...r,
      details: (() => {
        try {
          return JSON.parse(r.details);
        } catch {
          return {};
        }
      })(),
      createdAt: r.createdAt.toISOString(),
      processedAt: r.processedAt?.toISOString() ?? null,
    })),
  });
});
