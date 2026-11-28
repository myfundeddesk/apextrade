'use client';

import React from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Check,
  Code2,
  Cpu,
  LineChart,
  MonitorSmartphone,
  Zap,
} from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Badge, Button, Card, IconBadge } from '@/components/ui/AppleUI';

export default function PlatformsPage() {
  return (
    <div className="min-h-screen bg-[#F3F6FB] dark:bg-[#090D16] text-slate-900 dark:text-slate-50">
      <PublicHeader />

      <section className="hero-mesh border-b border-slate-200/70 dark:border-slate-800/80">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-12">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <IconBadge tone="cyan" size="lg">
                <Cpu className="w-6 h-6" />
              </IconBadge>
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <Badge tone="green">Browser Native</Badge>
                  <Badge tone="blue">MT4 &amp; MT5 Ready</Badge>
                  <Badge tone="violet">REST &amp; SSE API</Badge>
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Trading Platforms &amp; APIs
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 max-w-2xl">
                  Execute directly in your browser with TradingView Advanced Charts or connect via MetaTrader and programmatic REST/SSE APIs.
                </p>
              </div>
            </div>
            <Link href="/webtrading" className="shrink-0">
              <Button variant="primary" size="md">
                Launch Web Terminal
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-10 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Card className="overflow-hidden flex flex-col justify-between">
            <div>
              <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <IconBadge tone="emerald" size="lg">
                    <LineChart className="w-6 h-6" />
                  </IconBadge>
                  <Badge tone="green">Flagship</Badge>
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">ApexTrade Web Terminal</h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  Full TradingView Advanced Charting Library with 100+ indicators, drawing tools, real-time SSE quotes, one-click Market &amp; Pending orders, and live margin tracking.
                </p>
                <ul className="mt-4 pt-4 border-t border-slate-200/70 dark:border-slate-800 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-500" /> Zero downloads, instant launch</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-500" /> 1-Click Scalper &amp; SL/TP controls</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-500" /> Synced with Personal Area wallets</li>
                </ul>
              </div>
            </div>
            <div className="px-6 pb-6">
              <Link href="/webtrading" className="block">
                <Button variant="primary" className="w-full">
                  Launch Terminal
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </Card>

          <Card className="overflow-hidden flex flex-col justify-between">
            <div>
              <div className="h-1.5 w-full bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-500" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <IconBadge tone="blue" size="lg">
                    <MonitorSmartphone className="w-6 h-6" />
                  </IconBadge>
                  <Badge tone="blue">Desktop &amp; Mobile</Badge>
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">MetaTrader 5 &amp; MetaTrader 4</h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  Connect Expert Advisors, custom MQL4/MQL5 scripts, and multi-screen desktop setups using your account credentials from the Personal Area.
                </p>
                <ul className="mt-4 pt-4 border-t border-slate-200/70 dark:border-slate-800 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-500" /> Full EA &amp; algorithmic support</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-500" /> Dedicated low-latency trade servers</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-500" /> Windows, macOS, iOS &amp; Android</li>
                </ul>
              </div>
            </div>
            <div className="px-6 pb-6">
              <Link href="/pa/settings/terminals" className="block">
                <Button variant="blue" className="w-full">Terminal Settings</Button>
              </Link>
            </div>
          </Card>

          <Card className="overflow-hidden flex flex-col justify-between">
            <div>
              <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <IconBadge tone="amber" size="lg">
                    <Code2 className="w-6 h-6" />
                  </IconBadge>
                  <Badge tone="amber">Developers</Badge>
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">REST &amp; SSE Trading API</h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  Generate scoped SHA-256 API keys with optional IP whitelisting for programmatic account monitoring and automated order routing.
                </p>
                <ul className="mt-4 pt-4 border-t border-slate-200/70 dark:border-slate-800 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-amber-500" /> Scoped read/trade permissions</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-amber-500" /> Real-time Server-Sent Events feed</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-amber-500" /> Instant key rotation &amp; IP allowlist</li>
                </ul>
              </div>
            </div>
            <div className="px-6 pb-6">
              <Link href="/pa/settings/api" className="block">
                <Button variant="gold" className="w-full">Manage API Keys</Button>
              </Link>
            </div>
          </Card>
        </div>

        {/* Terminal Preview Showcase */}
        <Card className="overflow-hidden p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <IconBadge tone="violet" size="md">
                <Activity className="w-5 h-5" />
              </IconBadge>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Interactive Browser Workspace</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Engineered for zero-lag execution across desktop and tablet screens.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="green"><Zap className="w-3 h-3" /> 0.01s Avg Exec</Badge>
              <Link href="/webtrading">
                <Button size="sm" variant="primary">Open Live</Button>
              </Link>
            </div>
          </div>
          <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-black">
            <img
              src="/images/terminal-preview.png"
              alt="ApexTrade Web Terminal Workspace"
              className="w-full h-auto block object-cover"
            />
          </div>
        </Card>
      </main>
    </div>
  );
}
