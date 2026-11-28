import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import {
  audit,
  creditWallet,
  debitWallet,
  genReference,
  InsufficientFundsError,
  notify,
} from '@/lib/ledger';

const Schema = z.object({
  userId: z.string().min(1),
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  role: z.enum(['USER', 'ADMIN']).optional(),
  kycStatus: z.enum(['NONE', 'UNVERIFIED', 'PENDING', 'APPROVED', 'REJECTED']).optional(),
  adjustWalletUsd: z.number().refine((v) => v !== 0 && Math.abs(v) <= 10_000_000, {
    message: 'Amount must be non-zero and within $10,000,000.',
  }).optional(),
  note: z.string().trim().max(250).optional(),
});

export const PATCH = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const data = await parseJson(req, Schema);
  const target = await db.user.findUnique({ where: { id: data.userId } });
  if (!target) throw new ApiError(404, 'User not found.');

  const normalizedKyc =
    data.kycStatus === 'UNVERIFIED' ? 'NONE' : data.kycStatus;

  if (data.status || data.role || normalizedKyc) {
    await db.user.update({
      where: { id: target.id },
      data: {
        ...(data.status ? { status: data.status } : {}),
        ...(data.role ? { role: data.role } : {}),
        ...(normalizedKyc ? { kycStatus: normalizedKyc, kycNote: data.note || null } : {}),
      },
    });

    await audit(admin.id, 'ADMIN_UPDATE_USER', {
      targetUserId: target.id,
      email: target.email,
      status: data.status,
      role: data.role,
      kycStatus: normalizedKyc,
      note: data.note,
    });

    if (normalizedKyc) {
      await notify(
        target.id,
        `KYC status updated: ${normalizedKyc}`,
        `An administrator set your verification status to ${normalizedKyc}${data.note ? ` (${data.note})` : ''}.`,
        '/pa/settings/verification'
      );
    }
  }

  if (data.adjustWalletUsd !== undefined) {
    const cents = Math.round(data.adjustWalletUsd * 100);
    const isCredit = cents > 0;
    const absCents = Math.abs(cents);
    try {
      await db.$transaction(async (tx) => {
        if (isCredit) {
          await creditWallet(tx, target.id, absCents);
        } else {
          await debitWallet(tx, target.id, absCents);
        }
        const ref = genReference('ADJ');
        await tx.transaction.create({
          data: {
            userId: target.id,
            reference: ref,
            type: 'ADJUSTMENT',
            status: 'COMPLETED',
            method: 'ADMIN',
            amountCents: cents,
            fromType: isCredit ? 'EXTERNAL' : 'WALLET',
            fromId: isCredit ? null : target.id,
            toType: isCredit ? 'WALLET' : 'EXTERNAL',
            toId: isCredit ? target.id : null,
            adminNote: data.note || (isCredit ? 'Admin wallet credit' : 'Admin wallet debit'),
            processedById: admin.id,
            processedAt: new Date(),
          },
        });
        await notify(
          target.id,
          isCredit ? 'Funding Wallet credited' : 'Funding Wallet debited',
          `$${(absCents / 100).toFixed(2)} was ${isCredit ? 'credited to' : 'debited from'} your Funding Wallet${
            data.note ? `: ${data.note}` : '.'
          }`,
          '/pa/payments/funding-wallet',
          tx
        );
        await audit(
          admin.id,
          isCredit ? 'ADMIN_WALLET_CREDIT' : 'ADMIN_WALLET_DEBIT',
          {
            targetUserId: target.id,
            email: target.email,
            amountUsd: data.adjustWalletUsd,
            reference: ref,
            note: data.note || null,
          },
          undefined,
          tx
        );
      });
    } catch (err) {
      if (err instanceof InsufficientFundsError) {
        throw new ApiError(400, err.message);
      }
      throw err;
    }
  }

  return ok({ ok: true });
});
