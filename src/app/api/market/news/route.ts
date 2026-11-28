import { XMLParser } from 'fast-xml-parser';
import { handle, ok } from '@/lib/api';

export const dynamic = 'force-dynamic';

export interface NewsArticle {
  id: string;
  title: string;
  link: string;
  pubDate: string;
  source: string;
  summary: string;
  category: string;
}

let cache: { items: NewsArticle[]; at: number } | null = null;

const FEEDS = [
  { url: 'https://www.fxstreet.com/rss/news', source: 'FXStreet', category: 'Forex' },
  { url: 'https://feeds.finance.yahoo.com/rss/2.0/headline?s=GC=F,EURUSD=X,BTC-USD&region=US&lang=en-US', source: 'Yahoo Finance', category: 'Markets' },
  { url: 'https://www.coindesk.com/arc/outboundfeeds/rss/', source: 'CoinDesk', category: 'Crypto' },
];

function stripHtml(raw: string) {
  return raw.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

export const GET = handle(async () => {
  if (cache && Date.now() - cache.at < 5 * 60 * 1000) {
    return ok({ articles: cache.items, source: 'cache' });
  }

  const parser = new XMLParser({ ignoreAttributes: false });
  const results: NewsArticle[] = [];

  await Promise.all(
    FEEDS.map(async (feed) => {
      try {
        const res = await fetch(feed.url, {
          headers: { 'User-Agent': 'Mozilla/5.0 (ApexTrade News Reader)' },
          cache: 'no-store',
          signal: AbortSignal.timeout(6000),
        });
        if (!res.ok) return;
        const xml = await res.text();
        const parsed = parser.parse(xml);
        const items = parsed?.rss?.channel?.item ?? [];
        const list = Array.isArray(items) ? items : [items];
        for (const item of list.slice(0, 12)) {
          if (!item?.title) continue;
          results.push({
            id: String(item.guid?.['#text'] || item.guid || item.link || item.title),
            title: stripHtml(String(item.title)),
            link: String(item.link || '#'),
            pubDate: String(item.pubDate || new Date().toISOString()),
            source: feed.source,
            summary: stripHtml(String(item.description || '')).slice(0, 260),
            category: feed.category,
          });
        }
      } catch {
        /* ignore individual feed timeout */
      }
    })
  );

  results.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
  if (results.length) {
    cache = { items: results, at: Date.now() };
  }
  return ok({ articles: results.length ? results : cache?.items ?? [], source: 'live' });
});
