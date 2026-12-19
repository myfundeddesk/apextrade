'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LifeBuoy, MessageSquare, Plus, Send } from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import type { TicketCategory } from '@/lib/types';
import {
  Badge,
  Button,
  Card,
  Drawer,
  IconBadge,
  Modal,
  PageHeader,
} from '@/components/ui/AppleUI';

interface TicketMessage {
  id: string;
  body: string;
  isStaff: boolean;
  createdAt: string;
  author: {
    firstName: string;
    lastName: string;
    role: string;
  };
}

interface SupportTicket {
  id: string;
  number: number;
  subject: string;
  category: TicketCategory;
  priority: 'NORMAL' | 'HIGH';
  status: string;
  createdAt: string;
  updatedAt: string;
  messages: TicketMessage[];
}

const CATEGORIES: TicketCategory[] = [
  'ACCOUNT',
  'DEPOSIT',
  'WITHDRAWAL',
  'TRADING',
  'VERIFICATION',
  'VPS',
  'PARTNERSHIP',
  'OTHER',
];

const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.09] text-sm text-stone-900 dark:text-[#F1F0EC] placeholder:text-stone-400 focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773] transition-colors';

function ticketBadge(status: string) {
  if (status === 'OPEN') return <Badge tone="blue">Open</Badge>;
  if (status === 'AWAITING_CLIENT') return <Badge tone="amber">Awaiting Reply</Badge>;
  if (status === 'RESOLVED' || status === 'CLOSED') return <Badge tone="green">Resolved</Badge>;
  return <Badge tone="neutral">{status}</Badge>;
}

function categoryTone(cat: TicketCategory): 'blue' | 'green' | 'amber' | 'violet' | 'cyan' | 'neutral' {
  switch (cat) {
    case 'DEPOSIT':
      return 'green';
    case 'WITHDRAWAL':
      return 'amber';
    case 'TRADING':
      return 'blue';
    case 'VERIFICATION':
      return 'violet';
    case 'VPS':
    case 'PARTNERSHIP':
      return 'cyan';
    default:
      return 'neutral';
  }
}

export default function SupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<TicketCategory>('OTHER');
  const [priority, setPriority] = useState<'NORMAL' | 'HIGH'>('NORMAL');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [replying, setReplying] = useState(false);

  const loadTickets = useCallback(async () => {
    try {
      const res = await apiFetch<{ tickets: SupportTicket[] }>('/api/support');
      setTickets(res.tickets);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load support tickets.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const activeTicket = tickets.find((t) => t.id === activeTicketId) || null;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{ ticket: SupportTicket }>('/api/support', {
        method: 'POST',
        body: JSON.stringify({ subject, category, priority, body }),
      });
      setCreateOpen(false);
      setSubject('');
      setCategory('OTHER');
      setPriority('NORMAL');
      setBody('');
      await loadTickets();
      if (res.ticket?.id) setActiveTicketId(res.ticket.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create ticket.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTicket || !replyBody.trim()) return;
    setReplying(true);
    setError(null);
    try {
      await apiFetch('/api/support', {
        method: 'POST',
        body: JSON.stringify({ ticketId: activeTicket.id, body: replyBody }),
      });
      setReplyBody('');
      await loadTickets();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to send reply.');
    } finally {
      setReplying(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="Support Center"
        subtitle="Create a support request or continue an existing conversation with our desk."
        actions={
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            New Ticket
          </Button>
        }
      />

      {error && (
        <div className="rounded-xl border border-[#C9626A]/35 bg-[#C9626A]/10 px-4 py-3 text-sm font-medium text-[#A1454D] dark:text-[#D98289]">
          {error}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-stone-200/70 dark:border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <IconBadge tone="amber" size="sm">
              <LifeBuoy className="w-4 h-4" />
            </IconBadge>
            <h2 className="text-base font-bold text-stone-900 dark:text-[#F1F0EC]">Your Tickets</h2>
          </div>
          <Badge tone="amber">{tickets.length} total</Badge>
        </div>

        {loading ? (
          <div className="px-6 py-10 text-sm text-stone-500 dark:text-[#98968F]">Loading tickets…</div>
        ) : tickets.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <div className="flex justify-center">
              <IconBadge tone="amber" size="lg">
                <MessageSquare className="w-6 h-6" />
              </IconBadge>
            </div>
            <p className="text-sm font-medium text-stone-600 dark:text-[#98968F]">
              No support tickets yet. Need help with funding, verification, or VPS?
            </p>
            <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              Open a Ticket
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-stone-200/70 dark:divide-white/[0.06]">
            {tickets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTicketId(t.id)}
                className="w-full text-left px-5 sm:px-6 py-4 hover:bg-stone-200/35 dark:hover:bg-white/[0.025] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-semibold text-stone-400 dark:text-[#98968F]">
                      #{t.number}
                    </span>
                    <span className="text-sm font-bold text-stone-900 dark:text-[#F1F0EC] break-words">
                      {t.subject}
                    </span>
                    <Badge tone={categoryTone(t.category)}>{t.category}</Badge>
                    {t.priority === 'HIGH' && <Badge tone="red">High Priority</Badge>}
                  </div>
                  <p className="text-xs text-stone-500 dark:text-[#98968F]">
                    Updated {formatDateTime(t.updatedAt)} · {t.messages.length}{' '}
                    {t.messages.length === 1 ? 'message' : 'messages'}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  {ticketBadge(t.status)}
                  <MessageSquare className="w-4 h-4 text-stone-400" />
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Support Ticket">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-600 dark:text-[#98968F] mb-1.5">
              Subject
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={120}
              placeholder="Briefly describe your issue"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-600 dark:text-[#98968F] mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketCategory)}
                className={inputCls}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 dark:text-[#98968F] mb-1.5">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'NORMAL' | 'HIGH')}
                className={inputCls}
              >
                <option value="NORMAL">Normal</option>
                <option value="HIGH">High</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-600 dark:text-[#98968F] mb-1.5">
              Message
            </label>
            <textarea
              required
              minLength={2}
              maxLength={2000}
              rows={4}
              placeholder="Include account number, transaction reference, or details…"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Create Ticket'}
            </Button>
          </div>
        </form>
      </Modal>

      <Drawer
        open={!!activeTicket}
        onClose={() => setActiveTicketId(null)}
        title={activeTicket ? `#${activeTicket.number} · ${activeTicket.subject}` : ''}
        subtitle={activeTicket ? `${activeTicket.category} · ${activeTicket.status}` : undefined}
      >
        {activeTicket && (
          <div className="flex flex-col h-full justify-between gap-4">
            <div className="space-y-3">
              {activeTicket.messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-2xl border ${
                    m.isStaff
                      ? 'bg-[#9A8050]/10 border-[#9A8050]/25'
                      : 'bg-stone-200/50 dark:bg-[#1A1A20] border-stone-300/70 dark:border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-bold text-stone-900 dark:text-[#F1F0EC] flex items-center gap-1.5">
                      {m.author
                        ? `${m.author.firstName} ${m.author.lastName}`
                        : m.isStaff
                        ? 'Support Desk'
                        : 'You'}
                      {m.isStaff && <Badge tone="amber">STAFF</Badge>}
                    </span>
                    <span className="text-[11px] text-stone-500 dark:text-[#98968F]">
                      {formatDateTime(m.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-stone-700 dark:text-[#D5D2CA] whitespace-pre-wrap break-words">
                    {m.body}
                  </p>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleReply}
              className="pt-4 border-t border-stone-200/70 dark:border-white/[0.06] space-y-3"
            >
              <textarea
                required
                rows={3}
                placeholder="Write a reply…"
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                className={inputCls}
              />
              <div className="flex justify-end">
                <Button type="submit" variant="primary" disabled={replying}>
                  <Send className="w-3.5 h-3.5" />
                  {replying ? 'Sending…' : 'Send Reply'}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Drawer>
    </div>
  );
}
