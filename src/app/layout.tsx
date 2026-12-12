import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/context/ThemeContext';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-goltree',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Goltree — Multi-Asset Trading Platform',
  description:
    'Trade Forex, Gold, Crypto, and Indices with Goltree. Instant funding, live web terminal, and real-time portfolio analytics.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${plusJakarta.variable}`} suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased selection:bg-[#C9972C]/30 selection:text-white">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
