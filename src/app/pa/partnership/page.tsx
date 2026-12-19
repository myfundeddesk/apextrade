'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Users, Wallet } from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import { Badge, Button, Card, PageHeader } from '@/components/ui/AppleUI';

interface ReferralUser {
  id: string;
  firstName: string;
  lastName: string;
  createdAt: string;
  kycStatus: string;
}

interface CommissionRow {
  id: string;
  symbol: string;
  volume: number;
  amountCents: number;
  paidOut: boolean;
  createdAt: string;
}

interface PartnershipResponse {
  referralCode: string;
  referralCount: number;
  totalLots: number;
  totalEarnedCents: number;
  unpaidCents: number;
  referrals: ReferralUser[];
  commissions: CommissionRow[];
}

export default function PartnershipPage() {
  const [data, setData] = useState<PartnershipResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await apiFetch<PartnershipResponse>('/api/partnership');
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load partnership data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleClaim() {
    setClaiming(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ creditedCents: number }>('/api/partnership', { method: 'POST' });
      setNotice(`${formatUsdCents(res.creditedCents)} credited to your Funding Wallet.`);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to claim commissions.');
    } finally {
      setClaiming(false);
    }
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://goltree.com';
  const referralUrl = data ? `${origin}/register?ref=${data.referralCode}` : '';

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Partnership & Referrals"
        subtitle="Earn $3.00 per standard lot traded by clients you refer on REAL accounts."
        actions={
          <Button
            disabled={claiming || !data || data.unpaidCents <= 0}
            onClick={handleClaim}
          >
            <Wallet className="w-4 h-4" />
            {claiming
              ? 'Claiming…'
              : data && data.unpaidCents > 0
              ? `Claim ${formatUsdCents(data.unpaidCents)}`
              : 'Nothing to Claim'}
          </Button>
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

      {/* Referral Link */}
      <Card className="p-5 sm:p-6">
        <p className="text-xs font-medium text-stone-500 dark:text-[#98968F] mb-2">
          Your Partner Referral Link
        </p>
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <code className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/70 dark:border-white/[0.09] text-xs sm:text-sm font-mono text-stone-900 dark:text-[#F1F0EC] truncate">
            {loading ? 'Loading…' : referralUrl}
          </code>
          <Button
            variant="secondary"
            disabled={!referralUrl}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(referralUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              } catch {
                setError('Clipboard unavailable. Copy the referral link manually.');
              }
            }}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied' : 'Copy Link'}
          </Button>
        </div>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4 sm:p-5">
          <p className="text-xs text-stone-500 dark:text-[#98968F]">Referred Clients</p>
          <p className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-[#F1F0EC] mt-1 tabular-nums">
            {data?.referralCount ?? 0}
          </p>
        </Card>
        <Card className="p-4 sm:p-5">
          <p className="text-xs text-stone-500 dark:text-[#98968F]">Total Traded Volume</p>
          <p className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-[#F1F0EC] mt-1 tabular-nums">
            {data ? `${(data.totalLots ?? 0).toFixed(2)} lots` : '0.00 lots'}
          </p>
        </Card>
        <Card className="p-4 sm:p-5">
          <p className="text-xs text-stone-500 dark:text-[#98968F]">Total Earned</p>
          <p className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-[#F1F0EC] mt-1 tabular-nums">
            {formatUsdCents(data?.totalEarnedCents ?? 0)}
          </p>
        </Card>
        <Card className="p-4 sm:p-5">
          <p className="text-xs text-stone-500 dark:text-[#98968F]">Unpaid Balance</p>
          <p className="text-xl sm:text-2xl font-bold text-[#9A8050] dark:text-[#C2A773] mt-1 tabular-nums">
            {formatUsdCents(data?.unpaidCents ?? 0)}
          </p>
        </Card>
      </div>

      {/* Referrals & Commissions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="overflow-hidden">
          <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center gap-2">
            <Users className="w-4 h-4 text-zinc-500" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Referred Clients</h2>
          </div>
          {!data || data.referrals.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No referred clients yet. Share your link above to start earning.
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {data.referrals.map((r) => (
                <div key={r.id} className="px-6 py-3.5 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-zinc-900 dark:text-white">
                      {r.firstName} {r.lastName}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Joined {formatDateTime(r.createdAt)}
                    </p>
                  </div>
                  <Badge tone={r.kycStatus === 'APPROVED' ? 'green' : 'neutral'}>
                    KYC: {r.kycStatus}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="overflow-hidden">
          <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08]">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
              Commission Ledger
            </h2>
          </div>
          {!data || data.commissions.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No commissions recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {data.commissions.map((c) => (
                <div key={c.id} className="px-6 py-3.5 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-zinc-900 dark:text-white">
                      {c.symbol} · {c.volume.toFixed(2)} lots
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {formatDateTime(c.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white tabular-nums">
                      {formatUsdCents(c.amountCents)}
                    </p>
                    <Badge tone={c.paidOut ? 'green' : 'amber'}>
                      {c.paidOut ? 'Paid' : 'Unpaid'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
