import { handle, ok } from '@/lib/api';
import { ensureFeedStarted, getAllQuotes, getInstruments } from '@/lib/market/feed';
import type { AccountType } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const GET = handle(async (req: Request) => {
  await ensureFeedStarted();
  const url = new URL(req.url);
  const accountType = (url.searchParams.get('accountType') || 'STANDARD') as AccountType;
  const category = url.searchParams.get('category');
  const q = url.searchParams.get('q')?.trim().toLowerCase();

  let quotes = getAllQuotes(accountType);
  if (category && category !== 'ALL') {
    quotes = quotes.filter((item) => item.category === category);
  }
  if (q) {
    quotes = quotes.filter(
      (item) => item.symbol.toLowerCase().includes(q) || item.name.toLowerCase().includes(q)
    );
  }

  return ok({
    quotes,
    instruments: getInstruments(),
    ts: Date.now(),
  });
});
