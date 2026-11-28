'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BarChart3,
  Bitcoin,
  ChevronDown,
  ChevronRight,
  Coins,
  Cpu,
  Globe,
  Layers,
  LineChart,
  Menu,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { apiFetch } from '@/lib/client-api';
import { Button, IconBadge } from '@/components/ui/AppleUI';

const MARKET_ITEMS = [
  { label: 'Forex Majors & Crosses', desc: 'EURUSD, GBPUSD from 0.0 pips', href: '/markets?category=FOREX', icon: Globe, tone: 'blue' as const },
  { label: 'Gold & Metals', desc: 'XAUUSD, XAGUSD ultra-tight spreads', href: '/markets?category=METALS', icon: Coins, tone: 'amber' as const },
  { label: 'Cryptocurrencies', desc: '24/7 BTC, ETH, SOL zero-swap CFDs', href: '/markets?category=CRYPTO', icon: Bitcoin, tone: 'orange' as const },
  { label: 'Indices & US Equities', desc: 'US500, USTEC, NVDA, AAPL', href: '/markets?category=INDICES', icon: BarChart3, tone: 'violet' as const },
];

const PLATFORM_ITEMS = [
  { label: 'Web Trading Terminal', desc: 'TradingView charts & 1-click scalper', href: '/webtrading', icon: LineChart, tone: 'emerald' as const },
  { label: 'Account Specifications', desc: 'Standard, Raw Spread, Zero & Pro', href: '/accounts', icon: Layers, tone: 'cyan' as const },
  { label: 'MT4, MT5 & REST API', desc: 'Multi-device & algorithmic execution', href: '/platforms', icon: Cpu, tone: 'indigo' as const },
  { label: 'Security & Compliance', desc: 'Segregated funds & 2FA protection', href: '/legal', icon: ShieldCheck, tone: 'rose' as const },
];

export function PublicHeader() {
  const pathname = usePathname();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [openMenu, setOpenMenu] = useState<null | 'markets' | 'platform'>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [btcPrice, setBtcPrice] = useState<number | null>(null);
  const [xauPrice, setXauPrice] = useState<number | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setOpenMenu(null);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiFetch<{ quotes: { symbol: string; bid: number }[] }>(
          '/api/market/quotes?accountType=STANDARD'
        );
        const btc = res.quotes?.find((q) => q.symbol === 'BTCUSD');
        const xau = res.quotes?.find((q) => q.symbol === 'XAUUSD');
        if (active) {
          if (btc) setBtcPrice(btc.bid);
          if (xau) setXauPrice(xau.bid);
        }
      } catch {
        /* ignore */
      }
    };
    void load();
    const t = setInterval(load, 6000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);

  return (
    <>
      <div className="sticky top-3 z-40 px-3 sm:px-6">
        <header
          ref={headerRef}
          className="mx-auto max-w-6xl rounded-full pill-header px-3 sm:px-5 h-14 flex items-center justify-between gap-2 relative"
        >
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden h-9 w-9 shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-emerald-500/15 hover:text-emerald-600 transition-colors"
            >
              <Menu className="w-4 h-4" />
            </button>

            <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight text-sm sm:text-base shrink-0">
              <span className="h-8 w-8 rounded-xl brand-gradient text-white flex items-center justify-center shadow-sm shadow-emerald-500/30">
                <TrendingUp className="w-4 h-4" />
              </span>
              <span className="hidden min-[360px]:inline text-slate-900 dark:text-white">
                Apex<span className="text-emerald-600 dark:text-emerald-400">Trade</span>
              </span>
            </Link>

            <div className="hidden md:flex items-center gap-1 pl-2.5 border-l border-slate-200 dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'markets' ? null : 'markets'))}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  openMenu === 'markets'
                    ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Globe className="w-3.5 h-3.5 text-blue-500" />
                <span>Markets</span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'platform' ? null : 'platform'))}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  openMenu === 'platform'
                    ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Platform</span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>
              <Link
                href="/accounts"
                className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  pathname === '/accounts'
                    ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-violet-500" />
                <span>Accounts</span>
              </Link>
              <Link
                href="/webtrading"
                className="px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/18 transition-colors"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Terminal</span>
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {btcPrice !== null && (
              <Link
                href="/webtrading?symbol=BTCUSD"
                className="hidden xl:flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-[11px] font-mono tabular-nums hover:bg-amber-500/15 transition-colors"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-amber-600 dark:text-amber-400 font-semibold">BTC</span>
                <span className="font-bold text-slate-900 dark:text-white">${btcPrice.toLocaleString()}</span>
              </Link>
            )}
            {xauPrice !== null && (
              <Link
                href="/webtrading?symbol=XAUUSD"
                className="hidden 2xl:flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-[11px] font-mono tabular-nums hover:bg-yellow-500/15 transition-colors"
              >
                <span className="text-yellow-600 dark:text-yellow-400 font-semibold">XAU</span>
                <span className="font-bold text-slate-900 dark:text-white">${xauPrice.toFixed(2)}</span>
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-amber-500 dark:text-amber-400 hover:bg-amber-500/15 transition-colors"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-indigo-500" />}
            </button>

            <Link href="/login">
              <Button variant="secondary" size="sm">Sign in</Button>
            </Link>
            <Link href="/register" className="hidden sm:inline-flex">
              <Button variant="gold" size="sm">Open account</Button>
            </Link>
          </div>

          {/* Desktop Popovers */}
          {openMenu === 'markets' && (
            <div className="absolute left-4 top-16 w-80 bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-3 z-50 text-xs space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Global Markets (32 Instruments)
              </div>
              {MARKET_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
                  >
                    <IconBadge tone={item.tone} size="sm">
                      <Icon className="w-4 h-4" />
                    </IconBadge>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{item.label}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {openMenu === 'platform' && (
            <div className="absolute left-32 top-16 w-80 bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-3 z-50 text-xs space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Execution &amp; Accounts
              </div>
              {PLATFORM_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
                  >
                    <IconBadge tone={item.tone} size="sm">
                      <Icon className="w-4 h-4" />
                    </IconBadge>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{item.label}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </header>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div onClick={() => setMobileOpen(false)} className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" />
          <div className="relative z-10 w-80 max-w-[86vw] bg-white dark:bg-[#111827] h-full border-r border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-4 h-14 border-b border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center gap-2 font-bold text-sm">
                <span className="h-7 w-7 rounded-lg brand-gradient text-white flex items-center justify-center">
                  <TrendingUp className="w-3.5 h-3.5" />
                </span>
                <span>
                  Apex<span className="text-emerald-600 dark:text-emerald-400">Trade</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6 text-sm">
              <div>
                <div className="px-2 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Markets
                </div>
                <div className="space-y-1">
                  {MARKET_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <span className="flex items-center gap-2.5">
                          <IconBadge tone={item.tone} size="xs">
                            <Icon className="w-3.5 h-3.5" />
                          </IconBadge>
                          <span className="font-medium text-slate-800 dark:text-slate-100">{item.label}</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </Link>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="px-2 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Platform &amp; Accounts
                </div>
                <div className="space-y-1">
                  {PLATFORM_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <span className="flex items-center gap-2.5">
                          <IconBadge tone={item.tone} size="xs">
                            <Icon className="w-3.5 h-3.5" />
                          </IconBadge>
                          <span className="font-medium text-slate-800 dark:text-slate-100">{item.label}</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </Link>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 space-y-2 border-t border-slate-200/80 dark:border-slate-800">
                <Link href="/login" onClick={() => setMobileOpen(false)} className="block">
                  <Button variant="secondary" className="w-full">Sign in</Button>
                </Link>
                <Link href="/register" onClick={() => setMobileOpen(false)} className="block">
                  <Button variant="gold" className="w-full">Open account</Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
