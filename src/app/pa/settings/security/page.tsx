'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Laptop, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import { Badge, Button, Card, PageHeader } from '@/components/ui/AppleUI';

interface TotpResponse {
  enabled: boolean;
  secret: string;
  qrDataUrl: string;
}

interface SessionItem {
  id: string;
  userAgent: string;
  ip: string;
  createdAt: string;
  lastSeenAt: string;
  current: boolean;
}

interface MeResponse {
  antiPhishingCode: string | null;
}

const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-black/50 border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 dark:focus:border-white transition-colors';

export default function SecurityPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [totp, setTotp] = useState<TotpResponse | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [totpBusy, setTotpBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const [antiPhishingCode, setAntiPhishingCode] = useState('');
  const [phishBusy, setPhishBusy] = useState(false);

  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [totpRes, sessRes, meRes] = await Promise.all([
        apiFetch<TotpResponse>('/api/auth/totp'),
        apiFetch<{ sessions: SessionItem[] }>('/api/auth/sessions'),
        apiFetch<MeResponse>('/api/auth/me'),
      ]);
      setTotp(totpRes);
      setSessions(sessRes.sessions);
      setAntiPhishingCode(meRes.antiPhishingCode || '');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load security settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleTotpSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!totp) return;
    setTotpBusy(true);
    setError(null);
    setNotice(null);
    try {
      const action = totp.enabled ? 'DISABLE' : 'ENABLE';
      const res = await apiFetch<{ enabled: boolean }>('/api/auth/totp', {
        method: 'POST',
        body: JSON.stringify({ action, code: totpCode }),
      });
      setTotp({ ...totp, enabled: res.enabled });
      setTotpCode('');
      setNotice(res.enabled ? 'Two-factor authentication enabled.' : 'Two-factor authentication disabled.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid authenticator code.');
    } finally {
      setTotpBusy(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setPwBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setNotice('Password updated successfully.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update password.');
    } finally {
      setPwBusy(false);
    }
  }

  async function handlePhishingSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPhishBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ antiPhishingCode: antiPhishingCode.trim() || null }),
      });
      setNotice('Anti-phishing code saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save anti-phishing code.');
    } finally {
      setPhishBusy(false);
    }
  }

  async function handleRevokeSession(id: string) {
    setRevokingId(id);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/auth/sessions?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      setNotice(id === 'others' ? 'All other sessions revoked.' : 'Session revoked.');
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to revoke session.');
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="Security"
        subtitle="Protect your account with two-factor authentication, password updates, and session controls."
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

      {/* TOTP 2FA */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-zinc-700 dark:text-zinc-300" />
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                Two-Factor Authentication (TOTP)
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Use Google Authenticator, 1Password, or Apple Passwords to generate 6-digit codes.
              </p>
            </div>
          </div>
          {totp && (
            <Badge tone={totp.enabled ? 'green' : 'neutral'}>
              {totp.enabled ? 'Enabled' : 'Disabled'}
            </Badge>
          )}
        </div>

        {loading || !totp ? (
          <div className="py-6 text-sm text-zinc-500">Loading authenticator setup…</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-6 items-center pt-2">
            <div className="bg-white p-3 rounded-2xl border border-black/[0.08] w-fit">
              <img src={totp.qrDataUrl} alt="TOTP QR Code" className="w-36 h-36" />
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Manual Setup Key
                </p>
                <div className="flex items-center gap-2">
                  <code className="px-3 py-1.5 rounded-lg bg-[#F5F5F7] dark:bg-black/50 border border-black/[0.08] dark:border-white/[0.1] text-xs font-mono text-zinc-900 dark:text-zinc-100">
                    {totp.secret}
                  </code>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(totp.secret);
                      setNotice('Secret key copied to clipboard.');
                    }}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </Button>
                </div>
              </div>

              <form onSubmit={handleTotpSubmit} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                <div className="flex-1 max-w-xs">
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    6-Digit Verification Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    required
                    placeholder="000000"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <Button
                  type="submit"
                  variant={totp.enabled ? 'danger' : 'primary'}
                  disabled={totpBusy}
                >
                  {totpBusy ? 'Verifying…' : totp.enabled ? 'Disable 2FA' : 'Enable 2FA'}
                </Button>
              </form>
            </div>
          </div>
        )}
      </Card>

      {/* Password & Anti-Phishing */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Lock className="w-4 h-4 text-zinc-600 dark:text-zinc-400" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Change Password</h2>
          </div>
          <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                New Password
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="pt-1">
              <Button type="submit" disabled={pwBusy}>
                {pwBusy ? 'Updating…' : 'Update Password'}
              </Button>
            </div>
          </form>
        </Card>

        <Card className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <KeyRound className="w-4 h-4 text-zinc-600 dark:text-zinc-400" />
              <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Anti-Phishing Code</h2>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
              A personal phrase included in all official ApexTrade security emails so you can verify authenticity.
            </p>
            <form id="phishing-form" onSubmit={handlePhishingSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Anti-Phishing Phrase
                </label>
                <input
                  type="text"
                  maxLength={32}
                  placeholder="e.g. Alpine-742"
                  value={antiPhishingCode}
                  onChange={(e) => setAntiPhishingCode(e.target.value)}
                  className={inputCls}
                />
              </div>
              <Button type="submit" disabled={phishBusy}>
                {phishBusy ? 'Saving…' : 'Save Code'}
              </Button>
            </form>
          </div>
          <p className="text-[11px] text-zinc-400 mt-4">
            Leave blank and save to clear your anti-phishing code.
          </p>
        </Card>
      </div>

      {/* Active Sessions */}
      <Card className="overflow-hidden">
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Laptop className="w-4 h-4 text-zinc-500" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Active Sessions</h2>
          </div>
          {sessions.length > 1 && (
            <Button
              variant="danger"
              size="sm"
              disabled={revokingId === 'others'}
              onClick={() => handleRevokeSession('others')}
            >
              Revoke All Others
            </Button>
          )}
        </div>

        {sessions.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-zinc-500">No active sessions found.</div>
        ) : (
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-zinc-900 dark:text-white truncate">
                      {s.userAgent || 'Unknown Browser'}
                    </span>
                    {s.current && <Badge tone="blue">Current</Badge>}
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    IP {s.ip} · Last active {formatDateTime(s.lastSeenAt)} · Signed in{' '}
                    {formatDateTime(s.createdAt)}
                  </p>
                </div>
                {!s.current && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={revokingId === s.id}
                    onClick={() => handleRevokeSession(s.id)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {revokingId === s.id ? 'Revoking…' : 'Revoke'}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
