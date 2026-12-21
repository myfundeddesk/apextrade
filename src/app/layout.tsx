import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/context/ThemeContext';
import { AccessibilityWidget } from '@/components/AccessibilityWidget';
import { SitePopupBanner } from '@/components/SitePopupBanner';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-goltree',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Goltree — Multi-Asset Trading Platform',
  description:
    'Trade Forex, Gold, Crypto, and Indices with Goltree. Institutional spreads, live TradingView web terminal, instant funding, mobile apps for Android & iOS, and real-time analytics.',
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
    { media: '(prefers-color-scheme: dark)', color: '#0C0C0E' },
    { media: '(prefers-color-scheme: light)', color: '#F2F1EE' },
  ],
};

// Synchronous pre-paint script keeps Dark/Light theme 100% synced across goltree.com, dash, tv, and admin with zero flash
const THEME_BOOT_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)gt_theme=([^;]+)/);var p=m?decodeURIComponent(m[1]):(localStorage.getItem('goltree-theme')||'dark');var a=p==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):(p==='light'?'light':'dark');var r=document.documentElement;r.classList.toggle('dark',a==='dark');r.setAttribute('data-theme',a);r.style.colorScheme=a;}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${plusJakarta.variable}`} data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen font-sans antialiased selection:bg-[#C2A773]/30 selection:text-white">
        <ThemeProvider>
          {children}
          <SitePopupBanner />
          <AccessibilityWidget />
        </ThemeProvider>
      </body>
    </html>
  );
}
