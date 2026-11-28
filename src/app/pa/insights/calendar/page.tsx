'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Calendar, RefreshCw, Search } from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  SegmentedControl,
} from '@/components/ui/AppleUI';
import { formatDateTime } from '@/lib/money';

interface CalendarEvent {
  title: string;
  country: string;
  date: string;
  impact: string;
  forecast: string;
  previous: string;
}

type ImpactFilter = 'All' | 'High' | 'Medium' | 'Low';

function impactTone(impact: string): 'red' | 'amber' | 'neutral' {
  const norm = impact.toLowerCase();
  if (norm === 'high') return 'red';
  if (norm === 'medium') return 'amber';
  return 'neutral';
}

export default function EconomicCalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [impact, setImpact] = useState<ImpactFilter>('All');
  const [currency, setCurrency] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ events: CalendarEvent[] }>('/api/market/calendar');
      setEvents(res.events || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load economic calendar.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const currencies = useMemo(() => {
    const set = new Set<string>();
    events.forEach((ev) => {
      if (ev.country) set.add(ev.country);
    });
    return ['ALL', ...Array.from(set).sort()];
  }, [events]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (impact !== 'All' && ev.impact.toLowerCase() !== impact.toLowerCase()) {
        return false;
      }
      if (currency !== 'ALL' && ev.country !== currency) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.country.toLowerCase().includes(q)
      );
    });
  }, [events, impact, currency, search]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader
        title="Economic Calendar"
        subtitle="Scheduled macroeconomic releases for the current week."
        actions={
          <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <SegmentedControl<ImpactFilter>
          value={impact}
          onChange={setImpact}
          options={[
            { label: 'All Impact', value: 'All' },
            { label: 'High', value: 'High' },
            { label: 'Medium', value: 'Medium' },
            { label: 'Low', value: 'Low' },
          ]}
        />

        <div className="flex items-center gap-2">
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="px-3.5 py-2 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-xs font-medium text-zinc-900 dark:text-white focus:outline-none"
          >
            {currencies.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Currencies' : c}
              </option>
            ))}
          </select>

          <div className="relative w-48 sm:w-56">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search event..."
              className="w-full pl-9 pr-3.5 py-2 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-xs text-zinc-900 dark:text-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {error && (
        <Card className="p-4 mb-6 border-[#FF3B30]/30">
          <p className="text-sm text-[#D70015] dark:text-[#FF453A]">{error}</p>
        </Card>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Loading calendar events...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <Calendar className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              No economic events match your filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Currency</th>
                  <th className="py-3 px-4">Impact</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4 text-right">Forecast</th>
                  <th className="py-3 px-4 text-right">Previous</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07] text-sm">
                {filtered.map((ev, idx) => (
                  <tr
                    key={`${ev.date}-${ev.country}-${ev.title}-${idx}`}
                    className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                  >
                    <td className="py-3.5 px-4 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap tabular-nums">
                      {formatDateTime(ev.date)}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-zinc-900 dark:text-white">
                      {ev.country}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge tone={impactTone(ev.impact)}>{ev.impact}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-zinc-900 dark:text-white">
                      {ev.title}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                      {ev.forecast || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-right tabular-nums text-zinc-500 dark:text-zinc-400">
                      {ev.previous || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
