import { db } from '@/lib/db';
import { handle, ok } from '@/lib/api';

export const dynamic = 'force-dynamic';

function normalizeReceiveDetails(methodId: string, raw: string): Record<string, string> {
  let parsed: Record<string, string> = {};
  try {
    parsed = JSON.parse(raw) || {};
  } catch {
    parsed = {};
  }

  // Upgrade any legacy seeded ApexTrade placeholders cleanly to Goltree
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed)) {
    const str = String(v ?? '');
    if (/apextrade/i.test(str)) {
      if (k === 'upiId') out[k] = 'goltree@okaxis';
      else if (k === 'payeeName' || k === 'upiName') out[k] = 'Goltree Capital Markets';
      else if (k === 'accountName') out[k] = 'Goltree Capital Markets Client Segregated';
      else out[k] = str.replace(/apextrade/gi, 'goltree');
    } else {
      out[k] = str;
    }
  }

  if (methodId === 'UPI') {
    if (!out.upiId) out.upiId = 'goltree@okaxis';
    if (!out.upiName) out.upiName = out.payeeName || 'Goltree Capital Markets';
    if (!out.usdInrRate) out.usdInrRate = '84.50';
    if (out.qrImageUrl === undefined) out.qrImageUrl = '';
  }

  return out;
}

export const GET = handle(async () => {
  const methods = await db.paymentMethod.findMany({ orderBy: { sortOrder: 'asc' } });
  const normalized = methods.map((m) => ({
    ...m,
    receiveDetails: normalizeReceiveDetails(m.id, m.receiveDetails),
  }));

  // Surface UPI Instant first for frictionless checkout, keeping admin sortOrder for the rest
  normalized.sort((a, b) => {
    if (a.id === 'UPI' && b.id !== 'UPI') return -1;
    if (b.id === 'UPI' && a.id !== 'UPI') return 1;
    return a.sortOrder - b.sortOrder;
  });

  return ok({
    methods: normalized,
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
  });
});
