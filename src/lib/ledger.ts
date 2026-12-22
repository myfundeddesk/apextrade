import 'server-only';
import crypto from 'node:crypto';
import { db, type Tx } from '@/lib/db';
import { sendPushToUsers } from '@/lib/push';

export function genReference(prefix = 'TX') {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let s = '';
  for (let i = 0; i < 8; i++) s += alphabet[bytes[i] % alphabet.length];
  return `${prefix}-${s}`;
}

export async function getOrCreateWallet(userId: string, tx: Tx = db) {
  const existing = await tx.wallet.findUnique({ where: { userId } });
  if (existing) return existing;
  return tx.wallet.create({ data: { userId } });
}

export async function notify(
  userId: string,
  title: string,
  body: string,
  link?: string,
  tx: Tx = db
) {
  const row = await tx.notification.create({ data: { userId, title, body, link } });
  void sendPushToUsers([userId], { title, body, link }).catch(() => undefined);
  return row;
}

export async function audit(
  userId: string | null,
  action: string,
  details: Record<string, unknown> = {},
  ip?: string,
  tx: Tx = db
) {
  await tx.auditLog.create({
    data: { userId, action, details: JSON.stringify(details), ip },
  });
}

/** Atomically credit the funding wallet. */
export async function creditWallet(tx: Tx, userId: string, cents: number) {
  if (cents <= 0) throw new Error('Credit amount must be positive');
  await getOrCreateWallet(userId, tx);
  return tx.wallet.update({ where: { userId }, data: { balanceCents: { increment: cents } } });
}

/** Atomically debit the funding wallet; throws if the balance is insufficient. */
export async function debitWallet(tx: Tx, userId: string, cents: number) {
  if (cents <= 0) throw new Error('Debit amount must be positive');
  await getOrCreateWallet(userId, tx);
  const res = await tx.wallet.updateMany({
    where: { userId, balanceCents: { gte: cents } },
    data: { balanceCents: { decrement: cents } },
  });
  if (res.count === 0) throw new InsufficientFundsError('Not enough funds in your wallet.');
}

export async function creditAccount(tx: Tx, accountId: string, cents: number) {
  if (cents <= 0) throw new Error('Credit amount must be positive');
  return tx.tradingAccount.update({
    where: { id: accountId },
    data: { balanceCents: { increment: cents } },
  });
}

export class InsufficientFundsError extends Error {}
