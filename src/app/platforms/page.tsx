'use client';

import React from 'react';
import Link from 'next/link';
import { Code2, LineChart, MonitorSmartphone } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Button, Card } from '@/components/ui/AppleUI';

export default function PlatformsPage() {
  return (
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7]">
      <PublicHeader />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-12 space-y-8">
        <div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">Trading Platforms</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-2">
            Execute directly in your browser with TradingView Advanced Charts or connect via API &amp; MetaTrader.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-6 flex flex-col justify-between">
            <div>
              <LineChart className="w-5 h-5 mb-3 text-[#0071E3] dark:text-[#0A84FF]" />
              <h2 className="text-lg font-semibold">ApexTrade Web Terminal</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">
                Full TradingView Advanced Charting Library with 100+ indicators, drawing tools, real-time SSE quotes, one-click Market &amp; Pending orders, and live margin tracking.
              </p>
            </div>
            <div className="mt-6">
              <Link href="/webtrading"><Button className="w-full">Launch Terminal</Button></Link>
            </div>
          </Card>

          <Card className="p-6 flex flex-col justify-between">
            <div>
              <MonitorSmartphone className="w-5 h-5 mb-3" />
              <h2 className="text-lg font-semibold">MetaTrader 5 &amp; MetaTrader 4</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">
                Connect Expert Advisors, custom MQL4/MQL5 scripts, and multi-screen desktop setups using your account credentials from the Personal Area.
              </p>
            </div>
            <div className="mt-6">
              <Link href="/pa/settings/terminals"><Button variant="secondary" className="w-full">Terminal Settings</Button></Link>
            </div>
          </Card>

          <Card className="p-6 flex flex-col justify-between">
            <div>
              <Code2 className="w-5 h-5 mb-3" />
              <h2 className="text-lg font-semibold">REST &amp; SSE Trading API</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">
                Generate scoped SHA-256 API keys with optional IP whitelisting for programmatic account monitoring and automated order routing.
              </p>
            </div>
            <div className="mt-6">
              <Link href="/pa/settings/api"><Button variant="secondary" className="w-full">Manage API Keys</Button></Link>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
