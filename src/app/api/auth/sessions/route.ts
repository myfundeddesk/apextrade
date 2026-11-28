import { db } from '@/lib/db';
import { ApiError, handle, ok } from '@/lib/api';
import { getSession, requireUser } from '@/lib/auth/session';

export const GET = handle(async () => {
  const sess = await getSession();
  if (!sess) throw new ApiError(401, 'Not signed in.');
  const rows = await db.session.findMany({
    where: { userId: sess.user.id, revokedAt: null },
    orderBy: { lastSeenAt: 'desc' },
  });
  return ok({
    sessions: rows.map((r) => ({
      id: r.id,
      userAgent: r.userAgent,
      ip: r.ip,
      createdAt: r.createdAt.toISOString(),
      lastSeenAt: r.lastSeenAt.toISOString(),
      current: r.id === sess.sessionId,
    })),
  });
});

export const DELETE = handle(async (req: Request) => {
  const user = await requireUser();
  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  const sess = await getSession();
  if (id === 'others' && sess) {
    await db.session.updateMany({
      where: { userId: user.id, id: { not: sess.sessionId }, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return ok({ ok: true });
  }
  if (!id) throw new ApiError(400, 'Session id required.');
  await db.session.updateMany({
    where: { id, userId: user.id },
    data: { revokedAt: new Date() },
  });
  return ok({ ok: true });
});
