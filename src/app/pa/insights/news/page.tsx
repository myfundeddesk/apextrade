'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { ExternalLink, Newspaper, RefreshCw, Search } from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import {
  Badge,
  Button,
  Card,
  Drawer,
  IconBadge,
  PageHeader,
  SegmentedControl,
  type IconTone,
} from '@/components/ui/AppleUI';
import { formatDateTime } from '@/lib/money';

interface NewsArticle {
  id: string;
  title: string;
  link: string;
  pubDate: string;
  source: string;
  summary: string;
  category: string;
}

function safeFormatDate(raw: string) {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return formatDateTime(d);
}

function categoryStyle(cat: string): {
  tone: IconTone;
  badgeTone: 'blue' | 'green' | 'amber' | 'violet' | 'cyan';
} {
  const norm = cat.toLowerCase();
  if (norm.includes('crypto')) return { tone: 'amber', badgeTone: 'amber' };
  if (norm.includes('forex') || norm.includes('fx')) return { tone: 'emerald', badgeTone: 'green' };
  if (norm.includes('commod') || norm.includes('gold') || norm.includes('metal')) {
    return { tone: 'orange', badgeTone: 'amber' };
  }
  if (norm.includes('stock') || norm.includes('equit') || norm.includes('index')) {
    return { tone: 'violet', badgeTone: 'violet' };
  }
  return { tone: 'blue', badgeTone: 'blue' };
}

export default function MarketNewsPage() {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [active, setActive] = useState<NewsArticle | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ articles: NewsArticle[] }>('/api/market/news');
      setArticles(res.articles || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load market news.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    articles.forEach((a) => {
      if (a.category) set.add(a.category);
    });
    return ['ALL', ...Array.from(set)];
  }, [articles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (category !== 'ALL' && a.category !== category) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.source.toLowerCase().includes(q)
      );
    });
  }, [articles, category, search]);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Market News"
        subtitle="Live headlines aggregated from global financial RSS feeds."
        actions={
          <Button variant="blue" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="overflow-x-auto pb-1 sm:pb-0">
          <SegmentedControl
            value={category}
            onChange={setCategory}
            options={categories.map((c) => ({
              label: c === 'ALL' ? 'All' : c,
              value: c,
            }))}
          />
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search headlines..."
            className="w-full h-10 pl-9 pr-3.5 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.09] text-xs text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
          />
        </div>
      </div>

      {error && (
        <Card className="p-4 border-[#C9626A]/35 bg-[#C9626A]/10">
          <p className="text-sm font-medium text-[#A1454D] dark:text-[#D98289]">{error}</p>
        </Card>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-5 h-28 animate-pulse">
              <div className="h-4 w-3/4 bg-stone-200 dark:bg-[#1A1A20] rounded mb-3" />
              <div className="h-3 w-1/2 bg-stone-200/70 dark:bg-[#1A1A20]/70 rounded" />
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="flex justify-center mb-3">
            <IconBadge tone="amber" size="lg">
              <Newspaper className="w-6 h-6" />
            </IconBadge>
          </div>
          <p className="text-sm font-medium text-stone-500 dark:text-[#98968F]">
            No articles match your filter.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((article) => {
            const style = categoryStyle(article.category);
            return (
              <Card
                key={article.id}
                onClick={() => setActive(article)}
                className="p-5 flex items-start gap-4"
              >
                <IconBadge tone={style.tone} size="md" className="hidden sm:inline-flex mt-0.5">
                  <Newspaper className="w-4 h-4" />
                </IconBadge>
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={style.badgeTone}>{article.category}</Badge>
                      <Badge tone="neutral">{article.source}</Badge>
                    </div>
                    <span className="text-xs text-stone-500 dark:text-[#98968F]">
                      {safeFormatDate(article.pubDate)}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-[#F1F0EC] leading-snug">
                    {article.title}
                  </h3>
                  {article.summary && (
                    <p className="text-xs text-stone-600 dark:text-[#98968F] line-clamp-2 leading-relaxed">
                      {article.summary}
                    </p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Drawer
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={active?.source || 'Article'}
        subtitle={active ? safeFormatDate(active.pubDate) : undefined}
      >
        {active && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={categoryStyle(active.category).badgeTone}>{active.category}</Badge>
              <Badge tone="neutral">{active.source}</Badge>
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
              {active.title}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {active.summary || 'No summary provided by the feed.'}
            </p>
            {active.link && active.link !== '#' && (
              <a
                href={active.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex"
              >
                <Button variant="primary" size="sm">
                  Read Full Article <ExternalLink className="w-3.5 h-3.5" />
                </Button>
              </a>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
