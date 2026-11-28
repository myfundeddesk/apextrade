import { db } from '@/lib/db';
import { ApiError, handle, ok } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { creditWallet, genReference, notify } from '@/lib/ledger';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  const user = await requireUser();
  const [referrals, commissions] = await Promise.all([
    db.user.findMany({
      where: { referredById: user.id },
      select: { id: true, firstName: true, lastName: true, createdAt: true, kycStatus: true },
      orderBy: { createdAt: 'desc' },
    }),
    db.referralCommission.findMany({
      where: { partnerId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
  ]);

  const totalEarnedCents = commissions.reduce((s, c) => s + c.amountCents, 0);
  const unpaidCents = commissions.filter((c) => !c.paidOut).reduce((s, c) => s + c.amountCents, 0);
  const totalLots = commissions.reduce((s, c) => s + c.volume, 0);

  return ok({
    referralCode: user.referralCode,
    referralCount: referrals.length,
    totalLots: Number(totalLots.toFixed(2)),
    totalEarnedCents,
    unpaidCents,
    referrals,
    commissions,
  });
});

export const POST = handle(async () => {
  const user = await requireUser();
  const result = await db.$transaction(async (tx) => {
    const unpaid = await tx.referralCommission.findMany({
      where: { partnerId: user.id, paidOut: false },
    });
    const total = unpaid.reduce((s, c) => s + c.amountCents, 0);
    if (total <= 0) throw new ApiError(400, 'No unpaid partner commissions available.');

    await tx.referralCommission.updateMany({
      where: { id: { in: unpaid.map((c) => c.id) } },
      data: { paidOut: true },
    });
    await creditWallet(tx, user.id, total);
    const ref = genReference('PRT');
    await tx.transaction.create({
      data: {
        userId: user.id,
        reference: ref,
        type: 'PARTNER_PAYOUT',
        status: 'COMPLETED',
        method: 'INTERNAL',
        amountCents: total,
        fromType: 'EXTERNAL',
        toType: 'WALLET',
        toId: user.id,
        processedAt: new Date(),
      },
    });
    await notify(
      user.id,
      'Partner payout credited',
      `$${(total / 100).toFixed(2)} in referral commissions was credited to your Funding Wallet.`,
      '/pa/payments/funding-wallet',
      tx
    );
    return total;
  });

  return ok({ creditedCents: result });
});
