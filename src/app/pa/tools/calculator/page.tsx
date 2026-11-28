'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calculator, RefreshCw } from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import {
  ACCOUNT_TYPES,
  CATEGORY_LABEL,
  CATEGORY_MAX_LEVERAGE,
  LEVERAGE_OPTIONS,
  type AccountType,
  type InstrumentCategory,
} from '@/lib/types';
import { Badge, Button, Card, PageHeader } from '@/components/ui/AppleUI';

interface QuoteItem {
  symbol: string;
  name: string;
  category: InstrumentCategory;
  digits: number;
  bid: number;
  ask: number;
  mid: number;
  spread: number;
  marketOpen: boolean;
}

interface InstrumentItem {
  symbol: string;
  name: string;
  category: InstrumentCategory;
  baseCurrency: string;
  quoteCurrency: string;
  digits: number;
  contractSize: number;
  minLot: number;
  maxLot: number;
  lotStep: number;
  baseSpread: number;
  tradingHours: string;
}

interface QuotesResponse {
  quotes: QuoteItem[];
  instruments: InstrumentItem[];
  ts: number;
}

const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-black/50 border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-white transition-colors';

function pipSizeForDigits(digits: number) {
  if (digits === 5 || digits === 4) return 0.0001;
  if (digits === 3 || digits === 2) return 0.01;
  return Math.pow(10, -digits);
}

export default function CalculatorPage() {
  const [accountType, setAccountType] = useState<AccountType>('STANDARD');
  const [symbol, setSymbol] = useState('EURUSD');
  const [lots, setLots] = useState('1.00');
  const [leverage, setLeverage] = useState<number>(500);

  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [instruments, setInstruments] = useState<InstrumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadQuotes = useCallback(async (acct: AccountType) => {
    try {
      const res = await apiFetch<QuotesResponse>(
        `/api/market/quotes?accountType=${encodeURIComponent(acct)}`
      );
      setQuotes(res.quotes);
      setInstruments(res.instruments);
      if (res.instruments.length > 0 && !res.instruments.some((i) => i.symbol === symbol)) {
        setSymbol(res.instruments[0].symbol);
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load live quotes.');
    } finally {
      setLoading(false);
    }
  }, [symbol]);

  useEffect(() => {
    loadQuotes(accountType);
  }, [accountType, loadQuotes]);

  const selectedInst = useMemo(
    () => instruments.find((i) => i.symbol === symbol) || instruments[0] || null,
    [instruments, symbol]
  );

  const selectedQuote = useMemo(
    () => quotes.find((q) => q.symbol === (selectedInst?.symbol || symbol)) || null,
    [quotes, selectedInst, symbol]
  );

  const calc = useMemo(() => {
    if (!selectedInst || !selectedQuote) return null;
    const lotNum = Math.max(0, Number(lots) || 0);
    const catMax = CATEGORY_MAX_LEVERAGE[selectedInst.category] || 200;
    const effectiveLev = Math.min(leverage, ACCOUNT_TYPES[accountType].maxLeverage, catMax);

    // Convert quote currency to USD using live quotes when available
    const quoteToUsd = (ccy: string): number => {
      if (ccy === 'USD' || ccy === 'USDT') return 1;
      const direct = quotes.find((q) => q.symbol === `${ccy}USD`);
      if (direct && direct.mid > 0) return direct.mid;
      const inverse = quotes.find((q) => q.symbol === `USD${ccy}`);
      if (inverse && inverse.mid > 0) return 1 / inverse.mid;
      return 1;
    };

    const notionalQuote = lotNum * selectedInst.contractSize * selectedQuote.mid;
    const notionalUsd =
      selectedInst.baseCurrency === 'USD'
        ? lotNum * selectedInst.contractSize
        : notionalQuote * quoteToUsd(selectedInst.quoteCurrency);

    const marginUsd = effectiveLev > 0 ? notionalUsd / effectiveLev : 0;
    const pipSize = pipSizeForDigits(selectedInst.digits);
    const pipValueUsd = lotNum * selectedInst.contractSize * pipSize * quoteToUsd(selectedInst.quoteCurrency);
    const spreadCostUsd =
      lotNum * selectedInst.contractSize * selectedQuote.spread * quoteToUsd(selectedInst.quoteCurrency);
    const commissionRoundTurnUsd =
      2 * lotNum * (ACCOUNT_TYPES[accountType].commissionPerLotCents / 100);

    return {
      effectiveLev,
      catMax,
      notionalUsd,
      marginUsd,
      pipSize,
      pipValueUsd,
      spreadCostUsd,
      commissionRoundTurnUsd,
      totalEntryCostUsd: spreadCostUsd + commissionRoundTurnUsd,
    };
  }, [selectedInst, selectedQuote, lots, leverage, accountType, quotes]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="Margin & Pip Calculator"
        subtitle="Real-time margin, pip value, spread cost, and commission using live market quotes."
        actions={
          <Button variant="secondary" size="sm" onClick={() => loadQuotes(accountType)}>
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Quotes
          </Button>
        }
      />

      {error && (
        <div className="rounded-xl border border-[#FF3B30]/30 bg-[#FF3B30]/10 px-4 py-3 text-sm text-[#D70015] dark:text-[#FF453A]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="p-6 lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2 mb-1">
            <Calculator className="w-4 h-4 text-zinc-600 dark:text-zinc-400" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Parameters</h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Account Type
            </label>
            <select
              value={accountType}
              onChange={(e) => setAccountType(e.target.value as AccountType)}
              className={inputCls}
            >
              {Object.values(ACCOUNT_TYPES).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.group})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Instrument
            </label>
            <select
              value={selectedInst?.symbol || symbol}
              onChange={(e) => setSymbol(e.target.value)}
              disabled={loading || instruments.length === 0}
              className={inputCls}
            >
              {instruments.map((inst) => (
                <option key={inst.symbol} value={inst.symbol}>
                  {inst.symbol} — {inst.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Volume (Lots)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max="100"
                value={lots}
                onChange={(e) => setLots(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Leverage
              </label>
              <select
                value={leverage}
                onChange={(e) => setLeverage(Number(e.target.value))}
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

          {selectedInst && selectedQuote && (
            <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-500 dark:text-zinc-400">
                <span>Category</span>
                <span className="text-zinc-900 dark:text-white font-medium">
                  {CATEGORY_LABEL[selectedInst.category] || selectedInst.category}
                </span>
              </div>
              <div className="flex justify-between text-zinc-500 dark:text-zinc-400">
                <span>Contract Size</span>
                <span className="text-zinc-900 dark:text-white font-medium tabular-nums">
                  {selectedInst.contractSize.toLocaleString()} {selectedInst.baseCurrency}
                </span>
              </div>
              <div className="flex justify-between text-zinc-500 dark:text-zinc-400">
                <span>Live Bid / Ask</span>
                <span className="text-zinc-900 dark:text-white font-mono tabular-nums">
                  {selectedQuote.bid.toFixed(selectedInst.digits)} /{' '}
                  {selectedQuote.ask.toFixed(selectedInst.digits)}
                </span>
              </div>
            </div>
          )}
        </Card>

        <Card className="p-6 lg:col-span-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                Calculation Breakdown
              </h2>
              {selectedQuote && (
                <Badge tone={selectedQuote.marketOpen ? 'green' : 'amber'}>
                  {selectedQuote.marketOpen ? 'Market Open' : 'Market Closed'}
                </Badge>
              )}
            </div>

            {loading || !calc ? (
              <div className="py-12 text-center text-sm text-zinc-500">
                Loading live market specifications…
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-black/40 border border-black/[0.06] dark:border-white/[0.08]">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">Required Margin</p>
                  <p className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
                    {formatUsdCents(Math.round(calc.marginUsd * 100))}
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    Effective leverage 1:{calc.effectiveLev} (cap 1:{calc.catMax})
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-black/40 border border-black/[0.06] dark:border-white/[0.08]">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">Pip Value</p>
                  <p className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
                    {formatUsdCents(Math.round(calc.pipValueUsd * 100))}
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    1 pip = {calc.pipSize} price movement
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-black/40 border border-black/[0.06] dark:border-white/[0.08]">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">Spread Cost</p>
                  <p className="text-xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
                    {formatUsdCents(Math.round(calc.spreadCostUsd * 100))}
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    Live spread {selectedQuote?.spread.toFixed(selectedInst?.digits ?? 5)}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#F5F5F7] dark:bg-black/40 border border-black/[0.06] dark:border-white/[0.08]">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">Round-Turn Commission</p>
                  <p className="text-xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
                    {formatUsdCents(Math.round(calc.commissionRoundTurnUsd * 100))}
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    {ACCOUNT_TYPES[accountType].commissionPerLotCents === 0
                      ? 'Zero commission account'
                      : `${formatUsdCents(ACCOUNT_TYPES[accountType].commissionPerLotCents)} per lot / side`}
                  </p>
                </div>
              </div>
            )}
          </div>

          {calc && (
            <div className="mt-6 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span>Notional Position Value: {formatUsdCents(Math.round(calc.notionalUsd * 100))}</span>
              <span>
                Est. Total Execution Cost: {formatUsdCents(Math.round(calc.totalEntryCostUsd * 100))}
              </span>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
