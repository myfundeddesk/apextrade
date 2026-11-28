import { z } from 'zod';
import { handle, ok, parseJson } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import { audit } from '@/lib/ledger';
import { setSetting } from '@/lib/settings';

const Schema = z.record(z.string(), z.unknown());

export const PATCH = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const data = await parseJson(req, Schema);
  for (const [key, val] of Object.entries(data)) {
    await setSetting(key, val);
  }
  await audit(admin.id, 'ADMIN_UPDATE_SETTINGS', { keys: Object.keys(data), values: data });
  return ok({ ok: true });
});
