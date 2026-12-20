import { handle, ok } from '@/lib/api';
import { ALL_A11Y_LANGUAGES, getCmsAndA11y } from '@/lib/cms';
import { getSetting } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export interface SitePopupConfig {
  id: string;
  enabled: boolean;
  badge: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  tone: 'gold' | 'emerald' | 'crimson' | 'slate';
  places: {
    public: boolean;
    dashboard: boolean;
    terminal: boolean;
  };
}

export interface PromoOffer {
  id: string;
  code: string;
  title: string;
  description: string;
  bonusPct: number;
  maxBonusUsd: number;
  minDepositUsd: number;
  active: boolean;
  expiresAt?: string;
}

export const GET = handle(async () => {
  const [{ cms, a11y }, popup, offers] = await Promise.all([
    getCmsAndA11y(),
    getSetting<SitePopupConfig | null>('popup.active', null),
    getSetting<PromoOffer[]>('offers.campaigns', []),
  ]);

  return ok({
    cms,
    a11y,
    popup,
    offers: Array.isArray(offers) ? offers.filter((o) => o && o.active) : [],
    allOffersCount: Array.isArray(offers) ? offers.length : 0,
    availableLanguages: ALL_A11Y_LANGUAGES,
  });
});
