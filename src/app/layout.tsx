import type { Metadata, Viewport } from 'next';
import { DM_Sans, Host_Grotesk, IBM_Plex_Mono, Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/context/ThemeContext';
import { AccessibilityWidget } from '@/components/AccessibilityWidget';
import { SitePopupBanner } from '@/components/SitePopupBanner';
import { LiveNotificationBridge } from '@/components/LiveNotificationBridge';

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
    'Trade Forex, Gold, Crypto, Indices, and US Equities with Goltree. Matte obsidian institutional experience, live TradingView terminal, instant UPI & crypto funding, and native Android & iOS apps.',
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
    { media: '(prefers-color-scheme: dark)', color: '#0A0A0C' },
    { media: '(prefers-color-scheme: light)', color: '#F3F1EC' },
  ],
};

// Synchronous pre-paint script keeps Dark/Light theme 100% synced across goltree.com, dash, tv, and admin with zero flash.
// Default: Dark Matte Obsidian & Brushed Champagne-Gold.
const THEME_BOOT_SCRIPT = `(function(){try{document.cookie='gt_theme_v2=; path=/; max-age=0';if(location.hostname.indexOf('goltree.com')!==-1){document.cookie='gt_theme_v2=; path=/; domain=.goltree.com; max-age=0';}var m=document.cookie.match(/(?:^|;\\s*)gt_theme=([^;]+)/);var p=m?decodeURIComponent(m[1]):(localStorage.getItem('goltree-theme')||'dark');var a=p==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):(p==='light'?'light':'dark');var r=document.documentElement;r.classList.toggle('dark',a==='dark');r.setAttribute('data-theme',a);r.style.colorScheme=a;}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const fontVars = `${dmSans.variable} ${hostGrotesk.variable} ${inter.variable} ${ibmPlexMono.variable} ${jetbrainsMono.variable}`;
  return (
    <html lang="en" className={`dark ${fontVars}`} data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen font-sans antialiased selection:bg-[#C8AC70]/30 selection:text-[#F4F2EC]">
        <ThemeProvider>
          {children}
          <LiveNotificationBridge />
          <SitePopupBanner />
          <AccessibilityWidget />
        </ThemeProvider>
      </body>
    </html>
  );
}
