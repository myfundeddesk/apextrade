import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import { audit, creditAccount, creditWallet, notify } from '@/lib/ledger';

const Schema = z.object({
  transactionId: z.string().min(1),
  decision: z.enum(['APPROVE', 'REJECT']),
  adminNote: z.string().trim().max(300).optional(),
});

export const POST = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const { transactionId, decision, adminNote } = await parseJson(req, Schema);

  await db.$transaction(async (tx) => {
    const row = await tx.transaction.findUnique({ where: { id: transactionId } });
    if (!row) throw new ApiError(404, 'Transaction not found.');
    if (row.status !== 'PENDING') throw new ApiError(400, 'Transaction is already processed.');

    if (row.type === 'DEPOSIT') {
      if (decision === 'APPROVE') {
        const net = row.amountCents - row.feeCents;
        if (row.toType === 'ACCOUNT' && row.toId) {
          await creditAccount(tx, row.toId, net);
        } else {
          await creditWallet(tx, row.userId, net);
        }
        await tx.transaction.update({
          where: { id: row.id },
          data: { status: 'COMPLETED', adminNote: adminNote || null, processedById: admin.id, processedAt: new Date() },
        });
        await notify(
          row.userId,
          `Deposit approved (${row.reference})`,
          `$${(net / 100).toFixed(2)} has been credited to your balance.`,
          '/pa/payments/history',
          tx
        );
      } else {
        await tx.transaction.update({
          where: { id: row.id },
          data: { status: 'REJECTED', adminNote: adminNote || null, processedById: admin.id, processedAt: new Date() },
        });
        await notify(
          row.userId,
          `Deposit rejected (${row.reference})`,
          `Your deposit request was rejected${adminNote ? `: ${adminNote}` : '.'}`,
          '/pa/payments/history',
          tx
        );
      }
      await audit(
        admin.id,
        `ADMIN_DEPOSIT_${decision}`,
        { transactionId: row.id, reference: row.reference, amountCents: row.amountCents, adminNote: adminNote || null },
        undefined,
        tx
      );
      return;
    }

    if (row.type === 'WITHDRAWAL') {
      if (decision === 'APPROVE') {
        await tx.transaction.update({
          where: { id: row.id },
          data: { status: 'COMPLETED', adminNote: adminNote || null, processedById: admin.id, processedAt: new Date() },
        });
        await notify(
          row.userId,
          `Withdrawal sent (${row.reference})`,
          `Your $${(row.amountCents / 100).toFixed(2)} withdrawal has been processed.`,
          '/pa/payments/history',
          tx
        );
      } else {
        // Refund debited amount back to source
        if (row.fromType === 'ACCOUNT' && row.fromId) {
          await creditAccount(tx, row.fromId, row.amountCents);
        } else {
          await creditWallet(tx, row.userId, row.amountCents);
        }
        await tx.transaction.update({
          where: { id: row.id },
          data: { status: 'REJECTED', adminNote: adminNote || null, processedById: admin.id, processedAt: new Date() },
        });
        await notify(
          row.userId,
          `Withdrawal rejected (${row.reference})`,
          `$${(row.amountCents / 100).toFixed(2)} has been refunded to your balance${adminNote ? `: ${adminNote}` : '.'}`,
          '/pa/payments/history',
          tx
        );
      }
      await audit(
        admin.id,
        `ADMIN_WITHDRAWAL_${decision}`,
        { transactionId: row.id, reference: row.reference, amountCents: row.amountCents, adminNote: adminNote || null },
        undefined,
        tx
      );
    }
  });

  return ok({ ok: true });
});
