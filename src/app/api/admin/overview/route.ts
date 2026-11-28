import { db } from '@/lib/db';
import { handle, ok } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  await requireAdmin();

  const [users, pendingKyc, pendingTx, recentTx, openPositionsCount, settings] = await Promise.all([
    db.user.findMany({
      include: {
        wallet: true,
        accounts: { select: { id: true, number: true, mode: true, balanceCents: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    db.kycDocument.findMany({
      where: { status: 'PENDING' },
      include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    db.transaction.findMany({
      where: { status: 'PENDING' },
      include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    db.transaction.findMany({
      include: { user: { select: { email: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    db.position.count({ where: { status: 'OPEN' } }),
    db.setting.findMany(),
  ]);

  return ok({
    stats: {
      totalUsers: users.length,
      pendingKycCount: pendingKyc.length,
      pendingDepositsCount: pendingTx.filter((t) => t.type === 'DEPOSIT').length,
      pendingWithdrawalsCount: pendingTx.filter((t) => t.type === 'WITHDRAWAL').length,
      openPositionsCount,
    },
    users: users.map((u) => ({
      id: u.id,
      email: u.email,
      firstName: u.firstName,
      lastName: u.lastName,
      role: u.role,
      status: u.status,
      kycStatus: u.kycStatus,
      walletBalanceCents: u.wallet?.balanceCents ?? 0,
      accountsCount: u.accounts.length,
      createdAt: u.createdAt.toISOString(),
    })),
    pendingKyc,
    pendingTx: pendingTx.map((t) => ({
      ...t,
      details: (() => {
        try {
          return JSON.parse(t.details);
        } catch {
          return {};
        }
      })(),
    })),
    recentTx,
    settings: Object.fromEntries(
      settings.map((s) => {
        try {
          return [s.key, JSON.parse(s.value)];
        } catch {
          return [s.key, s.value];
        }
      })
    ),
  });
});
