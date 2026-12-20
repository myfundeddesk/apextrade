import { db } from '@/lib/db';
import { handle, ok } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { ensureFeedStarted, getAllQuotes, getQuote } from '@/lib/market/feed';
import { computeMetrics, floatingProfitCents } from '@/lib/trading/engine';
import type { AccountType } from '@/lib/types';

export const dynamic = 'force-dynamic';

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export const GET = handle(async (req: Request) => {
  await ensureFeedStarted();
  const user = await requireUser();
  const url = new URL(req.url);
  const filterAccountId = url.searchParams.get('accountId') || null;
  const exportCsvAccountId = url.searchParams.get('exportCsv') || null;

  const [accounts, instruments, transactions] = await Promise.all([
    db.tradingAccount.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
    }),
    db.instrument.findMany({ where: { enabled: true } }),
    db.transaction.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
  ]);

  const instMap = new Map(instruments.map((i) => [i.symbol, i]));
  const accountIds = filterAccountId
    ? accounts.filter((a) => a.id === filterAccountId).map((a) => a.id)
    : accounts.map((a) => a.id);

  // CSV export shortcut for a specific account
  if (exportCsvAccountId) {
    const owned = accounts.find((a) => a.id === exportCsvAccountId);
    if (!owned) {
      return new Response('Account not found', { status: 404 });
    }
    const rows = await db.position.findMany({
      where: { accountId: owned.id },
      orderBy: { openedAt: 'desc' },
      take: 1000,
    });
    const header = [
      'Ticket',
      'Symbol',
      'Side',
      'Lots',
      'OpenPrice',
      'ClosePrice',
      'StopLoss',
      'TakeProfit',
      'Status',
      'CloseReason',
      'CommissionUSD',
      'SwapUSD',
      'ProfitUSD',
      'OpenedAt',
      'ClosedAt',
    ].join(',');
    const lines = rows.map((p) =>
      [
        p.ticket,
        p.symbol,
        p.side,
        p.volume,
        p.openPrice,
        p.closePrice ?? '',
        p.stopLoss ?? '',
        p.takeProfit ?? '',
        p.status,
        p.closeReason ?? '',
        (p.commissionCents / 100).toFixed(2),
        (p.swapCents / 100).toFixed(2),
        (p.profitCents / 100).toFixed(2),
        p.openedAt.toISOString(),
        p.closedAt ? p.closedAt.toISOString() : '',
      ].join(',')
    );
    return new Response([header, ...lines].join('\n'), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="goltree-account-${owned.number}-trades.csv"`,
      },
    });
  }

  const allPositions = accountIds.length
    ? await db.position.findMany({
        where: { accountId: { in: accountIds } },
        orderBy: { openedAt: 'desc' },
        take: 1000,
      })
    : [];

  const openPositions = allPositions.filter((p) => p.status === 'OPEN');
  const closedPositions = allPositions.filter((p) => p.status === 'CLOSED');

  // Compute live floating P&L per open position & account summaries
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const openByAccount = new Map<string, typeof openPositions>();
  let totalFloatingPnlCents = 0;
  let totalOpenVolumeLots = 0;

  const assetExposureMap = new Map<
    string,
    { category: string; openLots: number; closedLots: number; realizedPnlCents: number; floatingPnlCents: number; trades: number }
  >();

  const ensureCat = (cat: string) => {
    let entry = assetExposureMap.get(cat);
    if (!entry) {
      entry = { category: cat, openLots: 0, closedLots: 0, realizedPnlCents: 0, floatingPnlCents: 0, trades: 0 };
      assetExposureMap.set(cat, entry);
    }
    return entry;
  };

  const liveOpenPositions = openPositions.map((p) => {
    const acc = accountMap.get(p.accountId);
    const inst = instMap.get(p.symbol);
    const quote = getQuote(p.symbol, (acc?.type as AccountType) || 'STANDARD');
    const currentPrice = quote ? (p.side === 'BUY' ? quote.bid : quote.ask) : p.openPrice;
    let floatingCents = 0;
    if (inst && quote) {
      try {
        floatingCents = floatingProfitCents(p, inst, quote, acc?.type || 'STANDARD');
      } catch {
        floatingCents = 0;
      }
    }
    const netFloating = floatingCents - p.commissionCents + p.swapCents;
    totalFloatingPnlCents += netFloating;
    totalOpenVolumeLots += p.volume;

    const list = openByAccount.get(p.accountId) || [];
    list.push(p);
    openByAccount.set(p.accountId, list);

    const cat = inst?.category || 'FOREX';
    const bucket = ensureCat(cat);
    bucket.openLots += p.volume;
    bucket.floatingPnlCents += netFloating;
    bucket.trades += 1;

    return {
      id: p.id,
      ticket: p.ticket,
      accountId: p.accountId,
      accountNumber: acc?.number ?? 0,
      accountMode: acc?.mode ?? 'REAL',
      symbol: p.symbol,
      category: cat,
      digits: inst?.digits ?? 5,
      side: p.side,
      volume: p.volume,
      openPrice: p.openPrice,
      currentPrice,
      stopLoss: p.stopLoss,
      takeProfit: p.takeProfit,
      profitCents: netFloating,
      marginCents: p.marginCents,
      openedAt: p.openedAt.toISOString(),
    };
  });

  // Performance metrics + Daily P&L Calendar Map
  let grossProfitCents = 0;
  let grossLossCents = 0;
  let wins = 0;
  let losses = 0;
  let bestTradeCents = 0;
  let worstTradeCents = 0;
  let totalClosedLots = 0;
  let totalHoldMs = 0;
  let holdCount = 0;

  const dailyMap = new Map<
    string,
    { date: string; pnlCents: number; trades: number; wins: number; losses: number; volume: number }
  >();
  const perAccountDaily = new Map<string, Map<string, { date: string; pnlCents: number; trades: number; wins: number; volume: number }>>();

  const closedChrono = [...closedPositions].sort(
    (a, b) => (a.closedAt?.getTime() ?? a.openedAt.getTime()) - (b.closedAt?.getTime() ?? b.openedAt.getTime())
  );

  for (const p of closedChrono) {
    const net = p.profitCents - p.commissionCents + p.swapCents;
    totalClosedLots += p.volume;
    if (net > 0) {
      wins += 1;
      grossProfitCents += net;
      if (net > bestTradeCents) bestTradeCents = net;
    } else if (net < 0) {
      losses += 1;
      grossLossCents += Math.abs(net);
      if (net < worstTradeCents) worstTradeCents = net;
    }
    if (p.closedAt) {
      totalHoldMs += Math.max(0, p.closedAt.getTime() - p.openedAt.getTime());
      holdCount += 1;
    }

    const dk = dateKey(p.closedAt ?? p.openedAt);
    const dEntry = dailyMap.get(dk) || { date: dk, pnlCents: 0, trades: 0, wins: 0, losses: 0, volume: 0 };
    dEntry.pnlCents += net;
    dEntry.trades += 1;
    if (net > 0) dEntry.wins += 1;
    else if (net < 0) dEntry.losses += 1;
    dEntry.volume = Number((dEntry.volume + p.volume).toFixed(2));
    dailyMap.set(dk, dEntry);

    let accDaily = perAccountDaily.get(p.accountId);
    if (!accDaily) {
      accDaily = new Map();
      perAccountDaily.set(p.accountId, accDaily);
    }
    const ad = accDaily.get(dk) || { date: dk, pnlCents: 0, trades: 0, wins: 0, volume: 0 };
    ad.pnlCents += net;
    ad.trades += 1;
    if (net > 0) ad.wins += 1;
    ad.volume = Number((ad.volume + p.volume).toFixed(2));
    accDaily.set(dk, ad);

    const inst = instMap.get(p.symbol);
    const bucket = ensureCat(inst?.category || 'FOREX');
    bucket.closedLots = Number((bucket.closedLots + p.volume).toFixed(2));
    bucket.realizedPnlCents += net;
    bucket.trades += 1;
  }

  const totalTrades = closedPositions.length;
  const winRate = totalTrades > 0 ? Number(((wins / totalTrades) * 100).toFixed(1)) : 0;
  const profitFactor =
    grossLossCents > 0 ? Number((grossProfitCents / grossLossCents).toFixed(2)) : grossProfitCents > 0 ? 9.99 : 0;
  const avgWinCents = wins > 0 ? Math.round(grossProfitCents / wins) : 0;
  const avgLossCents = losses > 0 ? Math.round(grossLossCents / losses) : 0;
  const totalRealizedCents = grossProfitCents - grossLossCents;
  const expectancyCents = totalTrades > 0 ? Math.round(totalRealizedCents / totalTrades) : 0;
  const avgHoldMinutes = holdCount > 0 ? Math.round(totalHoldMs / holdCount / 60000) : 0;

  // Build equity curve (last 30 days) anchored to current total balance/equity
  const filteredAccounts = filterAccountId ? accounts.filter((a) => a.id === filterAccountId) : accounts;
  const totalBalanceCents = filteredAccounts.reduce((s, a) => s + a.balanceCents, 0);
  const totalEquityCents = totalBalanceCents + totalFloatingPnlCents;

  // Work backwards from today over 30 days using daily realized P&L so curve always terminates at exact live equity
  const equityCurve: { date: string; balanceCents: number; equityCents: number; dailyPnlCents: number; trades: number }[] = [];
  const today = new Date();
  let runningBal = totalBalanceCents;
  const revDays: typeof equityCurve = [];
  for (let i = 0; i < 30; i++) {
    const dt = new Date(today.getTime() - i * 86400_000);
    const dk = dateKey(dt);
    const dInfo = dailyMap.get(dk);
    const pnl = dInfo?.pnlCents ?? 0;
    revDays.push({
      date: dk,
      balanceCents: runningBal,
      equityCents: i === 0 ? totalEquityCents : runningBal,
      dailyPnlCents: pnl,
      trades: dInfo?.trades ?? 0,
    });
    runningBal = Math.max(0, runningBal - pnl);
  }
  revDays.reverse();
  equityCurve.push(...revDays);

  // Max drawdown across curve
  let peak = 0;
  let maxDdPct = 0;
  for (const pt of equityCurve) {
    if (pt.equityCents > peak) peak = pt.equityCents;
    if (peak > 0) {
      const dd = ((peak - pt.equityCents) / peak) * 100;
      if (dd > maxDdPct) maxDdPct = dd;
    }
  }

  // Per-account live summary & activity timeline
  const accountStats = accounts.map((acc) => {
      const openPosForAccRaw = openPositions.filter((p) => p.accountId === acc.id);
      const summary = computeMetrics(acc, openPosForAccRaw);
      const accDailyList = Array.from(perAccountDaily.get(acc.id)?.values() ?? []).sort((a, b) =>
        b.date.localeCompare(a.date)
      );
      const todayKey = dateKey(today);
      const todayRealized = perAccountDaily.get(acc.id)?.get(todayKey)?.pnlCents ?? 0;
      const openPosForAcc = liveOpenPositions.filter((p) => p.accountId === acc.id);
      const accFloating = openPosForAcc.reduce((s, p) => s + p.profitCents, 0);
      const accClosed = closedPositions.filter((p) => p.accountId === acc.id);
      const accRealizedTotal = accClosed.reduce((s, p) => s + (p.profitCents - p.commissionCents + p.swapCents), 0);

      // Timeline items (trades + account transactions)
      const accTx = transactions.filter((t) => t.fromId === acc.id || t.toId === acc.id);
      const timeline = [
        ...accTx.map((t) => ({
          id: `tx-${t.id}`,
          kind: t.type,
          title: `${t.type} · ${t.method.replace(/_/g, ' ')}`,
          subtitle: `Ref ${t.reference} · ${t.status}`,
          amountCents: t.toId === acc.id ? t.amountCents : -t.amountCents,
          at: t.createdAt.toISOString(),
        })),
        ...allPositions
          .filter((p) => p.accountId === acc.id)
          .slice(0, 40)
          .map((p) => ({
            id: `pos-${p.id}`,
            kind: p.status === 'OPEN' ? 'TRADE_OPEN' : 'TRADE_CLOSE',
            title: `${p.side} ${p.volume} ${p.symbol} (#${p.ticket})`,
            subtitle:
              p.status === 'OPEN'
                ? `Opened @ ${p.openPrice}`
                : `Closed @ ${p.closePrice ?? p.openPrice} (${p.closeReason || 'MANUAL'})`,
            amountCents: p.status === 'OPEN' ? 0 : p.profitCents - p.commissionCents + p.swapCents,
            at: (p.closedAt ?? p.openedAt).toISOString(),
          })),
      ]
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 50);

      return {
        accountId: acc.id,
        number: acc.number,
        balanceCents: summary.balanceCents,
        equityCents: summary.equityCents,
        marginCents: summary.usedMarginCents,
        freeMarginCents: summary.freeMarginCents,
        marginLevel: summary.marginLevel,
        floatingPnlCents: accFloating,
        realizedPnlCents: accRealizedTotal,
        todayPnlCents: todayRealized + accFloating,
        openCount: openPosForAcc.length,
        closedCount: accClosed.length,
        dailyResults: accDailyList.slice(0, 30),
        timeline,
      };
    });

  // Market sentiment snapshot from live quotes
  const quotes = getAllQuotes('STANDARD');
  const marketSentiment = quotes.slice(0, 12).map((q) => {
    const hash = q.symbol.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const bias = Math.max(22, Math.min(82, Math.round(50 + q.changePct * 9 + ((hash % 17) - 8))));
    return {
      symbol: q.symbol,
      longPct: bias,
      shortPct: 100 - bias,
    };
  });

  return ok({
    kpis: {
      totalBalanceCents,
      totalEquityCents,
      totalFloatingPnlCents,
      totalRealizedCents,
      todayPnlCents: (dailyMap.get(dateKey(today))?.pnlCents ?? 0) + totalFloatingPnlCents,
      winRate,
      profitFactor,
      avgWinCents,
      avgLossCents,
      expectancyCents,
      bestTradeCents,
      worstTradeCents,
      totalTrades,
      wins,
      losses,
      totalClosedLots: Number(totalClosedLots.toFixed(2)),
      totalOpenVolumeLots: Number(totalOpenVolumeLots.toFixed(2)),
      avgHoldMinutes,
      maxDrawdownPct: Number(maxDdPct.toFixed(2)),
      openPositionsCount: liveOpenPositions.length,
    },
    equityCurve,
    dailyCalendar: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    assetExposure: Array.from(assetExposureMap.values()),
    liveOpenPositions,
    accountStats,
    marketSentiment,
  });
});
