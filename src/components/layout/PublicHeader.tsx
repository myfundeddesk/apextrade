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
  X,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { apiFetch } from '@/lib/client-api';
import { getAppUrls } from '@/lib/urls';
import { InstrumentIcon } from '@/components/InstrumentIcon';
import { Button, IconBadge } from '@/components/ui/AppleUI';

const MARKET_ITEMS = [
  { label: 'Forex Majors & Crosses', desc: 'EURUSD, GBPUSD from 0.0 pips', href: '/markets?category=FOREX', icon: Globe, tone: 'blue' as const },
  { label: 'Gold & Metals', desc: 'XAUUSD, XAGUSD institutional spreads', href: '/markets?category=METALS', icon: Coins, tone: 'amber' as const },
  { label: 'Cryptocurrencies', desc: '24/7 BTC, ETH, SOL zero-swap CFDs', href: '/markets?category=CRYPTO', icon: Bitcoin, tone: 'orange' as const },
  { label: 'Indices & US Equities', desc: 'US500, USTEC, NVDA, AAPL', href: '/markets?category=INDICES', icon: BarChart3, tone: 'violet' as const },
];

export function PublicHeader() {
  const pathname = usePathname();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [urls, setUrls] = useState(() => getAppUrls(''));
  const [openMenu, setOpenMenu] = useState<null | 'markets' | 'platform'>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [btcPrice, setBtcPrice] = useState<number | null>(null);
  const [xauPrice, setXauPrice] = useState<number | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setUrls(getAppUrls(window.location.host));
  }, []);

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
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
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

  const platformItems = [
    { label: 'Web Trading Terminal', desc: 'TradingView charts & 1-click scalper', href: urls.terminal, icon: LineChart, tone: 'emerald' as const },
    { label: 'Account Specifications', desc: 'Standard, Raw Spread, Zero & Pro', href: '/accounts', icon: Layers, tone: 'amber' as const },
    { label: 'MT4, MT5 & REST API', desc: 'Multi-device & algorithmic execution', href: '/platforms', icon: Cpu, tone: 'indigo' as const },
    { label: 'Security & Compliance', desc: 'Segregated custody & 2FA protection', href: '/legal', icon: ShieldCheck, tone: 'rose' as const },
  ];

  return (
    <>
      <div className="sticky top-3 z-40 px-3 sm:px-6">
        <header
          ref={headerRef}
          className="mx-auto max-w-6xl rounded-full pill-header px-2.5 sm:px-4 h-14 flex items-center justify-between gap-2 relative shadow-[0_12px_32px_-20px_rgba(0,0,0,0.65)]"
        >
          {/* Left: Mobile trigger + Goltree Brand + Desktop Nav */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden h-9 w-9 shrink-0 rounded-full bg-stone-200/75 dark:bg-white/[0.06] flex items-center justify-center text-stone-700 dark:text-[#E5E3DD] hover:bg-[#9E8453]/18 hover:text-[#947A49] dark:hover:text-[#D4BA87] transition-colors"
            >
              <Menu className="w-4 h-4" />
            </button>

            <Link
              href={urls.landing}
              className="flex items-center gap-2 font-bold tracking-tight text-sm sm:text-[15px] shrink-0 group"
            >
              <img
                src="/images/goltree-logo.png"
                alt="Goltree"
                className="h-8 w-8 rounded-xl object-contain bg-[#141418] p-1 border border-[#C2A773]/25 shrink-0"
              />
              <span className="hidden min-[340px]:inline text-stone-900 dark:text-[#F4F3EF] tracking-[-0.02em]">
                Gol<span className="text-[#947A49] dark:text-[#C2A773]">tree</span>
              </span>
            </Link>

            <nav
              aria-label="Primary"
              className="hidden md:flex items-center gap-1 pl-3 border-l border-stone-300/70 dark:border-white/[0.08]"
            >
              <button
                type="button"
                aria-expanded={openMenu === 'markets'}
                onClick={() => setOpenMenu((m) => (m === 'markets' ? null : 'markets'))}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  openMenu === 'markets'
                    ? 'bg-[#9E8453]/16 text-[#856D41] dark:text-[#D4BA87]'
                    : 'text-stone-700 dark:text-[#C4C1B8] hover:bg-stone-200/65 dark:hover:bg-white/[0.05] hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                <span>Markets</span>
                <ChevronDown
                  className={`w-3 h-3 opacity-70 transition-transform duration-150 ${
                    openMenu === 'markets' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <button
                type="button"
                aria-expanded={openMenu === 'platform'}
                onClick={() => setOpenMenu((m) => (m === 'platform' ? null : 'platform'))}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  openMenu === 'platform'
                    ? 'bg-[#9E8453]/16 text-[#856D41] dark:text-[#D4BA87]'
                    : 'text-stone-700 dark:text-[#C4C1B8] hover:bg-stone-200/65 dark:hover:bg-white/[0.05] hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                <span>Platform</span>
                <ChevronDown
                  className={`w-3 h-3 opacity-70 transition-transform duration-150 ${
                    openMenu === 'platform' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <Link
                href="/accounts"
                className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  pathname === '/accounts'
                    ? 'bg-[#9E8453]/16 text-[#856D41] dark:text-[#D4BA87]'
                    : 'text-stone-700 dark:text-[#C4C1B8] hover:bg-stone-200/65 dark:hover:bg-white/[0.05] hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                <span>Accounts</span>
              </Link>

              <Link
                href={urls.terminal}
                className="px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 text-[#856D41] dark:text-[#D4BA87] bg-[#9E8453]/14 border border-[#9E8453]/25 hover:bg-[#9E8453]/22 transition-colors"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Terminal</span>
              </Link>
            </nav>
          </div>

          {/* Right: Live Pills + Theme + Auth CTAs */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {btcPrice !== null && (
              <Link
                href={urls.terminalWith({ symbol: 'BTCUSD' })}
                className="hidden xl:flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full bg-stone-200/70 dark:bg-[#19191F] border border-stone-300/70 dark:border-white/[0.08] text-[11px] font-mono tabular-nums hover:border-[#9E8453]/50 transition-colors"
              >
                <InstrumentIcon symbol="BTCUSD" category="CRYPTO" size="xs" />
                <span className="text-stone-500 dark:text-[#98968F] font-semibold">BTC</span>
                <span className="font-bold text-stone-900 dark:text-[#F1F0EC]">
                  ${btcPrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </span>
              </Link>
            )}

            {xauPrice !== null && (
              <Link
                href={urls.terminalWith({ symbol: 'XAUUSD' })}
                className="hidden 2xl:flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full bg-stone-200/70 dark:bg-[#19191F] border border-stone-300/70 dark:border-white/[0.08] text-[11px] font-mono tabular-nums hover:border-[#9E8453]/50 transition-colors"
              >
                <InstrumentIcon symbol="XAUUSD" category="METALS" size="xs" />
                <span className="text-[#947A49] dark:text-[#C2A773] font-semibold">XAU</span>
                <span className="font-bold text-stone-900 dark:text-[#F1F0EC]">
                  ${xauPrice.toFixed(2)}
                </span>
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-9 w-9 rounded-full bg-stone-200/75 dark:bg-white/[0.06] border border-stone-300/60 dark:border-white/[0.07] flex items-center justify-center text-[#947A49] dark:text-[#C2A773] hover:border-[#9E8453]/50 transition-colors"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link href={urls.login}>
              <Button variant="secondary" size="sm" className="rounded-full px-3 sm:px-4">
                Sign in
              </Button>
            </Link>

            <Link href={urls.register} className="hidden sm:inline-flex">
              <Button variant="gold" size="sm" className="rounded-full px-4">
                Open account
              </Button>
            </Link>
          </div>

          {/* Desktop Markets Popover */}
          {openMenu === 'markets' && (
            <div className="absolute left-4 top-16 w-80 bg-[#FAF9F7] dark:bg-[#141418] rounded-2xl border border-stone-300/80 dark:border-white/[0.08] shadow-2xl p-2.5 z-50 text-xs space-y-1">
              <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-[#8E8C84]">
                Global Markets · 32 Instruments
              </div>
              {MARKET_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpenMenu(null)}
                    className="flex items-center gap-3 px-2.5 py-2.5 rounded-xl hover:bg-stone-200/60 dark:hover:bg-white/[0.05] transition-colors"
                  >
                    <IconBadge tone={item.tone} size="sm">
                      <Icon className="w-4 h-4" />
                    </IconBadge>
                    <div className="min-w-0">
                      <div className="font-semibold text-stone-900 dark:text-[#F1F0EC] truncate">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-[#98968F] truncate">
                        {item.desc}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Desktop Platform Popover */}
          {openMenu === 'platform' && (
            <div className="absolute left-32 top-16 w-80 bg-[#FAF9F7] dark:bg-[#141418] rounded-2xl border border-stone-300/80 dark:border-white/[0.08] shadow-2xl p-2.5 z-50 text-xs space-y-1">
              <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-[#8E8C84]">
                Execution &amp; Infrastructure
              </div>
              {platformItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setOpenMenu(null)}
                    className="flex items-center gap-3 px-2.5 py-2.5 rounded-xl hover:bg-stone-200/60 dark:hover:bg-white/[0.05] transition-colors"
                  >
                    <IconBadge tone={item.tone} size="sm">
                      <Icon className="w-4 h-4" />
                    </IconBadge>
                    <div className="min-w-0">
                      <div className="font-semibold text-stone-900 dark:text-[#F1F0EC] truncate">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-[#98968F] truncate">
                        {item.desc}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </header>
      </div>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="relative z-10 w-80 max-w-[86vw] bg-[#FAF9F7] dark:bg-[#111115] h-full border-r border-stone-300/70 dark:border-white/[0.08] flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 h-14 border-b border-stone-200/90 dark:border-white/[0.07]">
              <Link
                href={urls.landing}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 font-bold text-sm"
              >
                <img
                  src="/images/goltree-logo.png"
                  alt="Goltree"
                  className="h-7 w-7 rounded-lg object-contain bg-[#141418] p-1 border border-[#C2A773]/25"
                />
                <span className="text-stone-900 dark:text-[#F4F3EF]">
                  Gol<span className="text-[#947A49] dark:text-[#C2A773]">tree</span>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="h-8 w-8 rounded-full bg-stone-200/75 dark:bg-white/[0.06] flex items-center justify-center text-stone-600 dark:text-[#98968F]"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5 text-sm">
              {/* Live Mini Quotes in Drawer */}
              {(btcPrice !== null || xauPrice !== null) && (
                <div className="grid grid-cols-2 gap-2">
                  {btcPrice !== null && (
                    <Link
                      href={urls.terminalWith({ symbol: 'BTCUSD' })}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-stone-200/60 dark:bg-[#18181E] border border-stone-300/60 dark:border-white/[0.07]"
                    >
                      <InstrumentIcon symbol="BTCUSD" category="CRYPTO" size="xs" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-stone-500 dark:text-[#98968F]">BTCUSD</div>
                        <div className="text-xs font-mono font-bold tabular-nums text-stone-900 dark:text-[#F1F0EC] truncate">
                          ${btcPrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </div>
                      </div>
                    </Link>
                  )}
                  {xauPrice !== null && (
                    <Link
                      href={urls.terminalWith({ symbol: 'XAUUSD' })}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-stone-200/60 dark:bg-[#18181E] border border-stone-300/60 dark:border-white/[0.07]"
                    >
                      <InstrumentIcon symbol="XAUUSD" category="METALS" size="xs" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-[#947A49] dark:text-[#C2A773]">XAUUSD</div>
                        <div className="text-xs font-mono font-bold tabular-nums text-stone-900 dark:text-[#F1F0EC] truncate">
                          ${xauPrice.toFixed(2)}
                        </div>
                      </div>
                    </Link>
                  )}
                </div>
              )}

              <div>
                <div className="px-2 pb-2 text-[10.5px] font-bold uppercase tracking-wider text-stone-400 dark:text-[#8E8C84]">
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
                        className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-stone-200/60 dark:hover:bg-white/[0.05] transition-colors"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <IconBadge tone={item.tone} size="xs">
                            <Icon className="w-3.5 h-3.5" />
                          </IconBadge>
                          <span className="font-medium text-stone-800 dark:text-[#ECEAE4] truncate">
                            {item.label}
                          </span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="px-2 pb-2 text-[10.5px] font-bold uppercase tracking-wider text-stone-400 dark:text-[#8E8C84]">
                  Platform &amp; Accounts
                </div>
                <div className="space-y-1">
                  {platformItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-stone-200/60 dark:hover:bg-white/[0.05] transition-colors"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <IconBadge tone={item.tone} size="xs">
                            <Icon className="w-3.5 h-3.5" />
                          </IconBadge>
                          <span className="font-medium text-stone-800 dark:text-[#ECEAE4] truncate">
                            {item.label}
                          </span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                      </Link>
                    );
                  })}
                  <Link
                    href="/accessibility"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-stone-200/60 dark:hover:bg-white/[0.05] transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <IconBadge tone="amber" size="xs">
                        <Sparkles className="w-3.5 h-3.5" />
                      </IconBadge>
                      <span className="font-medium text-stone-800 dark:text-[#ECEAE4] truncate">
                        Accessibility
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                  </Link>
                </div>
              </div>

              <div className="pt-3 space-y-2 border-t border-stone-200/90 dark:border-white/[0.07]">
                <Link href={urls.login} onClick={() => setMobileOpen(false)} className="block">
                  <Button variant="secondary" className="w-full rounded-xl">
                    Sign in
                  </Button>
                </Link>
                <Link href={urls.register} onClick={() => setMobileOpen(false)} className="block">
                  <Button variant="gold" className="w-full rounded-xl">
                    Open account
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
