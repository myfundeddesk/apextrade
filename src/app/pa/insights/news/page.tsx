'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { ExternalLink, Newspaper, RefreshCw, Search } from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import {
  Badge,
  Button,
  Card,
  Drawer,
  PageHeader,
  SegmentedControl,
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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader
        title="Market News"
        subtitle="Live headlines aggregated from global financial RSS feeds."
        actions={
          <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <SegmentedControl
          value={category}
          onChange={setCategory}
          options={categories.map((c) => ({
            label: c === 'ALL' ? 'All' : c,
            value: c,
          }))}
        />
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search headlines..."
            className="w-full pl-9 pr-3.5 py-2 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-xs text-zinc-900 dark:text-white focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <Card className="p-4 mb-6 border-[#FF3B30]/30">
          <p className="text-sm text-[#D70015] dark:text-[#FF453A]">{error}</p>
        </Card>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-5 h-28 animate-pulse">
              <div className="h-4 w-3/4 bg-black/[0.06] dark:bg-white/[0.08] rounded mb-3" />
              <div className="h-3 w-1/2 bg-black/[0.04] dark:bg-white/[0.05] rounded" />
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center">
          <Newspaper className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No articles match your filter.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((article) => (
            <Card
              key={article.id}
              onClick={() => setActive(article)}
              className="p-5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone="neutral">{article.source}</Badge>
                  <Badge tone="blue">{article.category}</Badge>
                </div>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {formatDateTime(article.pubDate)}
                </span>
              </div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-white leading-snug">
                {article.title}
              </h3>
              {article.summary && (
                <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                  {article.summary}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      <Drawer
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={active?.source || 'Article'}
        subtitle={active ? formatDateTime(active.pubDate) : undefined}
      >
        {active && (
          <div className="space-y-5">
            <div className="flex items-center gap-2">
              <Badge tone="neutral">{active.source}</Badge>
              <Badge tone="blue">{active.category}</Badge>
            </div>
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-white leading-snug">
              {active.title}
            </h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {active.summary || 'No summary provided by the feed.'}
            </p>
            {active.link && active.link !== '#' && (
              <a
                href={active.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex"
              >
                <Button size="sm">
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
