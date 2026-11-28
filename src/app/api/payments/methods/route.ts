import { db } from '@/lib/db';
import { handle, ok } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  const methods = await db.paymentMethod.findMany({ orderBy: { sortOrder: 'asc' } });
  return ok({
    methods: methods.map((m) => ({
      ...m,
      receiveDetails: (() => {
        try {
          return JSON.parse(m.receiveDetails);
        } catch {
          return {};
        }
      })(),
    })),
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
  });
});
