import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { getRequestMeta, requireAdmin } from '@/lib/auth/session';
import { audit } from '@/lib/ledger';
import { setSetting } from '@/lib/settings';

export const dynamic = 'force-dynamic';

const BOOLEAN_KEYS = new Set<string>([
  'terminal.ordersEnabled',
  'terminal.buyEnabled',
  'terminal.sellEnabled',
  'terminal.pendingOrdersEnabled',
  'terminal.oneClickEnabled',
  'platform.depositsEnabled',
  'platform.withdrawalsEnabled',
  'platform.transfersEnabled',
  'platform.registrationsEnabled',
  'platform.maintenanceMode',
  'kyc.requiredForWithdrawal',
  'kyc.requiredForTransferToUser',
]);

const STRING_KEYS = new Set<string>([
  'terminal.ordersOffMessage',
  'platform.maintenanceMessage',
]);

const NUMBER_KEYS = new Set<string>([
  'terminal.maxLotsPerOrder',
  'terminal.maxOpenPositionsPerAccount',
  'risk.stopOutLevel',
  'risk.marginCallLevel',
  'partner.commissionPerLotCents',
  'demo.maxBalanceCents',
]);

const ALLOWED_PREFIXES = [
  'terminal.',
  'platform.',
  'risk.',
  'kyc.',
  'partner.',
  'demo.',
  'cms.',
  'a11y.',
  'offers.',
  'popup.',
];

const Schema = z.record(z.string(), z.unknown());

function coerceAndValidate(key: string, val: unknown): unknown {
  if (!ALLOWED_PREFIXES.some((p) => key.startsWith(p))) {
    throw new ApiError(400, `Unsupported setting key: ${key}`);
  }
  if (BOOLEAN_KEYS.has(key)) {
    if (typeof val !== 'boolean') {
      throw new ApiError(400, `Setting "${key}" must be a boolean.`);
    }
    return val;
  }
  if (STRING_KEYS.has(key)) {
    if (typeof val !== 'string') {
      throw new ApiError(400, `Setting "${key}" must be a string.`);
    }
    return val.trim().slice(0, 500);
  }
  if (NUMBER_KEYS.has(key)) {
    const n = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(n) || n < 0) {
      throw new ApiError(400, `Setting "${key}" must be a non-negative number.`);
    }
    return n;
  }
  if (key.startsWith('cms.') || key.startsWith('a11y.') || key.startsWith('popup.')) {
    if (typeof val !== 'object' || val === null || Array.isArray(val)) {
      throw new ApiError(400, `Setting "${key}" must be a JSON object.`);
    }
    return val;
  }
  if (key.startsWith('offers.')) {
    if (typeof val !== 'object' || val === null) {
      throw new ApiError(400, `Setting "${key}" must be JSON.`);
    }
    return val;
  }
  return val;
}

async function saveSettings(req: Request) {
  const admin = await requireAdmin();
  const data = await parseJson(req, Schema);
  const meta = await getRequestMeta();

  const rawPayload =
    typeof data.settings === 'object' &&
    data.settings !== null &&
    !Array.isArray(data.settings) &&
    Object.keys(data).length === 1
      ? (data.settings as Record<string, unknown>)
      : data;

  const entries = Object.entries(rawPayload);
  if (entries.length === 0) {
    throw new ApiError(400, 'No settings provided.');
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, val] of entries) {
    sanitized[key] = coerceAndValidate(key, val);
  }

  await db.$transaction(async (tx) => {
    for (const [key, val] of Object.entries(sanitized)) {
      await setSetting(key, val, tx);
    }
    await audit(
      admin.id,
      'ADMIN_UPDATE_SETTINGS',
      { keys: Object.keys(sanitized), values: sanitized },
      meta.ip,
      tx
    );
  });

  const all = await db.setting.findMany();
  const settings = Object.fromEntries(
    all.map((s) => {
      try {
        return [s.key, JSON.parse(s.value)];
      } catch {
        return [s.key, s.value];
      }
    })
  );

  return ok({ ok: true, settings });
}

export const GET = handle(async () => {
  await requireAdmin();
  const all = await db.setting.findMany();
  const settings = Object.fromEntries(
    all.map((s) => {
      try {
        return [s.key, JSON.parse(s.value)];
      } catch {
        return [s.key, s.value];
      }
    })
  );
  return ok({ settings });
});

export const PATCH = handle(saveSettings);
export const POST = handle(saveSettings);
