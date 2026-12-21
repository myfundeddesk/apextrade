import { z } from 'zod';
import { authenticator } from 'otplib';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { verifyPassword } from '@/lib/auth/password';
import { createAdminSession, toPublicUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

const Schema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
  totpCode: z.string().trim().optional(),
});

export const POST = handle(async (req: Request) => {
  const data = await parseJson(req, Schema);
  const user = await db.user.findUnique({ where: { email: data.email } });
  if (!user || user.role !== 'ADMIN') {
    throw new ApiError(401, 'Invalid staff credentials.');
  }
  if (user.status !== 'ACTIVE') {
    throw new ApiError(403, 'This staff account has been suspended.');
  }

  const valid = await verifyPassword(data.password, user.passwordHash);
  if (!valid) throw new ApiError(401, 'Invalid staff credentials.');

  if (user.totpEnabled && user.totpSecret) {
    if (!data.totpCode) {
      return ok({ requiresTotp: true }, { status: 200 });
    }
    const totpValid = authenticator.verify({ token: data.totpCode, secret: user.totpSecret });
    if (!totpValid) throw new ApiError(401, 'Invalid 2FA authenticator code.');
  }

  await createAdminSession(user);
  return ok({ user: toPublicUser(user) });
});
