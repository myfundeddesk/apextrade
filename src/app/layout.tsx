import type { Metadata, Viewport } from 'next';
import { DM_Sans, Host_Grotesk, IBM_Plex_Mono, Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/context/ThemeContext';
import { AccessibilityWidget } from '@/components/AccessibilityWidget';
import { SitePopupBanner } from '@/components/SitePopupBanner';

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans-loaded',
  display: 'swap',
});

const hostGrotesk = Host_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-display-loaded',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter-loaded',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono-loaded',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jbmono-loaded',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Goltree — Multi-Asset Trading Platform',
  description:
    'Trade Forex, Gold, Crypto, Indices, and Equities with Goltree. Institutional spreads, live TradingView terminal, instant UPI & crypto funding, and native Android & iOS apps.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.png', type: 'image/png', sizes: '64x64' },
      { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F4F7FC' },
    { media: '(prefers-color-scheme: dark)', color: '#080D18' },
  ],
};

// Light-first synchronous pre-paint script (v2 cookie key so users immediately receive the fresh Light-First Royal Cobalt theme across all subdomains)
const THEME_BOOT_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)gt_theme_v2=([^;]+)/);var p=m?decodeURIComponent(m[1]):(localStorage.getItem('goltree-theme-v2')||'light');var a=p==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):(p==='dark'?'dark':'light');var r=document.documentElement;r.classList.toggle('dark',a==='dark');r.setAttribute('data-theme',a);r.style.colorScheme=a;}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const fontVars = `${dmSans.variable} ${hostGrotesk.variable} ${inter.variable} ${ibmPlexMono.variable} ${jetbrainsMono.variable}`;
  return (
    <html lang="en" className={fontVars} data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen font-sans antialiased selection:bg-[#2563EB]/20 selection:text-[#0B1528] dark:selection:text-white">
        <ThemeProvider>
          {children}
          <SitePopupBanner />
          <AccessibilityWidget />
        </ThemeProvider>
      </body>
    </html>
  );
}
