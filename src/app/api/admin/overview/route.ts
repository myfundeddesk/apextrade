import { headers } from 'next/headers';
import { db } from '@/lib/db';
import { handle, ok } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import { getAdminAllowEmails, getCfAccessConfig } from '@/lib/auth/cf-access';
import { ensureFeedStarted, getAllQuotes } from '@/lib/market/feed';
import { computeMetrics } from '@/lib/trading/engine';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  await ensureFeedStarted();
  const admin = await requireAdmin();

  const [
    users,
    pendingKyc,
    allKyc,
    pendingTx,
    recentTx,
    accounts,
    openPositionsRaw,
    pendingOrdersRaw,
    instruments,
    paymentMethods,
    tickets,
    commissions,
    auditLogs,
    settings,
  ] = await Promise.all([
    db.user.findMany({
      include: {
        wallet: true,
        accounts: {
          select: {
            id: true,
            number: true,
            type: true,
            mode: true,
            leverage: true,
            balanceCents: true,
            status: true,
            nickname: true,
          },
        },
        _count: {
          select: { sessions: { where: { revokedAt: null } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
    db.kycDocument.findMany({
      where: { status: 'PENDING' },
      include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    db.kycDocument.findMany({
      include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    db.transaction.findMany({
      where: { status: 'PENDING' },
      include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    db.transaction.findMany({
      include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
    db.tradingAccount.findMany({
      include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
    db.position.findMany({
      where: { status: 'OPEN' },
      include: {
        account: {
          select: {
            id: true,
            number: true,
            type: true,
            mode: true,
            user: { select: { id: true, email: true, firstName: true, lastName: true } },
          },
        },
      },
      orderBy: { openedAt: 'desc' },
    }),
    db.pendingOrder.findMany({
      where: { status: 'PENDING' },
      include: {
        account: {
          select: {
            id: true,
            number: true,
            type: true,
            mode: true,
            user: { select: { id: true, email: true, firstName: true, lastName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    }),
    db.instrument.findMany({ orderBy: { sortOrder: 'asc' } }),
    db.paymentMethod.findMany({ orderBy: { sortOrder: 'asc' } }),
    db.supportTicket.findMany({
      include: {
        user: { select: { id: true, email: true, firstName: true, lastName: true } },
        messages: {
          include: { author: { select: { firstName: true, lastName: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    }),
    db.referralCommission.findMany({
      include: {
        partner: { select: { id: true, email: true, firstName: true, lastName: true, referralCode: true } },
        referredUser: { select: { email: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    db.auditLog.findMany({
      include: { user: { select: { email: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 150,
    }),
    db.setting.findMany(),
  ]);

  const quotes = getAllQuotes('STANDARD');
  const quoteMap = new Map(quotes.map((q) => [q.symbol, q]));

  const openPositions = openPositionsRaw.map((p) => {
    const metrics = computeMetrics({ balanceCents: 0, type: p.account.type }, [p]);
    return {
      ...metrics.positions[0],
      accountId: p.account.id,
      accountNumber: p.account.number,
      accountMode: p.account.mode,
      userId: p.account.user.id,
      userEmail: p.account.user.email,
      userName: `${p.account.user.firstName} ${p.account.user.lastName}`,
    };
  });

  const pendingOrders = pendingOrdersRaw.map((o) => ({
    id: o.id,
    ticket: o.ticket,
    accountId: o.account.id,
    accountNumber: o.account.number,
    accountMode: o.account.mode,
    userId: o.account.user.id,
    userEmail: o.account.user.email,
    userName: `${o.account.user.firstName} ${o.account.user.lastName}`,
    symbol: o.symbol,
    side: o.side,
    orderType: o.orderType,
    price: o.price,
    volume: o.volume,
    stopLoss: o.stopLoss,
    takeProfit: o.takeProfit,
    status: o.status,
    createdAt: o.createdAt.toISOString(),
  }));

  const totalWalletCustodyCents = users.reduce((s, u) => s + (u.wallet?.balanceCents ?? 0), 0);
  const totalRealAccountBalanceCents = accounts
    .filter((a) => a.mode === 'REAL' && a.status === 'ACTIVE')
    .reduce((s, a) => s + a.balanceCents, 0);
  const totalFloatingPnlCents = openPositions.reduce((s, p) => s + p.profitCents, 0);
  const completedDepositsCents = recentTx
    .filter((t) => t.type === 'DEPOSIT' && t.status === 'COMPLETED')
    .reduce((s, t) => s + t.amountCents, 0);
  const completedWithdrawalsCents = recentTx
    .filter((t) => t.type === 'WITHDRAWAL' && t.status === 'COMPLETED')
    .reduce((s, t) => s + t.amountCents, 0);

  return ok({
    admin: {
      id: admin.id,
      email: admin.email,
      firstName: admin.firstName,
      lastName: admin.lastName,
      role: admin.role,
    },
    stats: {
      totalUsers: users.length,
      verifiedUsers: users.filter((u) => u.kycStatus === 'APPROVED').length,
      pendingKycCount: pendingKyc.length,
      pendingDepositsCount: pendingTx.filter((t) => t.type === 'DEPOSIT').length,
      pendingWithdrawalsCount: pendingTx.filter((t) => t.type === 'WITHDRAWAL').length,
      openPositionsCount: openPositions.length,
      pendingOrdersCount: pendingOrders.length,
      totalFloatingPnlCents,
      openTicketsCount: tickets.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length,
      totalWalletCustodyCents,
      totalRealAccountBalanceCents,
      completedDepositsCents,
      completedWithdrawalsCents,
      liveQuotesCount: quotes.length,
    },
    users: users.map((u) => ({
      id: u.id,
      email: u.email,
      firstName: u.firstName,
      lastName: u.lastName,
      phone: u.phone,
      country: u.country,
      role: u.role,
      status: u.status,
      kycStatus: u.kycStatus,
      kycNote: u.kycNote,
      emailVerified: Boolean(u.emailVerifiedAt),
      activeSessionsCount: u._count.sessions,
      totpEnabled: u.totpEnabled,
      referralCode: u.referralCode,
      walletBalanceCents: u.wallet?.balanceCents ?? 0,
      accounts: u.accounts,
      accountsCount: u.accounts.length,
      createdAt: u.createdAt.toISOString(),
    })),
    pendingKyc,
    allKyc,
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
    accounts,
    openPositions,
    pendingOrders,
    instruments: instruments.map((inst) => {
      const q = quoteMap.get(inst.symbol);
      return {
        ...inst,
        bid: q?.bid ?? null,
        ask: q?.ask ?? null,
        marketOpen: q?.marketOpen ?? false,
      };
    }),
    paymentMethods,
    tickets,
    commissions,
    auditLogs,
    settings: Object.fromEntries(
      settings.map((s) => {
        try {
          return [s.key, JSON.parse(s.value)];
        } catch {
          return [s.key, s.value];
        }
      })
    ),
    security: await (async () => {
      const h = await headers();
      const cfCfg = getCfAccessConfig();
      return {
        cfAccessConfigured: cfCfg.configured,
        cfAccessTeamDomain: cfCfg.issuer,
        cfAccessAudConfigured: Boolean(cfCfg.aud),
        cfAccessDetectedEmail: h.get('cf-access-authenticated-user-email') || null,
        adminAllowEmails: getAdminAllowEmails(),
        emailDeliveryConfigured: Boolean(
          process.env.RESEND_API_KEY?.trim() ||
            (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
        ),
      };
    })(),
  });
});
