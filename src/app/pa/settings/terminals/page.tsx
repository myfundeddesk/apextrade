'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Monitor, Server, Sliders } from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import { LEVERAGE_OPTIONS } from '@/lib/types';
import { Badge, Button, Card, PageHeader, Switch } from '@/components/ui/AppleUI';

interface Preferences {
  defaultTerminal?: 'WEBTRADING' | 'MT5' | 'MT4';
  defaultLeverage?: number;
  oneClickTrading?: boolean;
  soundAlerts?: boolean;
  emailOrderConfirmations?: boolean;
}

const inputCls =
  'w-full h-11 px-3.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.09] text-sm text-stone-900 dark:text-[#F1F0EC] focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773] transition-colors';

export default function TerminalsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [defaultTerminal, setDefaultTerminal] = useState<'WEBTRADING' | 'MT5' | 'MT4'>('WEBTRADING');
  const [defaultLeverage, setDefaultLeverage] = useState<number>(500);
  const [oneClickTrading, setOneClickTrading] = useState(true);
  const [soundAlerts, setSoundAlerts] = useState(true);
  const [emailOrderConfirmations, setEmailOrderConfirmations] = useState(false);

  const loadPrefs = useCallback(async () => {
    try {
      const res = await apiFetch<{ preferences: Preferences }>('/api/auth/me');
      const p = res.preferences || {};
      if (p.defaultTerminal) setDefaultTerminal(p.defaultTerminal);
      if (p.defaultLeverage) setDefaultLeverage(Number(p.defaultLeverage));
      if (typeof p.oneClickTrading === 'boolean') setOneClickTrading(p.oneClickTrading);
      if (typeof p.soundAlerts === 'boolean') setSoundAlerts(p.soundAlerts);
      if (typeof p.emailOrderConfirmations === 'boolean') {
        setEmailOrderConfirmations(p.emailOrderConfirmations);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load preferences.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPrefs();
  }, [loadPrefs]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          preferences: {
            defaultTerminal,
            defaultLeverage,
            oneClickTrading,
            soundAlerts,
            emailOrderConfirmations,
          },
        }),
      });
      setNotice('Terminal preferences saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="Terminals & Preferences"
        subtitle="Configure your default execution terminal, leverage preset, and MetaTrader connection details."
        actions={
          <Link href="/webtrading">
            <Button>
              Launch WebTerminal
              <ArrowUpRight className="w-4 h-4" />
            </Button>
          </Link>
        }
      />

      {error && (
        <div className="rounded-xl border border-[#FF3B30]/30 bg-[#FF3B30]/10 px-4 py-3 text-sm text-[#D70015] dark:text-[#FF453A]">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-[#34C759]/30 bg-[#34C759]/10 px-4 py-3 text-sm text-[#248A3D] dark:text-[#30D158]">
          {notice}
        </div>
      )}

      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <Monitor className="w-5 h-5 text-zinc-700 dark:text-zinc-300" />
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                Goltree WebTerminal
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Browser-native trading workspace with real-time quotes, depth, and one-click execution.
              </p>
            </div>
          </div>
          <Badge tone="green">Live</Badge>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            Zero installation required · Synced directly with your REAL and DEMO accounts.
          </div>
          <Link href="/webtrading">
            <Button variant="secondary" size="sm">
              Open /webtrading
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </Card>

      <Card className="p-6">
        <div className="flex items-center gap-2 mb-5">
          <Sliders className="w-4 h-4 text-zinc-600 dark:text-zinc-400" />
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
            Default Trading Preferences
          </h2>
        </div>

        {loading ? (
          <div className="py-6 text-sm text-zinc-500">Loading preferences…</div>
        ) : (
          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Preferred Terminal
                </label>
                <select
                  value={defaultTerminal}
                  onChange={(e) =>
                    setDefaultTerminal(e.target.value as 'WEBTRADING' | 'MT5' | 'MT4')
                  }
                  className={inputCls}
                >
                  <option value="WEBTRADING">Goltree WebTerminal</option>
                  <option value="MT5">MetaTrader 5 (MT5)</option>
                  <option value="MT4">MetaTrader 4 (MT4)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Default Account Leverage
                </label>
                <select
                  value={defaultLeverage}
                  onChange={(e) => setDefaultLeverage(Number(e.target.value))}
                  className={inputCls}
                >
                  {LEVERAGE_OPTIONS.map((lev) => (
                    <option key={lev} value={lev}>
                      1:{lev}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] border-y border-black/[0.06] dark:border-white/[0.08]">
              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-white">
                    One-Click Order Execution
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Submit market orders immediately without a confirmation dialog.
                  </p>
                </div>
                <Switch checked={oneClickTrading} onChange={setOneClickTrading} />
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-white">
                    Terminal Sound Alerts
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Play subtle audio cues when orders fill or stop-loss/take-profit triggers.
                  </p>
                </div>
                <Switch checked={soundAlerts} onChange={setSoundAlerts} />
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-white">
                    Email Execution Confirmations
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Receive a summary email whenever a position is closed.
                  </p>
                </div>
                <Switch checked={emailOrderConfirmations} onChange={setEmailOrderConfirmations} />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save Preferences'}
              </Button>
            </div>
          </form>
        )}
      </Card>

      <Card className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <Server className="w-4 h-4 text-zinc-600 dark:text-zinc-400" />
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
            MetaTrader Server Setup
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="p-4 rounded-xl bg-stone-200/50 dark:bg-[#1A1A20] border border-stone-300/70 dark:border-white/[0.08] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-stone-900 dark:text-[#F1F0EC]">MetaTrader 5</span>
              <Badge tone="amber">Recommended</Badge>
            </div>
            <p className="text-xs text-stone-500 dark:text-[#98968F]">
              Live Server: <code className="text-stone-900 dark:text-[#F1F0EC]">Goltree-MT5Real</code>
            </p>
            <p className="text-xs text-stone-500 dark:text-[#98968F]">
              Demo Server: <code className="text-stone-900 dark:text-[#F1F0EC]">Goltree-MT5Demo</code>
            </p>
            <p className="text-xs text-stone-500 dark:text-[#98968F]">
              Port: <code className="text-stone-900 dark:text-[#F1F0EC]">443</code>
            </p>
          </div>
          <div className="p-4 rounded-xl bg-stone-200/50 dark:bg-[#1A1A20] border border-stone-300/70 dark:border-white/[0.08] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-stone-900 dark:text-[#F1F0EC]">MetaTrader 4</span>
              <Badge tone="neutral">Legacy</Badge>
            </div>
            <p className="text-xs text-stone-500 dark:text-[#98968F]">
              Live Server: <code className="text-stone-900 dark:text-[#F1F0EC]">Goltree-Real4</code>
            </p>
            <p className="text-xs text-stone-500 dark:text-[#98968F]">
              Demo Server: <code className="text-stone-900 dark:text-[#F1F0EC]">Goltree-Demo4</code>
            </p>
            <p className="text-xs text-stone-500 dark:text-[#98968F]">
              Port: <code className="text-stone-900 dark:text-[#F1F0EC]">443</code>
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
