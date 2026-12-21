import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/context/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'var(--font-sans-loaded)',
          '"DM Sans"',
          'var(--font-inter-loaded)',
          '"Inter"',
          'system-ui',
          '-apple-system',
          '"Segoe UI"',
          'sans-serif',
        ],
        display: [
          'var(--font-display-loaded)',
          '"Host Grotesk"',
          'var(--font-sans-loaded)',
          '"DM Sans"',
          'system-ui',
          'sans-serif',
        ],
        mono: [
          'var(--font-mono-loaded)',
          '"IBM Plex Mono"',
          'var(--font-jbmono-loaded)',
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Consolas',
          'monospace',
        ],
      },
      colors: {
        apple: {
          blue: '#0071E3',
          blueDark: '#0A84FF',
          green: '#34C759',
          greenDark: '#30D158',
          red: '#FF3B30',
          redDark: '#FF453A',
          amber: '#FF9500',
          amberDark: '#FF9F0A',
          indigo: '#5856D6',
          indigoDark: '#5E5CE6',
          canvas: '#F5F5F7',
          canvasDark: '#000000',
          surface: '#FFFFFF',
          surfaceDark: '#1C1C1E',
          elevatedDark: '#2C2C2E',
        },
      },
      boxShadow: {
        'apple-sm': '0 2px 8px -2px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.03)',
        'apple-md': '0 8px 24px -4px rgba(0, 0, 0, 0.06), 0 2px 6px -1px rgba(0, 0, 0, 0.03)',
        'apple-lg': '0 20px 44px -8px rgba(0, 0, 0, 0.12), 0 4px 12px -2px rgba(0, 0, 0, 0.05)',
        'apple-dark': '0 12px 36px -6px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.375rem',
        '4xl': '1.75rem',
      },
    },
  },
  plugins: [],
};

export default config;
