import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import { creditWallet, genReference, notify } from '@/lib/ledger';

const Schema = z.object({
  userId: z.string().min(1),
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  role: z.enum(['USER', 'ADMIN']).optional(),
  adjustWalletUsd: z.number().positive().optional(),
  note: z.string().trim().max(200).optional(),
});

export const PATCH = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const data = await parseJson(req, Schema);
  const target = await db.user.findUnique({ where: { id: data.userId } });
  if (!target) throw new ApiError(404, 'User not found.');

  if (data.status || data.role) {
    await db.user.update({
      where: { id: target.id },
      data: {
        ...(data.status ? { status: data.status } : {}),
        ...(data.role ? { role: data.role } : {}),
      },
    });
  }

  if (data.adjustWalletUsd) {
    const cents = Math.round(data.adjustWalletUsd * 100);
    await db.$transaction(async (tx) => {
      await creditWallet(tx, target.id, cents);
      const ref = genReference('ADJ');
      await tx.transaction.create({
        data: {
          userId: target.id,
          reference: ref,
          type: 'ADJUSTMENT',
          status: 'COMPLETED',
          method: 'ADMIN',
          amountCents: cents,
          fromType: 'EXTERNAL',
          toType: 'WALLET',
          toId: target.id,
          adminNote: data.note || 'Admin wallet credit',
          processedById: admin.id,
          processedAt: new Date(),
        },
      });
      await notify(
        target.id,
        'Balance adjustment',
        `$${(cents / 100).toFixed(2)} was credited to your Funding Wallet.`,
        '/pa/payments/funding-wallet',
        tx
      );
    });
  }

  return ok({ ok: true });
});
