'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  History,
  Key,
  LifeBuoy,
  Lock,
  Mail,
  Megaphone,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import type {
  AdminAccountRow,
  AdminApiKey,
  AdminAuditLog,
  AdminClosedPosition,
  AdminCommission,
  AdminSecurityStatus,
  AdminTicket,
  AdminTx,
  AdminUser,
} from './types';
import {
  DangerReasonModal,
  exportCsv,
  saveAdminSettings,
  type DangerModalConfig,
} from './FullControlModals';

/* ============================================================================
 * 1. PARTNERSHIPS & API KEYS WORKSPACE
 * ============================================================================ */
export function PartnersWorkspace({
  commissions,
  apiKeys,
  compact,
  onRefresh,
  onFlash,
  onOpenUser360,
}: {
  commissions: AdminCommission[];
  apiKeys: AdminApiKey[];
  compact: boolean;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
  onOpenUser360: (userId: string) => void;
}) {
  const [subTab, setSubTab] = useState<'COMMISSIONS' | 'API_KEYS'>('COMMISSIONS');
  const [query, setQuery] = useState('');
  const [commFilter, setCommFilter] = useState<'ALL' | 'UNPAID' | 'PAID'>('ALL');
  const [keyFilter, setKeyFilter] = useState<'ALL' | 'ACTIVE' | 'REVOKED'>('ALL');
  const [dangerModal, setDangerModal] = useState<DangerModalConfig | null>(null);

  const cellPy = compact ? 'py-2' : 'py-3';

  const filteredCommissions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return commissions.filter((c) => {
      if (commFilter === 'UNPAID' && c.paidOut) return false;
      if (commFilter === 'PAID' && !c.paidOut) return false;
      if (!q) return true;
      return (
        c.partner.email.toLowerCase().includes(q) ||
        `${c.partner.firstName} ${c.partner.lastName}`.toLowerCase().includes(q) ||
        (c.partner.referralCode || '').toLowerCase().includes(q) ||
        c.referredUser.email.toLowerCase().includes(q) ||
        String(c.positionTicket).includes(q)
      );
    });
  }, [commissions, query, commFilter]);

  const filteredKeys = useMemo(() => {
    const q = query.trim().toLowerCase();
    return apiKeys.filter((k) => {
      const revoked = Boolean(k.revokedAt);
      if (keyFilter === 'ACTIVE' && revoked) return false;
      if (keyFilter === 'REVOKED' && !revoked) return false;
      if (!q) return true;
      const email = (k.user?.email || k.userEmail || '').toLowerCase();
      return (
        k.name.toLowerCase().includes(q) ||
        k.prefix.toLowerCase().includes(q) ||
        email.includes(q) ||
        k.permissions.toLowerCase().includes(q)
      );
    });
  }, [apiKeys, query, keyFilter]);

  const totalEarnedCents = commissions.reduce((s, c) => s + c.amountCents, 0);
  const unpaidCents = commissions
    .filter((c) => !c.paidOut)
    .reduce((s, c) => s + c.amountCents, 0);
  const paidCents = commissions
    .filter((c) => c.paidOut)
    .reduce((s, c) => s + c.amountCents, 0);
  const totalVolume = commissions.reduce((s, c) => s + c.volume, 0);

  const askToggleCommission = (c: AdminCommission) => {
    const nextPaid = !c.paidOut;
    setDangerModal({
      title: nextPaid
        ? `Mark Commission Paid (${formatUsdCents(c.amountCents)})?`
        : `Unmark Commission Paid (${formatUsdCents(c.amountCents)})?`,
      description: nextPaid
        ? `Marks IB rebate for ${c.partner.email} (ticket #${c.positionTicket}, ${c.volume.toFixed(
            2
          )} lots) as PAID OUT.`
        : `Reverts commission for ${c.partner.email} (ticket #${c.positionTicket}) back to UNPAID.`,
      confirmLabel: nextPaid ? 'Mark Paid' : 'Mark Unpaid',
      tone: nextPaid ? 'emerald' : 'gold',
      defaultReason: nextPaid ? 'Partner rebate settled' : 'Reverted payout status',
      onConfirm: async ({ reason }) => {
        try {
          await apiFetch('/api/admin/full-control', {
            method: 'POST',
            body: JSON.stringify({
              action: 'PAY_COMMISSION',
              commissionId: c.id,
              paidOut: nextPaid,
              reason,
            }),
          });
          onFlash(
            `Commission ${nextPaid ? 'marked PAID' : 'reverted to UNPAID'}.`,
            'ok'
          );
          await onRefresh();
        } catch (err) {
          onFlash(err instanceof Error ? err.message : 'Commission update failed.', 'err');
        }
      },
    });
  };

  const askRevokeKey = (k: AdminApiKey) => {
    const owner = k.user?.email || k.userEmail || k.userId;
    setDangerModal({
      title: `Revoke API Key "${k.name}" (${k.prefix}…)?`,
      description: `Immediately invalidates API key belonging to ${owner}. Any automated trading bot or integration using this key will receive 401 Unauthorized.`,
      confirmLabel: 'Revoke API Key',
      tone: 'danger',
      defaultReason: 'Admin security revocation',
      onConfirm: async ({ reason }) => {
        try {
          await apiFetch('/api/admin/full-control', {
            method: 'POST',
            body: JSON.stringify({ action: 'REVOKE_API_KEY', apiKeyId: k.id, reason }),
          });
          onFlash(`API key ${k.prefix}… revoked.`, 'ok');
          await onRefresh();
        } catch (err) {
          onFlash(err instanceof Error ? err.message : 'Failed to revoke API key.', 'err');
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Partnerships &amp; API Keys</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Settle Introducing Broker (IB) referral commissions and audit or revoke programmatic client API keys.
          </p>
        </div>
        <div className="inline-flex rounded-xl p-1 bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => setSubTab('COMMISSIONS')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              subTab === 'COMMISSIONS'
                ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Award className="w-3.5 h-3.5" /> Commissions ({commissions.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('API_KEYS')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              subTab === 'API_KEYS'
                ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Key className="w-3.5 h-3.5" /> API Keys ({apiKeys.length})
          </button>
        </div>
      </div>

      {subTab === 'COMMISSIONS' && (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total Rebates', val: formatUsdCents(totalEarnedCents), tone: 'text-[#947840] dark:text-[#D8BE86]' },
              { label: 'Unpaid Pending', val: formatUsdCents(unpaidCents), tone: 'text-[#D4A14E]' },
              { label: 'Paid Out', val: formatUsdCents(paidCents), tone: 'text-[#089981]' },
              { label: 'Referred Volume', val: `${totalVolume.toFixed(2)} lots`, tone: '' },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-4"
              >
                <div className="text-[11px] font-semibold text-zinc-500">{k.label}</div>
                <div className={`text-lg font-mono font-bold mt-1 ${k.tone}`}>{k.val}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search partner, referral code, ticket…"
                className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
              />
            </div>
            <div className="inline-flex rounded-xl p-1 bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08]">
              {(['ALL', 'UNPAID', 'PAID'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setCommFilter(s)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    commFilter === s
                      ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                exportCsv(
                  `goltree-commissions-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Partner Email', 'Referral Code', 'Referred Trader', 'Ticket', 'Volume Lots', 'Commission USD', 'Paid Out', 'Date'],
                  filteredCommissions.map((c) => [
                    c.partner.email,
                    c.partner.referralCode || '',
                    c.referredUser.email,
                    c.positionTicket,
                    c.volume,
                    (c.amountCents / 100).toFixed(2),
                    c.paidOut ? 'PAID' : 'UNPAID',
                    c.createdAt,
                  ])
                )
              }
              className="ml-auto h-9 px-3.5 rounded-xl bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] hover:bg-[#806633] dark:hover:bg-[#D8BE86] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>

          <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-zinc-50 dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-white/[0.08]">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold">IB Partner</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Referred Client</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Ticket / Lots</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Commission</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Date</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                  {filteredCommissions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-zinc-500">
                        No referral commissions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredCommissions.map((c) => (
                      <tr key={c.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                        <td className={`px-4 ${cellPy}`}>
                          <button
                            type="button"
                            onClick={() => onOpenUser360(c.partner.id)}
                            className="text-left group"
                          >
                            <div className="font-semibold group-hover:text-[#947840] dark:hover:text-[#D8BE86]">
                              {c.partner.firstName} {c.partner.lastName}
                              {c.partner.referralCode && (
                                <span className="ml-1.5 font-mono text-[10px] text-[#947840] dark:text-[#D8BE86]">
                                  {c.partner.referralCode}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-zinc-500">{c.partner.email}</div>
                          </button>
                        </td>
                        <td className={`px-4 ${cellPy}`}>
                          <div>
                            {c.referredUser.firstName} {c.referredUser.lastName}
                          </div>
                          <div className="text-[11px] text-zinc-500">{c.referredUser.email}</div>
                        </td>
                        <td className={`px-4 ${cellPy} text-right font-mono`}>
                          <div>#{c.positionTicket}</div>
                          <div className="text-[11px] text-zinc-500">{c.volume.toFixed(2)} lots</div>
                        </td>
                        <td className={`px-4 ${cellPy} text-right font-mono font-bold text-[#089981]`}>
                          {formatUsdCents(c.amountCents)}
                        </td>
                        <td className={`px-4 ${cellPy}`}>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              c.paidOut
                                ? 'bg-[#089981]/15 text-[#089981]'
                                : 'bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86]'
                            }`}
                          >
                            {c.paidOut ? 'PAID' : 'UNPAID'}
                          </span>
                        </td>
                        <td className={`px-4 ${cellPy} text-zinc-500 whitespace-nowrap`}>
                          {formatDateTime(c.createdAt)}
                        </td>
                        <td className={`px-4 ${cellPy} text-right whitespace-nowrap`}>
                          <button
                            type="button"
                            onClick={() => askToggleCommission(c)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                              c.paidOut
                                ? 'border border-zinc-200 dark:border-white/[0.1] text-zinc-500 hover:text-[#E11D48] hover:border-[#E11D48]/40'
                                : 'bg-[#089981] text-white hover:opacity-90'
                            }`}
                          >
                            {c.paidOut ? 'Unpay' : 'Mark Paid'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {subTab === 'API_KEYS' && (
        <>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search key name, prefix, owner…"
                className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
              />
            </div>
            <div className="inline-flex rounded-xl p-1 bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08]">
              {(['ALL', 'ACTIVE', 'REVOKED'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setKeyFilter(s)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    keyFilter === s
                      ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                exportCsv(
                  `goltree-api-keys-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Name', 'Prefix', 'Owner Email', 'Permissions', 'IP Whitelist', 'Status', 'Last Used', 'Created'],
                  filteredKeys.map((k) => [
                    k.name,
                    k.prefix,
                    k.user?.email || k.userEmail || '',
                    k.permissions,
                    k.ipWhitelist || 'Any',
                    k.revokedAt ? 'REVOKED' : 'ACTIVE',
                    k.lastUsedAt || 'Never',
                    k.createdAt,
                  ])
                )
              }
              className="ml-auto h-9 px-3.5 rounded-xl bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] hover:bg-[#806633] dark:hover:bg-[#D8BE86] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>

          <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-zinc-50 dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-white/[0.08]">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold">Key / Prefix</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Owner</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Permissions</th>
                    <th className="text-left px-4 py-2.5 font-semibold">IP Whitelist</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Last Used</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                  {filteredKeys.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-zinc-500">
                        No client API keys found.
                      </td>
                    </tr>
                  ) : (
                    filteredKeys.map((k) => {
                      const revoked = Boolean(k.revokedAt);
                      const ownerEmail = k.user?.email || k.userEmail || '—';
                      const ownerName = k.user
                        ? `${k.user.firstName} ${k.user.lastName}`
                        : k.userName || '';
                      return (
                        <tr key={k.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                          <td className={`px-4 ${cellPy}`}>
                            <div className="font-bold">{k.name}</div>
                            <div className="font-mono text-[11px] text-[#947840] dark:text-[#D8BE86]">
                              {k.prefix}••••••••
                            </div>
                          </td>
                          <td className={`px-4 ${cellPy}`}>
                            <button
                              type="button"
                              onClick={() => onOpenUser360(k.userId)}
                              className="text-left group"
                            >
                              {ownerName && (
                                <div className="font-semibold group-hover:text-[#947840] dark:hover:text-[#D8BE86]">
                                  {ownerName}
                                </div>
                              )}
                              <div className="text-[11px] text-zinc-500">{ownerEmail}</div>
                            </button>
                          </td>
                          <td className={`px-4 ${cellPy}`}>
                            <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.06] font-mono text-[10px] font-bold">
                              {k.permissions}
                            </span>
                          </td>
                          <td className={`px-4 ${cellPy} font-mono text-[11px] text-zinc-500`}>
                            {k.ipWhitelist || 'Any IP'}
                          </td>
                          <td className={`px-4 ${cellPy} text-zinc-500 whitespace-nowrap`}>
                            {k.lastUsedAt ? formatDateTime(k.lastUsedAt) : 'Never'}
                          </td>
                          <td className={`px-4 ${cellPy}`}>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                revoked
                                  ? 'bg-[#E11D48]/15 text-[#E11D48]'
                                  : 'bg-[#089981]/15 text-[#089981]'
                              }`}
                            >
                              {revoked ? 'REVOKED' : 'ACTIVE'}
                            </span>
                          </td>
                          <td className={`px-4 ${cellPy} text-right`}>
                            {!revoked && (
                              <button
                                type="button"
                                onClick={() => askRevokeKey(k)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E11D48]/15 text-[#E11D48] hover:bg-[#E11D48] hover:text-white text-[11px] font-bold transition-colors"
                              >
                                <XCircle className="w-3 h-3" /> Revoke Key
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <DangerReasonModal config={dangerModal} onClose={() => setDangerModal(null)} />
    </div>
  );
}

/* ============================================================================
 * 2. SUPPORT DESK & BROADCASTS WORKSPACE
 * ============================================================================ */
export function SupportWorkspace({
  tickets,
  users,
  onRefresh,
  onFlash,
}: {
  tickets: AdminTicket[];
  users: AdminUser[];
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(tickets[0]?.id ?? null);
  const [replyBody, setReplyBody] = useState('');
  const [busy, setBusy] = useState(false);

  // Broadcast state
  const [targetUserId, setTargetUserId] = useState('ALL');
  const [bcTitle, setBcTitle] = useState('');
  const [bcBody, setBcBody] = useState('');
  const [bcSendEmail, setBcSendEmail] = useState(false);

  const filtered = useMemo(() => {
    if (statusFilter === 'ALL') return tickets;
    return tickets.filter((t) => t.status === statusFilter);
  }, [tickets, statusFilter]);

  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === selectedId) ?? filtered[0] ?? null,
    [tickets, selectedId, filtered]
  );

  const updateStatus = async (ticketId: string, status: string) => {
    setBusy(true);
    try {
      await apiFetch('/api/admin/controls', {
        method: 'POST',
        body: JSON.stringify({ action: 'UPDATE_TICKET_STATUS', ticketId, status }),
      });
      onFlash(`Ticket marked ${status}.`, 'ok');
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Status update failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyBody.trim()) return;
    setBusy(true);
    try {
      await apiFetch('/api/admin/controls', {
        method: 'POST',
        body: JSON.stringify({
          action: 'REPLY_TICKET',
          ticketId: activeTicket.id,
          body: replyBody.trim(),
          status: 'IN_PROGRESS',
        }),
      });
      setReplyBody('');
      onFlash(`Staff reply sent to #${activeTicket.number} & emailed to client.`, 'ok');
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to send reply.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const sendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bcTitle.trim() || !bcBody.trim()) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ sentCount: number }>('/api/admin/controls', {
        method: 'POST',
        body: JSON.stringify({
          action: 'BROADCAST_NOTIFICATION',
          targetUserId,
          title: bcTitle.trim(),
          body: bcBody.trim(),
          sendEmail: bcSendEmail,
        }),
      });
      onFlash(
        `Broadcast delivered to ${res.sentCount} user(s)${
          bcSendEmail ? ' (in-app + email)' : ' bell inbox'
        }.`,
        'ok'
      );
      setBcTitle('');
      setBcBody('');
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Broadcast failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Support Desk &amp; Broadcasts</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          Resolve client tickets in real time (auto-emails replies via Resend) and push announcements to all traders or targeted accounts.
        </p>
      </div>

      {/* Support Tickets Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Ticket List */}
        <div className="lg:col-span-5 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] flex flex-col overflow-hidden shadow-sm">
          <div className="p-3 border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LifeBuoy className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
              <span className="text-xs font-bold">Tickets ({filtered.length})</span>
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-7 px-2 rounded-lg bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-[11px] font-semibold"
            >
              <option value="ALL">All</option>
              <option value="OPEN">OPEN</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="AWAITING_CLIENT">AWAITING_CLIENT</option>
              <option value="RESOLVED">RESOLVED</option>
              <option value="CLOSED">CLOSED</option>
            </select>
          </div>
          <div className="divide-y divide-zinc-200 dark:divide-white/[0.06] max-h-[460px] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="py-12 text-center text-xs text-zinc-500">No tickets found.</div>
            ) : (
              filtered.map((t) => {
                const isSelected = activeTicket?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`w-full text-left p-3.5 transition-colors ${
                      isSelected
                        ? 'bg-[#947840]/12 dark:bg-[#C8AC70]/12 border-l-2 border-[#947840] dark:border-[#C8AC70]'
                        : 'hover:bg-zinc-50 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-zinc-500">
                        #{t.number} · {t.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          t.status === 'OPEN'
                            ? 'bg-[#E11D48]/15 text-[#E11D48]'
                            : t.status === 'IN_PROGRESS' || t.status === 'AWAITING_CLIENT'
                            ? 'bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86]'
                            : 'bg-[#089981]/15 text-[#089981]'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <div className="font-bold text-xs mt-1 truncate">{t.subject}</div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                      {t.user.firstName} {t.user.lastName} ({t.user.email})
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Ticket Conversation */}
        <div className="lg:col-span-7 rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] flex flex-col overflow-hidden shadow-sm">
          {!activeTicket ? (
            <div className="flex-1 flex items-center justify-center p-12 text-xs text-zinc-500">
              Select a support ticket to view conversation and reply.
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 bg-zinc-50 dark:bg-[#0E0E12]">
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">
                    #{activeTicket.number} — {activeTicket.subject}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    {activeTicket.user.firstName} {activeTicket.user.lastName} ({activeTicket.user.email}) · Priority: {activeTicket.priority}
                  </div>
                </div>
                <select
                  value={activeTicket.status}
                  disabled={busy}
                  onChange={(e) => void updateStatus(activeTicket.id, e.target.value)}
                  className="h-8 px-2.5 rounded-lg bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.1] text-xs font-bold"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="AWAITING_CLIENT">AWAITING_CLIENT</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>

              <div className="flex-1 p-5 space-y-3 max-h-[300px] overflow-y-auto">
                {activeTicket.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl p-3 text-xs ${
                      m.isStaff
                        ? 'bg-[#947840]/12 dark:bg-[#C8AC70]/12 border border-[#947840]/30 dark:border-[#C8AC70]/30 ml-6 sm:ml-8'
                        : 'bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08] mr-6 sm:mr-8'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold">
                        {m.author.firstName} {m.author.lastName}{' '}
                        {m.isStaff && (
                          <span className="ml-1 px-1.5 py-0.5 rounded bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-[9px] font-bold">
                            STAFF
                          </span>
                        )}
                      </span>
                      <span className="text-[10px] text-zinc-500">
                        {formatDateTime(m.createdAt)}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                  </div>
                ))}
              </div>

              <form
                onSubmit={sendReply}
                className="p-4 border-t border-zinc-200 dark:border-white/[0.08] flex gap-2"
              >
                <input
                  type="text"
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="Write a staff reply (notifies & emails user immediately)…"
                  className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
                />
                <button
                  type="submit"
                  disabled={busy || !replyBody.trim()}
                  className="h-9 px-4 rounded-xl bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold flex items-center gap-1.5 hover:bg-[#806633] dark:hover:bg-[#D8BE86] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] disabled:opacity-50 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" /> Reply
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Broadcast Composer */}
      <form
        onSubmit={sendBroadcast}
        className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm"
      >
        <div className="flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
          <h2 className="text-sm font-bold">Global / Targeted Broadcast &amp; Email Center</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Audience</label>
            <select
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-xs font-semibold"
            >
              <option value="ALL">ALL TRADERS ({users.length})</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} {u.lastName} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
              Notification Title
            </label>
            <input
              type="text"
              required
              value={bcTitle}
              onChange={(e) => setBcTitle(e.target.value)}
              placeholder="e.g. Weekend Crypto Spreads Reduced or Scheduled Maintenance"
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
            />
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Message Body</label>
          <textarea
            rows={2}
            required
            value={bcBody}
            onChange={(e) => setBcBody(e.target.value)}
            placeholder="Appears instantly in each trader's notification bell popover…"
            className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              checked={bcSendEmail}
              onChange={(e) => setBcSendEmail(e.target.checked)}
              className="rounded border-zinc-400 accent-[#C8AC70]"
            />
            <Mail className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" />
            Also deliver via Resend Email
          </label>
          <button
            type="submit"
            disabled={busy}
            className="h-9 px-5 rounded-xl bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold hover:bg-[#806633] dark:hover:bg-[#D8BE86] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" /> Send Broadcast Now
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
 * 3. RISK SETTINGS, CLOUDFLARE ACCESS, DATA EXPORTS CENTER & AUDIT LOG
 * ============================================================================ */
export function SystemWorkspace({
  settings,
  auditLogs,
  security,
  users,
  accounts,
  closedPositions,
  recentTx,
  compact,
  onRefresh,
  onFlash,
}: {
  settings: Record<string, unknown>;
  auditLogs: AdminAuditLog[];
  security?: AdminSecurityStatus;
  users: AdminUser[];
  accounts: AdminAccountRow[];
  closedPositions: AdminClosedPosition[];
  recentTx: AdminTx[];
  compact: boolean;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [marginCall, setMarginCall] = useState(String(settings['risk.marginCallLevel'] ?? 60));
  const [stopOut, setStopOut] = useState(String(settings['risk.stopOutLevel'] ?? 20));
  const [maxLeverage, setMaxLeverage] = useState(String(settings['risk.maxLeverage'] ?? 2000));
  const [demoMaxUsd, setDemoMaxUsd] = useState(
    String(Math.round(Number(settings['demo.maxBalanceCents'] ?? 100_000_000) / 100))
  );
  const [partnerComm, setPartnerComm] = useState(
    String(settings['partner.commissionPerLotCents'] ?? 300)
  );
  const [kycWithdraw, setKycWithdraw] = useState(
    Boolean(settings['kyc.requiredForWithdrawal'] ?? true)
  );
  const [kycTransfer, setKycTransfer] = useState(
    Boolean(settings['kyc.requiredForTransferToUser'] ?? true)
  );
  const [maintenanceMode, setMaintenanceMode] = useState(
    Boolean(settings['platform.maintenanceMode'] ?? false)
  );
  const [saving, setSaving] = useState(false);
  const [auditQuery, setAuditQuery] = useState('');

  useEffect(() => {
    setMarginCall(String(settings['risk.marginCallLevel'] ?? 60));
    setStopOut(String(settings['risk.stopOutLevel'] ?? 20));
    setMaxLeverage(String(settings['risk.maxLeverage'] ?? 2000));
    setDemoMaxUsd(
      String(Math.round(Number(settings['demo.maxBalanceCents'] ?? 100_000_000) / 100))
    );
    setPartnerComm(String(settings['partner.commissionPerLotCents'] ?? 300));
    setKycWithdraw(Boolean(settings['kyc.requiredForWithdrawal'] ?? true));
    setKycTransfer(Boolean(settings['kyc.requiredForTransferToUser'] ?? true));
    setMaintenanceMode(Boolean(settings['platform.maintenanceMode'] ?? false));
  }, [settings]);

  const cellPy = compact ? 'py-2' : 'py-3';

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveAdminSettings({
        'risk.marginCallLevel': Number(marginCall),
        'risk.stopOutLevel': Number(stopOut),
        'risk.maxLeverage': Number(maxLeverage),
        'demo.maxBalanceCents': Math.round(Number(demoMaxUsd || 0) * 100),
        'partner.commissionPerLotCents': Number(partnerComm),
        'kyc.requiredForWithdrawal': kycWithdraw,
        'kyc.requiredForTransferToUser': kycTransfer,
        'platform.maintenanceMode': maintenanceMode,
      });
      onFlash('Global risk & platform settings saved & logged.', 'ok');
      await onRefresh();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Failed to save settings.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const filteredLogs = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        (l.user?.email.toLowerCase().includes(q) ?? false)
    );
  }, [auditLogs, auditQuery]);

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          System, Security, Risk &amp; Data Exports
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          Verify Cloudflare Zero Trust Access protection, configure global margin thresholds, export brokerage CSVs, and inspect the audit trail.
        </p>
      </div>

      {/* Full Data Exports Center */}
      <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-[#C8AC70]/25 p-5 space-y-4 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] flex items-center justify-center">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold">Full Data Exports Center (CSV)</h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              One-click instant CSV downloads for compliance, accounting, and external reporting
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            {
              title: 'Users Directory',
              count: `${users.length} users`,
              fn: () =>
                exportCsv(
                  `goltree-users-${today}.csv`,
                  ['ID', 'First Name', 'Last Name', 'Email', 'Phone', 'Country', 'Role', 'Status', 'KYC', 'Wallet USD', 'Accounts', 'Joined'],
                  users.map((u) => [
                    u.id,
                    u.firstName,
                    u.lastName,
                    u.email,
                    u.phone || '',
                    u.country || '',
                    u.role,
                    u.status,
                    u.kycStatus,
                    (u.walletBalanceCents / 100).toFixed(2),
                    u.accountsCount,
                    u.createdAt,
                  ])
                ),
            },
            {
              title: 'Trading Accounts',
              count: `${accounts.length} accounts`,
              fn: () =>
                exportCsv(
                  `goltree-accounts-${today}.csv`,
                  ['Account #', 'Mode', 'Type', 'Leverage', 'Balance USD', 'Status', 'Owner Email', 'Owner Name'],
                  accounts.map((a) => [
                    a.number,
                    a.mode,
                    a.type,
                    `1:${a.leverage}`,
                    (a.balanceCents / 100).toFixed(2),
                    a.status,
                    a.user.email,
                    `${a.user.firstName} ${a.user.lastName}`,
                  ])
                ),
            },
            {
              title: 'Closed Trades',
              count: `${closedPositions.length} trades`,
              fn: () =>
                exportCsv(
                  `goltree-closed-trades-${today}.csv`,
                  ['Ticket', 'Symbol', 'Side', 'Volume', 'Open', 'Close', 'PnL USD', 'Reason', 'Account #', 'Trader', 'Closed At'],
                  closedPositions.map((p) => [
                    p.ticket,
                    p.symbol,
                    p.side,
                    p.volume,
                    p.openPrice,
                    p.closePrice ?? '',
                    (p.profitCents / 100).toFixed(2),
                    p.closeReason || 'MANUAL',
                    p.accountNumber,
                    p.userEmail,
                    p.closedAt || '',
                  ])
                ),
            },
            {
              title: 'Transaction Ledger',
              count: `${recentTx.length} entries`,
              fn: () =>
                exportCsv(
                  `goltree-ledger-${today}.csv`,
                  ['Reference', 'Type', 'Status', 'Method', 'Amount USD', 'Fee USD', 'Trader Email', 'Note', 'Date'],
                  recentTx.map((t) => [
                    t.reference,
                    t.type,
                    t.status,
                    t.method,
                    (t.amountCents / 100).toFixed(2),
                    (t.feeCents / 100).toFixed(2),
                    t.user.email,
                    t.adminNote || '',
                    t.createdAt,
                  ])
                ),
            },
            {
              title: 'Admin Audit Log',
              count: `${auditLogs.length} events`,
              fn: () =>
                exportCsv(
                  `goltree-audit-log-${today}.csv`,
                  ['Timestamp', 'Action', 'Actor', 'IP', 'Details'],
                  auditLogs.map((l) => [
                    l.createdAt,
                    l.action,
                    l.user?.email || 'SYSTEM',
                    l.ip || '',
                    l.details,
                  ])
                ),
            },
          ].map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => {
                item.fn();
                onFlash(`Exported ${item.title} CSV.`, 'ok');
              }}
              className="flex flex-col items-start justify-between gap-2 p-3.5 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08] hover:border-[#947840] dark:hover:border-[#C8AC70] transition-colors text-left group"
            >
              <div className="w-full flex items-center justify-between gap-2">
                <span className="text-xs font-bold group-hover:text-[#947840] dark:hover:text-[#D8BE86] transition-colors">
                  {item.title}
                </span>
                <Download className="w-3.5 h-3.5 text-[#947840] dark:text-[#D8BE86]" />
              </div>
              <span className="text-[11px] font-mono text-zinc-500">{item.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Cloudflare Access Security Status Panel */}
      <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] flex items-center justify-center">
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Cloudflare Zero Trust Access Security</h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Cryptographic RS256 JWT enforcement on <code className="font-mono">/admin</code> and{' '}
                <code className="font-mono">/api/admin/*</code>
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${
              security?.cfAccessConfigured
                ? 'bg-[#089981]/15 text-[#089981]'
                : 'bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86]'
            }`}
          >
            {security?.cfAccessConfigured ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5" /> Zero Trust Enforced
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" /> Session-Only Mode (CF Access Pending)
              </>
            )}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08]">
            <div className="text-[10px] uppercase font-bold text-zinc-500">CF_ACCESS_TEAM_DOMAIN</div>
            <div className="font-mono font-semibold mt-1 truncate">
              {security?.cfAccessTeamDomain || 'Not set'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08]">
            <div className="text-[10px] uppercase font-bold text-zinc-500">CF_ACCESS_AUD</div>
            <div
              className={`font-mono font-semibold mt-1 ${
                security?.cfAccessAudConfigured ? 'text-[#089981]' : 'text-[#947840] dark:text-[#D8BE86]'
              }`}
            >
              {security?.cfAccessAudConfigured ? 'Configured' : 'Not set'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08]">
            <div className="text-[10px] uppercase font-bold text-zinc-500">
              Detected CF Header Email
            </div>
            <div className="font-mono font-semibold mt-1 truncate">
              {security?.cfAccessDetectedEmail || 'None in current request'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08]">
            <div className="text-[10px] uppercase font-bold text-zinc-500">ADMIN_ALLOW_EMAILS</div>
            <div className="font-mono font-semibold mt-1 truncate">
              {security?.adminAllowEmails && security.adminAllowEmails.length > 0
                ? security.adminAllowEmails.join(', ')
                : 'Any active DB ADMIN'}
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08] p-4 space-y-2 text-xs">
          <div className="font-bold text-[#947840] dark:text-[#D8BE86] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Cloudflare Zero Trust Binding Reference
          </div>
          <ol className="list-decimal list-inside space-y-1 text-zinc-600 dark:text-zinc-300 text-[11px] leading-relaxed">
            <li>
              Open <strong>Cloudflare One Dashboard</strong> → <strong>Access</strong> →{' '}
              <strong>Applications</strong> → <strong>Add an application</strong> (Self-hosted).
            </li>
            <li>
              Bind <code className="font-mono text-[#947840] dark:text-[#D8BE86]">goltree.com/admin</code> and{' '}
              <code className="font-mono text-[#947840] dark:text-[#D8BE86]">goltree.com/api/admin/*</code>.
            </li>
            <li>
              Set <code className="font-mono">CF_ACCESS_AUD</code>,{' '}
              <code className="font-mono">CF_ACCESS_TEAM_DOMAIN</code>, and optionally{' '}
              <code className="font-mono">ADMIN_ALLOW_EMAILS</code> in deployment env vars.
            </li>
          </ol>
        </div>
      </div>

      {/* Global Risk Controls */}
      <form
        onSubmit={save}
        className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-5 shadow-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
            <h2 className="text-sm font-bold">Global Risk &amp; Compliance Thresholds</h2>
          </div>
          {maintenanceMode && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E11D48]/15 text-[#E11D48] text-[11px] font-bold">
              <AlertTriangle className="w-3.5 h-3.5" /> Maintenance Mode ACTIVE
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
              Margin Call (%)
            </label>
            <input
              type="number"
              min="10"
              max="200"
              value={marginCall}
              onChange={(e) => setMarginCall(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
              Stop-Out (%)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={stopOut}
              onChange={(e) => setStopOut(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
              Max Leverage (1:N)
            </label>
            <input
              type="number"
              min="10"
              max="2000"
              value={maxLeverage}
              onChange={(e) => setMaxLeverage(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
              Max Demo Balance ($)
            </label>
            <input
              type="number"
              min="0"
              value={demoMaxUsd}
              onChange={(e) => setDemoMaxUsd(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
              IB Rebate (¢/lot)
            </label>
            <input
              type="number"
              min="0"
              value={partnerComm}
              onChange={(e) => setPartnerComm(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          {[
            {
              label: 'Require KYC for Withdrawals',
              val: kycWithdraw,
              set: setKycWithdraw,
              tone: 'bg-[#089981]',
            },
            {
              label: 'Require KYC for P2P Transfers',
              val: kycTransfer,
              set: setKycTransfer,
              tone: 'bg-[#947840] dark:bg-[#C8AC70]',
            },
            {
              label: 'Platform Maintenance Mode',
              val: maintenanceMode,
              set: setMaintenanceMode,
              tone: 'bg-[#E11D48]',
            },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.08]"
            >
              <span className="text-xs font-semibold">{item.label}</span>
              <button
                type="button"
                onClick={() => item.set(!item.val)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  item.val ? item.tone : 'bg-zinc-300 dark:bg-zinc-700'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    item.val ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-9 px-5 rounded-xl bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold hover:bg-[#806633] dark:hover:bg-[#D8BE86] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E] flex items-center gap-1.5 disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" /> {saving ? 'Saving…' : 'Save Risk Configuration'}
          </button>
        </div>
      </form>

      {/* Audit Log Table */}
      <div className="rounded-2xl bg-[#FCFBFA] dark:bg-[#131317] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#947840] dark:text-[#D8BE86]" />
            <h2 className="text-sm font-bold">Admin Audit Log ({filteredLogs.length})</h2>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={auditQuery}
                onChange={(e) => setAuditQuery(e.target.value)}
                placeholder="Filter actions or actor…"
                className="h-8 pl-8 pr-3 rounded-lg bg-zinc-50 dark:bg-[#0E0E12] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                exportCsv(
                  `goltree-audit-${today}.csv`,
                  ['Timestamp', 'Action', 'Actor', 'IP', 'Details'],
                  filteredLogs.map((l) => [
                    l.createdAt,
                    l.action,
                    l.user?.email || 'SYSTEM',
                    l.ip || '',
                    l.details,
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-xs font-bold hover:bg-[#806633] dark:hover:bg-[#D8BE86] hover:text-[#FCFBFA] dark:hover:text-[#0B0B0E]"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-zinc-50 dark:bg-[#0E0E12] text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-white/[0.08]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Timestamp</th>
                <th className="text-left px-4 py-2.5 font-semibold">Action</th>
                <th className="text-left px-4 py-2.5 font-semibold">Actor</th>
                <th className="text-left px-4 py-2.5 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
              {filteredLogs.map((l) => (
                <tr key={l.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                  <td className={`px-4 ${cellPy} font-mono text-[11px] text-zinc-500 whitespace-nowrap`}>
                    {formatDateTime(l.createdAt)}
                  </td>
                  <td className={`px-4 ${cellPy}`}>
                    <span className="px-2 py-0.5 rounded-md bg-[#947840]/15 dark:bg-[#C8AC70]/15 text-[#947840] dark:text-[#D8BE86] font-mono font-bold text-[10px]">
                      {l.action}
                    </span>
                  </td>
                  <td className={`px-4 ${cellPy} text-zinc-600 dark:text-zinc-300`}>
                    {l.user ? l.user.email : 'SYSTEM'}
                  </td>
                  <td className={`px-4 ${cellPy} font-mono text-[11px] text-zinc-500 dark:text-zinc-400 max-w-md truncate`}>
                    {l.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
