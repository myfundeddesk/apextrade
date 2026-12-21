'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  ChevronRight,
  Download,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { useTheme, type ThemeMode } from '@/context/ThemeContext';
import { apiFetch } from '@/lib/client-api';
import { getAppUrls } from '@/lib/urls';
import { InstrumentIcon } from '@/components/InstrumentIcon';
import { Button } from '@/components/ui/AppleUI';

const PRIMARY_LINKS = [
  { href: '/markets', label: 'Markets' },
  { href: '/accounts', label: 'Accounts' },
  { href: '/rules', label: 'Rules' },
  { href: '/how-it-works', label: 'How it works' },
  { href: '/download', label: 'Download App' },
  { href: '/faq', label: 'FAQ' },
] as const;

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

function SmartLink({
  href,
  className,
  onClick,
  'aria-label': ariaLabel,
  children,
}: {
  href: string;
  className?: string;
  onClick?: () => void;
  'aria-label'?: string;
  children: React.ReactNode;
}) {
  if (/^https?:\/\//i.test(href)) {
    return (
      <a href={href} className={className} onClick={onClick} aria-label={ariaLabel}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} onClick={onClick} aria-label={ariaLabel}>
      {children}
    </Link>
  );
}

export function PublicHeader() {
  const pathname = usePathname();
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();
  const [urls, setUrls] = useState(() => getAppUrls(''));
  const [signedIn, setSignedIn] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [btcPrice, setBtcPrice] = useState<number | null>(null);
  const [xauPrice, setXauPrice] = useState<number | null>(null);

  useEffect(() => {
    setUrls(getAppUrls(window.location.host));
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: { id?: string } | null } | null) => {
        if (active && data?.user) {
          setSignedIn(true);
        }
      })
      .catch(() => {
        /* ignore when guest or offline */
      });
    return () => {
      active = false;
    };
  }, []);

  const dashboardUrl = urls.isMultiSubdomain
    ? 'https://dash.goltree.com/pa/trading/accounts'
    : '/pa/trading/accounts';
  const terminalUrl = urls.isMultiSubdomain ? 'https://tv.goltree.com/' : '/webtrading';

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('overflow-hidden', mobileOpen);
    return () => {
      document.documentElement.classList.remove('overflow-hidden');
    };
  }, [mobileOpen]);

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
        /* ignore transient quote errors */
      }
    };
    void load();
    const t = setInterval(load, 6000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);

  const isActive = (href: string) =>
    pathname === href || (href !== '/' && pathname?.startsWith(`${href}/`));

  return (
    <>
      <div className="sticky top-3 z-40 px-3 sm:px-6">
        <header
          className={`mx-auto max-w-6xl rounded-full pill-header px-2.5 sm:px-3.5 h-14 flex items-center justify-between gap-2 transition-shadow duration-200 ${
            scrolled
              ? 'shadow-[0_14px_34px_-16px_rgba(0,0,0,0.45)] dark:shadow-[0_16px_40px_-14px_rgba(0,0,0,0.8)]'
              : 'shadow-[0_8px_24px_-18px_rgba(0,0,0,0.35)] dark:shadow-[0_10px_28px_-18px_rgba(0,0,0,0.65)]'
          }`}
        >
          {/* Left: Brand */}
          <SmartLink
            href={urls.landing}
            aria-label="Goltree home"
            className="flex items-center gap-2 font-bold tracking-[-0.02em] text-sm sm:text-[15px] shrink-0 pl-0.5"
          >
            <img
              src="/images/goltree-logo.png"
              alt="Goltree"
              className="h-8 w-8 rounded-xl object-contain bg-[#141418] p-1 border border-[#C2A773]/25 shrink-0"
            />
            <span className="hidden min-[330px]:inline text-stone-900 dark:text-[#F4F3EF]">
              Gol<span className="text-[#947A49] dark:text-[#C2A773]">tree</span>
            </span>
          </SmartLink>

          {/* Center: Crisp Floating Pill Links (Desktop) */}
          <nav aria-label="Main" className="hidden lg:flex items-center gap-0.5">
            {PRIMARY_LINKS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#9E8453]/16 text-[#856D41] dark:text-[#D4BA87]'
                      : 'text-stone-700 dark:text-[#C4C1B8] hover:bg-stone-200/70 dark:hover:bg-white/[0.06] hover:text-stone-900 dark:hover:text-[#F5F4F0]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Live Quote Pill + Theme Toggle + Auth Actions + Mobile Trigger */}
          <div className="flex items-center gap-1.5 shrink-0">
            {btcPrice !== null && (
              <SmartLink
                href={urls.terminalWith({ symbol: 'BTCUSD' })}
                className="hidden xl:flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full bg-stone-200/70 dark:bg-[#19191F] border border-stone-300/70 dark:border-white/[0.08] text-[11px] font-mono tabular-nums hover:border-[#9E8453]/50 transition-colors"
              >
                <InstrumentIcon symbol="BTCUSD" category="CRYPTO" size="xs" />
                <span className="text-stone-500 dark:text-[#98968F] font-semibold">BTC</span>
                <span className="font-bold text-stone-900 dark:text-[#F1F0EC]">
                  ${btcPrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </span>
              </SmartLink>
            )}

            {xauPrice !== null && (
              <SmartLink
                href={urls.terminalWith({ symbol: 'XAUUSD' })}
                className="hidden 2xl:flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full bg-stone-200/70 dark:bg-[#19191F] border border-stone-300/70 dark:border-white/[0.08] text-[11px] font-mono tabular-nums hover:border-[#9E8453]/50 transition-colors"
              >
                <InstrumentIcon symbol="XAUUSD" category="METALS" size="xs" />
                <span className="text-[#947A49] dark:text-[#C2A773] font-semibold">XAU</span>
                <span className="font-bold text-stone-900 dark:text-[#F1F0EC]">
                  ${xauPrice.toFixed(2)}
                </span>
              </SmartLink>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
              className="h-9 w-9 rounded-full bg-stone-200/75 dark:bg-white/[0.06] border border-stone-300/60 dark:border-white/[0.07] flex items-center justify-center text-[#947A49] dark:text-[#C2A773] hover:border-[#9E8453]/55 transition-colors shrink-0"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {signedIn ? (
              <>
                <SmartLink
                  href={dashboardUrl}
                  className="hidden sm:inline-flex items-center justify-center h-9 px-3.5 rounded-full text-xs font-semibold text-stone-700 dark:text-[#D5D2CA] hover:bg-stone-200/70 dark:hover:bg-white/[0.06] hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap"
                >
                  Dashboard
                </SmartLink>

                <SmartLink href={terminalUrl} className="shrink-0">
                  <Button
                    variant="gold"
                    size="sm"
                    className="rounded-full min-h-[36px] h-9 px-3.5 sm:px-4 text-xs whitespace-nowrap"
                  >
                    Open Terminal
                  </Button>
                </SmartLink>
              </>
            ) : (
              <>
                <SmartLink
                  href={urls.login}
                  className="hidden sm:inline-flex items-center justify-center h-9 px-3.5 rounded-full text-xs font-semibold text-stone-700 dark:text-[#D5D2CA] hover:bg-stone-200/70 dark:hover:bg-white/[0.06] hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap"
                >
                  Log in
                </SmartLink>

                <SmartLink href={urls.register} className="shrink-0">
                  <Button
                    variant="gold"
                    size="sm"
                    className="rounded-full min-h-[36px] h-9 px-3.5 sm:px-4 text-xs whitespace-nowrap"
                  >
                    Open Account
                  </Button>
                </SmartLink>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-expanded={mobileOpen}
              aria-controls="goltree-mobile-sheet"
              aria-label="Open menu"
              className="lg:hidden h-9 w-9 shrink-0 rounded-full bg-stone-200/75 dark:bg-white/[0.06] border border-stone-300/60 dark:border-white/[0.07] flex items-center justify-center text-stone-700 dark:text-[#E5E3DD] hover:border-[#9E8453]/55 transition-colors"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </header>
      </div>

      {/* Mobile Slide-Over Sheet (<lg) */}
      {mobileOpen && (
        <div
          id="goltree-mobile-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className="fixed inset-0 z-50 lg:hidden flex justify-end"
        >
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="relative z-10 w-80 max-w-[88vw] h-full bg-[#FAF9F7] dark:bg-[#111115] border-l border-stone-300/75 dark:border-white/[0.08] flex flex-col shadow-2xl">
            {/* Sheet Top */}
            <div className="flex items-center justify-between px-4 h-16 border-b border-stone-200/90 dark:border-white/[0.07]">
              <SmartLink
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
              </SmartLink>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="h-9 w-9 rounded-full bg-stone-200/80 dark:bg-white/[0.06] flex items-center justify-center text-stone-700 dark:text-[#D5D2CA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sheet Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              {/* Live BTC & XAU Pills */}
              {(btcPrice !== null || xauPrice !== null) && (
                <div className="grid grid-cols-2 gap-2">
                  {btcPrice !== null && (
                    <SmartLink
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
                    </SmartLink>
                  )}
                  {xauPrice !== null && (
                    <SmartLink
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
                    </SmartLink>
                  )}
                </div>
              )}

              {/* Primary Navigation */}
              <div className="divide-y divide-stone-200/80 dark:divide-white/[0.06] border-y border-stone-200/80 dark:border-white/[0.06]">
                {[
                  ...PRIMARY_LINKS,
                  { href: '/status', label: 'System Status' },
                  { href: '/contact', label: 'Contact' },
                ].map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center justify-between py-3 text-sm font-semibold transition-colors ${
                        active
                          ? 'text-[#856D41] dark:text-[#D4BA87]'
                          : 'text-stone-800 dark:text-[#ECEAE4] hover:text-[#947A49] dark:hover:text-[#D4BA87]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        {item.href === '/download' && (
                          <Download className="w-4 h-4 text-[#947A49] dark:text-[#C2A773]" />
                        )}
                        {item.label}
                      </span>
                      <ChevronRight className="w-4 h-4 text-stone-400" />
                    </Link>
                  );
                })}
                <SmartLink
                  href={terminalUrl}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between py-3 text-sm font-semibold text-[#856D41] dark:text-[#D4BA87]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Activity className="w-4 h-4" />
                    Web Terminal
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-70" />
                </SmartLink>
              </div>

              {/* Theme Segmented Control (Light | Dark | System) */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#8E8C84]">
                  Appearance
                </div>
                <div
                  role="group"
                  aria-label="Theme"
                  className="grid grid-cols-3 p-1 rounded-xl bg-stone-200/80 dark:bg-[#19191F] border border-stone-300/70 dark:border-white/[0.08]"
                >
                  {THEME_OPTIONS.map((opt) => {
                    const active = theme === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTheme(opt.value)}
                        className={`h-9 rounded-lg text-xs font-semibold transition-all ${
                          active
                            ? 'goltree-gold-btn shadow-sm'
                            : 'text-stone-600 dark:text-[#98968F] hover:text-stone-900 dark:hover:text-[#F1F0EC]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Download APK quick pill */}
              <a
                href="/downloads/Goltree-v1.0.0.apk"
                download="Goltree-v1.0.0.apk"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#141418] text-[#F4F3EF] border border-[#C2A773]/30"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#E6CE97]">Goltree Mobile v1.0.0</div>
                  <div className="text-[11px] text-[#A4A198] truncate">Direct Android APK · 1.5 MB</div>
                </div>
                <Download className="w-4 h-4 text-[#D4BA87] shrink-0" />
              </a>

              {/* Auth Actions */}
              <div className="pt-1 space-y-2">
                {signedIn ? (
                  <>
                    <SmartLink href={dashboardUrl} onClick={() => setMobileOpen(false)} className="block">
                      <Button variant="secondary" className="w-full rounded-xl">
                        Dashboard
                      </Button>
                    </SmartLink>
                    <SmartLink href={terminalUrl} onClick={() => setMobileOpen(false)} className="block">
                      <Button variant="gold" className="w-full rounded-xl">
                        Open Terminal
                      </Button>
                    </SmartLink>
                  </>
                ) : (
                  <>
                    <SmartLink href={urls.login} onClick={() => setMobileOpen(false)} className="block">
                      <Button variant="secondary" className="w-full rounded-xl">
                        Log in
                      </Button>
                    </SmartLink>
                    <SmartLink href={urls.register} onClick={() => setMobileOpen(false)} className="block">
                      <Button variant="gold" className="w-full rounded-xl">
                        Open Account
                      </Button>
                    </SmartLink>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
