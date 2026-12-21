'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Mail, ShieldCheck } from 'lucide-react';
import { getAppUrls } from '@/lib/urls';
import { CookieBanner } from '@/components/CookieBanner';

export interface PublicFooterCms {
  supportEmail?: string;
  companyName?: string;
  companyAddress?: string;
  riskDisclaimer?: string;
  socialTwitter?: string;
  socialTelegram?: string;
  socialInstagram?: string;
}

const DEFAULT_FOOTER_CMS: Required<PublicFooterCms> = {
  supportEmail: 'support@goltree.com',
  companyName: 'Goltree Markets Ltd',
  companyAddress: '14 Bishopsgate, London EC2N 4BQ, United Kingdom',
  riskDisclaimer:
    'CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage. You should consider whether you understand how CFDs work and whether you can afford to take the high risk of losing your money.',
  socialTwitter: 'https://x.com/goltree',
  socialTelegram: 'https://t.me/goltree',
  socialInstagram: 'https://instagram.com/goltree',
};

function AndroidMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.523 15.3414a.668.668 0 0 1-.668-.668c0-.368.3-.668.668-.668s.668.3.668.668-.3.668-.668.668m-11.046 0a.668.668 0 0 1-.668-.668c0-.368.3-.668.668-.668s.668.3.668.668-.3.668-.668.668m11.29-6.017 1.337-2.316a.278.278 0 0 0-.102-.38.279.279 0 0 0-.38.102l-1.353 2.345a8.18 8.18 0 0 0-3.269-.678c-1.178 0-2.288.241-3.269.678L9.378 6.73a.279.279 0 0 0-.38-.102.278.278 0 0 0-.102.38l1.337 2.316C7.89 10.606 6.265 13.063 6 15.925h12c-.265-2.862-1.89-5.319-4.233-6.601Z" />
      <path d="M4.5 15.925h15v1.3a.775.775 0 0 1-.775.775H5.275A.775.775 0 0 1 4.5 17.225v-1.3Z" opacity="0.35" />
    </svg>
  );
}

function AppleMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16.365 12.695c-.02-2.063 1.685-3.058 1.762-3.105-.962-1.406-2.458-1.598-2.99-1.62-1.272-.129-2.482.748-3.128.748-.645 0-1.643-.729-2.701-.71-1.39.02-2.671.808-3.388 2.053-1.445 2.507-.37 6.22 1.038 8.255.688.996 1.509 2.114 2.587 2.073 1.037-.041 1.43-.67 2.683-.67 1.253 0 1.608.67 2.705.65 1.118-.02 1.826-1.016 2.51-2.015.792-1.157 1.118-2.277 1.137-2.335-.025-.012-2.195-.843-2.216-3.324ZM14.312 6.63c.572-.693.957-1.656.851-2.618-.824.033-1.822.549-2.413 1.242-.53.612-.994 1.593-.868 2.536.918.071 1.858-.467 2.43-1.16Z" />
    </svg>
  );
}

export function PublicFooter({ cms: cmsProp }: { cms?: PublicFooterCms }) {
  const [urls, setUrls] = useState(() => getAppUrls(''));
  const [fetchedCms, setFetchedCms] = useState<PublicFooterCms | null>(null);

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setUrls(getAppUrls(window.location.host));
  }, []);

  // Fetch CMS settings automatically on public subpages when not passed via props
  useEffect(() => {
    if (cmsProp) return;
    let active = true;
    fetch('/api/cms/public', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.cms) {
          setFetchedCms(data.cms as PublicFooterCms);
        }
      })
      .catch(() => {
        /* use defaults */
      });
    return () => {
      active = false;
    };
  }, [cmsProp]);

  const cms = {
    ...DEFAULT_FOOTER_CMS,
    ...(fetchedCms ?? {}),
    ...(cmsProp ?? {}),
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim();
    if (!clean) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean, source: 'LANDING_FOOTER' }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        alreadySubscribed?: boolean;
        message?: string;
        error?: string;
      } | null;

      if (!res.ok) {
        setFeedback({
          kind: 'error',
          text: data?.error || data?.message || 'Please enter a valid email address and try again.',
        });
      } else if (data?.alreadySubscribed) {
        setFeedback({
          kind: 'info',
          text: data.message || 'You are already subscribed to Goltree market updates.',
        });
      } else {
        setFeedback({
          kind: 'success',
          text: data?.message || 'Subscribed! You will receive Goltree market digests and platform updates.',
        });
        setEmail('');
      }
    } catch {
      setFeedback({
        kind: 'error',
        text: 'Could not subscribe right now. Please try again in a moment.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <footer className="border-t border-[#E2DDD2] dark:border-white/[0.075] bg-[#FCFBFA] dark:bg-[#0F0F12]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-14 pb-10">
          {/* 5 Clean Columns: Brand+Newsletter+Apps (2-col span) + 4 link columns */}
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-6 gap-x-6 gap-y-10 pb-12">
            {/* Column 1: Brand + Newsletter + App Download Badges */}
            <div className="col-span-2 lg:col-span-2 space-y-5">
              <div className="space-y-3">
                <Link
                  href={urls.landing}
                  className="inline-flex items-center gap-2.5 font-display font-bold text-base tracking-[-0.025em]"
                >
                  <span
                    className="h-8 w-8 rounded-xl bg-gradient-to-br from-[#D8BE86] via-[#C8AC70] to-[#9E8147] text-[#0B0B0E] border border-[#D8BE86]/45 font-display font-extrabold text-[15px] inline-flex items-center justify-center shadow-[0_2px_8px_-2px_rgba(200,172,112,0.45)] shrink-0"
                    aria-hidden="true"
                  >
                    G
                  </span>
                  <span className="text-[#171614] dark:text-[#F4F2EC]">
                    Gol<span className="text-[#947840] dark:text-[#D8BE86]">tree</span>
                  </span>
                </Link>
                <p className="text-xs text-[#5F5B52] dark:text-[#9E9A90] leading-relaxed max-w-[38ch]">
                  Multi-asset trading desk for Forex, Gold, Crypto, Indices, and US Equities.{' '}
                  <span className="text-[#6F6B61] dark:text-[#6F6C64]">{cms.companyAddress}</span>
                </p>
              </div>

              {/* Prominent Android & iOS App Download Badges */}
              <div className="space-y-2.5">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                  Mobile Apps · Trade Anywhere
                </div>
                <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2 max-w-md">
                  <a
                    href="/downloads/Goltree-v2.1.0.apk"
                    download="Goltree-v2.1.0.apk"
                    className="group flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#171614] dark:bg-[#1A1A20] text-[#F4F2EC] border border-[#C8AC70]/25 hover:border-[#C8AC70]/60 hover:bg-[#211E18] transition-colors"
                  >
                    <span className="h-8 w-8 rounded-lg bg-[#C8AC70]/15 text-[#D8BE86] flex items-center justify-center shrink-0">
                      <AndroidMark className="w-5 h-5" />
                    </span>
                    <span className="min-w-0 leading-tight">
                      <span className="block text-[11.5px] font-bold truncate group-hover:text-[#D8BE86] transition-colors">
                        Download for Android
                      </span>
                      <span className="block text-[10px] text-[#9E9A90] font-mono truncate">
                        Direct APK · v2.1.0
                      </span>
                    </span>
                  </a>

                  <Link
                    href="/download#ios"
                    className="group flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#F3F1EC] dark:bg-[#1A1A20] text-[#171614] dark:text-[#F4F2EC] border border-[#E2DDD2] dark:border-white/[0.075] hover:border-[#947840]/55 dark:hover:border-[#C8AC70]/45 transition-colors"
                  >
                    <span className="h-8 w-8 rounded-lg bg-[#171614]/8 dark:bg-white/10 text-[#171614] dark:text-white flex items-center justify-center shrink-0">
                      <AppleMark className="w-5 h-5" />
                    </span>
                    <span className="min-w-0 leading-tight">
                      <span className="block text-[11.5px] font-bold truncate group-hover:text-[#806633] dark:group-hover:text-[#D8BE86] transition-colors">
                        Download for iOS
                      </span>
                      <span className="block text-[10px] text-[#6F6B61] dark:text-[#9E9A90] font-mono truncate">
                        iPhone &amp; iPad · v2.1.0
                      </span>
                    </span>
                  </Link>
                </div>
                <Link
                  href="/download"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#745B2B] dark:text-[#D8BE86] hover:underline"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>QR code &amp; SHA-256 verification center</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {/* Working Newsletter Form */}
              <form onSubmit={handleSubscribe} className="space-y-2 max-w-md">
                <label
                  htmlFor="footer-newsletter-email"
                  className="block text-[11px] font-semibold text-[#171614] dark:text-[#CFC8B8]"
                >
                  Weekly market digest &amp; platform updates
                </label>
                <div className="flex flex-col min-[380px]:flex-row gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Mail className="w-3.5 h-3.5 text-[#6F6B61] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="footer-newsletter-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-10 pl-8 pr-3 rounded-xl text-xs bg-[#F3F1EC] dark:bg-[#131317] border border-[#E2DDD2] dark:border-white/[0.075] text-[#171614] dark:text-[#F4F2EC] placeholder:text-[#6F6B61] focus:outline-none focus:border-[#947840] focus:ring-2 focus:ring-[#947840]/15"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-10 px-4 rounded-xl shrink-0 goltree-gold-btn text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Sending…' : 'Subscribe'}
                  </button>
                </div>
                {feedback && (
                  <p
                    role="status"
                    className={`flex items-start gap-1.5 text-[11px] leading-snug ${
                      feedback.kind === 'success'
                        ? 'text-[#067663] dark:text-[#34D399]'
                        : feedback.kind === 'info'
                        ? 'text-[#745B2B] dark:text-[#D8BE86]'
                        : 'text-[#BE123C] dark:text-[#FB7185]'
                    }`}
                  >
                    {feedback.kind === 'success' && (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    )}
                    <span>{feedback.text}</span>
                  </p>
                )}
              </form>
            </div>

            {/* Column 2: Markets */}
            <div className="space-y-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                Markets
              </h3>
              <ul className="space-y-2.5 text-xs text-[#5F5B52] dark:text-[#9E9A90]">
                <li>
                  <Link href="/markets?category=FOREX" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Forex
                  </Link>
                </li>
                <li>
                  <Link href="/markets?category=METALS" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Metals
                  </Link>
                </li>
                <li>
                  <Link href="/markets?category=CRYPTO" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Crypto
                  </Link>
                </li>
                <li>
                  <Link href="/markets?category=INDICES" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Indices
                  </Link>
                </li>
                <li>
                  <Link href="/markets?category=STOCKS" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Stocks
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 3: Platform */}
            <div className="space-y-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                Platform
              </h3>
              <ul className="space-y-2.5 text-xs text-[#5F5B52] dark:text-[#9E9A90]">
                <li>
                  <Link href={urls.terminal} className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Web Terminal
                  </Link>
                </li>
                <li>
                  <Link href={urls.dashboard} className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Client Portal
                  </Link>
                </li>
                <li>
                  <Link href="/download" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Download App
                  </Link>
                </li>
                <li>
                  <Link href="/accounts" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Account Tiers
                  </Link>
                </li>
                <li>
                  <Link href="/platforms" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    API &amp; MT5
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 4: Company */}
            <div className="space-y-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                Company
              </h3>
              <ul className="space-y-2.5 text-xs text-[#5F5B52] dark:text-[#9E9A90]">
                <li>
                  <Link href="/how-it-works" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    How it works
                  </Link>
                </li>
                <li>
                  <Link href="/rules" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Trading Rules
                  </Link>
                </li>
                <li>
                  <Link href="/status" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    System Status
                  </Link>
                </li>
                <li>
                  <Link href="/faq" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    FAQ
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Contact
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 5: Compliance */}
            <div className="space-y-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#6F6B61] dark:text-[#9E9A90]">
                Compliance
              </h3>
              <ul className="space-y-2.5 text-xs text-[#5F5B52] dark:text-[#9E9A90]">
                <li>
                  <Link href="/accessibility" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Accessibility (Alt+A)
                  </Link>
                </li>
                <li>
                  <Link href="/legal" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Legal &amp; Terms
                  </Link>
                </li>
                <li>
                  <Link href="/legal#risk" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Risk Disclosure
                  </Link>
                </li>
                <li>
                  <Link href="/legal#privacy" className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors">
                    Privacy Policy
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Risk Warning + Bottom Bar */}
          <div className="pt-8 border-t border-[#E2DDD2] dark:border-white/[0.075] space-y-4">
            <p className="text-[11px] text-[#6F6B61] dark:text-[#9E9A90] leading-relaxed">
              <strong className="text-[#171614] dark:text-[#CFC8B8]">Risk Warning:</strong>{' '}
              {cms.riskDisclaimer}
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] text-[#6F6B61] dark:text-[#9E9A90]">
              <span>
                © 2024–{new Date().getFullYear()} {cms.companyName}. All rights reserved.
              </span>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {cms.socialTwitter && (
                  <a
                    href={cms.socialTwitter}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors"
                  >
                    X / Twitter
                  </a>
                )}
                {cms.socialTelegram && (
                  <a
                    href={cms.socialTelegram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors"
                  >
                    Telegram
                  </a>
                )}
                {cms.socialInstagram && (
                  <a
                    href={cms.socialInstagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#806633] dark:hover:text-[#D8BE86] transition-colors"
                  >
                    Instagram
                  </a>
                )}
                {cms.supportEmail && (
                  <a
                    href={`mailto:${cms.supportEmail}`}
                    className="text-[#745B2B] dark:text-[#D8BE86] font-medium hover:underline"
                  >
                    {cms.supportEmail}
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </footer>
      <CookieBanner />
    </>
  );
}
