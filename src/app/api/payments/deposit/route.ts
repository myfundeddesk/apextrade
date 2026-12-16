import Stripe from 'stripe';
import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { genReference, notify } from '@/lib/ledger';
import { getAppUrl, sendEmailSafe } from '@/lib/mail';
import { depositReceiptEmail } from '@/lib/email/templates';

const Schema = z.object({
  methodId: z.string().min(1),
  amountUsd: z.number().positive(),
  targetType: z.enum(['WALLET', 'ACCOUNT']),
  targetId: z.string().optional(),
  externalRef: z.string().trim().max(160).optional(),
  notes: z.string().trim().max(240).optional(),
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const data = await parseJson(req, Schema);

  const method = await db.paymentMethod.findUnique({ where: { id: data.methodId } });
  if (!method || !method.depositEnabled) {
    throw new ApiError(400, 'This deposit method is not available.');
  }

  const amountCents = Math.round(data.amountUsd * 100);
  if (amountCents < method.minCents || amountCents > method.maxCents) {
    throw new ApiError(
      400,
      `Amount must be between $${(method.minCents / 100).toFixed(2)} and $${(method.maxCents / 100).toFixed(2)}.`
    );
  }

  let resolvedTargetId = user.id;
  if (data.targetType === 'ACCOUNT') {
    if (!data.targetId) throw new ApiError(400, 'Select a destination trading account.');
    const acc = await db.tradingAccount.findFirst({
      where: { id: data.targetId, userId: user.id, mode: 'REAL', status: 'ACTIVE' },
    });
    if (!acc) throw new ApiError(404, 'Real trading account not found.');
    resolvedTargetId = acc.id;
  }

  const reference = genReference('DEP');
  const feeCents = Math.round((amountCents * method.feePercent) / 100);

  // Real Stripe Checkout when STRIPE_SECRET_KEY is configured and STRIPE_CARD is chosen
  if (method.id === 'STRIPE_CARD') {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      throw new ApiError(
        400,
        'Stripe card deposits require STRIPE_SECRET_KEY in .env. Use Crypto, UPI, or Bank Transfer to submit a deposit request for admin approval.'
      );
    }
    const stripe = new Stripe(stripeKey);
    const baseUrl = getAppUrl();

    const txRow = await db.transaction.create({
      data: {
        userId: user.id,
        reference,
        type: 'DEPOSIT',
        status: 'PENDING',
        method: method.id,
        amountCents,
        feeCents,
        fromType: 'EXTERNAL',
        toType: data.targetType,
        toId: resolvedTargetId,
        details: JSON.stringify({ notes: data.notes || '' }),
      },
    });

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: user.email,
      line_items: [
        {
          price_data: {
            currency: 'usd',
            unit_amount: amountCents,
            product_data: { name: `Goltree Deposit (${reference})` },
          },
          quantity: 1,
        },
      ],
      metadata: { transactionId: txRow.id, reference },
      success_url: `${baseUrl}/pa/payments/history?deposit=success&ref=${reference}`,
      cancel_url: `${baseUrl}/pa/payments/deposit?deposit=cancelled`,
    });

    await db.transaction.update({
      where: { id: txRow.id },
      data: { externalRef: session.id },
    });

    const stripeMail = depositReceiptEmail({
      firstName: user.firstName,
      reference,
      amountUsd: amountCents / 100,
      methodName: method.name,
      status: 'PENDING',
      note: 'Stripe Checkout session initiated. Funds will be credited once card payment is confirmed.',
    });
    await sendEmailSafe({
      to: user.email,
      subject: stripeMail.subject,
      html: stripeMail.html,
      text: stripeMail.text,
    });

    return ok({ checkoutUrl: session.url, transaction: txRow }, { status: 201 });
  }

  if (!data.externalRef) {
    throw new ApiError(400, 'Please enter your transaction hash / UTR / wire reference.');
  }

  const txRow = await db.transaction.create({
    data: {
      userId: user.id,
      reference,
      type: 'DEPOSIT',
      status: 'PENDING',
      method: method.id,
      amountCents,
      feeCents,
      fromType: 'EXTERNAL',
      toType: data.targetType,
      toId: resolvedTargetId,
      externalRef: data.externalRef,
      details: JSON.stringify({ notes: data.notes || '' }),
    },
  });

  await notify(
    user.id,
    `Deposit submitted (${reference})`,
    `Your $${(amountCents / 100).toFixed(2)} ${method.name} deposit is pending verification.`,
    '/pa/payments/history'
  );

  const manualMail = depositReceiptEmail({
    firstName: user.firstName,
    reference,
    amountUsd: amountCents / 100,
    methodName: method.name,
    status: 'PENDING',
    note: data.notes || `Reference ${data.externalRef} is queued for Goltree treasury verification.`,
  });
  await sendEmailSafe({
    to: user.email,
    subject: manualMail.subject,
    html: manualMail.html,
    text: manualMail.text,
  });

  return ok({ transaction: txRow }, { status: 201 });
});
