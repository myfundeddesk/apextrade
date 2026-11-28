'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, ChevronRight, Menu, Moon, Sun, TrendingUp, X } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { apiFetch } from '@/lib/client-api';
import { Button } from '@/components/ui/AppleUI';

export function PublicHeader() {
  const pathname = usePathname();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [openMenu, setOpenMenu] = useState<null | 'markets' | 'platform'>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [btcPrice, setBtcPrice] = useState<number | null>(null);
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
        if (active && btc) setBtcPrice(btc.bid);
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
          className="mx-auto max-w-5xl rounded-full pill-header px-3 sm:px-5 h-14 flex items-center justify-between gap-2 shadow-sm relative"
        >
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden h-9 w-9 shrink-0 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center text-zinc-700 dark:text-zinc-200"
            >
              <Menu className="w-4 h-4" />
            </button>

            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-sm sm:text-base shrink-0">
              <span className="h-7 w-7 rounded-full bg-[#1D1D1F] dark:bg-[#F5F5F7] text-white dark:text-[#1D1D1F] flex items-center justify-center">
                <TrendingUp className="w-3.5 h-3.5" />
              </span>
              <span className="hidden min-[360px]:inline">ApexTrade</span>
            </Link>

            <div className="hidden md:flex items-center gap-1 pl-2 border-l border-black/[0.08] dark:border-white/[0.1]">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'markets' ? null : 'markets'))}
                className="px-3 py-1.5 rounded-full text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] inline-flex items-center gap-1"
              >
                <span>Markets</span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'platform' ? null : 'platform'))}
                className="px-3 py-1.5 rounded-full text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] inline-flex items-center gap-1"
              >
                <span>Platform</span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {btcPrice !== null && (
              <Link
                href="/webtrading?symbol=BTCUSD"
                className="hidden lg:flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.07] text-[11px] font-mono tabular-nums hover:bg-black/[0.08]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#34C759]" />
                <span className="text-zinc-500">BTC</span>
                <span className="font-semibold">${btcPrice.toLocaleString()}</span>
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-9 w-9 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-colors"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link href="/login">
              <Button variant="secondary" size="sm">Sign in</Button>
            </Link>
            <Link href="/register" className="hidden sm:inline-flex">
              <Button size="sm">Open account</Button>
            </Link>
          </div>

          {/* Desktop Popovers */}
          {openMenu === 'markets' && (
            <div className="absolute left-4 top-16 w-72 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-xl p-3 z-50 text-xs space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Asset Classes
              </div>
              <Link href="/markets?category=FOREX" className="block px-3 py-2 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06]">Forex Majors &amp; Crosses</Link>
              <Link href="/markets?category=METALS" className="block px-3 py-2 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06]">Gold (XAUUSD) &amp; Silver</Link>
              <Link href="/markets?category=CRYPTO" className="block px-3 py-2 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06]">Bitcoin, Ethereum &amp; Altcoins</Link>
              <Link href="/markets?category=INDICES" className="block px-3 py-2 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06]">US500, USTEC &amp; US Equities</Link>
            </div>
          )}

          {openMenu === 'platform' && (
            <div className="absolute left-28 top-16 w-72 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-xl p-3 z-50 text-xs space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Execution &amp; Accounts
              </div>
              <Link href="/webtrading" className="block px-3 py-2 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06]">Web Trading Terminal</Link>
              <Link href="/accounts" className="block px-3 py-2 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06]">Account Specifications</Link>
              <Link href="/platforms" className="block px-3 py-2 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06]">MT4, MT5 &amp; REST API</Link>
              <Link href="/legal" className="block px-3 py-2 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06]">Security &amp; Compliance</Link>
            </div>
          )}
        </header>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div onClick={() => setMobileOpen(false)} className="fixed inset-0 bg-black/45 backdrop-blur-sm" />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-[#1C1C1E] h-full border-r border-black/[0.08] dark:border-white/[0.1] flex flex-col">
            <div className="flex items-center justify-between px-4 h-14 border-b border-black/[0.06] dark:border-white/[0.08]">
              <span className="font-semibold text-sm">ApexTrade</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="h-8 w-8 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6 text-sm">
              <div>
                <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Markets
                </div>
                <div className="space-y-1">
                  {[
                    { label: 'All Instruments (32)', href: '/markets' },
                    { label: 'Forex Pairs', href: '/markets?category=FOREX' },
                    { label: 'Gold & Metals', href: '/markets?category=METALS' },
                    { label: 'Cryptocurrencies', href: '/markets?category=CRYPTO' },
                    { label: 'Indices & Stocks', href: '/markets?category=INDICES' },
                  ].map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                    >
                      <span>{item.label}</span>
                      <ChevronRight className="w-4 h-4 text-zinc-400" />
                    </Link>
                  ))}
                </div>
              </div>

              <div>
                <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Platform &amp; Accounts
                </div>
                <div className="space-y-1">
                  {[
                    { label: 'Web Trading Terminal', href: '/webtrading' },
                    { label: 'Account Specifications', href: '/accounts' },
                    { label: 'MT4, MT5 & REST API', href: '/platforms' },
                    { label: 'Legal & Compliance', href: '/legal' },
                  ].map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                    >
                      <span>{item.label}</span>
                      <ChevronRight className="w-4 h-4 text-zinc-400" />
                    </Link>
                  ))}
                </div>
              </div>

              <div className="pt-2 space-y-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                <Link href="/login" onClick={() => setMobileOpen(false)} className="block">
                  <Button variant="secondary" className="w-full">Sign in</Button>
                </Link>
                <Link href="/register" onClick={() => setMobileOpen(false)} className="block">
                  <Button className="w-full">Open account</Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
