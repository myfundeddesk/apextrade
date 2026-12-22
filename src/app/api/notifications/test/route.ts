import { handle, ok } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { notify } from '@/lib/ledger';

export const dynamic = 'force-dynamic';

export const POST = handle(async () => {
  const user = await requireUser();
  const notification = await notify(
    user.id,
    'Goltree Live Alerts Active',
    'Instant trade fills, deposits, withdrawals, margin warnings, and broadcasts are live on this device.',
    '/pa/trading/accounts'
  );
  return ok({ ok: true, notification }, { status: 201 });
});
