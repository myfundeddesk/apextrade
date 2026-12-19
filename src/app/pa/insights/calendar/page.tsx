'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Calendar, Flame, RefreshCw, Search } from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import {
  Badge,
  Button,
  Card,
  IconBadge,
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

function safeFormatDate(raw: string) {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return formatDateTime(d);
}

function impactTone(impact: string): 'red' | 'amber' | 'blue' | 'neutral' {
  const norm = impact.toLowerCase();
  if (norm === 'high') return 'red';
  if (norm === 'medium') return 'amber';
  if (norm === 'low') return 'blue';
  return 'neutral';
}

function impactDot(impact: string) {
  const norm = impact.toLowerCase();
  if (norm === 'high') return 'bg-rose-500';
  if (norm === 'medium') return 'bg-amber-500';
  if (norm === 'low') return 'bg-blue-500';
  return 'bg-slate-400';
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

  const impactCounts = useMemo(() => {
    let high = 0;
    let medium = 0;
    let low = 0;
    for (const ev of events) {
      const n = ev.impact.toLowerCase();
      if (n === 'high') high += 1;
      else if (n === 'medium') medium += 1;
      else if (n === 'low') low += 1;
    }
    return { high, medium, low };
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
    <div className="max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Economic Calendar"
        subtitle="Scheduled macroeconomic releases and volatility catalysts for the current week."
        actions={
          <Button variant="blue" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      {/* Impact Summary Pills */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Card className="p-2.5 sm:p-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <IconBadge tone="rose" size="sm" className="hidden sm:inline-flex">
              <Flame className="w-4 h-4" />
            </IconBadge>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-stone-500 dark:text-[#98968F] truncate">
                High Impact
              </p>
              <p className="text-lg font-bold text-[#A1454D] dark:text-[#D98289] tabular-nums">
                {loading ? '—' : impactCounts.high}
              </p>
            </div>
          </div>
        </Card>
        <Card className="p-2.5 sm:p-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <IconBadge tone="amber" size="sm" className="hidden sm:inline-flex">
              <Calendar className="w-4 h-4" />
            </IconBadge>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-stone-500 dark:text-[#98968F] truncate">
                Medium
              </p>
              <p className="text-lg font-bold text-[#856D41] dark:text-[#C2A773] tabular-nums">
                {loading ? '—' : impactCounts.medium}
              </p>
            </div>
          </div>
        </Card>
        <Card className="p-2.5 sm:p-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <IconBadge tone="blue" size="sm" className="hidden sm:inline-flex">
              <Calendar className="w-4 h-4" />
            </IconBadge>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-stone-500 dark:text-[#98968F] truncate">
                Low Impact
              </p>
              <p className="text-lg font-bold text-[#425E85] dark:text-[#8AA6CF] tabular-nums">
                {loading ? '—' : impactCounts.low}
              </p>
            </div>
          </div>
        </Card>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="overflow-x-auto pb-1 sm:pb-0">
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
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="h-10 px-3.5 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.09] text-xs font-semibold text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
          >
            {currencies.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Currencies' : c}
              </option>
            ))}
          </select>

          <div className="relative flex-1 sm:flex-none sm:w-56">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search event..."
              className="w-full h-10 pl-9 pr-3.5 rounded-xl bg-[#FAF9F7] dark:bg-[#141418] border border-stone-300/80 dark:border-white/[0.09] text-xs text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773]"
            />
          </div>
        </div>
      </div>

      {error && (
        <Card className="p-4 border-[#C9626A]/35 bg-[#C9626A]/10">
          <p className="text-sm font-medium text-[#A1454D] dark:text-[#D98289]">{error}</p>
        </Card>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-stone-500 dark:text-[#98968F]">
            Loading calendar events...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <div className="flex justify-center mb-3">
              <IconBadge tone="amber" size="lg">
                <Calendar className="w-6 h-6" />
              </IconBadge>
            </div>
            <p className="text-sm font-medium text-stone-500 dark:text-[#98968F]">
              No economic events match your filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[660px]">
              <thead>
                <tr className="border-b border-stone-200/80 dark:border-white/[0.07] bg-stone-200/40 dark:bg-[#1A1A20]/60 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-[#98968F]">
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Currency</th>
                  <th className="py-3 px-4">Impact</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4 text-right">Forecast</th>
                  <th className="py-3 px-4 text-right">Previous</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/70 dark:divide-white/[0.06] text-sm">
                {filtered.map((ev, idx) => (
                  <tr
                    key={`${ev.date}-${ev.country}-${ev.title}-${idx}`}
                    className="hover:bg-stone-200/35 dark:hover:bg-white/[0.025] transition-colors"
                  >
                    <td className="py-3.5 px-4 text-xs text-stone-500 dark:text-[#98968F] whitespace-nowrap tabular-nums">
                      {safeFormatDate(ev.date)}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge tone="cyan">{ev.country}</Badge>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge tone={impactTone(ev.impact)}>
                        <span className={`w-1.5 h-1.5 rounded-full ${impactDot(ev.impact)}`} />
                        {ev.impact}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-stone-900 dark:text-[#F1F0EC]">
                      {ev.title}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-right tabular-nums text-stone-800 dark:text-[#D5D2CA]">
                      {ev.forecast || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-right tabular-nums text-stone-500 dark:text-[#98968F]">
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
