import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import { audit } from '@/lib/ledger';

export const dynamic = 'force-dynamic';

interface DefaultPaymentMethod {
  id: string;
  name: string;
  kind: 'UPI' | 'CRYPTO' | 'BANK' | 'CARD';
  depositEnabled: boolean;
  withdrawEnabled: boolean;
  minCents: number;
  maxCents: number;
  feePercent: number;
  processingTime: string;
  instructions: string;
  receiveDetails: Record<string, string>;
  sortOrder: number;
}

const DEFAULT_PAYMENT_METHODS: DefaultPaymentMethod[] = [
  {
    id: 'UPI',
    name: 'UPI Instant (GPay / PhonePe / Paytm)',
    kind: 'UPI',
    depositEnabled: true,
    withdrawEnabled: true,
    minCents: 1000,
    maxCents: 5_000_000,
    feePercent: 0,
    processingTime: '5–15 minutes',
    instructions:
      'Scan the UPI QR code with GPay, PhonePe, Paytm, or BHIM, pay the exact INR amount shown, then submit your 12-digit UTR number and optional payment screenshot.',
    receiveDetails: {
      upiId: 'goltree@okaxis',
      upiName: 'Goltree Capital Markets',
      usdInrRate: '84.50',
      qrImageUrl: '',
    },
    sortOrder: 1,
  },
  {
    id: 'CRYPTO_USDT_TRC20',
    name: 'Tether USDT (TRC20)',
    kind: 'CRYPTO',
    depositEnabled: true,
    withdrawEnabled: true,
    minCents: 1000,
    maxCents: 10_000_000,
    feePercent: 0,
    processingTime: '1–5 minutes',
    instructions:
      'Send only USDT on the TRON (TRC20) network to the address below, then submit your transaction hash (TXID).',
    receiveDetails: {
      network: 'TRON (TRC20)',
      address: 'TX9kGolt7Wv3LmPq92KsR41nB88dQvK29P',
    },
    sortOrder: 2,
  },
  {
    id: 'CRYPTO_USDT_ERC20',
    name: 'Tether USDT (ERC20)',
    kind: 'CRYPTO',
    depositEnabled: true,
    withdrawEnabled: true,
    minCents: 2000,
    maxCents: 10_000_000,
    feePercent: 0,
    processingTime: '2–10 minutes',
    instructions:
      'Send only USDT on the Ethereum (ERC20) network to the address below, then submit your transaction hash (TXID).',
    receiveDetails: {
      network: 'Ethereum (ERC20)',
      address: '0x71C9Goltree89A2F4c8E12b904D1A5B8832E91',
    },
    sortOrder: 3,
  },
  {
    id: 'CRYPTO_BTC',
    name: 'Bitcoin (BTC)',
    kind: 'CRYPTO',
    depositEnabled: true,
    withdrawEnabled: true,
    minCents: 5000,
    maxCents: 10_000_000,
    feePercent: 0,
    processingTime: '10–30 minutes',
    instructions:
      'Send BTC (Native SegWit) to the address below and submit the transaction hash.',
    receiveDetails: {
      network: 'Bitcoin (SegWit)',
      address: 'bc1qgoltree9x8s7d6f5g4h3j2k1l0m9n8p7q6r5',
    },
    sortOrder: 4,
  },
  {
    id: 'BANK_WIRE',
    name: 'Bank Wire / SWIFT Transfer',
    kind: 'BANK',
    depositEnabled: true,
    withdrawEnabled: true,
    minCents: 10_000,
    maxCents: 50_000_000,
    feePercent: 0,
    processingTime: '1–3 business days',
    instructions:
      'Include your registered account email in the wire memo and submit the bank transfer reference number.',
    receiveDetails: {
      bankName: 'ClearBank Institutional Custody',
      accountName: 'Goltree Markets Client Segregated',
      iban: 'GB29CLRB04084012345678',
      swift: 'CLRBGB22',
    },
    sortOrder: 5,
  },
  {
    id: 'STRIPE_CARD',
    name: 'Bank Card (Visa / Mastercard)',
    kind: 'CARD',
    depositEnabled: true,
    withdrawEnabled: true,
    minCents: 1000,
    maxCents: 1_000_000,
    feePercent: 0,
    processingTime: 'Instant',
    instructions:
      'Processed securely via Stripe Checkout. Instant credit once card payment is authorized.',
    receiveDetails: {
      provider: 'Stripe',
    },
    sortOrder: 6,
  },
];

function sanitizeLegacyBrand(key: string, value: string): string {
  if (!/apextrade/i.test(value)) return value;
  if (key === 'upiId') return 'goltree@okaxis';
  if (key === 'payeeName' || key === 'upiName' || key === 'beneficiaryName') {
    return 'Goltree Capital Markets';
  }
  if (key === 'accountName') return 'Goltree Markets Client Segregated';
  return value.replace(/apextrade/gi, 'goltree');
}

function parseReceiveDetails(raw: string): Record<string, string> {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (v !== null && v !== undefined) {
        out[k] = sanitizeLegacyBrand(k, String(v));
      }
    }
    return out;
  } catch {
    return {};
  }
}

function inferKind(id: string): 'UPI' | 'CRYPTO' | 'BANK' | 'CARD' {
  const upper = id.toUpperCase();
  if (upper.includes('UPI')) return 'UPI';
  if (upper.includes('CRYPTO') || upper.includes('USDT') || upper.includes('BTC')) return 'CRYPTO';
  if (upper.includes('CARD') || upper.includes('STRIPE')) return 'CARD';
  return 'BANK';
}

async function ensureDefaultPaymentMethods() {
  const existing = await db.paymentMethod.findMany({ select: { id: true } });
  const existingIds = new Set(existing.map((m) => m.id));

  for (const pm of DEFAULT_PAYMENT_METHODS) {
    if (existingIds.has(pm.id)) continue;
    // Avoid duplicating a bank wire rail if legacy BANK_TRANSFER row already exists from seed
    if (pm.id === 'BANK_WIRE' && existingIds.has('BANK_TRANSFER')) continue;

    await db.paymentMethod.upsert({
      where: { id: pm.id },
      create: {
        id: pm.id,
        name: pm.name,
        kind: pm.kind,
        depositEnabled: pm.depositEnabled,
        withdrawEnabled: pm.withdrawEnabled,
        minCents: pm.minCents,
        maxCents: pm.maxCents,
        feePercent: pm.feePercent,
        processingTime: pm.processingTime,
        instructions: pm.instructions,
        receiveDetails: JSON.stringify(pm.receiveDetails),
        sortOrder: pm.sortOrder,
      },
      update: {},
    });
  }
}

const VALID_QR_DATA_URL_PREFIXES = [
  'data:image/png;base64,',
  'data:image/jpeg;base64,',
  'data:image/webp;base64,',
];

// 1.5 MB binary encoded in base64 is ~2,097,152 characters + header
const MAX_QR_IMAGE_CHARS = 2_150_000;

const ReceiveDetailValue = z
  .union([z.string(), z.number(), z.boolean(), z.null()])
  .transform((v) => (v === null ? '' : String(v)));

const UpdateSchema = z.object({
  id: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(120).optional(),
  kind: z.enum(['UPI', 'CRYPTO', 'BANK', 'CARD']).optional(),
  depositEnabled: z.boolean().optional(),
  withdrawEnabled: z.boolean().optional(),
  minCents: z.number().int().min(0).max(1_000_000_000).optional(),
  maxCents: z.number().int().min(100).max(1_000_000_000).optional(),
  feePercent: z.number().min(0).max(25).optional(),
  processingTime: z.string().trim().max(80).optional(),
  instructions: z.string().trim().max(1500).optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
  receiveDetails: z.record(z.string(), ReceiveDetailValue).optional(),
});

export const GET = handle(async () => {
  await requireAdmin();
  await ensureDefaultPaymentMethods();

  const rows = await db.paymentMethod.findMany({
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });

  const methods = rows.map((m) => ({
    ...m,
    receiveDetails: parseReceiveDetails(m.receiveDetails),
  }));

  return ok({ methods });
});

export const POST = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const data = await parseJson(req, UpdateSchema);

  if (
    data.minCents !== undefined &&
    data.maxCents !== undefined &&
    data.minCents > data.maxCents
  ) {
    throw new ApiError(400, 'Minimum amount cannot be greater than maximum amount.');
  }

  // Validate receiveDetails fields, including custom QR image upload up to 1.5MB
  if (data.receiveDetails) {
    for (const [key, rawVal] of Object.entries(data.receiveDetails)) {
      const val = String(rawVal ?? '').trim();
      if (key === 'qrImageUrl' || key === 'qrImage' || key === 'upiQrImage') {
        if (val.length > MAX_QR_IMAGE_CHARS) {
          throw new ApiError(
            400,
            'QR code image is too large. Please upload a PNG, JPG, or WebP image under 1.5 MB.'
          );
        }
        if (val.length > 0) {
          const isHttps = /^https?:\/\/.+/i.test(val) || val.startsWith('/');
          const isDataImage = VALID_QR_DATA_URL_PREFIXES.some((prefix) => val.startsWith(prefix));
          if (!isHttps && !isDataImage) {
            throw new ApiError(
              400,
              'QR image must be a valid HTTPS URL or a PNG/JPEG/WebP data URL.'
            );
          }
        }
      } else if (val.length > 500) {
        throw new ApiError(400, `Field "${key}" exceeds maximum length of 500 characters.`);
      }
    }
  }

  const existing = await db.paymentMethod.findUnique({ where: { id: data.id } });
  const defaultDef = DEFAULT_PAYMENT_METHODS.find((m) => m.id === data.id);

  const mergedReceiveDetails: Record<string, string> = {
    ...(existing ? parseReceiveDetails(existing.receiveDetails) : defaultDef?.receiveDetails ?? {}),
  };

  if (data.receiveDetails) {
    for (const [key, rawVal] of Object.entries(data.receiveDetails)) {
      mergedReceiveDetails[key] = String(rawVal ?? '').trim();
    }
    // Keep UPI alias keys in sync so deposit checkout and admin settings always agree
    if (data.id === 'UPI' || data.kind === 'UPI') {
      const rateStr =
        mergedReceiveDetails.usdInrRate ||
        mergedReceiveDetails.usdToInrRate ||
        mergedReceiveDetails.inrRate;
      if (rateStr) {
        mergedReceiveDetails.usdInrRate = rateStr;
        mergedReceiveDetails.usdToInrRate = rateStr;
        mergedReceiveDetails.inrRate = rateStr;
      }
      const beneficiary =
        mergedReceiveDetails.upiName ||
        mergedReceiveDetails.payeeName ||
        mergedReceiveDetails.beneficiaryName;
      if (beneficiary) {
        mergedReceiveDetails.upiName = beneficiary;
        mergedReceiveDetails.payeeName = beneficiary;
        mergedReceiveDetails.beneficiaryName = beneficiary;
      }
      if ('qrImageUrl' in data.receiveDetails) {
        const qr = String(data.receiveDetails.qrImageUrl ?? '').trim();
        mergedReceiveDetails.qrImageUrl = qr;
        mergedReceiveDetails.qrImage = qr;
      }
    }
  }

  // Validate usdInrRate if provided on UPI
  if (
    mergedReceiveDetails.usdInrRate !== undefined &&
    mergedReceiveDetails.usdInrRate !== ''
  ) {
    const rateNum = Number(mergedReceiveDetails.usdInrRate);
    if (!Number.isFinite(rateNum) || rateNum <= 0 || rateNum > 10000) {
      throw new ApiError(400, 'USD/INR exchange rate must be a valid positive number.');
    }
  }

  const nextMinCents = data.minCents ?? existing?.minCents ?? defaultDef?.minCents ?? 1000;
  const nextMaxCents = data.maxCents ?? existing?.maxCents ?? defaultDef?.maxCents ?? 5_000_000;
  if (nextMinCents > nextMaxCents) {
    throw new ApiError(400, 'Minimum amount cannot exceed maximum amount.');
  }

  const method = await db.paymentMethod.upsert({
    where: { id: data.id },
    create: {
      id: data.id,
      name: data.name ?? defaultDef?.name ?? data.id,
      kind: data.kind ?? defaultDef?.kind ?? inferKind(data.id),
      depositEnabled: data.depositEnabled ?? defaultDef?.depositEnabled ?? true,
      withdrawEnabled: data.withdrawEnabled ?? defaultDef?.withdrawEnabled ?? true,
      minCents: nextMinCents,
      maxCents: nextMaxCents,
      feePercent: data.feePercent ?? defaultDef?.feePercent ?? 0,
      processingTime: data.processingTime ?? defaultDef?.processingTime ?? '5–15 minutes',
      instructions: data.instructions ?? defaultDef?.instructions ?? '',
      receiveDetails: JSON.stringify(mergedReceiveDetails),
      sortOrder: data.sortOrder ?? defaultDef?.sortOrder ?? 10,
    },
    update: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.kind !== undefined ? { kind: data.kind } : {}),
      ...(data.depositEnabled !== undefined ? { depositEnabled: data.depositEnabled } : {}),
      ...(data.withdrawEnabled !== undefined ? { withdrawEnabled: data.withdrawEnabled } : {}),
      ...(data.minCents !== undefined ? { minCents: data.minCents } : {}),
      ...(data.maxCents !== undefined ? { maxCents: data.maxCents } : {}),
      ...(data.feePercent !== undefined ? { feePercent: data.feePercent } : {}),
      ...(data.processingTime !== undefined ? { processingTime: data.processingTime } : {}),
      ...(data.instructions !== undefined ? { instructions: data.instructions } : {}),
      ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
      ...(data.receiveDetails !== undefined
        ? { receiveDetails: JSON.stringify(mergedReceiveDetails) }
        : {}),
    },
  });

  const parsedOut = parseReceiveDetails(method.receiveDetails);

  await audit(admin.id, 'ADMIN_PAYMENT_METHOD_UPDATE', {
    id: method.id,
    name: method.name,
    depositEnabled: method.depositEnabled,
    withdrawEnabled: method.withdrawEnabled,
    minCents: method.minCents,
    maxCents: method.maxCents,
    feePercent: method.feePercent,
    processingTime: method.processingTime,
    upiId: parsedOut.upiId || undefined,
    usdInrRate: parsedOut.usdInrRate || undefined,
    hasCustomQr: Boolean(parsedOut.qrImageUrl),
  });

  return ok({
    method: {
      ...method,
      receiveDetails: parsedOut,
    },
  });
});
