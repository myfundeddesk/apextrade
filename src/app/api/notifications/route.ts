import { db } from '@/lib/db';
import { handle, ok } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const GET = handle(async (req: Request) => {
  const user = await requireUser();
  const url = new URL(req.url);
  const unreadOnly = url.searchParams.get('unreadOnly') === '1' || url.searchParams.get('unreadOnly') === 'true';
  const sinceRaw = url.searchParams.get('since');
  const limitRaw = Number(url.searchParams.get('limit') || '30');
  const take = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.trunc(limitRaw), 1), 50) : 30;

  let sinceDate: Date | undefined;
  if (sinceRaw) {
    const d = new Date(sinceRaw);
    if (!Number.isNaN(d.getTime())) sinceDate = d;
  }

  const [notifications, unreadCount] = await Promise.all([
    db.notification.findMany({
      where: {
        userId: user.id,
        ...(unreadOnly ? { readAt: null } : {}),
        ...(sinceDate ? { createdAt: { gt: sinceDate } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take,
    }),
    db.notification.count({
      where: { userId: user.id, readAt: null },
    }),
  ]);

  return ok({
    notifications,
    unreadCount,
    serverTime: new Date().toISOString(),
  });
});

export const PATCH = handle(async (req: Request) => {
  const user = await requireUser();
  let singleId: string | null = null;
  try {
    const body = (await req.json()) as { id?: unknown };
    if (typeof body?.id === 'string' && body.id.trim()) {
      singleId = body.id.trim();
    }
  } catch {
    // Empty body means mark all read
  }

  await db.notification.updateMany({
    where: {
      userId: user.id,
      readAt: null,
      ...(singleId ? { id: singleId } : {}),
    },
    data: { readAt: new Date() },
  });

  const unreadCount = await db.notification.count({
    where: { userId: user.id, readAt: null },
  });

  return ok({ ok: true, unreadCount });
});
