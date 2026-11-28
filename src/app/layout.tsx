import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ThemeProvider } from '@/context/ThemeContext';

export const metadata: Metadata = {
  title: 'ApexTrade — Multi-Asset Trading Platform',
  description:
    'Multi-asset trading accounts, live market execution, instant funding wallets, and real-time analytics.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen antialiased selection:bg-[#0071E3]/20">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
