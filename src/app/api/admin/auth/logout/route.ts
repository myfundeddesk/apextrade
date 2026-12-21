import { handle, ok } from '@/lib/api';
import { destroyAdminSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const POST = handle(async () => {
  await destroyAdminSession();
  return ok({ ok: true });
});
