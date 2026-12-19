import 'server-only';
import { db } from '@/lib/db';

export interface LandingCmsConfig {
  announceEnabled: boolean;
  announceText: string;
  announceCtaText: string;
  announceCtaHref: string;
  heroBadge: string;
  heroTitle: string;
  heroHighlight: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  stat1Value: string;
  stat1Label: string;
  stat2Value: string;
  stat2Label: string;
  stat3Value: string;
  stat3Label: string;
  stat4Value: string;
  stat4Label: string;
  showTicker: boolean;
  showTerminalShowcase: boolean;
  showAccountTiers: boolean;
  showLiveMarkets: boolean;
  showFeatures: boolean;
  supportEmail: string;
  companyName: string;
  companyAddress: string;
  riskDisclaimer: string;
  socialTwitter: string;
  socialTelegram: string;
  socialInstagram: string;
}

export interface AccessibilityConfig {
  enabled: boolean;
  places: {
    public: boolean;
    app: boolean;
    terminal: boolean;
    admin: boolean;
  };
  position: 'left' | 'right';
  offsetPx: number;
  features: {
    translate: boolean;
    readAloud: boolean;
    textSize: boolean;
    lineHeight: boolean;
    letterSpacing: boolean;
    dyslexiaFont: boolean;
    highContrast: boolean;
    readingGuide: boolean;
    bigCursor: boolean;
    highlightLinks: boolean;
    pauseAnimations: boolean;
    colorFilters: boolean;
    profiles: boolean;
  };
  languages: string[];
  statement: string;
  contactEmail: string;
}

export const ALL_A11Y_LANGUAGES = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা' },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்' },
  { code: 'te', name: 'Telugu', native: 'తెలుగు' },
  { code: 'mr', name: 'Marathi', native: 'मराठी' },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'ur', name: 'Urdu', native: 'اردو' },
  { code: 'ar', name: 'Arabic', native: 'العربية' },
  { code: 'es', name: 'Spanish', native: 'Español' },
  { code: 'fr', name: 'French', native: 'Français' },
  { code: 'de', name: 'German', native: 'Deutsch' },
  { code: 'zh-CN', name: 'Chinese', native: '中文' },
  { code: 'ja', name: 'Japanese', native: '日本語' },
] as const;

export const DEFAULT_LANDING_CMS: LandingCmsConfig = {
  announceEnabled: true,
  announceText: 'Zero-commission Raw Spread accounts & 24/7 instant USDT/Card funding now live.',
  announceCtaText: 'Open Account',
  announceCtaHref: '/register',
  heroBadge: 'Institutional Multi-Asset Execution · 0.0 Pip Raw Spreads',
  heroTitle: 'Trade Global Markets with',
  heroHighlight: 'Precision & Matte Luxury.',
  heroSubtitle:
    'Access Forex, Gold, Crypto, Indices, and US Equities on Goltree. Powered by ultra-low latency liquidity, TradingView Advanced Charts, instant withdrawals, and segregated client custody.',
  heroPrimaryCta: 'Start Trading',
  heroSecondaryCta: 'Launch Web Terminal',
  stat1Value: '$4.8T+',
  stat1Label: 'Monthly Liquidity Depth',
  stat2Value: '0.0 pips',
  stat2Label: 'Raw & Zero Spreads',
  stat3Value: '< 18ms',
  stat3Label: 'Avg Order Execution',
  stat4Value: '24 / 7',
  stat4Label: 'Instant Withdrawals',
  showTicker: true,
  showTerminalShowcase: true,
  showAccountTiers: true,
  showLiveMarkets: true,
  showFeatures: true,
  supportEmail: 'support@goltree.com',
  companyName: 'Goltree Markets Ltd',
  companyAddress: '14 Bishopsgate, London EC2N 4BQ, United Kingdom',
  riskDisclaimer:
    'CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage. You should consider whether you understand how CFDs work and whether you can afford to take the high risk of losing your money.',
  socialTwitter: 'https://x.com/goltree',
  socialTelegram: 'https://t.me/goltree',
  socialInstagram: 'https://instagram.com/goltree',
};

export const DEFAULT_A11Y_CONFIG: AccessibilityConfig = {
  enabled: true,
  places: {
    public: true,
    app: true,
    terminal: false,
    admin: true,
  },
  position: 'left',
  offsetPx: 84,
  features: {
    translate: true,
    readAloud: true,
    textSize: true,
    lineHeight: true,
    letterSpacing: true,
    dyslexiaFont: true,
    highContrast: true,
    readingGuide: true,
    bigCursor: true,
    highlightLinks: true,
    pauseAnimations: true,
    colorFilters: true,
    profiles: true,
  },
  languages: ['en', 'hi', 'bn', 'ta', 'te', 'mr', 'gu', 'ar', 'es', 'fr', 'de', 'zh-CN'],
  statement:
    'Goltree is committed to making trading, account management, and market analytics accessible to every trader, including people with low vision, dyslexia, color blindness, motor impairments, or who prefer trading in their native language.',
  contactEmail: 'accessibility@goltree.com',
};

function safeParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function getCmsAndA11y(): Promise<{
  cms: LandingCmsConfig;
  a11y: AccessibilityConfig;
}> {
  try {
    const rows = await db.setting.findMany({
      where: {
        OR: [{ key: { startsWith: 'cms.' } }, { key: { startsWith: 'a11y.' } }],
      },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));

    const cmsRaw = safeParse<Partial<LandingCmsConfig>>(map.get('cms.landing'), {});
    const a11yRaw = safeParse<Partial<AccessibilityConfig>>(map.get('a11y.config'), {});

    const cms: LandingCmsConfig = { ...DEFAULT_LANDING_CMS, ...cmsRaw };
    const a11y: AccessibilityConfig = {
      ...DEFAULT_A11Y_CONFIG,
      ...a11yRaw,
      places: { ...DEFAULT_A11Y_CONFIG.places, ...(a11yRaw.places || {}) },
      features: { ...DEFAULT_A11Y_CONFIG.features, ...(a11yRaw.features || {}) },
      languages:
        Array.isArray(a11yRaw.languages) && a11yRaw.languages.length > 0
          ? Array.from(new Set(['en', ...a11yRaw.languages]))
          : DEFAULT_A11Y_CONFIG.languages,
    };

    return { cms, a11y };
  } catch {
    return { cms: DEFAULT_LANDING_CMS, a11y: DEFAULT_A11Y_CONFIG };
  }
}
