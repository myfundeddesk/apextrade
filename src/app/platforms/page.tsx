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
import { PublicFooter } from '@/components/layout/PublicFooter';
import { TerminalPreviewImage } from '@/components/TerminalPreviewImage';
import { Badge, Button, Card, IconBadge } from '@/components/ui/AppleUI';

export default function PlatformsPage() {
  return (
    <div className="min-h-screen bg-[#F2F1EE] dark:bg-[#0C0C0E] text-[#181715] dark:text-[#F1F0EC]">
      <PublicHeader />

      <section className="hero-mesh border-b border-stone-300/60 dark:border-white/[0.065]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-12">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <IconBadge tone="amber" size="lg">
                <Cpu className="w-6 h-6" />
              </IconBadge>
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <Badge tone="green">Browser Native</Badge>
                  <Badge tone="blue">MT4 &amp; MT5 Ready</Badge>
                  <Badge tone="amber">REST &amp; SSE API</Badge>
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#181715] dark:text-[#F1F0EC]">
                  Trading Platforms &amp; APIs
                </h1>
                <p className="text-sm text-stone-600 dark:text-[#98968F] mt-1.5 max-w-2xl">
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
              <div className="h-1 w-full bg-gradient-to-r from-[#3B8C6B] to-[#4DA37E]" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <IconBadge tone="emerald" size="lg">
                    <LineChart className="w-6 h-6" />
                  </IconBadge>
                  <Badge tone="green">Flagship</Badge>
                </div>
                <h2 className="text-lg font-bold text-[#181715] dark:text-[#F1F0EC]">Goltree Web Terminal</h2>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-[#98968F] mt-2 leading-relaxed">
                  Full TradingView Advanced Charting Library with 100+ indicators, drawing tools, real-time SSE quotes, one-click Market &amp; Pending orders, and live margin tracking.
                </p>
                <ul className="mt-4 pt-4 border-t border-stone-200/80 dark:border-white/[0.065] space-y-2 text-xs text-stone-700 dark:text-[#D5D2CA]">
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#4DA37E]" /> Zero downloads, instant launch</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#4DA37E]" /> 1-Click Scalper &amp; SL/TP controls</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#4DA37E]" /> Synced with Personal Area wallets</li>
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
              <div className="h-1 w-full bg-gradient-to-r from-[#4E6E9A] to-[#6A8AB8]" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <IconBadge tone="blue" size="lg">
                    <MonitorSmartphone className="w-6 h-6" />
                  </IconBadge>
                  <Badge tone="blue">Desktop &amp; Mobile</Badge>
                </div>
                <h2 className="text-lg font-bold text-[#181715] dark:text-[#F1F0EC]">MetaTrader 5 &amp; MetaTrader 4</h2>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-[#98968F] mt-2 leading-relaxed">
                  Connect Expert Advisors, custom MQL4/MQL5 scripts, and multi-screen desktop setups using your account credentials from the Personal Area.
                </p>
                <ul className="mt-4 pt-4 border-t border-stone-200/80 dark:border-white/[0.065] space-y-2 text-xs text-stone-700 dark:text-[#D5D2CA]">
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#6A8AB8]" /> Full EA &amp; algorithmic support</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#6A8AB8]" /> Dedicated low-latency trade servers</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#6A8AB8]" /> Windows, macOS, iOS &amp; Android</li>
                </ul>
              </div>
            </div>
            <div className="px-6 pb-6">
              <Link href="/pa/settings/terminals" className="block">
                <Button variant="secondary" className="w-full">Terminal Settings</Button>
              </Link>
            </div>
          </Card>

          <Card className="overflow-hidden flex flex-col justify-between">
            <div>
              <div className="h-1 w-full bg-gradient-to-r from-[#9E8453] to-[#C2A773]" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <IconBadge tone="amber" size="lg">
                    <Code2 className="w-6 h-6" />
                  </IconBadge>
                  <Badge tone="amber">Developers</Badge>
                </div>
                <h2 className="text-lg font-bold text-[#181715] dark:text-[#F1F0EC]">REST &amp; SSE Trading API</h2>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-[#98968F] mt-2 leading-relaxed">
                  Generate scoped SHA-256 API keys with optional IP whitelisting for programmatic account monitoring and automated order routing.
                </p>
                <ul className="mt-4 pt-4 border-t border-stone-200/80 dark:border-white/[0.065] space-y-2 text-xs text-stone-700 dark:text-[#D5D2CA]">
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#9E8453]" /> Scoped read/trade permissions</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#9E8453]" /> Real-time Server-Sent Events feed</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#9E8453]" /> Instant key rotation &amp; IP allowlist</li>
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
                <h3 className="text-base font-bold text-[#181715] dark:text-[#F1F0EC]">Interactive Browser Workspace</h3>
                <p className="text-xs text-stone-500 dark:text-[#98968F]">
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
          <div className="rounded-xl overflow-hidden border border-stone-300/70 dark:border-white/[0.08] bg-[#FCFBFA] dark:bg-[#0A0A0C]">
            <TerminalPreviewImage
              alt="Goltree Web Terminal Workspace with TradingView Advanced Charts v34.0.0"
              className="w-full h-auto block object-cover"
            />
          </div>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
