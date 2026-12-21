'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Server,
  XCircle,
} from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { Badge, Button, Card, IconBadge } from '@/components/ui/AppleUI';

interface ServiceStatus {
  id: string;
  name: string;
  host: string;
  status: 'operational' | 'degraded' | 'outage';
  latencyMs: number | null;
  detail: string;
}

interface StatusPayload {
  overall: 'operational' | 'degraded';
  checkedAt: string;
  uptimeSeconds: number;
  totalInstruments: number;
  liveQuotes: number;
  openMarkets: number;
  services: ServiceStatus[];
}

function formatUptime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '—';
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m ${Math.floor(sec % 60)}s`;
}

function StatusPill({ status }: { status: ServiceStatus['status'] }) {
  if (status === 'operational') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#4DA37E]/14 text-[#347D5F] dark:text-[#6AB896] border border-[#4DA37E]/25 whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-[#4DA37E]" />
        Operational
      </span>
    );
  }
  if (status === 'degraded') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#9E8453]/16 text-[#856D41] dark:text-[#D4BA87] border border-[#9E8453]/30 whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-[#C2A773]" />
        Degraded
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#C9626A]/14 text-[#A1454D] dark:text-[#DF8990] border border-[#C9626A]/28 whitespace-nowrap">
      <span className="h-1.5 w-1.5 rounded-full bg-[#C9626A]" />
      Outage
    </span>
  );
}

export default function StatusPage() {
  const [data, setData] = useState<StatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(30);

  const loadStatus = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch('/api/status', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as StatusPayload;
      setData(json);
      setError(null);
      setSecondsLeft(30);
    } catch {
      setError('Unable to reach status endpoint right now. Retrying automatically.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    const poll = setInterval(() => {
      void loadStatus();
    }, 30000);
    const tick = setInterval(() => {
      setSecondsLeft((s) => (s > 1 ? s - 1 : 30));
    }, 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [loadStatus]);

  const allOperational = data?.overall === 'operational';
  const hasOutage = data?.services.some((s) => s.status === 'outage');

  return (
    <div className="min-h-screen bg-[#F2F1EE] dark:bg-[#0C0C0E] text-stone-900 dark:text-[#F1F0EC] overflow-x-clip hero-mesh">
      <PublicHeader />

      {/* Hero */}
      <section className="border-b border-stone-300/65 dark:border-white/[0.065]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral">Live Telemetry</Badge>
                <span className="text-[11px] font-mono text-stone-500 dark:text-[#8E8C84]">
                  Auto-refresh in {secondsLeft}s
                </span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
                System{' '}
                <span className="text-[#947A49] dark:text-[#C8AD79]">Status.</span>
              </h1>
              <p className="text-sm sm:text-base text-stone-600 dark:text-[#A4A198] max-w-xl">
                Real-time operational health across all Goltree web apps, execution feeds, PostgreSQL database, and transactional email infrastructure.
              </p>
            </div>
            <Button
              variant="secondary"
              size="md"
              onClick={() => void loadStatus(true)}
              disabled={refreshing}
              className="rounded-full px-5 self-start sm:self-auto"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Checking…' : 'Refresh now'}</span>
            </Button>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-12 space-y-8">
        {/* Overall Health Banner */}
        <Card
          className={`p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            loading
              ? ''
              : error || hasOutage
              ? 'border-[#C9626A]/50'
              : allOperational
              ? 'border-[#4DA37E]/45'
              : 'border-[#C2A773]/50'
          }`}
        >
          <div className="flex items-start sm:items-center gap-4">
            <IconBadge
              tone={loading ? 'amber' : error || hasOutage ? 'rose' : allOperational ? 'emerald' : 'amber'}
              size="lg"
            >
              {loading ? (
                <Activity className="w-6 h-6 animate-pulse" />
              ) : error || hasOutage ? (
                <XCircle className="w-6 h-6" />
              ) : allOperational ? (
                <CheckCircle2 className="w-6 h-6" />
              ) : (
                <AlertTriangle className="w-6 h-6" />
              )}
            </IconBadge>
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-bold tracking-tight">
                {loading
                  ? 'Checking Goltree services…'
                  : error
                  ? 'Live check temporarily unavailable'
                  : allOperational
                  ? 'All systems operational'
                  : hasOutage
                  ? 'Service interruption detected'
                  : 'Partial degradation detected'}
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-[#98968F]">
                {error
                  ? error
                  : data
                  ? `Last checked ${new Date(data.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} local time`
                  : 'Querying /api/status live telemetry'}
              </p>
            </div>
          </div>
          {data && (
            <Badge tone={allOperational ? 'green' : hasOutage ? 'red' : 'amber'}>
              {data.services.filter((s) => s.status === 'operational').length}/{data.services.length} Operational
            </Badge>
          )}
        </Card>

        {/* Summary Metric Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card className="p-4 sm:p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#8E8C84] inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#947A49] dark:text-[#C2A773]" />
              Process Uptime
            </div>
            <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums mt-1.5">
              {data ? formatUptime(data.uptimeSeconds) : '—'}
            </div>
          </Card>
          <Card className="p-4 sm:p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#8E8C84]">
              Live Quotes
            </div>
            <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums mt-1.5 text-[#347D5F] dark:text-[#6AB896]">
              {data ? `${data.liveQuotes} / ${data.totalInstruments}` : '—'}
            </div>
          </Card>
          <Card className="p-4 sm:p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#8E8C84]">
              Open Markets
            </div>
            <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums mt-1.5">
              {data ? data.openMarkets : '—'}
            </div>
          </Card>
          <Card className="p-4 sm:p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#8E8C84]">
              Services Monitored
            </div>
            <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums mt-1.5">
              {data ? data.services.length : 6}
            </div>
          </Card>
        </div>

        {/* Services List */}
        <Card className="overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-stone-200/80 dark:border-white/[0.065] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Server className="w-4 h-4 text-[#947A49] dark:text-[#C2A773]" />
              <h2 className="text-sm sm:text-base font-bold">Core Infrastructure &amp; Subdomains</h2>
            </div>
            <span className="text-[11px] text-stone-500 dark:text-[#8E8C84]">Polls every 30s</span>
          </div>

          <div className="divide-y divide-stone-200/75 dark:divide-white/[0.06]">
            {loading && !data ? (
              <div className="p-8 text-center text-sm text-stone-500 dark:text-[#98968F]">
                Loading service health…
              </div>
            ) : (
              (data?.services ?? []).map((svc) => (
                <div
                  key={svc.id}
                  className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-stone-200/35 dark:hover:bg-white/[0.025] transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-stone-900 dark:text-[#F1F0EC]">
                        {svc.name}
                      </span>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-stone-200/75 dark:bg-white/[0.06] text-stone-600 dark:text-[#A4A198]">
                        {svc.host}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 dark:text-[#98968F]">{svc.detail}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {svc.latencyMs !== null && (
                      <span className="text-xs font-mono tabular-nums text-stone-500 dark:text-[#98968F]">
                        {svc.latencyMs} ms
                      </span>
                    )}
                    <StatusPill status={svc.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500 dark:text-[#8E8C84]">
          <span>Notice an unexpected execution delay or login issue?</span>
          <Link href="/contact" className="font-semibold text-[#856D41] dark:text-[#D4BA87] hover:underline">
            Report an incident to Goltree Support →
          </Link>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
