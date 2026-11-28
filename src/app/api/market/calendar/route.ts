import { handle, ok } from '@/lib/api';

export const dynamic = 'force-dynamic';

interface FFEvent {
  title: string;
  country: string;
  date: string;
  impact: string;
  forecast: string;
  previous: string;
}

let cache: { data: FFEvent[]; at: number } | null = null;

export const GET = handle(async () => {
  if (cache && Date.now() - cache.at < 5 * 60 * 1000) {
    return ok({ events: cache.data, source: 'cache' });
  }
  const res = await fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.json', {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    return ok({ events: cache?.data ?? [], source: 'fallback' });
  }
  const data = (await res.json()) as FFEvent[];
  cache = { data, at: Date.now() };
  return ok({ events: data, source: 'live' });
});
