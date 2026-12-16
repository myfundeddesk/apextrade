import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import {
  creditAccount,
  creditWallet,
  debitWallet,
  genReference,
  InsufficientFundsError,
  notify,
} from '@/lib/ledger';
import { ensureFeedStarted } from '@/lib/market/feed';
import { computeMetrics } from '@/lib/trading/engine';
import { getSetting } from '@/lib/settings';
import { getAppUrl, sendEmailSafe } from '@/lib/mail';
import { transferReceiptEmail } from '@/lib/email/templates';

const Schema = z.object({
  fromType: z.enum(['WALLET', 'ACCOUNT']),
  fromId: z.string().optional(),
  toType: z.enum(['WALLET', 'ACCOUNT', 'USER']),
  toId: z.string().optional(),
  recipientEmail: z.string().trim().email().toLowerCase().optional(),
  amountUsd: z.number().positive(),
});

export const POST = handle(async (req: Request) => {
  await ensureFeedStarted();
  const user = await requireUser();
  const data = await parseJson(req, Schema);
  const amountCents = Math.round(data.amountUsd * 100);
  if (amountCents < 100) throw new ApiError(400, 'Minimum transfer is $1.00.');

  if (data.toType === 'USER') {
    const reqKyc = await getSetting<boolean>('kyc.requiredForTransferToUser', true);
    if (reqKyc && user.kycStatus !== 'APPROVED') {
      throw new ApiError(403, 'Complete KYC verification before transferring to another user.');
    }
    if (!data.recipientEmail) throw new ApiError(400, 'Enter recipient email address.');
    if (data.recipientEmail === user.email) throw new ApiError(400, 'Cannot transfer to yourself.');
  }

  if (data.fromType === 'WALLET' && data.toType === 'WALLET') {
    throw new ApiError(400, 'Source and destination cannot both be your Funding Wallet.');
  }
  if (data.fromType === 'ACCOUNT' && data.toType === 'ACCOUNT' && data.fromId === data.toId) {
    throw new ApiError(400, 'Source and destination trading accounts must be different.');
  }

  const reference = genReference('TRF');

  try {
    const { txRow, recipientInfo, destLabel } = await db.$transaction(async (tx) => {
      let resolvedFromId = user.id;

      if (data.fromType === 'WALLET') {
        await debitWallet(tx, user.id, amountCents);
      } else {
        if (!data.fromId) throw new ApiError(400, 'Select a source trading account.');
        const acc = await tx.tradingAccount.findFirst({
          where: { id: data.fromId, userId: user.id, mode: 'REAL', status: 'ACTIVE' },
        });
        if (!acc) throw new ApiError(404, 'Source real trading account not found.');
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
        resolvedFromId = acc.id;
      }

      let resolvedToId = user.id;
      let resolvedDestLabel = 'Funding Wallet';
      let recipientMeta: { email: string; firstName: string; lastName: string } | null = null;

      if (data.toType === 'WALLET') {
        await creditWallet(tx, user.id, amountCents);
        resolvedDestLabel = 'Funding Wallet';
      } else if (data.toType === 'ACCOUNT') {
        if (!data.toId) throw new ApiError(400, 'Select a destination trading account.');
        const dest = await tx.tradingAccount.findFirst({
          where: { id: data.toId, userId: user.id, mode: 'REAL', status: 'ACTIVE' },
        });
        if (!dest) throw new ApiError(404, 'Destination real trading account not found.');
        await creditAccount(tx, dest.id, amountCents);
        resolvedToId = dest.id;
        resolvedDestLabel = `Trading Account #${dest.number}`;
      } else if (data.toType === 'USER') {
        const recipient = await tx.user.findUnique({ where: { email: data.recipientEmail! } });
        if (!recipient) throw new ApiError(404, 'Recipient user not found.');
        await creditWallet(tx, recipient.id, amountCents);
        resolvedToId = recipient.id;
        recipientMeta = {
          email: recipient.email,
          firstName: recipient.firstName,
          lastName: recipient.lastName,
        };
        resolvedDestLabel = `${recipient.firstName} ${recipient.lastName} (${recipient.email})`;
        await notify(
          recipient.id,
          `Received $${(amountCents / 100).toFixed(2)}`,
          `${user.firstName} ${user.lastName} transferred $${(amountCents / 100).toFixed(2)} to your Funding Wallet (${reference}).`,
          '/pa/payments/history',
          tx
        );
      }

      const created = await tx.transaction.create({
        data: {
          userId: user.id,
          reference,
          type: 'TRANSFER',
          status: 'COMPLETED',
          method: 'INTERNAL',
          amountCents,
          feeCents: 0,
          fromType: data.fromType,
          fromId: resolvedFromId,
          toType: data.toType === 'USER' ? 'WALLET' : data.toType,
          toId: resolvedToId,
          details: JSON.stringify({ recipientEmail: data.recipientEmail || null }),
          processedAt: new Date(),
        },
      });

      return { txRow: created, recipientInfo: recipientMeta, destLabel: resolvedDestLabel };
    });

    const walletUrl = `${getAppUrl()}/pa/payments/history`;
    const senderMail = transferReceiptEmail({
      firstName: user.firstName,
      reference,
      amountUsd: amountCents / 100,
      direction: data.toType === 'USER' ? 'OUTBOUND' : 'INTERNAL',
      counterparty: destLabel,
      walletUrl,
    });
    await sendEmailSafe({
      to: user.email,
      subject: senderMail.subject,
      html: senderMail.html,
      text: senderMail.text,
    });

    if (recipientInfo) {
      const recipientMail = transferReceiptEmail({
        firstName: recipientInfo.firstName,
        reference,
        amountUsd: amountCents / 100,
        direction: 'INBOUND',
        counterparty: `${user.firstName} ${user.lastName} (${user.email})`,
        walletUrl,
      });
      await sendEmailSafe({
        to: recipientInfo.email,
        subject: recipientMail.subject,
        html: recipientMail.html,
        text: recipientMail.text,
      });
    }

    return ok({ transaction: txRow }, { status: 201 });
  } catch (e) {
    if (e instanceof InsufficientFundsError) {
      throw new ApiError(400, e.message);
    }
    throw e;
  }
});
