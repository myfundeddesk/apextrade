'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  Fingerprint,
  Globe,
  LineChart,
  Lock,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { Badge, Button, Card, IconBadge } from '@/components/ui/AppleUI';
import { getAppUrls } from '@/lib/urls';

const APK_RELATIVE_PATH = '/downloads/Goltree-v2.3.0.apk';
const APK_CANONICAL_URL = 'https://goltree.com/downloads/Goltree-v2.3.0.apk';
const APK_FILE_NAME = 'Goltree-v2.3.0.apk';
const APK_SIZE_LABEL = '1.69 MB';
const APK_SHA256 =
  '1F:04:24:7D:36:D1:E7:C1:0D:77:BF:16:A0:A7:99:67:9D:DA:8E:88:75:BD:03:32:7C:21:BD:15:C1:0B:40:39';
const APK_FILE_SHA256 =
  '3D620E450E37FBC39FA39BD993A621A963BB93FF47D27F0B24CE1123A665C195';
const IOS_CI_URL = 'https://github.com/myfundeddesk/apextrade/actions/runs/50733300285';

function AndroidIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.523 15.3414a.668.668 0 0 1-.668-.668c0-.368.3-.668.668-.668s.668.3.668.668-.3.668-.668.668m-11.046 0a.668.668 0 0 1-.668-.668c0-.368.3-.668.668-.668s.668.3.668.668-.3.668-.668.668m11.29-6.017 1.337-2.316a.278.278 0 0 0-.102-.38.279.279 0 0 0-.38.102l-1.353 2.345a8.18 8.18 0 0 0-3.269-.678c-1.178 0-2.288.241-3.269.678L9.378 6.73a.279.279 0 0 0-.38-.102.278.278 0 0 0-.102.38l1.337 2.316C7.89 10.606 6.265 13.063 6 15.925h12c-.265-2.862-1.89-5.319-4.233-6.601Z" />
      <path d="M4.5 15.925h15v1.3a.775.775 0 0 1-.775.775H5.275A.775.775 0 0 1 4.5 17.225v-1.3Z" opacity="0.35" />
    </svg>
  );
}

function AppleIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16.365 12.695c-.02-2.063 1.685-3.058 1.762-3.105-.962-1.406-2.458-1.598-2.99-1.62-1.272-.129-2.482.748-3.128.748-.645 0-1.643-.729-2.701-.71-1.39.02-2.671.808-3.388 2.053-1.445 2.507-.37 6.22 1.038 8.255.688.996 1.509 2.114 2.587 2.073 1.037-.041 1.43-.67 2.683-.67 1.253 0 1.608.67 2.705.65 1.118-.02 1.826-1.016 2.51-2.015.792-1.157 1.118-2.277 1.137-2.335-.025-.012-2.195-.843-2.216-3.324ZM14.312 6.63c.572-.693.957-1.656.851-2.618-.824.033-1.822.549-2.413 1.242-.53.612-.994 1.593-.868 2.536.918.071 1.858-.467 2.43-1.16Z" />
    </svg>
  );
}

const IOS_METHODS = [
  {
    id: 'altstore',
    title: 'AltStore',
    badge: 'Recommended',
    steps: [
      'Download the signed or unsigned Goltree .ipa artifact from the GitHub Actions macOS build below.',
      'Install AltServer on macOS or Windows and pair AltStore onto your iPhone over Wi-Fi or USB.',
      'Open AltStore on iOS, tap "+" under My Apps, select Goltree.ipa, and sign in with your Apple ID.',
    ],
  },
  {
    id: 'sideloadly',
    title: 'Sideloadly',
    badge: 'Desktop USB',
    steps: [
      'Connect your iPhone or iPad to your computer via USB and launch Sideloadly.',
      'Drag the Goltree.ipa build into Sideloadly, enter your Apple ID, and click Start.',
      'On iOS go to Settings → General → VPN & Device Management, trust the profile, and launch Goltree.',
    ],
  },
  {
    id: 'testflight',
    title: 'TestFlight',
    badge: 'Beta Channel',
    steps: [
      'Install Apple TestFlight from the App Store on your iPhone or iPad.',
      'When invited to an active Goltree TestFlight beta cohort, tap the invite link on your device.',
      'Automatic over-the-air updates keep you on the latest release without manual re-signing.',
    ],
  },
] as const;

const MOBILE_CAPABILITIES = [
  {
    icon: Fingerprint,
    tone: 'amber' as const,
    title: 'Biometric & Face ID Lock',
    desc: 'Protect live balances, payouts, and one-click order tickets behind native Android biometrics or Apple Face ID.',
  },
  {
    icon: Bell,
    tone: 'emerald' as const,
    title: 'Firebase & APNs Push Alerts',
    desc: 'Receive real-time notifications for filled orders, stop-outs, margin calls, deposit credits, and KYC approvals.',
  },
  {
    icon: Camera,
    tone: 'blue' as const,
    title: 'Camera KYC Upload',
    desc: 'Capture and submit identity documents straight from your phone camera into our encrypted verification vault.',
  },
  {
    icon: LineChart,
    tone: 'violet' as const,
    title: 'Live TradingView Terminal',
    desc: 'Full touch-friendly multi-timeframe charting with synced watchlists, spreads, and instant Buy/Sell execution.',
  },
];

export default function DownloadPage() {
  const [urls, setUrls] = useState(() => getAppUrls(''));
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedSha, setCopiedSha] = useState(false);
  const [copiedFileSha, setCopiedFileSha] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    setUrls(getAppUrls(window.location.host));
  }, []);

  // Generate crisp client-side scannable QR code pointing to canonical APK URL
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(APK_CANONICAL_URL, {
      width: 240,
      margin: 2,
      color: {
        dark: '#0A0A0C',
        light: '#FCFBFA',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      active = false;
    };
  }, []);

  const copyText = async (value: string, setter: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(value);
      setter(true);
      setTimeout(() => setter(false), 2200);
    } catch {
      /* fallback ignore */
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F1EC] dark:bg-[#0A0A0C] text-[#16161A] dark:text-[#F4F2EC] overflow-x-clip hero-mesh">
      <PublicHeader />

      {/* Hero */}
      <section className="border-b border-stone-300/65 dark:border-[#C8AC70]/[0.14]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="amber">Release v2.3.0 · Build 5</Badge>
              <Badge tone="green">SHA-256 Verified</Badge>
              <Badge tone="neutral">com.goltree.app</Badge>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
              Download Goltree for{' '}
              <span className="text-[#947840] dark:text-[#C8AC70]">Android, iOS &amp; Web.</span>
            </h1>
            <p className="text-sm sm:text-base text-[#5E5A52] dark:text-[#9F9B92] leading-relaxed max-w-2xl">
              Now featuring <strong className="text-[#16161A] dark:text-[#F4F2EC]">live foreground &amp; background trade notifications</strong>,{' '}
              on-demand runtime permissions, a refined translucent frosted-glass capsule pill, animated golden
              candlestick splash, and live Dark/Light theme sync across Matte Obsidian &amp; Brushed Champagne-Gold.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={APK_RELATIVE_PATH}
                download={APK_FILE_NAME}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full goltree-gold-btn font-semibold text-sm transition-colors"
              >
                <AndroidIcon className="w-5 h-5" />
                <span>Download Android APK ({APK_SIZE_LABEL})</span>
              </a>
              <a
                href="#ios"
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#FCFBFA] dark:bg-[#131317] border border-stone-300/80 dark:border-[#C8AC70]/25 text-sm font-semibold text-[#16161A] dark:text-[#F4F2EC] hover:border-[#947840]/60 dark:hover:border-[#C8AC70]/55 transition-colors"
              >
                <AppleIcon className="w-5 h-5" />
                <span>iOS (.ipa) Instructions</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16 space-y-12">
        {/* Android Primary Card + Live Scannable QR */}
        <section id="android" className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.75fr] gap-6 items-stretch">
          <Card className="overflow-hidden flex flex-col justify-between bg-[#FCFBFA] dark:bg-[#131317] border-stone-300/75 dark:border-[#C8AC70]/[0.18]">
            <div>
              <div className="h-1.5 w-full bg-gradient-to-r from-[#876D3C] via-[#C8AC70] to-[#876D3C]" />
              <div className="p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="h-12 w-12 rounded-2xl bg-[#0A0A0C] text-[#C8AC70] border border-[#C8AC70]/40 flex items-center justify-center shrink-0">
                      <AndroidIcon className="w-7 h-7" />
                    </div>
                    <div>
                      <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                        Goltree for Android
                      </h2>
                      <p className="text-xs sm:text-sm text-[#6E6A61] dark:text-[#96938B]">
                        Signed release APK · Android 7.0+ · Version 2.3.0 (Build 5)
                      </p>
                    </div>
                  </div>
                  <Badge tone="green">Direct Download</Badge>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-stone-100/80 dark:bg-[#191920] border border-stone-200/80 dark:border-white/[0.06]">
                    <div className="text-[10.5px] text-[#6E6A61] dark:text-[#8E8C84]">Package</div>
                    <div className="font-mono font-bold mt-0.5 truncate">{APK_FILE_NAME}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-stone-100/80 dark:bg-[#191920] border border-stone-200/80 dark:border-white/[0.06]">
                    <div className="text-[10.5px] text-[#6E6A61] dark:text-[#8E8C84]">File Size</div>
                    <div className="font-mono font-bold mt-0.5">{APK_SIZE_LABEL}</div>
                  </div>
                  <div className="col-span-2 sm:col-span-1 p-3 rounded-xl bg-stone-100/80 dark:bg-[#191920] border border-stone-200/80 dark:border-white/[0.06]">
                    <div className="text-[10.5px] text-[#6E6A61] dark:text-[#8E8C84]">Bundle ID</div>
                    <div className="font-mono font-bold mt-0.5 truncate">com.goltree.app</div>
                  </div>
                </div>

                {/* SHA-256 Verification Box */}
                <div className="rounded-2xl bg-stone-100/85 dark:bg-[#0D0D11] border border-stone-300/70 dark:border-[#C8AC70]/[0.16] p-4 space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-600 dark:text-[#C8AC70]">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#347D5F] dark:text-[#6AB896]" />
                        APK File SHA-256
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(APK_FILE_SHA256, setCopiedFileSha)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FCFBFA] dark:bg-[#17171E] border border-stone-300/80 dark:border-[#C8AC70]/25 text-[11px] font-semibold text-[#16161A] dark:text-[#ECEAE4] hover:border-[#947840]/60 dark:hover:border-[#C8AC70]/55 transition-colors"
                      >
                        {copiedFileSha ? (
                          <>
                            <Check className="w-3 h-3 text-[#347D5F] dark:text-[#6AB896]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy File SHA</span>
                          </>
                        )}
                      </button>
                    </div>
                    <code className="block text-[11px] font-mono break-all leading-relaxed text-stone-700 dark:text-[#E2DFD7]">
                      {APK_FILE_SHA256}
                    </code>
                  </div>
                  <div className="border-t border-stone-300/60 dark:border-white/[0.06] pt-2.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10.5px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#96938B]">
                        Signing Cert Fingerprint
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(APK_SHA256, setCopiedSha)}
                        className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-stone-600 dark:text-[#B8B4AA] hover:text-[#947840] dark:hover:text-[#C8AC70] transition-colors"
                      >
                        {copiedSha ? (
                          <>
                            <Check className="w-3 h-3 text-[#347D5F] dark:text-[#6AB896]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy Cert SHA</span>
                          </>
                        )}
                      </button>
                    </div>
                    <code className="block text-[10.5px] font-mono break-all leading-relaxed text-stone-600 dark:text-[#A4A198]">
                      {APK_SHA256}
                    </code>
                  </div>
                </div>

                {/* Android 3-Step Install Guide */}
                <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <li className="p-3.5 rounded-xl bg-stone-100/60 dark:bg-[#18181F] border border-stone-200/70 dark:border-white/[0.06] space-y-1">
                    <div className="font-mono font-bold text-[#947840] dark:text-[#C8AC70]">01 · Download</div>
                    <p className="text-[#5E5A52] dark:text-[#9F9B92] leading-snug">
                      Tap Download APK or scan the QR code on your Android phone.
                    </p>
                  </li>
                  <li className="p-3.5 rounded-xl bg-stone-100/60 dark:bg-[#18181F] border border-stone-200/70 dark:border-white/[0.06] space-y-1">
                    <div className="font-mono font-bold text-[#947840] dark:text-[#C8AC70]">02 · Allow Install</div>
                    <p className="text-[#5E5A52] dark:text-[#9F9B92] leading-snug">
                      If prompted, enable &ldquo;Install unknown apps&rdquo; for your browser or Files app.
                    </p>
                  </li>
                  <li className="p-3.5 rounded-xl bg-stone-100/60 dark:bg-[#18181F] border border-stone-200/70 dark:border-white/[0.06] space-y-1">
                    <div className="font-mono font-bold text-[#947840] dark:text-[#C8AC70]">03 · Sign In</div>
                    <p className="text-[#5E5A52] dark:text-[#9F9B92] leading-snug">
                      Open Goltree v2.3.0, enable instant alerts on demand, and upgrade seamlessly over v2.2.0.
                    </p>
                  </li>
                </ol>
              </div>
            </div>

            <div className="px-6 sm:px-8 py-5 border-t border-stone-200/80 dark:border-[#C8AC70]/[0.12] bg-stone-100/60 dark:bg-[#0D0D11] flex flex-wrap items-center justify-between gap-3">
              <a
                href={APK_RELATIVE_PATH}
                download={APK_FILE_NAME}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full goltree-gold-btn font-semibold text-sm"
              >
                <Download className="w-4 h-4" />
                <span>Download {APK_FILE_NAME}</span>
              </a>
              <button
                type="button"
                onClick={() => copyText(APK_CANONICAL_URL, setCopiedUrl)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5E5A52] dark:text-[#A4A198] hover:text-[#947840] dark:hover:text-[#C8AC70]"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#4DA37E]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Direct URL copied' : 'Copy direct APK URL'}</span>
              </button>
            </div>
          </Card>

          {/* Right: Live Scannable QR Code Card */}
          <Card className="p-6 sm:p-8 flex flex-col items-center justify-center text-center space-y-5 bg-[#FCFBFA] dark:bg-[#131317] border-stone-300/75 dark:border-[#C8AC70]/[0.18]">
            <div className="space-y-1.5">
              <Badge tone="amber">Scan with Phone</Badge>
              <h3 className="text-lg font-bold tracking-tight">Instant QR Download</h3>
              <p className="text-xs text-[#6E6A61] dark:text-[#96938B] max-w-[26ch] mx-auto">
                Point your Android camera here to download <span className="font-mono">{APK_FILE_NAME}</span> directly.
              </p>
            </div>

            <div className="p-3.5 rounded-3xl bg-[#FCFBFA] border border-[#C8AC70]/35 shadow-xl">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code linking to ${APK_CANONICAL_URL}`}
                  width={220}
                  height={220}
                  className="w-52 h-52 sm:w-56 sm:h-56 rounded-xl block"
                />
              ) : (
                <div className="w-52 h-52 sm:w-56 sm:h-56 rounded-xl bg-stone-200 flex items-center justify-center text-xs text-stone-500">
                  Generating QR…
                </div>
              )}
            </div>

            <div className="text-[11px] font-mono text-[#6E6A61] dark:text-[#8E8C84] break-all max-w-[28ch]">
              {APK_CANONICAL_URL}
            </div>
          </Card>
        </section>

        {/* iOS .ipa Section */}
        <section id="ios" className="scroll-mt-24">
          <Card className="overflow-hidden bg-[#FCFBFA] dark:bg-[#131317] border-stone-300/75 dark:border-[#C8AC70]/[0.18]">
            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="h-12 w-12 rounded-2xl bg-[#0A0A0C] text-[#F4F2EC] border border-[#C8AC70]/30 flex items-center justify-center shrink-0">
                    <AppleIcon className="w-7 h-7" />
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                      Goltree for iOS (iPhone &amp; iPad)
                    </h2>
                    <p className="text-xs sm:text-sm text-[#6E6A61] dark:text-[#96938B]">
                      Native .ipa build pipeline via GitHub Actions macOS · Version 2.3.0 (Build 5)
                    </p>
                  </div>
                </div>
                <a
                  href={IOS_CI_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0"
                >
                  <Button variant="gold" size="md" className="rounded-full px-5 w-full md:w-auto">
                    <span>Open macOS Build Artifact</span>
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                </a>
              </div>

              <div className="rounded-2xl bg-stone-100/80 dark:bg-[#0D0D11] border border-stone-300/70 dark:border-[#C8AC70]/[0.14] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#947840] dark:text-[#C8AC70] shrink-0 mt-0.5" />
                  <p className="text-[#5E5A52] dark:text-[#9F9B92] leading-relaxed">
                    Download the latest <code className="font-mono">.ipa</code> package from the verified GitHub Actions macOS runner artifact, then install via <strong className="text-[#16161A] dark:text-[#F4F2EC]">AltStore</strong>, <strong className="text-[#16161A] dark:text-[#F4F2EC]">Sideloadly</strong>, or <strong className="text-[#16161A] dark:text-[#F4F2EC]">TestFlight</strong>.
                  </p>
                </div>
                <span className="font-mono text-[11px] text-[#6E6A61] dark:text-[#8E8C84] whitespace-nowrap">
                  Run #50733300285
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {IOS_METHODS.map((method) => (
                  <div
                    key={method.id}
                    className="rounded-2xl bg-stone-100/70 dark:bg-[#18181F] border border-stone-200/80 dark:border-white/[0.07] p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold">{method.title}</h3>
                      <Badge tone={method.id === 'altstore' ? 'amber' : 'neutral'}>
                        {method.badge}
                      </Badge>
                    </div>
                    <ol className="space-y-2.5 text-xs text-[#5E5A52] dark:text-[#9F9B92] leading-relaxed">
                      {method.steps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="font-mono font-bold text-[#947840] dark:text-[#C8AC70] shrink-0">
                            {i + 1}.
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </section>

        {/* Web / PWA Card */}
        <section>
          <div className="rounded-3xl bg-[#131317] text-[#F4F2EC] border border-[#C8AC70]/30 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#C8AC70]">
                <Globe className="w-4 h-4" />
                <span>Zero-Install Progressive Web App (PWA)</span>
              </div>
              <h2 className="text-2xl font-bold tracking-tight">
                Trade instantly in Chrome, Safari, or Edge.
              </h2>
              <p className="text-xs sm:text-sm text-[#A6A299] leading-relaxed">
                On iPhone Safari tap <strong className="text-[#F4F2EC]">Share → Add to Home Screen</strong>. On Android Chrome tap <strong className="text-[#F4F2EC]">Menu → Install app</strong> for a full-screen app experience synced with your live Goltree theme.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link href={urls.terminal}>
                <Button variant="gold" size="md" className="rounded-full px-5">
                  <span>Launch Web Terminal</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link href={urls.dashboard}>
                <button
                  type="button"
                  className="h-[42px] px-5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-[#C8AC70]/25 text-sm font-semibold text-[#F4F2EC] transition-colors"
                >
                  Client Portal
                </button>
              </Link>
            </div>
          </div>
        </section>

        {/* Mobile Feature Parity Grid */}
        <section className="space-y-6">
          <div className="space-y-2">
            <Badge tone="amber">What&apos;s New in v2.3.0</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Built for fast execution on mobile.
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {MOBILE_CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <Card key={cap.title} className="p-5 space-y-3 bg-[#FCFBFA] dark:bg-[#131317] border-stone-300/75 dark:border-[#C8AC70]/[0.14]">
                  <IconBadge tone={cap.tone} size="md">
                    <Icon className="w-5 h-5" />
                  </IconBadge>
                  <h3 className="text-sm font-bold">{cap.title}</h3>
                  <p className="text-xs text-[#5E5A52] dark:text-[#96938B] leading-relaxed">
                    {cap.desc}
                  </p>
                </Card>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-[#6E6A61] dark:text-[#96938B]">
            <span className="inline-flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-[#947840] dark:text-[#C8AC70]" />
              <span>Need help installing on Android or iOS?</span>
            </span>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1 font-semibold text-[#876D3C] dark:text-[#C8AC70] hover:underline"
            >
              <span>Contact Goltree Support</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
