import { ApiError, handle, ok } from '@/lib/api';
import { getCurrentAdmin, toPublicUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  const admin = await getCurrentAdmin();
  if (!admin) throw new ApiError(401, 'Admin sign-in required.');
  return ok({ user: toPublicUser(admin) });
});
