import 'server-only';
import { db, type Tx } from '@/lib/db';

/** Typed access to the Setting table (JSON values). */
export async function getSetting<T>(key: string, fallback: T, tx: Tx = db): Promise<T> {
  const row = await tx.setting.findUnique({ where: { key } });
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

export async function setSetting(key: string, value: unknown, tx: Tx = db) {
  const v = JSON.stringify(value);
  await tx.setting.upsert({ where: { key }, create: { key, value: v }, update: { value: v } });
}

/** Default settings, written by the seed script. Admins can change them in /admin/settings. */
export const DEFAULT_SETTINGS: Record<string, unknown> = {
  'risk.stopOutLevel': 20, // percent
  'risk.marginCallLevel': 60, // percent
  'partner.commissionPerLotCents': 300, // $3.00 per lot traded by referred clients (real accounts)
  'demo.maxBalanceCents': 100_000_000, // $1,000,000
  'kyc.requiredForWithdrawal': true,
  'kyc.requiredForTransferToUser': true,
};
