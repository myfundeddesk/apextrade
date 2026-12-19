'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Key, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import { Badge, Button, Card, Modal, PageHeader } from '@/components/ui/AppleUI';

interface ApiKeyItem {
  id: string;
  name: string;
  prefix: string;
  permissions: ('READ' | 'TRADE' | 'TRANSFER')[];
  ipWhitelist: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

const PERM_OPTIONS: ('READ' | 'TRADE' | 'TRANSFER')[] = ['READ', 'TRADE', 'TRANSFER'];

const inputCls =
  'w-full h-11 px-3.5 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/80 dark:border-white/[0.09] text-sm text-stone-900 dark:text-[#F1F0EC] placeholder:text-stone-400 focus:outline-none focus:border-[#9A8050] dark:focus:border-[#C2A773] transition-colors';

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [permissions, setPermissions] = useState<('READ' | 'TRADE' | 'TRANSFER')[]>(['READ']);
  const [ipWhitelist, setIpWhitelist] = useState('');
  const [creating, setCreating] = useState(false);

  const [fullSecret, setFullSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const loadKeys = useCallback(async () => {
    try {
      const res = await apiFetch<{ keys: ApiKeyItem[] }>('/api/keys');
      setKeys(res.keys);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load API keys.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  function togglePermission(perm: 'READ' | 'TRADE' | 'TRANSFER') {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (permissions.length === 0) {
      setError('Select at least one permission.');
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const res = await apiFetch<{ key: ApiKeyItem; fullSecret: string }>('/api/keys', {
        method: 'POST',
        body: JSON.stringify({
          name,
          permissions,
          ipWhitelist: ipWhitelist.trim() || undefined,
        }),
      });
      setFullSecret(res.fullSecret);
      setCopied(false);
      setCreateOpen(false);
      setName('');
      setPermissions(['READ']);
      setIpWhitelist('');
      await loadKeys();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create API key.');
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(id: string) {
    setRevokingId(id);
    setError(null);
    try {
      await apiFetch(`/api/keys?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      await loadKeys();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to revoke key.');
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="API Keys"
        subtitle="Create SHA-256 hashed credentials for programmatic market access and automated trading."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            New API Key
          </Button>
        }
      />

      {error && (
        <div className="rounded-xl border border-[#FF3B30]/30 bg-[#FF3B30]/10 px-4 py-3 text-sm text-[#D70015] dark:text-[#FF453A]">
          {error}
        </div>
      )}

      {fullSecret && (
        <Card className="p-5 border-[#34C759]/40">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#248A3D] dark:text-[#30D158] shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                  Save your new API secret now
                </p>
                <button
                  type="button"
                  onClick={() => setFullSecret(null)}
                  className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                >
                  Dismiss
                </button>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                For your security, this secret is shown once and cannot be recovered later.
              </p>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                <code className="flex-1 px-3.5 py-2 rounded-xl bg-stone-200/60 dark:bg-[#1A1A20] border border-stone-300/70 dark:border-white/[0.09] text-xs font-mono text-stone-900 dark:text-[#F1F0EC] break-all">
                  {fullSecret}
                </code>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(fullSecret);
                      setCopied(true);
                    } catch {
                      setError('Clipboard unavailable. Please copy the secret manually.');
                    }
                  }}
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copied ? 'Copied' : 'Copy Secret'}
                </Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-zinc-500" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Active Keys</h2>
          </div>
          <span className="text-xs text-zinc-500">{keys.length} active</span>
        </div>

        {loading ? (
          <div className="px-6 py-10 text-sm text-zinc-500">Loading API keys…</div>
        ) : keys.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              You have not created any API keys yet.
            </p>
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(true)}>
              Create First Key
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[640px]">
              <thead className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className="px-6 py-3 font-medium">Name</th>
                  <th className="px-6 py-3 font-medium">Key Prefix</th>
                  <th className="px-6 py-3 font-medium">Permissions</th>
                  <th className="px-6 py-3 font-medium">IP Whitelist</th>
                  <th className="px-6 py-3 font-medium">Created</th>
                  <th className="px-6 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {keys.map((k) => (
                  <tr key={k.id} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                    <td className="px-6 py-3.5 font-medium text-zinc-900 dark:text-white">{k.name}</td>
                    <td className="px-6 py-3.5 font-mono text-xs text-zinc-600 dark:text-zinc-300">
                      {k.prefix}
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {k.permissions.map((p) => (
                          <Badge key={p} tone={p === 'TRANSFER' ? 'amber' : p === 'TRADE' ? 'blue' : 'neutral'}>
                            {p}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-xs text-zinc-500 dark:text-zinc-400">
                      {k.ipWhitelist || 'Any IP'}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                      {formatDateTime(k.createdAt)}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={revokingId === k.id}
                        onClick={() => handleRevoke(k.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {revokingId === k.id ? 'Revoking…' : 'Revoke'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create API Key">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Key Label
            </label>
            <input
              type="text"
              required
              maxLength={60}
              placeholder="e.g. Quant Strategy Bot"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">
              Permissions
            </label>
            <div className="flex flex-wrap gap-2">
              {PERM_OPTIONS.map((perm) => {
                const active = permissions.includes(perm);
                return (
                  <button
                    key={perm}
                    type="button"
                    onClick={() => togglePermission(perm)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                      active
                        ? 'goltree-gold-btn'
                        : 'bg-transparent border-stone-300/80 dark:border-white/[0.14] text-stone-700 dark:text-[#D5D2CA]'
                    }`}
                  >
                    {perm}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              IP Whitelist (optional, comma-separated)
            </label>
            <input
              type="text"
              placeholder="203.0.113.10, 198.51.100.4"
              value={ipWhitelist}
              onChange={(e) => setIpWhitelist(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? 'Creating…' : 'Generate Key'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
