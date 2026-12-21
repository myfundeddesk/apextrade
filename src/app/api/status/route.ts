import { db } from '@/lib/db';
import { handle, ok } from '@/lib/api';
import { ensureFeedStarted, getAllQuotes, getInstruments } from '@/lib/market/feed';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  const startedAt = Date.now();
  let dbOk = false;
  let dbLatencyMs = 0;
  let instrumentCount = 0;
  try {
    const t0 = Date.now();
    instrumentCount = await db.instrument.count({ where: { enabled: true } });
    dbLatencyMs = Date.now() - t0;
    dbOk = true;
  } catch {
    dbOk = false;
  }

  await ensureFeedStarted();
  const instruments = getInstruments();
  const quotes = getAllQuotes('STANDARD');
  const openQuotes = quotes.filter((q) => q.marketOpen).length;

  const services = [
    {
      id: 'landing',
      name: 'Goltree Website & CMS',
      host: 'goltree.com',
      status: dbOk ? 'operational' : 'degraded',
      latencyMs: dbLatencyMs,
      detail: 'Public site, CMS, pricing & mobile app distribution',
    },
    {
      id: 'dashboard',
      name: 'Client Portal & Payments',
      host: 'dash.goltree.com',
      status: dbOk ? 'operational' : 'degraded',
      latencyMs: dbLatencyMs,
      detail: 'Accounts, deposits, withdrawals, KYC, analytics & SSO',
    },
    {
      id: 'terminal',
      name: 'TradingView Web Terminal',
      host: 'tv.goltree.com',
      status: quotes.length > 0 ? 'operational' : 'degraded',
      latencyMs: Math.max(8, Date.now() - startedAt),
      detail: `${quotes.length}/${instruments.length || instrumentCount} live quotes (${openQuotes} markets currently open)`,
    },
    {
      id: 'admin',
      name: 'Brokerage Admin Console',
      host: 'admin.goltree.com',
      status: dbOk ? 'operational' : 'degraded',
      latencyMs: dbLatencyMs,
      detail: 'Dealing desk, risk controls, CMS, treasury & telemetry',
    },
    {
      id: 'database',
      name: 'PostgreSQL 16 Primary',
      host: 'Internal cluster',
      status: dbOk ? 'operational' : 'outage',
      latencyMs: dbLatencyMs,
      detail: dbOk ? `${instrumentCount} active instruments indexed` : 'Connection unavailable',
    },
    {
      id: 'email',
      name: 'Transactional Email Engine',
      host: 'Resend API',
      status: process.env.RESEND_API_KEY ? 'operational' : 'degraded',
      latencyMs: null,
      detail: process.env.RESEND_API_KEY
        ? 'Auth, OTP, deposit, trade & alert emails active'
        : 'API key not configured',
    },
  ];

  const allOperational = services.every((s) => s.status === 'operational');

  return ok({
    overall: allOperational ? 'operational' : 'degraded',
    checkedAt: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    totalInstruments: instruments.length || instrumentCount,
    liveQuotes: quotes.length,
    openMarkets: openQuotes,
    services,
  });
});
