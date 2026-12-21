import { z } from 'zod';
import { db } from '@/lib/db';
import { handle, ok, parseJson } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

const SubscribeSchema = z.object({
  email: z.string().trim().email(),
  source: z.string().max(60).optional().default('FOOTER'),
});

interface SubscriberRow {
  email: string;
  source: string;
  subscribedAt: string;
}

const KEY = 'newsletter.subscribers';

export const POST = handle(async (req: Request) => {
  const data = await parseJson(req, SubscribeSchema);
  const email = data.email.toLowerCase();

  const existing = await db.setting.findUnique({ where: { key: KEY } });
  let list: SubscriberRow[] = [];
  if (existing?.value) {
    try {
      const parsed = JSON.parse(existing.value);
      if (Array.isArray(parsed)) list = parsed as SubscriberRow[];
    } catch {
      list = [];
    }
  }

  const already = list.some((s) => s.email === email);
  if (!already) {
    list.unshift({ email, source: data.source, subscribedAt: new Date().toISOString() });
    if (list.length > 5000) list = list.slice(0, 5000);
    await db.setting.upsert({
      where: { key: KEY },
      create: { key: KEY, value: JSON.stringify(list) },
      update: { value: JSON.stringify(list) },
    });
  }

  return ok({
    ok: true,
    alreadySubscribed: already,
    message: already
      ? 'You are already subscribed to Goltree market updates.'
      : 'Subscribed! You will receive Goltree market digests and platform updates.',
  });
});

export const GET = handle(async () => {
  await requireAdmin();
  const row = await db.setting.findUnique({ where: { key: KEY } });
  let list: SubscriberRow[] = [];
  if (row?.value) {
    try {
      const parsed = JSON.parse(row.value);
      if (Array.isArray(parsed)) list = parsed as SubscriberRow[];
    } catch {
      list = [];
    }
  }
  return ok({ total: list.length, subscribers: list });
});
