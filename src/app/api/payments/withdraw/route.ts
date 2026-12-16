import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { debitWallet, genReference, InsufficientFundsError, notify } from '@/lib/ledger';
import { getSetting } from '@/lib/settings';
import { ensureFeedStarted } from '@/lib/market/feed';
import { computeMetrics } from '@/lib/trading/engine';
import { sendEmailSafe } from '@/lib/mail';
import { withdrawalReceiptEmail } from '@/lib/email/templates';

const Schema = z.object({
  methodId: z.string().min(1),
  amountUsd: z.number().positive(),
  sourceType: z.enum(['WALLET', 'ACCOUNT']),
  sourceId: z.string().optional(),
  destination: z.string().trim().min(4).max(200),
});

export const POST = handle(async (req: Request) => {
  await ensureFeedStarted();
  const user = await requireUser();
  const data = await parseJson(req, Schema);

  const requireKyc = await getSetting<boolean>('kyc.requiredForWithdrawal', true);
  if (requireKyc && user.kycStatus !== 'APPROVED') {
    throw new ApiError(403, 'Complete identity verification (KYC) before requesting a withdrawal.');
  }

  const method = await db.paymentMethod.findUnique({ where: { id: data.methodId } });
  if (!method || !method.withdrawEnabled) {
    throw new ApiError(400, 'This withdrawal method is not available.');
  }

  const amountCents = Math.round(data.amountUsd * 100);
  if (amountCents < method.minCents || amountCents > method.maxCents) {
    throw new ApiError(
      400,
      `Withdrawal must be between $${(method.minCents / 100).toFixed(2)} and $${(method.maxCents / 100).toFixed(2)}.`
    );
  }

  const reference = genReference('WDR');
  const feeCents = Math.round((amountCents * method.feePercent) / 100);

  try {
    const txRow = await db.$transaction(async (tx) => {
      let resolvedSourceId = user.id;

      if (data.sourceType === 'WALLET') {
        await debitWallet(tx, user.id, amountCents);
      } else {
        if (!data.sourceId) throw new ApiError(400, 'Select a source trading account.');
        const acc = await tx.tradingAccount.findFirst({
          where: { id: data.sourceId, userId: user.id, mode: 'REAL', status: 'ACTIVE' },
        });
        if (!acc) throw new ApiError(404, 'Real trading account not found.');
        const open = await tx.position.findMany({ where: { accountId: acc.id, status: 'OPEN' } });
        const metrics = computeMetrics(acc, open);
        if (metrics.freeMarginCents < amountCents) {
          throw new ApiError(
            400,
            `Insufficient free margin. Available: $${(metrics.freeMarginCents / 100).toFixed(2)}.`
          );
        }
        await tx.tradingAccount.update({
          where: { id: acc.id },
          data: { balanceCents: { decrement: amountCents } },
        });
        resolvedSourceId = acc.id;
      }

      return tx.transaction.create({
        data: {
          userId: user.id,
          reference,
          type: 'WITHDRAWAL',
          status: 'PENDING',
          method: method.id,
          amountCents,
          feeCents,
          fromType: data.sourceType,
          fromId: resolvedSourceId,
          toType: 'EXTERNAL',
          details: JSON.stringify({ destination: data.destination }),
        },
      });
    });

    await notify(
      user.id,
      `Withdrawal requested (${reference})`,
      `Your $${(amountCents / 100).toFixed(2)} ${method.name} withdrawal is awaiting admin approval.`,
      '/pa/payments/history'
    );

    const wdrMail = withdrawalReceiptEmail({
      firstName: user.firstName,
      reference,
      amountUsd: amountCents / 100,
      methodName: method.name,
      destination: data.destination,
      status: 'PENDING',
      note: 'Your withdrawal request has been queued for Goltree compliance and treasury approval.',
    });
    await sendEmailSafe({
      to: user.email,
      subject: wdrMail.subject,
      html: wdrMail.html,
      text: wdrMail.text,
    });

    return ok({ transaction: txRow }, { status: 201 });
  } catch (e) {
    if (e instanceof InsufficientFundsError) {
      throw new ApiError(400, e.message);
    }
    throw e;
  }
});
