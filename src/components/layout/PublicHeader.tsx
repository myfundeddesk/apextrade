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
  { href: '/platforms', label: 'Platforms' },
  { href: '/how-it-works', label: 'How it Works' },
  { href: '/rules', label: 'Rules' },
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

function BrandEmblem({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'h-7 w-7 text-[13px] rounded-lg' : 'h-8 w-8 text-[15px] rounded-xl';
  return (
    <span
      className={`${dim} bg-gradient-to-br from-[#D8BE86] via-[#C8AC70] to-[#9E8147] text-[#0B0B0E] border border-[#D8BE86]/45 font-display font-extrabold inline-flex items-center justify-center shadow-[0_2px_8px_-2px_rgba(200,172,112,0.45)] shrink-0 select-none`}
      aria-hidden="true"
    >
      G
    </span>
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
        if (active && data?.user?.id) {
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
          className={`mx-auto max-w-6xl rounded-full bg-[#FCFBFA]/90 dark:bg-[#131317]/90 backdrop-blur-md border border-[#E2DDD2] dark:border-white/[0.075] px-2.5 sm:px-3.5 h-14 flex items-center justify-between gap-2 transition-shadow duration-200 ${
            scrolled
              ? 'shadow-[0_12px_32px_-14px_rgba(23,22,20,0.14)] dark:shadow-[0_14px_36px_-14px_rgba(0,0,0,0.7)]'
              : 'shadow-[0_2px_10px_-4px_rgba(23,22,20,0.06)] dark:shadow-[0_4px_16px_-6px_rgba(0,0,0,0.45)]'
          }`}
        >
          {/* Left: Brand */}
          <SmartLink
            href={urls.landing}
            aria-label="Goltree home"
            className="flex items-center gap-2 font-display font-bold tracking-[-0.025em] text-[15px] sm:text-base shrink-0 pl-0.5"
          >
            <BrandEmblem />
            <span className="hidden min-[330px]:inline text-[#171614] dark:text-[#F4F2EC]">
              Gol<span className="text-[#947840] dark:text-[#D8BE86]">tree</span>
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
                      ? 'bg-[#947840]/10 dark:bg-[#C8AC70]/15 text-[#745B2B] dark:text-[#D8BE86]'
                      : 'text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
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
                className="hidden xl:flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] text-[11px] font-mono tabular-nums hover:border-[#947840]/45 transition-colors"
              >
                <InstrumentIcon symbol="BTCUSD" category="CRYPTO" size="xs" />
                <span className="text-[#6F6B61] dark:text-[#9E9A90] font-semibold">BTC</span>
                <span className="font-bold text-[#171614] dark:text-[#F4F2EC]">
                  ${btcPrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </span>
              </SmartLink>
            )}

            {xauPrice !== null && (
              <SmartLink
                href={urls.terminalWith({ symbol: 'XAUUSD' })}
                className="hidden 2xl:flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] text-[11px] font-mono tabular-nums hover:border-[#947840]/45 transition-colors"
              >
                <InstrumentIcon symbol="XAUUSD" category="METALS" size="xs" />
                <span className="text-[#947840] dark:text-[#D8BE86] font-semibold">XAU</span>
                <span className="font-bold text-[#171614] dark:text-[#F4F2EC]">
                  ${xauPrice.toFixed(2)}
                </span>
              </SmartLink>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
              className="h-9 w-9 rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] flex items-center justify-center text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#806633] dark:hover:text-[#D8BE86] hover:border-[#947840]/40 transition-colors shrink-0 cursor-pointer"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {signedIn ? (
              <>
                <SmartLink
                  href={dashboardUrl}
                  className="hidden sm:inline-flex items-center justify-center h-9 px-3.5 rounded-full text-xs font-semibold text-[#5F5B52] dark:text-[#CFC8B8] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#171614] dark:hover:text-white transition-colors whitespace-nowrap"
                >
                  Dashboard
                </SmartLink>

                <SmartLink href={terminalUrl} className="shrink-0">
                  <Button
                    variant="primary"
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
                  className="hidden sm:inline-flex items-center justify-center h-9 px-3.5 rounded-full text-xs font-semibold text-[#5F5B52] dark:text-[#CFC8B8] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] hover:text-[#171614] dark:hover:text-white transition-colors whitespace-nowrap"
                >
                  Log in
                </SmartLink>

                <SmartLink href={urls.register} className="shrink-0">
                  <Button
                    variant="primary"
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
              className="lg:hidden h-9 w-9 shrink-0 rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] flex items-center justify-center text-[#171614] dark:text-[#F4F2EC] hover:border-[#947840]/45 transition-colors cursor-pointer"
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
            className="fixed inset-0 bg-[#171614]/55 backdrop-blur-sm"
          />
          <div className="relative z-10 w-80 max-w-[88vw] h-full bg-[#FCFBFA] dark:bg-[#131317] border-l border-[#E2DDD2] dark:border-white/[0.075] flex flex-col shadow-2xl">
            {/* Sheet Top */}
            <div className="flex items-center justify-between px-4 h-16 border-b border-[#E2DDD2] dark:border-white/[0.075]">
              <SmartLink
                href={urls.landing}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 font-display font-bold text-base"
              >
                <BrandEmblem size="sm" />
                <span className="text-[#171614] dark:text-[#F4F2EC]">
                  Gol<span className="text-[#947840] dark:text-[#D8BE86]">tree</span>
                </span>
              </SmartLink>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="h-9 w-9 rounded-full bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075] flex items-center justify-center text-[#5F5B52] dark:text-[#CFC8B8] cursor-pointer"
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
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075]"
                    >
                      <InstrumentIcon symbol="BTCUSD" category="CRYPTO" size="xs" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-[#6F6B61] dark:text-[#9E9A90]">BTCUSD</div>
                        <div className="text-xs font-mono font-bold tabular-nums text-[#171614] dark:text-[#F4F2EC] truncate">
                          ${btcPrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </div>
                      </div>
                    </SmartLink>
                  )}
                  {xauPrice !== null && (
                    <SmartLink
                      href={urls.terminalWith({ symbol: 'XAUUSD' })}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075]"
                    >
                      <InstrumentIcon symbol="XAUUSD" category="METALS" size="xs" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-[#947840] dark:text-[#D8BE86]">XAUUSD</div>
                        <div className="text-xs font-mono font-bold tabular-nums text-[#171614] dark:text-[#F4F2EC] truncate">
                          ${xauPrice.toFixed(2)}
                        </div>
                      </div>
                    </SmartLink>
                  )}
                </div>
              )}

              {/* Primary Navigation */}
              <div className="divide-y divide-[#E2DDD2] dark:divide-white/[0.075] border-y border-[#E2DDD2] dark:border-white/[0.075]">
                {[
                  ...PRIMARY_LINKS,
                  { href: '/download', label: 'Download App' },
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
                          ? 'text-[#947840] dark:text-[#D8BE86]'
                          : 'text-[#171614] dark:text-[#F4F2EC] hover:text-[#806633] dark:hover:text-[#D8BE86]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        {item.href === '/download' && (
                          <Download className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
                        )}
                        {item.label}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#9E9A90]" />
                    </Link>
                  );
                })}
                <SmartLink
                  href={terminalUrl}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between py-3 text-sm font-semibold text-[#947840] dark:text-[#D8BE86]"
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
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                  Appearance
                </div>
                <div
                  role="group"
                  aria-label="Theme"
                  className="grid grid-cols-3 p-1 rounded-xl bg-[#EFECE4] dark:bg-[#1A1A20] border border-[#E2DDD2] dark:border-white/[0.075]"
                >
                  {THEME_OPTIONS.map((opt) => {
                    const active = theme === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTheme(opt.value)}
                        className={`h-9 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          active
                            ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] shadow-sm'
                            : 'text-[#5F5B52] dark:text-[#9E9A90] hover:text-[#171614] dark:hover:text-[#F4F2EC]'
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
                href="/downloads/Goltree-v2.1.0.apk"
                download="Goltree-v2.1.0.apk"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl goltree-gold-card hover:border-[#C8AC70]/55 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#F4F2EC]">Goltree Mobile v2.1.0</div>
                  <div className="text-[11px] text-[#9E9A90] truncate">Direct Android APK · Signed release</div>
                </div>
                <Download className="w-4 h-4 text-[#D8BE86] shrink-0" />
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
                      <Button variant="primary" className="w-full rounded-xl">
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
                      <Button variant="primary" className="w-full rounded-xl">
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
