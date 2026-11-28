import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { randomToken, sha256 } from '@/lib/auth/password';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  const user = await requireUser();
  const keys = await db.apiKey.findMany({
    where: { userId: user.id, revokedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  return ok({
    keys: keys.map((k) => ({
      id: k.id,
      name: k.name,
      prefix: k.prefix,
      permissions: k.permissions.split(','),
      ipWhitelist: k.ipWhitelist,
      lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
      createdAt: k.createdAt.toISOString(),
    })),
  });
});

const CreateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  permissions: z.array(z.enum(['READ', 'TRADE', 'TRANSFER'])).min(1),
  ipWhitelist: z.string().trim().max(200).optional(),
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const data = await parseJson(req, CreateSchema);
  const secret = `apx_live_${randomToken(24)}`;
  const prefix = secret.slice(0, 14) + '...' + secret.slice(-4);

  const row = await db.apiKey.create({
    data: {
      userId: user.id,
      name: data.name,
      prefix,
      keyHash: sha256(secret),
      permissions: data.permissions.join(','),
      ipWhitelist: data.ipWhitelist || null,
    },
  });

  return ok(
    {
      key: {
        id: row.id,
        name: row.name,
        prefix: row.prefix,
        permissions: data.permissions,
        ipWhitelist: row.ipWhitelist,
        createdAt: row.createdAt.toISOString(),
      },
      fullSecret: secret,
    },
    { status: 201 }
  );
});

export const DELETE = handle(async (req: Request) => {
  const user = await requireUser();
  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  if (!id) throw new ApiError(400, 'Key id required.');
  await db.apiKey.updateMany({
    where: { id, userId: user.id },
    data: { revokedAt: new Date() },
  });
  return ok({ ok: true });
});
