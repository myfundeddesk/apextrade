import { headers } from 'next/headers';
import { db } from '@/lib/db';
import { handle, ok } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import { getAdminAllowEmails, getCfAccessConfig } from '@/lib/auth/cf-access';
import { ensureFeedStarted, getAllQuotes } from '@/lib/market/feed';
import { computeMetrics } from '@/lib/trading/engine';

export const dynamic = 'force-dynamic';

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export const GET = handle(async () => {
  await ensureFeedStarted();
  const admin = await requireAdmin();

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setUTCHours(0, 0, 0, 0);
  sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);

  const [
    users,
    pendingKyc,
    allKyc,
    pendingTx,
    recentTx,
    accounts,
    openPositionsRaw,
    closedPositionsRaw,
    pendingOrdersRaw,
    instruments,
    paymentMethods,
    tickets,
    commissions,
    apiKeysRaw,
    activeSessionsRaw,
    auditLogs,
    settings,
    weekSignups,
    weekCompletedTx,
    weekClosedPositions,
    topSymbolsRaw,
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
            leverage: true,
            balanceCents: true,
            status: true,
            user: { select: { id: true, email: true, firstName: true, lastName: true } },
          },
        },
      },
      orderBy: { openedAt: 'desc' },
    }),
    db.position.findMany({
      where: { status: 'CLOSED' },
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
      orderBy: [{ closedAt: 'desc' }, { openedAt: 'desc' }],
      take: 150,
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
        referredUser: { select: { id: true, email: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    db.apiKey.findMany({
      include: {
        user: { select: { id: true, email: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    db.session.findMany({
      where: { revokedAt: null },
      include: {
        user: { select: { id: true, email: true, firstName: true, lastName: true, role: true } },
      },
      orderBy: { lastSeenAt: 'desc' },
      take: 100,
    }),
    db.auditLog.findMany({
      include: { user: { select: { email: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 150,
    }),
    db.setting.findMany(),
    db.user.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      select: { createdAt: true },
    }),
    db.transaction.findMany({
      where: {
        status: 'COMPLETED',
        type: { in: ['DEPOSIT', 'WITHDRAWAL'] },
        createdAt: { gte: sevenDaysAgo },
      },
      select: { type: true, amountCents: true, createdAt: true },
    }),
    db.position.findMany({
      where: {
        status: 'CLOSED',
        closedAt: { gte: sevenDaysAgo },
      },
      select: { profitCents: true, closedAt: true },
    }),
    db.position.groupBy({
      by: ['symbol'],
      _sum: { volume: true, profitCents: true },
      _count: { _all: true },
      orderBy: { _sum: { volume: 'desc' } },
      take: 12,
    }),
  ]);

  const quotes = getAllQuotes('STANDARD');
  const quoteMap = new Map(quotes.map((q) => [q.symbol, q]));
  const digitsMap = new Map(instruments.map((i) => [i.symbol, i.digits]));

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

  const closedPositions = closedPositionsRaw.map((p) => ({
    id: p.id,
    ticket: p.ticket,
    accountId: p.account.id,
    accountNumber: p.account.number,
    accountMode: p.account.mode,
    accountType: p.account.type,
    userId: p.account.user.id,
    userEmail: p.account.user.email,
    userName: `${p.account.user.firstName} ${p.account.user.lastName}`,
    symbol: p.symbol,
    side: p.side,
    volume: p.volume,
    openPrice: p.openPrice,
    closePrice: p.closePrice,
    stopLoss: p.stopLoss,
    takeProfit: p.takeProfit,
    status: p.status,
    closeReason: p.closeReason,
    profitCents: p.profitCents,
    commissionCents: p.commissionCents,
    swapCents: p.swapCents,
    marginCents: p.marginCents,
    digits: digitsMap.get(p.symbol) ?? 5,
    openedAt: p.openedAt.toISOString(),
    closedAt: p.closedAt ? p.closedAt.toISOString() : null,
  }));

  // Risk Monitor: active accounts with open positions, sorted by lowest marginLevel first.
  const openByAccount = new Map<string, typeof openPositionsRaw>();
  for (const p of openPositionsRaw) {
    if (p.account.status !== 'ACTIVE') continue;
    const list = openByAccount.get(p.accountId) ?? [];
    list.push(p);
    openByAccount.set(p.accountId, list);
  }
  const riskAccounts = Array.from(openByAccount.values())
    .map((positions) => {
      const acc = positions[0].account;
      const m = computeMetrics({ balanceCents: acc.balanceCents, type: acc.type }, positions);
      return {
        accountId: acc.id,
        accountNumber: acc.number,
        type: acc.type,
        mode: acc.mode,
        leverage: acc.leverage,
        status: acc.status,
        userId: acc.user.id,
        userEmail: acc.user.email,
        userName: `${acc.user.firstName} ${acc.user.lastName}`,
        openPositionsCount: positions.length,
        balanceCents: m.balanceCents,
        equityCents: m.equityCents,
        floatingCents: m.floatingCents,
        usedMarginCents: m.usedMarginCents,
        freeMarginCents: m.freeMarginCents,
        marginLevel: m.marginLevel,
      };
    })
    .sort((a, b) => {
      const ma = a.marginLevel ?? Number.POSITIVE_INFINITY;
      const mb = b.marginLevel ?? Number.POSITIVE_INFINITY;
      return ma - mb;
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

  const apiKeys = apiKeysRaw.map((k) => ({
    id: k.id,
    userId: k.userId,
    userEmail: k.user.email,
    userName: `${k.user.firstName} ${k.user.lastName}`,
    user: k.user,
    name: k.name,
    prefix: k.prefix,
    permissions: k.permissions,
    ipWhitelist: k.ipWhitelist,
    lastUsedAt: k.lastUsedAt ? k.lastUsedAt.toISOString() : null,
    createdAt: k.createdAt.toISOString(),
    revokedAt: k.revokedAt ? k.revokedAt.toISOString() : null,
  }));

  const activeSessions = activeSessionsRaw.map((s) => ({
    id: s.id,
    userId: s.userId,
    userEmail: s.user.email,
    userName: `${s.user.firstName} ${s.user.lastName}`,
    userRole: s.user.role,
    user: s.user,
    ip: s.ip,
    userAgent: s.userAgent,
    createdAt: s.createdAt.toISOString(),
    lastSeenAt: s.lastSeenAt.toISOString(),
  }));

  // 7-day analytics buckets
  const dailyMap = new Map<
    string,
    {
      date: string;
      signups: number;
      depositsCents: number;
      withdrawalsCents: number;
      realizedPnlCents: number;
      tradesCount: number;
    }
  >();
  for (let i = 0; i < 7; i++) {
    const d = new Date(sevenDaysAgo.getTime() + i * 86_400_000);
    const key = isoDay(d);
    dailyMap.set(key, {
      date: key,
      signups: 0,
      depositsCents: 0,
      withdrawalsCents: 0,
      realizedPnlCents: 0,
      tradesCount: 0,
    });
  }
  for (const u of weekSignups) {
    const bucket = dailyMap.get(isoDay(u.createdAt));
    if (bucket) bucket.signups++;
  }
  for (const t of weekCompletedTx) {
    const bucket = dailyMap.get(isoDay(t.createdAt));
    if (!bucket) continue;
    if (t.type === 'DEPOSIT') bucket.depositsCents += t.amountCents;
    else if (t.type === 'WITHDRAWAL') bucket.withdrawalsCents += t.amountCents;
  }
  for (const p of weekClosedPositions) {
    if (!p.closedAt) continue;
    const bucket = dailyMap.get(isoDay(p.closedAt));
    if (!bucket) continue;
    bucket.realizedPnlCents += p.profitCents;
    bucket.tradesCount++;
  }

  const analytics = {
    daily: Array.from(dailyMap.values()),
    topSymbols: topSymbolsRaw.map((row) => ({
      symbol: row.symbol,
      volume: Number((row._sum.volume ?? 0).toFixed(2)),
      tradesCount: row._count._all,
      realizedPnlCents: row._sum.profitCents ?? 0,
    })),
  };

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
    closedPositions,
    pendingOrders,
    riskAccounts,
    instruments: instruments.map((inst) => {
      const q = quoteMap.get(inst.symbol);
      return {
        ...inst,
        bid: q?.bid ?? null,
        ask: q?.ask ?? null,
        marketOpen: q?.marketOpen ?? false,
      };
    }),
    paymentMethods: paymentMethods.map((m) => ({
      ...m,
      instructions: m.instructions,
      receiveDetails: (() => {
        try {
          return JSON.parse(m.receiveDetails);
        } catch {
          return {};
        }
      })(),
    })),
    tickets,
    commissions,
    apiKeys,
    activeSessions,
    auditLogs,
    analytics,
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
