import { handle, ok } from '@/lib/api';
import { ALL_A11Y_LANGUAGES, getCmsAndA11y } from '@/lib/cms';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  const { cms, a11y } = await getCmsAndA11y();
  return ok({
    cms,
    a11y,
    availableLanguages: ALL_A11Y_LANGUAGES,
  });
});
