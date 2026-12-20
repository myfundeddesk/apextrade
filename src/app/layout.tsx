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
    'Trade Forex, Gold, Crypto, and Indices with Goltree. Institutional spreads, live TradingView web terminal, instant funding, and real-time analytics.',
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${plusJakarta.variable}`} suppressHydrationWarning>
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
