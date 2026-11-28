import Stripe from 'stripe';
import { db } from '@/lib/db';
import { ok } from '@/lib/api';
import { creditAccount, creditWallet, notify } from '@/lib/ledger';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripeKey || !webhookSecret) {
    return new Response('Stripe webhook not configured', { status: 400 });
  }

  const stripe = new Stripe(stripeKey);
  const sig = req.headers.get('stripe-signature') || '';
  const body = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
  } catch (err) {
    return new Response(`Webhook signature error: ${(err as Error).message}`, { status: 400 });
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    const txId = session.metadata?.transactionId;
    if (txId) {
      await db.$transaction(async (tx) => {
        const row = await tx.transaction.findUnique({ where: { id: txId } });
        if (!row || row.status !== 'PENDING') return;
        const net = row.amountCents - row.feeCents;
        if (row.toType === 'ACCOUNT' && row.toId) {
          await creditAccount(tx, row.toId, net);
        } else {
          await creditWallet(tx, row.userId, net);
        }
        await tx.transaction.update({
          where: { id: row.id },
          data: { status: 'COMPLETED', processedAt: new Date() },
        });
        await notify(
          row.userId,
          `Deposit completed (${row.reference})`,
          `$${(net / 100).toFixed(2)} has been credited to your account.`,
          '/pa/payments/history',
          tx
        );
      });
    }
  }

  return ok({ received: true });
}
