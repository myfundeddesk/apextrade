import { db } from '@/lib/db';
import { handle, ok } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import { isCfAccessConfigured } from '@/lib/auth/cf-access';
import { ensureFeedStarted, getQuote } from '@/lib/market/feed';
import { floatingProfitCents } from '@/lib/trading/engine';
import type { AccountType } from '@/lib/types';

export const dynamic = 'force-dynamic';

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export const GET = handle(async () => {
  await ensureFeedStarted();
  await requireAdmin();

  const [
    users,
    accounts,
    positions,
    pendingCount,
    transactions,
    instruments,
    sessionsCount,
    activeSessionsCount,
    kycCount,
    ticketsCount,
    openTicketsCount,
    notificationsCount,
    auditCount,
    apiKeysCount,
    commissionsCount,
  ] = await Promise.all([
    db.user.findMany({
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        status: true,
        kycStatus: true,
        emailVerifiedAt: true,
        createdAt: true,
      },
    }),
    db.tradingAccount.findMany({
      select: {
        id: true,
        userId: true,
        number: true,
        type: true,
        mode: true,
        balanceCents: true,
        leverage: true,
        status: true,
      },
    }),
    db.position.findMany({
      orderBy: { openedAt: 'desc' },
      take: 2500,
    }),
    db.pendingOrder.count({ where: { status: 'PENDING' } }),
    db.transaction.findMany({
      orderBy: { createdAt: 'desc' },
      take: 1000,
    }),
    db.instrument.findMany({ orderBy: { sortOrder: 'asc' } }),
    db.session.count(),
    db.session.count({ where: { revokedAt: null } }),
    db.kycDocument.count(),
    db.supportTicket.count(),
    db.supportTicket.count({ where: { status: { in: ['OPEN', 'AWAITING_CLIENT'] } } }),
    db.notification.count(),
    db.auditLog.count(),
    db.apiKey.count({ where: { revokedAt: null } }),
    db.referralCommission.count(),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const instMap = new Map(instruments.map((i) => [i.symbol, i]));

  // 14-day Cashflow series (Deposits vs Withdrawals)
  const today = new Date();
  const cashflowMap = new Map<
    string,
    { date: string; depositsCents: number; withdrawalsCents: number; netCents: number; volumeLots: number; trades: number }
  >();
  for (let i = 13; i >= 0; i--) {
    const dk = dateKey(new Date(today.getTime() - i * 86400_000));
    cashflowMap.set(dk, { date: dk, depositsCents: 0, withdrawalsCents: 0, netCents: 0, volumeLots: 0, trades: 0 });
  }

  let totalDepositsCents = 0;
  let totalWithdrawalsCents = 0;
  let pendingDepositsCents = 0;
  let pendingWithdrawalsCents = 0;

  for (const tx of transactions) {
    const dk = dateKey(tx.createdAt);
    const bucket = cashflowMap.get(dk);
    if (tx.status === 'COMPLETED') {
      if (tx.type === 'DEPOSIT') {
        totalDepositsCents += tx.amountCents;
        if (bucket) {
          bucket.depositsCents += tx.amountCents;
          bucket.netCents += tx.amountCents;
        }
      } else if (tx.type === 'WITHDRAWAL') {
        totalWithdrawalsCents += tx.amountCents;
        if (bucket) {
          bucket.withdrawalsCents += tx.amountCents;
          bucket.netCents -= tx.amountCents;
        }
      }
    } else if (tx.status === 'PENDING') {
      if (tx.type === 'DEPOSIT') pendingDepositsCents += tx.amountCents;
      if (tx.type === 'WITHDRAWAL') pendingWithdrawalsCents += tx.amountCents;
    }
  }

  // Dealing-Desk Symbol Book + Asset Class Volume + Trader Leaderboard
  const symbolBookMap = new Map<
    string,
    {
      symbol: string;
      name: string;
      category: string;
      openBuyLots: number;
      openSellLots: number;
      netExposureLots: number;
      openPositions: number;
      closedTrades: number;
      totalVolumeLots: number;
      clientRealizedPnlCents: number;
      clientFloatingPnlCents: number;
      brokerBookPnlCents: number;
      commissionCents: number;
    }
  >();

  const assetClassMap = new Map<
    string,
    { category: string; volumeLots: number; openLots: number; trades: number; clientPnlCents: number; commissionCents: number }
  >();

  const traderStatsMap = new Map<
    string,
    {
      userId: string;
      email: string;
      name: string;
      kycStatus: string;
      totalBalanceCents: number;
      realizedPnlCents: number;
      floatingPnlCents: number;
      volumeLots: number;
      trades: number;
      wins: number;
      openCount: number;
    }
  >();

  for (const u of users) {
    const userAccs = accounts.filter((a) => a.userId === u.id && a.mode === 'REAL');
    traderStatsMap.set(u.id, {
      userId: u.id,
      email: u.email,
      name: `${u.firstName} ${u.lastName}`.trim() || u.email,
      kycStatus: u.kycStatus,
      totalBalanceCents: userAccs.reduce((s, a) => s + a.balanceCents, 0),
      realizedPnlCents: 0,
      floatingPnlCents: 0,
      volumeLots: 0,
      trades: 0,
      wins: 0,
      openCount: 0,
    });
  }

  let totalVolumeLots = 0;
  let totalClientRealizedCents = 0;
  let totalClientFloatingCents = 0;
  let totalCommissionsCents = 0;
  let openPositionsCount = 0;
  let closedPositionsCount = 0;

  for (const p of positions) {
    const acc = accMap.get(p.accountId);
    const inst = instMap.get(p.symbol);
    const category = inst?.category || 'FOREX';
    const dk = dateKey(p.openedAt);
    const cfDay = cashflowMap.get(dk);
    if (cfDay) {
      cfDay.volumeLots = Number((cfDay.volumeLots + p.volume).toFixed(2));
      cfDay.trades += 1;
    }

    let sb = symbolBookMap.get(p.symbol);
    if (!sb) {
      sb = {
        symbol: p.symbol,
        name: inst?.name || p.symbol,
        category,
        openBuyLots: 0,
        openSellLots: 0,
        netExposureLots: 0,
        openPositions: 0,
        closedTrades: 0,
        totalVolumeLots: 0,
        clientRealizedPnlCents: 0,
        clientFloatingPnlCents: 0,
        brokerBookPnlCents: 0,
        commissionCents: 0,
      };
      symbolBookMap.set(p.symbol, sb);
    }

    let ac = assetClassMap.get(category);
    if (!ac) {
      ac = { category, volumeLots: 0, openLots: 0, trades: 0, clientPnlCents: 0, commissionCents: 0 };
      assetClassMap.set(category, ac);
    }

    totalVolumeLots += p.volume;
    totalCommissionsCents += p.commissionCents;
    sb.totalVolumeLots = Number((sb.totalVolumeLots + p.volume).toFixed(2));
    sb.commissionCents += p.commissionCents;
    ac.volumeLots = Number((ac.volumeLots + p.volume).toFixed(2));
    ac.trades += 1;
    ac.commissionCents += p.commissionCents;

    const trader = acc ? traderStatsMap.get(acc.userId) : undefined;
    if (trader) {
      trader.volumeLots = Number((trader.volumeLots + p.volume).toFixed(2));
      trader.trades += 1;
    }

    if (p.status === 'OPEN') {
      openPositionsCount += 1;
      sb.openPositions += 1;
      ac.openLots = Number((ac.openLots + p.volume).toFixed(2));
      if (p.side === 'BUY') sb.openBuyLots = Number((sb.openBuyLots + p.volume).toFixed(2));
      else sb.openSellLots = Number((sb.openSellLots + p.volume).toFixed(2));
      sb.netExposureLots = Number((sb.openBuyLots - sb.openSellLots).toFixed(2));

      const q = getQuote(p.symbol, (acc?.type as AccountType) || 'STANDARD');
      let fl = 0;
      if (inst && q) {
        try {
          fl = floatingProfitCents(p, inst, q, acc?.type || 'STANDARD');
        } catch {
          fl = 0;
        }
      }
      sb.clientFloatingPnlCents += fl;
      totalClientFloatingCents += fl;
      if (trader) {
        trader.floatingPnlCents += fl;
        trader.openCount += 1;
      }
    } else {
      closedPositionsCount += 1;
      const net = p.profitCents - p.commissionCents + p.swapCents;
      sb.closedTrades += 1;
      sb.clientRealizedPnlCents += net;
      ac.clientPnlCents += net;
      totalClientRealizedCents += net;
      if (trader) {
        trader.realizedPnlCents += net;
        if (net > 0) trader.wins += 1;
      }
    }
    sb.brokerBookPnlCents = -(sb.clientRealizedPnlCents + sb.clientFloatingPnlCents) + sb.commissionCents;
  }

  // P&L Distribution Histogram across traders
  const pnlBuckets = [
    { label: '< -$1,000', count: 0, tone: 'down' },
    { label: '-$1k to -$1', count: 0, tone: 'down' },
    { label: '$0 (Flat)', count: 0, tone: 'neutral' },
    { label: '+$1 to +$1k', count: 0, tone: 'up' },
    { label: '+$1k to +$5k', count: 0, tone: 'up' },
    { label: '> +$5,000', count: 0, tone: 'up' },
  ];
  const tradersList = Array.from(traderStatsMap.values());
  for (const t of tradersList) {
    const netUsd = (t.realizedPnlCents + t.floatingPnlCents) / 100;
    if (netUsd < -1000) pnlBuckets[0].count++;
    else if (netUsd < 0) pnlBuckets[1].count++;
    else if (netUsd === 0) pnlBuckets[2].count++;
    else if (netUsd <= 1000) pnlBuckets[3].count++;
    else if (netUsd <= 5000) pnlBuckets[4].count++;
    else pnlBuckets[5].count++;
  }

  const weekAgo = Date.now() - 7 * 86400_000;
  const realUserIds = new Set(accounts.filter((a) => a.mode === 'REAL').map((a) => a.userId));
  const openPosUserIds = new Set(
    positions
      .filter((p) => p.status === 'OPEN')
      .map((p) => accMap.get(p.accountId)?.userId)
      .filter(Boolean)
  );

  const cohorts = {
    totalUsers: users.length,
    newLast7d: users.filter((u) => u.createdAt.getTime() >= weekAgo).length,
    emailVerified: users.filter((u) => Boolean(u.emailVerifiedAt)).length,
    kycApproved: users.filter((u) => u.kycStatus === 'APPROVED').length,
    kycPending: users.filter((u) => u.kycStatus === 'PENDING').length,
    withRealAccounts: realUserIds.size,
    withOpenPositions: openPosUserIds.size,
    suspended: users.filter((u) => u.status === 'SUSPENDED').length,
  };

  const mem = process.memoryUsage();
  const systemHealth = {
    nodeVersion: process.version,
    uptimeSeconds: Math.round(process.uptime()),
    memoryRssMb: Math.round(mem.rss / 1024 / 1024),
    heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
    resendConfigured: Boolean(process.env.RESEND_API_KEY),
    emailFrom: process.env.EMAIL_FROM || 'Not configured',
    cfAccessConfigured: isCfAccessConfigured(),
    serviceRole: process.env.SERVICE_ROLE || 'web',
    tableCounts: {
      users: users.length,
      accounts: accounts.length,
      openPositions: openPositionsCount,
      closedPositions: closedPositionsCount,
      pendingOrders: pendingCount,
      transactions: transactions.length,
      instruments: instruments.length,
      sessions: sessionsCount,
      activeSessions: activeSessionsCount,
      kycDocuments: kycCount,
      supportTickets: ticketsCount,
      openTickets: openTicketsCount,
      notifications: notificationsCount,
      auditLogs: auditCount,
      activeApiKeys: apiKeysCount,
      referralCommissions: commissionsCount,
    },
  };

  return ok({
    summary: {
      totalDepositsCents,
      totalWithdrawalsCents,
      netFlowCents: totalDepositsCents - totalWithdrawalsCents,
      pendingDepositsCents,
      pendingWithdrawalsCents,
      totalVolumeLots: Number(totalVolumeLots.toFixed(2)),
      totalClientRealizedCents,
      totalClientFloatingCents,
      brokerNetPnlCents: -(totalClientRealizedCents + totalClientFloatingCents) + totalCommissionsCents,
      totalCommissionsCents,
      openPositionsCount,
      closedPositionsCount,
    },
    cashflow14d: Array.from(cashflowMap.values()),
    symbolBook: Array.from(symbolBookMap.values()).sort((a, b) => b.totalVolumeLots - a.totalVolumeLots),
    assetClassBreakdown: Array.from(assetClassMap.values()).sort((a, b) => b.volumeLots - a.volumeLots),
    pnlDistribution: pnlBuckets,
    cohorts,
    topProfitableTraders: [...tradersList]
      .sort((a, b) => b.realizedPnlCents + b.floatingPnlCents - (a.realizedPnlCents + a.floatingPnlCents))
      .slice(0, 10),
    topVolumeTraders: [...tradersList].sort((a, b) => b.volumeLots - a.volumeLots).slice(0, 10),
    systemHealth,
    recentActiveUsers: users
      .slice(0, 8)
      .map((u) => ({ id: u.id, email: u.email, name: `${u.firstName} ${u.lastName}`.trim(), status: u.status })),
  });
});
