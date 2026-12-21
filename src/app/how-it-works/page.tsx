'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Check,
  Globe,
  ShieldCheck,
  Smartphone,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { Badge, Button, Card, IconBadge } from '@/components/ui/AppleUI';
import { getAppUrls } from '@/lib/urls';

const JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Register your Goltree ID',
    subtitle: 'Under 60 seconds · Zero paperwork to explore',
    desc: 'Create a single account with email verification and optional TOTP two-factor authentication. Immediately launch unlimited $10,000 demo accounts or configure a Standard, Pro, Raw Spread, or Zero live account.',
    icon: UserPlus,
    tone: 'amber' as const,
    highlights: [
      'Instant email OTP verification',
      'Live & $10,000 Demo account switching',
      'Single sign-on across Web, Portal & Mobile',
    ],
  },
  {
    step: '02',
    title: 'Complete KYC verification',
    subtitle: 'Encrypted vault · Fast compliance approval',
    desc: 'Upload your identity document directly from desktop or capture it using the Goltree mobile app camera. Files stay isolated inside encrypted storage reviewed strictly for AML & withdrawal protection.',
    icon: ShieldCheck,
    tone: 'blue' as const,
    highlights: [
      'Unlocks external withdrawals & transfers',
      'Mobile camera document capture',
      'Real-time email & push approval alerts',
    ],
  },
  {
    step: '03',
    title: 'Fund your wallet',
    subtitle: 'From $10 min deposit · Multiple global rails',
    desc: 'Deposit into your unified USD Funding Wallet via Bank Card (Stripe), USDT (TRC20/ERC20), Bitcoin, Bank Transfer, or UPI. Move funds into any live trading account with zero internal transfer fees.',
    icon: Wallet,
    tone: 'emerald' as const,
    highlights: [
      'Card, USDT TRC20/ERC20, BTC, Bank & UPI',
      'Zero-fee instant internal transfers',
      'Full transaction audit trail in portal',
    ],
  },
  {
    step: '04',
    title: 'Execute & withdraw 24/7',
    subtitle: 'TradingView Web Terminal & Mobile Apps',
    desc: 'Place market, limit, or stop orders across 32 global Forex, Gold, Crypto, Index, Energy, and Stock instruments. Monitor live equity, SL/TP, and margin level, and withdraw profits 24/7.',
    icon: Activity,
    tone: 'violet' as const,
    highlights: [
      'TradingView Advanced Charts & 1-click ticket',
      '60% margin call · 20% automated stop-out',
      '24/7 automated payout processing',
    ],
  },
];

export default function HowItWorksPage() {
  const [urls, setUrls] = useState(() => getAppUrls(''));

  useEffect(() => {
    setUrls(getAppUrls(window.location.host));
  }, []);

  return (
    <div className="min-h-screen bg-[#F2F1EE] dark:bg-[#0C0C0E] text-stone-900 dark:text-[#F1F0EC] overflow-x-clip hero-mesh">
      <PublicHeader />

      {/* Hero */}
      <section className="border-b border-stone-300/65 dark:border-white/[0.065]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="max-w-3xl space-y-4">
            <Badge tone="amber">4-Step Onboarding</Badge>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
              From registration to{' '}
              <span className="text-[#947A49] dark:text-[#C8AD79]">live multi-asset execution.</span>
            </h1>
            <p className="text-sm sm:text-base text-stone-600 dark:text-[#A4A198] leading-relaxed max-w-2xl">
              Every step of the Goltree workflow is engineered for speed, transparency, and calm obsidian precision across desktop and mobile.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link href={urls.register}>
                <Button variant="gold" size="lg" className="rounded-full px-6">
                  <span>Open Free Account</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link href={urls.terminal}>
                <Button variant="secondary" size="lg" className="rounded-full px-6">
                  <span>Launch Web Terminal</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16 space-y-14">
        {/* 4-Step Visual Timeline */}
        <ol className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {JOURNEY_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.step}>
                <Card className="h-full p-6 sm:p-7 flex flex-col justify-between gap-5">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <IconBadge tone={item.tone} size="md">
                        <Icon className="w-5 h-5" />
                      </IconBadge>
                      <span className="px-3 py-1 rounded-full bg-[#9E8453]/14 border border-[#9E8453]/28 font-mono text-xs font-bold text-[#856D41] dark:text-[#D8BE88]">
                        Step {item.step}
                      </span>
                    </div>
                    <div>
                      <h2 className="text-xl font-bold tracking-tight">{item.title}</h2>
                      <p className="text-xs font-medium text-[#947A49] dark:text-[#C8AD79] mt-0.5">
                        {item.subtitle}
                      </p>
                    </div>
                    <p className="text-xs sm:text-sm text-stone-600 dark:text-[#A4A198] leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                  <ul className="pt-4 border-t border-stone-200/80 dark:border-white/[0.06] space-y-2 text-xs text-stone-700 dark:text-[#C4C1B8]">
                    {item.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#347D5F] dark:text-[#6AB896] shrink-0" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              </li>
            );
          })}
        </ol>

        {/* Unified Ecosystem Architecture */}
        <section className="space-y-6">
          <div className="space-y-2 max-w-2xl">
            <Badge tone="neutral">Unified Architecture</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              One account across every Goltree surface.
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-[#98968F]">
              Your session, balances, and Light/Dark theme stay synchronized across all dedicated Goltree endpoints.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <IconBadge tone="amber" size="sm">
                  <Globe className="w-4 h-4" />
                </IconBadge>
                <span className="font-mono text-[11px] text-stone-500 dark:text-[#8E8C84]">goltree.com</span>
              </div>
              <h3 className="text-base font-bold">Public Hub &amp; Rulebook</h3>
              <p className="text-xs text-stone-600 dark:text-[#98968F] leading-relaxed">
                Live pricing, account comparisons, trading rules, status monitor, and verified Android/iOS downloads.
              </p>
            </Card>
            <Card className="p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <IconBadge tone="emerald" size="sm">
                  <Wallet className="w-4 h-4" />
                </IconBadge>
                <span className="font-mono text-[11px] text-stone-500 dark:text-[#8E8C84]">dash.goltree.com</span>
              </div>
              <h3 className="text-base font-bold">Client Portal &amp; Treasury</h3>
              <p className="text-xs text-stone-600 dark:text-[#98968F] leading-relaxed">
                Manage accounts, instant deposits, 24/7 withdrawals, KYC uploads, margin calculator, API keys, and support tickets.
              </p>
            </Card>
            <Card className="p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <IconBadge tone="violet" size="sm">
                  <Smartphone className="w-4 h-4" />
                </IconBadge>
                <span className="font-mono text-[11px] text-stone-500 dark:text-[#8E8C84]">tv.goltree.com</span>
              </div>
              <h3 className="text-base font-bold">Web &amp; Mobile Terminal</h3>
              <p className="text-xs text-stone-600 dark:text-[#98968F] leading-relaxed">
                Full TradingView Advanced Charts, depth-aware order tickets, live positions, and one-tap close/modify.
              </p>
            </Card>
          </div>
        </section>

        {/* Demo vs Live Side-by-Side */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="p-6 space-y-3">
            <Badge tone="blue">Demo Mode</Badge>
            <h3 className="text-lg font-bold">Practice risk-free with virtual funds</h3>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-[#98968F] leading-relaxed">
              Test strategies, leverage settings, SL/TP triggers, and the TradingView interface against live streaming quotes without risking real capital.
            </p>
            <Link href={urls.register} className="inline-flex items-center gap-1 text-xs font-semibold text-[#856D41] dark:text-[#D4BA87] hover:underline pt-1">
              <span>Launch $10,000 Demo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </Card>
          <Card className="p-6 space-y-3 border-[#9E8453]/45 dark:border-[#C2A773]/35">
            <Badge tone="amber">Live Mode</Badge>
            <h3 className="text-lg font-bold">Real execution &amp; 24/7 payouts</h3>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-[#98968F] leading-relaxed">
              Deposit from $10 on Standard or $200 on Pro, Raw Spread, and Zero accounts. Protected by segregated custody and negative balance protection.
            </p>
            <Link href="/rules" className="inline-flex items-center gap-1 text-xs font-semibold text-[#856D41] dark:text-[#D4BA87] hover:underline pt-1">
              <span>Review Trading Rules &amp; Margin Examples</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </Card>
        </section>

        {/* CTA Banner */}
        <div className="rounded-3xl goltree-gold-card p-8 sm:p-10 text-[#FAF9F6] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Ready to place your first trade?</h2>
            <p className="text-xs sm:text-sm text-[#FAF9F6]/85">
              Open your account in under a minute or download the signed Goltree mobile app.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link href={urls.register}>
              <button
                type="button"
                className="px-6 py-3 rounded-full bg-[#141418] text-[#E6CE97] border border-[#E6CE97]/30 text-sm font-semibold inline-flex items-center gap-2"
              >
                <span>Open Account</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </Link>
            <Link href="/download">
              <button
                type="button"
                className="px-6 py-3 rounded-full bg-white/15 hover:bg-white/22 text-white border border-white/20 text-sm font-semibold"
              >
                Download App
              </button>
            </Link>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
