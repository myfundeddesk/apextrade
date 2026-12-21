import Stripe from 'stripe';
import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { genReference, notify } from '@/lib/ledger';
import { getAppUrl, sendEmailSafe } from '@/lib/mail';
import { depositReceiptEmail } from '@/lib/email/templates';

const VALID_SCREENSHOT_PREFIXES = [
  'data:image/png;base64,',
  'data:image/jpeg;base64,',
  'data:image/webp;base64,',
];

const Schema = z.object({
  methodId: z.string().min(1),
  amountUsd: z.number().positive(),
  targetType: z.enum(['WALLET', 'ACCOUNT']),
  targetId: z.string().optional(),
  externalRef: z.string().trim().max(160).optional(),
  notes: z.string().trim().max(240).optional(),
  screenshotDataUrl: z.string().max(2_500_000).optional(),
  inrAmount: z.number().positive().optional(),
  fxRate: z.number().positive().optional(),
});

function parseReceiveDetails(raw: string): Record<string, string> {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (v !== null && v !== undefined) out[k] = String(v);
    }
    return out;
  } catch {
    return {};
  }
}

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const data = await parseJson(req, Schema);

  if (data.screenshotDataUrl && data.screenshotDataUrl.trim().length > 0) {
    const valid = VALID_SCREENSHOT_PREFIXES.some((prefix) =>
      data.screenshotDataUrl!.startsWith(prefix)
    );
    if (!valid) {
      throw new ApiError(
        400,
        'Payment screenshot must be a valid PNG, JPEG, or WebP image.'
      );
    }
  }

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
        'Stripe card deposits require STRIPE_SECRET_KEY in .env. Use UPI, Crypto, or Bank Transfer to submit a deposit request for admin approval.'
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

  const receiveDetails = parseReceiveDetails(method.receiveDetails);
  const isUpi = method.id === 'UPI' || method.kind === 'UPI';

  let normalizedRef = (data.externalRef || '').trim();
  const detailsPayload: Record<string, unknown> = {
    notes: data.notes || '',
  };

  if (isUpi) {
    normalizedRef = normalizedRef.replace(/\s+/g, '');
    if (normalizedRef.length < 6) {
      throw new ApiError(
        400,
        'Please enter your UPI Reference Number (UTR / RRN, minimum 6 characters — typically 12 digits).'
      );
    }

    const duplicate = await db.transaction.findFirst({
      where: {
        type: 'DEPOSIT',
        externalRef: normalizedRef,
        status: { in: ['PENDING', 'COMPLETED'] },
      },
      select: { id: true, reference: true, status: true },
    });

    if (duplicate) {
      throw new ApiError(
        409,
        `UTR ${normalizedRef} has already been submitted (${duplicate.reference} · ${duplicate.status}). Check Transaction History to track it.`
      );
    }

    const configuredRate =
      Number(receiveDetails.usdInrRate) > 0 ? Number(receiveDetails.usdInrRate) : 84.5;
    const fxRate =
      data.fxRate && Number.isFinite(data.fxRate)
        ? Number(data.fxRate.toFixed(4))
        : configuredRate;
    const inrAmount =
      data.inrAmount && Number.isFinite(data.inrAmount)
        ? Number(data.inrAmount.toFixed(2))
        : Number(((amountCents / 100) * fxRate).toFixed(2));

    detailsPayload.upiId = receiveDetails.upiId || '';
    detailsPayload.upiName =
      receiveDetails.upiName || receiveDetails.payeeName || 'Goltree Capital Markets';
    detailsPayload.inrAmount = inrAmount;
    detailsPayload.fxRate = fxRate;
    if (data.screenshotDataUrl) {
      detailsPayload.screenshotDataUrl = data.screenshotDataUrl;
    }
  } else {
    if (!normalizedRef) {
      throw new ApiError(400, 'Please enter your transaction hash / wire reference.');
    }
    if (receiveDetails.network) {
      detailsPayload.network = receiveDetails.network;
    }
    if (receiveDetails.address) {
      detailsPayload.depositAddress = receiveDetails.address;
    }
    if (data.screenshotDataUrl) {
      detailsPayload.screenshotDataUrl = data.screenshotDataUrl;
    }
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
      externalRef: normalizedRef,
      details: JSON.stringify(detailsPayload),
    },
  });

  const inrSummary =
    isUpi && typeof detailsPayload.inrAmount === 'number'
      ? ` (₹${detailsPayload.inrAmount.toLocaleString('en-IN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })} INR · UTR ${normalizedRef})`
      : '';

  await notify(
    user.id,
    `Deposit submitted (${reference})`,
    `Your $${(amountCents / 100).toFixed(2)} ${method.name} deposit${inrSummary} is pending verification.`,
    '/pa/payments/history'
  );

  const manualMail = depositReceiptEmail({
    firstName: user.firstName,
    reference,
    amountUsd: amountCents / 100,
    methodName: method.name,
    status: 'PENDING',
    note:
      data.notes ||
      (isUpi
        ? `UPI UTR ${normalizedRef}${inrSummary} has been queued for Goltree treasury verification.`
        : `Reference ${normalizedRef} is queued for Goltree treasury verification.`),
  });
  await sendEmailSafe({
    to: user.email,
    subject: manualMail.subject,
    html: manualMail.html,
    text: manualMail.text,
  });

  return ok({ transaction: txRow }, { status: 201 });
});
