'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Cloud,
  Download,
  History,
  LifeBuoy,
  Lock,
  Mail,
  Megaphone,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import type {
  AdminAuditLog,
  AdminSecurityStatus,
  AdminTicket,
  AdminUser,
} from './types';

function exportCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const csv = [
    headers.join(','),
    ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ============================================================================
 * SUPPORT DESK & BROADCASTS WORKSPACE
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
        `Broadcast delivered to ${res.sentCount} user(s)${bcSendEmail ? ' (in-app + email)' : ' bell inbox'}.`,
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
          Resolve client tickets in real time (auto-emails replies) and push announcements to all traders or targeted accounts.
        </p>
      </div>

      {/* Support Tickets Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Ticket List */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] flex flex-col overflow-hidden shadow-sm">
          <div className="p-3 border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LifeBuoy className="w-4 h-4 text-[#C2A773]" />
              <span className="text-xs font-bold">Tickets ({filtered.length})</span>
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-7 px-2 rounded-lg bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-[11px] font-semibold"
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
                        ? 'bg-[#C2A773]/12 border-l-2 border-[#C2A773]'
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
                            ? 'bg-[#F43F5E]/15 text-[#F43F5E]'
                            : t.status === 'IN_PROGRESS' || t.status === 'AWAITING_CLIENT'
                            ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                            : 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]'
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
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] flex flex-col overflow-hidden shadow-sm">
          {!activeTicket ? (
            <div className="flex-1 flex items-center justify-center p-12 text-xs text-zinc-500">
              Select a support ticket to view conversation and reply.
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 bg-zinc-50 dark:bg-[#0C0C0E]">
                <div>
                  <div className="text-sm font-bold">
                    #{activeTicket.number} — {activeTicket.subject}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {activeTicket.user.firstName} {activeTicket.user.lastName} ({activeTicket.user.email}) · Priority: {activeTicket.priority}
                  </div>
                </div>
                <select
                  value={activeTicket.status}
                  disabled={busy}
                  onChange={(e) => void updateStatus(activeTicket.id, e.target.value)}
                  className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.1] text-xs font-bold"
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
                        ? 'bg-[#C2A773]/12 border border-[#C2A773]/30 ml-8'
                        : 'bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08] mr-8'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold">
                        {m.author.firstName} {m.author.lastName}{' '}
                        {m.isStaff && (
                          <span className="ml-1 px-1.5 py-0.5 rounded bg-[#C2A773] text-[#0C0C0E] text-[9px] font-bold">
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
                  className="flex-1 h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773]"
                />
                <button
                  type="submit"
                  disabled={busy || !replyBody.trim()}
                  className="h-9 px-4 rounded-xl bg-[#C2A773] text-[#0C0C0E] text-xs font-bold flex items-center gap-1.5 hover:bg-[#9A8050] hover:text-white disabled:opacity-50"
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
        className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-4 shadow-sm"
      >
        <div className="flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-[#C2A773]" />
          <h2 className="text-sm font-bold">Global / Targeted Broadcast Notification</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Audience</label>
            <select
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs font-semibold"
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
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Notification Title</label>
            <input
              type="text"
              required
              value={bcTitle}
              onChange={(e) => setBcTitle(e.target.value)}
              placeholder="e.g. Weekend Crypto Spreads Reduced or Scheduled Maintenance"
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773]"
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
            className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773]"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              checked={bcSendEmail}
              onChange={(e) => setBcSendEmail(e.target.checked)}
              className="rounded border-zinc-400 accent-[#C2A773]"
            />
            <Mail className="w-3.5 h-3.5 text-[#C2A773]" />
            Also deliver via Resend Email
          </label>
          <button
            type="submit"
            disabled={busy}
            className="h-9 px-5 rounded-xl bg-[#C2A773] text-[#0C0C0E] text-xs font-bold hover:bg-[#9A8050] hover:text-white flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" /> Send Broadcast Now
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
 * RISK SETTINGS, CLOUDFLARE ACCESS SECURITY & AUDIT LOG WORKSPACE
 * ============================================================================ */
export function SystemWorkspace({
  settings,
  auditLogs,
  security,
  compact,
  onRefresh,
  onFlash,
}: {
  settings: Record<string, unknown>;
  auditLogs: AdminAuditLog[];
  security?: AdminSecurityStatus;
  compact: boolean;
  onRefresh: () => Promise<void>;
  onFlash: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [marginCall, setMarginCall] = useState(String(settings['risk.marginCallLevel'] ?? 60));
  const [stopOut, setStopOut] = useState(String(settings['risk.stopOutLevel'] ?? 20));
  const [maxLeverage, setMaxLeverage] = useState(String(settings['risk.maxLeverage'] ?? 2000));
  const [autoWithdrawUsd, setAutoWithdrawUsd] = useState(
    String(settings['treasury.autoApproveWithdrawalUsd'] ?? 500)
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
    setAutoWithdrawUsd(String(settings['treasury.autoApproveWithdrawalUsd'] ?? 500));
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
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          'risk.marginCallLevel': Number(marginCall),
          'risk.stopOutLevel': Number(stopOut),
          'risk.maxLeverage': Number(maxLeverage),
          'treasury.autoApproveWithdrawalUsd': Number(autoWithdrawUsd),
          'partner.commissionPerLotCents': Number(partnerComm),
          'kyc.requiredForWithdrawal': kycWithdraw,
          'kyc.requiredForTransferToUser': kycTransfer,
          'platform.maintenanceMode': maintenanceMode,
        }),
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Security, Risk Settings &amp; Audit Log</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          Verify Cloudflare Zero Trust Access protection, configure global margin thresholds, and audit every administrative action.
        </p>
      </div>

      {/* Cloudflare Access Security Status Panel */}
      <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-[#C2A773]/25 p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#C2A773]/15 text-[#9A8050] dark:text-[#C2A773] flex items-center justify-center">
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Cloudflare Zero Trust Access Security</h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Cryptographic RS256 JWT enforcement on <code className="font-mono">/admin</code> and <code className="font-mono">/api/admin/*</code>
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${
              security?.cfAccessConfigured
                ? 'bg-[#2bd391]/15 text-[#0c9a63] dark:text-[#2bd391]'
                : 'bg-[#F59E0B]/15 text-[#F59E0B]'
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
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08]">
            <div className="text-[10px] uppercase font-bold text-zinc-500">CF_ACCESS_TEAM_DOMAIN</div>
            <div className="font-mono font-semibold mt-1 truncate">
              {security?.cfAccessTeamDomain || 'Not set'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08]">
            <div className="text-[10px] uppercase font-bold text-zinc-500">CF_ACCESS_AUD</div>
            <div
              className={`font-mono font-semibold mt-1 ${
                security?.cfAccessAudConfigured ? 'text-[#2bd391]' : 'text-[#F59E0B]'
              }`}
            >
              {security?.cfAccessAudConfigured ? 'Configured' : 'Not set'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08]">
            <div className="text-[10px] uppercase font-bold text-zinc-500">Detected CF Header Email</div>
            <div className="font-mono font-semibold mt-1 truncate">
              {security?.cfAccessDetectedEmail || 'None in current request'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08]">
            <div className="text-[10px] uppercase font-bold text-zinc-500">ADMIN_ALLOW_EMAILS</div>
            <div className="font-mono font-semibold mt-1 truncate">
              {security?.adminAllowEmails && security.adminAllowEmails.length > 0
                ? security.adminAllowEmails.join(', ')
                : 'Any active DB ADMIN'}
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08] p-4 space-y-2 text-xs">
          <div className="font-bold text-[#9A8050] dark:text-[#C2A773] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            How to bind goltree.com/admin in Cloudflare Zero Trust One Dashboard
          </div>
          <ol className="list-decimal list-inside space-y-1 text-zinc-600 dark:text-zinc-300 text-[11px] leading-relaxed">
            <li>
              Open <strong>Cloudflare One Dashboard</strong> → <strong>Access</strong> → <strong>Applications</strong> → <strong>Add an application</strong> (Self-hosted).
            </li>
            <li>
              Add Application domains for <code className="font-mono text-[#C2A773]">goltree.com/admin</code> and <code className="font-mono text-[#C2A773]">goltree.com/api/admin/*</code>.
            </li>
            <li>
              Attach an <strong>Allow</strong> policy restricting access to your operator emails (e.g. Google Workspace / One-time PIN).
            </li>
            <li>
              Copy the Application Audience (<strong>AUD</strong>) tag into <code className="font-mono">CF_ACCESS_AUD</code>, set <code className="font-mono">CF_ACCESS_TEAM_DOMAIN</code> (e.g. <code className="font-mono">goltree</code>), and optionally set <code className="font-mono">ADMIN_ALLOW_EMAILS</code> in your deployment environment.
            </li>
          </ol>
        </div>
      </div>

      {/* Global Risk Controls */}
      <form
        onSubmit={save}
        className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 space-y-5 shadow-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#C2A773]" />
            <h2 className="text-sm font-bold">Global Risk &amp; Platform Controls</h2>
          </div>
          {maintenanceMode && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F43F5E]/15 text-[#F43F5E] text-[11px] font-bold">
              <AlertTriangle className="w-3.5 h-3.5" /> Maintenance Mode ACTIVE
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Margin Call (%)</label>
            <input
              type="number"
              min="10"
              max="200"
              value={marginCall}
              onChange={(e) => setMarginCall(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Stop-Out (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              value={stopOut}
              onChange={(e) => setStopOut(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Max Leverage (1:N)</label>
            <input
              type="number"
              min="10"
              max="2000"
              value={maxLeverage}
              onChange={(e) => setMaxLeverage(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Auto-Approve Wdr ($)</label>
            <input
              type="number"
              min="0"
              value={autoWithdrawUsd}
              onChange={(e) => setAutoWithdrawUsd(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">IB Rebate (¢/lot)</label>
            <input
              type="number"
              min="0"
              value={partnerComm}
              onChange={(e) => setPartnerComm(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] font-mono text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          {[
            { label: 'Require KYC for Withdrawals', val: kycWithdraw, set: setKycWithdraw, tone: 'bg-[#2bd391]' },
            { label: 'Require KYC for P2P Transfers', val: kycTransfer, set: setKycTransfer, tone: 'bg-[#C2A773]' },
            { label: 'Platform Maintenance Mode', val: maintenanceMode, set: setMaintenanceMode, tone: 'bg-[#F43F5E]' },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.08]"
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
            className="h-9 px-5 rounded-xl bg-[#C2A773] text-[#0C0C0E] text-xs font-bold hover:bg-[#9A8050] hover:text-white flex items-center gap-1.5 disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" /> {saving ? 'Saving…' : 'Save Risk Configuration'}
          </button>
        </div>
      </form>

      {/* Audit Log Table */}
      <div className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#C2A773]" />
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
                className="h-8 pl-8 pr-3 rounded-lg bg-zinc-50 dark:bg-[#0C0C0E] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-[#C2A773]"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                exportCsv(
                  `goltree-audit-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Timestamp', 'Action', 'Actor', 'Details'],
                  filteredLogs.map((l) => [
                    l.createdAt,
                    l.action,
                    l.user?.email || 'SYSTEM',
                    l.details,
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#C2A773] text-[#0C0C0E] text-xs font-bold hover:bg-[#9A8050] hover:text-white"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-zinc-50 dark:bg-[#0C0C0E] text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-white/[0.08]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Timestamp</th>
                <th className="text-left px-4 py-2.5 font-semibold">Action</th>
                <th className="text-left px-4 py-2.5 font-semibold">Actor</th>
                <th className="text-left px-4 py-2.5 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
              {filteredLogs.map((l) => (
                <tr key={l.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.04]">
                  <td className={`px-4 ${cellPy} font-mono text-[11px] text-zinc-500 whitespace-nowrap`}>
                    {formatDateTime(l.createdAt)}
                  </td>
                  <td className={`px-4 ${cellPy}`}>
                    <span className="px-2 py-0.5 rounded-md bg-[#C2A773]/15 text-[#9A8050] dark:text-[#C2A773] font-mono font-bold text-[10px]">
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
