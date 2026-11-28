'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Command,
  CreditCard,
  FileCheck2,
  History,
  Layers,
  LifeBuoy,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { apiFetch, formatUsdCents } from '@/lib/client-api';
import { Badge, Button, Card, Drawer, Modal, SegmentedControl, Switch } from '@/components/ui/AppleUI';
import { formatDateTime } from '@/lib/money';
import { TX_METHOD_LABEL } from '@/lib/types';

type AdminSection =
  | 'overview'
  | 'traders'
  | 'positions'
  | 'kyc'
  | 'treasury'
  | 'instruments'
  | 'support'
  | 'partnership'
  | 'audit';

interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  country: string | null;
  role: string;
  status: string;
  kycStatus: string;
  totpEnabled: boolean;
  referralCode: string;
  walletBalanceCents: number;
  accounts: {
    id: string;
    number: number;
    type: string;
    mode: string;
    leverage: number;
    balanceCents: number;
    status: string;
  }[];
  accountsCount: number;
  createdAt: string;
}

interface AdminKycDoc {
  id: string;
  type: string;
  originalName: string;
  sizeBytes: number;
  status: string;
  reviewNote: string | null;
  createdAt: string;
  user: { id: string; email: string; firstName: string; lastName: string };
}

interface AdminTx {
  id: string;
  reference: string;
  type: string;
  status: string;
  method: string;
  amountCents: number;
  feeCents: number;
  externalRef: string | null;
  adminNote: string | null;
  details: Record<string, unknown>;
  createdAt: string;
  user: { email: string; firstName: string; lastName: string };
}

interface AdminPosition {
  id: string;
  ticket: number;
  accountId: string;
  accountNumber: number;
  accountMode: string;
  userEmail: string;
  userName: string;
  symbol: string;
  side: string;
  volume: number;
  openPrice: number;
  currentPrice: number | null;
  profitCents: number;
  marginCents: number;
  digits: number;
  openedAt: string;
}

interface AdminInstrument {
  symbol: string;
  name: string;
  category: string;
  source: string;
  digits: number;
  baseSpread: number;
  minLot: number;
  maxLot: number;
  enabled: boolean;
  bid: number | null;
  ask: number | null;
  marketOpen: boolean;
}

interface AdminPaymentMethod {
  id: string;
  name: string;
  kind: string;
  depositEnabled: boolean;
  withdrawEnabled: boolean;
  minCents: number;
  maxCents: number;
  feePercent: number;
  processingTime: string;
}

interface AdminTicket {
  id: string;
  number: number;
  subject: string;
  category: string;
  priority: string;
  status: string;
  createdAt: string;
  user: { email: string; firstName: string; lastName: string };
  messages: {
    id: string;
    isStaff: boolean;
    body: string;
    createdAt: string;
    author: { firstName: string; lastName: string; role: string };
  }[];
}

interface AdminOverviewData {
  stats: {
    totalUsers: number;
    verifiedUsers: number;
    pendingKycCount: number;
    pendingDepositsCount: number;
    pendingWithdrawalsCount: number;
    openPositionsCount: number;
    openTicketsCount: number;
    totalWalletCustodyCents: number;
    totalRealAccountBalanceCents: number;
    completedDepositsCents: number;
    completedWithdrawalsCents: number;
    liveQuotesCount: number;
  };
  users: AdminUser[];
  pendingKyc: AdminKycDoc[];
  allKyc: AdminKycDoc[];
  pendingTx: AdminTx[];
  recentTx: AdminTx[];
  accounts: {
    id: string;
    number: number;
    type: string;
    mode: string;
    leverage: number;
    balanceCents: number;
    status: string;
    user: { id: string; email: string; firstName: string; lastName: string };
  }[];
  openPositions: AdminPosition[];
  instruments: AdminInstrument[];
  paymentMethods: AdminPaymentMethod[];
  tickets: AdminTicket[];
  commissions: {
    id: string;
    positionTicket: number;
    volume: number;
    amountCents: number;
    paidOut: boolean;
    createdAt: string;
    partner: { email: string; firstName: string; lastName: string; referralCode: string };
    referredUser: { email: string; firstName: string; lastName: string };
  }[];
  auditLogs: {
    id: string;
    action: string;
    details: string;
    ip: string | null;
    createdAt: string;
    user: { email: string; firstName: string; lastName: string } | null;
  }[];
  settings: Record<string, unknown>;
}

const NAV_GROUPS: {
  group: string;
  items: { id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    group: 'Operations',
    items: [
      { id: 'overview', label: 'Overview', icon: BarChart3 },
      { id: 'traders', label: 'Traders (User 360)', icon: Users },
      { id: 'positions', label: 'Accounts & Positions', icon: Activity },
    ],
  },
  {
    group: 'Compliance & Money',
    items: [
      { id: 'kyc', label: 'KYC Queue', icon: FileCheck2 },
      { id: 'treasury', label: 'Treasury & Methods', icon: Wallet },
      { id: 'partnership', label: 'Partnership IB', icon: Layers },
    ],
  },
  {
    group: 'Platform & Risk',
    items: [
      { id: 'instruments', label: 'Instruments & Feed', icon: SlidersHorizontal },
      { id: 'support', label: 'Support Desk', icon: LifeBuoy },
      { id: 'audit', label: 'Audit & Risk Rules', icon: Settings },
    ],
  },
];

export default function AdminConsolePage() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Navigation & shell state (MyFundedDesk-inspired)
  const [section, setSection] = useState<AdminSection>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navFilter, setNavFilter] = useState('');
  const [compact, setCompact] = useState(false);
  const [utcTime, setUtcTime] = useState('');

  // Global search & Command Palette (Ctrl+K)
  const [globalQuery, setGlobalQuery] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const searchRef = useRef<HTMLInputElement | null>(null);

  // Drawers & Modals
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [creditModalUser, setCreditModalUser] = useState<AdminUser | null>(null);
  const [creditUsd, setCreditUsd] = useState('500');
  const [creditNote, setCreditNote] = useState('Admin balance adjustment');
  const [selectedTicket, setSelectedTicket] = useState<AdminTicket | null>(null);
  const [ticketReply, setTicketReply] = useState('');
  const [kycFilter, setKycFilter] = useState<'PENDING' | 'ALL'>('PENDING');
  const [treasuryTab, setTreasuryTab] = useState<'PENDING' | 'LEDGER' | 'METHODS'>('PENDING');

  // Risk Settings state
  const [stopOut, setStopOut] = useState('20');
  const [marginCall, setMarginCall] = useState('60');
  const [partnerComm, setPartnerComm] = useState('300');
  const [maxDemo, setMaxDemo] = useState('100000000');
  const [kycWithdraw, setKycWithdraw] = useState(true);
  const [kycTransfer, setKycTransfer] = useState(true);

  // Full Account Editor & Broadcast state
  const [editingAccount, setEditingAccount] = useState<AdminOverviewData['accounts'][number] | null>(null);
  const [accBalanceUsd, setAccBalanceUsd] = useState('');
  const [accLeverage, setAccLeverage] = useState('500');
  const [accStatus, setAccStatus] = useState<'ACTIVE' | 'ARCHIVED'>('ACTIVE');
  const [broadcastTarget, setBroadcastTarget] = useState('ALL');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<AdminOverviewData>('/api/admin/overview');
      setData(res);
      setStopOut(String(res.settings['risk.stopOutLevel'] ?? 20));
      setMarginCall(String(res.settings['risk.marginCallLevel'] ?? 60));
      setPartnerComm(String(res.settings['partner.commissionPerLotCents'] ?? 300));
      setMaxDemo(String(res.settings['demo.maxBalanceCents'] ?? 100000000));
      setKycWithdraw(Boolean(res.settings['kyc.requiredForWithdrawal'] ?? true));
      setKycTransfer(Boolean(res.settings['kyc.requiredForTransferToUser'] ?? true));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin access required.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setUtcTime(now.toISOString().slice(11, 19) + ' UTC');
    };
    updateClock();
    const t = setInterval(updateClock, 1000);
    return () => clearInterval(t);
  }, []);

  // Keyboard shortcuts: / for search, Ctrl+K / Cmd+K for command palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((p) => !p);
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((c) => (c === msg ? null : c)), 3500);
  };

  // Actions
  const decideKyc = async (documentId: string, decision: 'APPROVED' | 'REJECTED') => {
    const note = decision === 'REJECTED' ? window.prompt('Rejection reason (optional):') || '' : '';
    await apiFetch('/api/admin/kyc', {
      method: 'POST',
      body: JSON.stringify({ documentId, decision, note }),
    });
    flash(`KYC document ${decision.toLowerCase()}.`);
    await load();
  };

  const decideTx = async (transactionId: string, decision: 'APPROVE' | 'REJECT') => {
    const adminNote = decision === 'REJECT' ? window.prompt('Reason (optional):') || '' : '';
    await apiFetch('/api/admin/transactions', {
      method: 'POST',
      body: JSON.stringify({ transactionId, decision, adminNote }),
    });
    flash(`Transaction ${decision.toLowerCase()}d.`);
    await load();
  };

  const toggleUserStatus = async (u: AdminUser) => {
    const next = u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    await apiFetch('/api/admin/users', {
      method: 'PATCH',
      body: JSON.stringify({ userId: u.id, status: next }),
    });
    flash(`${u.email} is now ${next}.`);
    await load();
  };

  const toggleUserRole = async (u: AdminUser) => {
    const next = u.role === 'ADMIN' ? 'USER' : 'ADMIN';
    await apiFetch('/api/admin/users', {
      method: 'PATCH',
      body: JSON.stringify({ userId: u.id, role: next }),
    });
    flash(`${u.email} role updated to ${next}.`);
    await load();
  };

  const handleCreditWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creditModalUser) return;
    await apiFetch('/api/admin/users', {
      method: 'PATCH',
      body: JSON.stringify({
        userId: creditModalUser.id,
        adjustWalletUsd: Number(creditUsd),
        note: creditNote,
      }),
    });
    flash(`Credited $${creditUsd} to ${creditModalUser.email}.`);
    setCreditModalUser(null);
    await load();
  };

  const forceClosePosition = async (positionId: string) => {
    await apiFetch('/api/admin/controls', {
      method: 'POST',
      body: JSON.stringify({ action: 'FORCE_CLOSE_POSITION', positionId }),
    });
    flash('Position force-closed at live market price.');
    await load();
  };

  const toggleInstrument = async (symbol: string, enabled: boolean) => {
    await apiFetch('/api/admin/controls', {
      method: 'POST',
      body: JSON.stringify({ action: 'TOGGLE_INSTRUMENT', symbol, enabled }),
    });
    flash(`${symbol} ${enabled ? 'enabled' : 'disabled'}.`);
    await load();
  };

  const togglePaymentMethod = async (
    id: string,
    field: 'depositEnabled' | 'withdrawEnabled',
    val: boolean
  ) => {
    await apiFetch('/api/admin/controls', {
      method: 'POST',
      body: JSON.stringify({ action: 'UPDATE_PAYMENT_METHOD', id, [field]: val }),
    });
    flash(`Updated ${id}.`);
    await load();
  };

  const sendTicketReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !ticketReply.trim()) return;
    await apiFetch('/api/support', {
      method: 'POST',
      body: JSON.stringify({ ticketId: selectedTicket.id, body: ticketReply.trim() }),
    });
    setTicketReply('');
    flash(`Reply sent on #${selectedTicket.number}.`);
    await load();
    setSelectedTicket(null);
  };

  const updateTicketStatus = async (ticketId: string, status: string) => {
    await apiFetch('/api/admin/controls', {
      method: 'POST',
      body: JSON.stringify({ action: 'UPDATE_TICKET_STATUS', ticketId, status }),
    });
    flash(`Ticket marked ${status}.`);
    await load();
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
    await apiFetch('/api/admin/controls', {
      method: 'POST',
      body: JSON.stringify({
        action: 'UPDATE_TRADING_ACCOUNT',
        accountId: editingAccount.id,
        balanceUsd: Number(accBalanceUsd),
        leverage: Number(accLeverage),
        status: accStatus,
      }),
    });
    flash(`Account #${editingAccount.number} updated & synced to trader.`);
    setEditingAccount(null);
    await load();
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastBody.trim()) return;
    const res = await apiFetch<{ sentCount: number }>('/api/admin/controls', {
      method: 'POST',
      body: JSON.stringify({
        action: 'BROADCAST_NOTIFICATION',
        targetUserId: broadcastTarget,
        title: broadcastTitle.trim(),
        body: broadcastBody.trim(),
      }),
    });
    flash(`Notification sent to ${res.sentCount} trader(s).`);
    setBroadcastTitle('');
    setBroadcastBody('');
  };

  const downloadCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const csv = [headers.join(','), ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        'risk.stopOutLevel': Number(stopOut),
        'risk.marginCallLevel': Number(marginCall),
        'partner.commissionPerLotCents': Number(partnerComm),
        'demo.maxBalanceCents': Number(maxDemo),
        'kyc.requiredForWithdrawal': kycWithdraw,
        'kyc.requiredForTransferToUser': kycTransfer,
      }),
    });
    flash('Platform risk & compliance settings saved.');
    await load();
  };

  // Filtered users & global search results
  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = globalQuery.trim().toLowerCase();
    if (!q) return data.users;
    return data.users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) ||
        u.accounts.some((a) => String(a.number).includes(q))
    );
  }, [data, globalQuery]);

  const badgeCount = (id: AdminSection) => {
    if (!data) return 0;
    if (id === 'kyc') return data.stats.pendingKycCount;
    if (id === 'treasury') return data.stats.pendingDepositsCount + data.stats.pendingWithdrawalsCount;
    if (id === 'positions') return data.stats.openPositionsCount;
    if (id === 'support') return data.stats.openTicketsCount;
    return 0;
  };

  const cellPy = compact ? 'py-2' : 'py-3';

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] dark:bg-black flex items-center justify-center text-sm text-zinc-500">
        Loading Admin Console…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] dark:bg-black flex items-center justify-center p-4">
        <Card className="p-8 max-w-md w-full text-center space-y-4">
          <ShieldAlert className="w-8 h-8 mx-auto text-[#FF3B30]" />
          <h1 className="text-lg font-semibold">Admin Access Required</h1>
          <p className="text-xs text-zinc-500">{error || 'Sign in with an administrator account.'}</p>
          <div className="flex justify-center gap-2">
            <Link href="/login?next=/admin"><Button>Sign in</Button></Link>
            <Link href="/pa/trading/accounts"><Button variant="secondary">Personal Area</Button></Link>
          </div>
        </Card>
      </div>
    );
  }

  const renderSidebar = (isMobile = false) => (
    <div className="flex flex-col h-full">
      {(!sidebarCollapsed || isMobile) && (
        <div className="p-3 border-b border-black/[0.06] dark:border-white/[0.08]">
          <input
            type="search"
            value={navFilter}
            onChange={(e) => setNavFilter(e.target.value)}
            placeholder="Filter menu…"
            className="w-full h-8 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-xs outline-none"
          />
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 space-y-5 no-scrollbar">
        {NAV_GROUPS.map((grp) => {
          const items = grp.items.filter((i) =>
            !navFilter.trim() || i.label.toLowerCase().includes(navFilter.trim().toLowerCase())
          );
          if (!items.length) return null;
          return (
            <div key={grp.group}>
              {(!sidebarCollapsed || isMobile) && (
                <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  {grp.group}
                </div>
              )}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  const count = badgeCount(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setMobileNavOpen(false);
                      }}
                      title={sidebarCollapsed && !isMobile ? item.label : undefined}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
                        active
                          ? 'bg-[#1D1D1F] text-white dark:bg-white dark:text-[#1D1D1F]'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                      } ${sidebarCollapsed && !isMobile ? 'justify-center px-2' : ''}`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {(!sidebarCollapsed || isMobile) && (
                        <>
                          <span className="flex-1 text-left truncate">{item.label}</span>
                          {count > 0 && (
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                                active
                                  ? 'bg-white/20 text-white dark:bg-black/15 dark:text-[#1D1D1F]'
                                  : 'bg-[#0071E3]/12 text-[#0071E3] dark:text-[#0A84FF]'
                              }`}
                            >
                              {count}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {!isMobile && (
        <div className="p-3 border-t border-black/[0.06] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs text-zinc-500 hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            {!sidebarCollapsed && <span>Collapse</span>}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F5F7] dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7]">
      {/* Floating Pill Admin Top Bar */}
      <div className="sticky top-3 z-40 px-3 sm:px-6">
        <header className="max-w-7xl mx-auto h-14 pill-header rounded-full px-3 sm:px-5 flex items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden h-9 w-9 shrink-0 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center"
              aria-label="Open admin menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="h-7 w-7 shrink-0 rounded-full bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F] flex items-center justify-center text-xs font-bold">
              A
            </span>
            <span className="text-sm font-semibold tracking-tight hidden sm:inline">
              Admin Console
            </span>
          </div>

          {/* Global Search */}
          <div className="flex-1 max-w-md relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              ref={searchRef}
              type="search"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Search traders, emails, #accounts… (/)"
              className="w-full h-9 pl-8 pr-3 rounded-full bg-black/[0.04] dark:bg-white/[0.07] text-xs outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden xl:inline text-[11px] font-mono text-zinc-500 px-2 tabular-nums">
              {utcTime}
            </span>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              title="Command Palette (Ctrl+K)"
              className="hidden sm:flex h-8 px-2.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] items-center gap-1 text-[11px] font-medium"
            >
              <Command className="w-3 h-3" />
              <span>K</span>
            </button>
            <button
              type="button"
              onClick={() => setCompact((c) => !c)}
              title="Toggle density"
              className="hidden md:flex h-8 px-2.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] items-center text-[11px] font-medium"
            >
              {compact ? 'Compact' : 'Comfort'}
            </button>
            <button
              type="button"
              onClick={() => void load()}
              title="Refresh data"
              className="h-8 w-8 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              title="Toggle theme"
              className="h-8 w-8 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <Link href="/pa/trading/accounts">
              <Button variant="secondary" size="sm">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Exit</span>
              </Button>
            </Link>
          </div>
        </header>
      </div>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div onClick={() => setMobileNavOpen(false)} className="fixed inset-0 bg-black/45 backdrop-blur-sm" />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-[#1C1C1E] h-full border-r border-black/[0.08] dark:border-white/[0.1] flex flex-col">
            <div className="flex items-center justify-between px-4 h-14 border-b border-black/[0.06] dark:border-white/[0.08]">
              <span className="font-semibold text-sm">Admin Menu</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="h-8 w-8 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Workspace Body */}
      <div className="flex-1 flex min-h-0 max-w-7xl w-full mx-auto pt-4">
        <aside
          className={`hidden lg:flex flex-col shrink-0 transition-all duration-200 sticky top-20 h-[calc(100vh-5.5rem)] ${
            sidebarCollapsed ? 'w-16' : 'w-60'
          }`}
        >
          {renderSidebar(false)}
        </aside>

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-4 pb-16 space-y-6">
          {notice && (
            <div className="rounded-2xl border border-[#34C759]/30 bg-[#34C759]/10 px-4 py-2.5 text-xs font-medium text-[#248A3D] dark:text-[#30D158] flex items-center justify-between">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice(null)}><X className="w-3.5 h-3.5" /></button>
            </div>
          )}

          {/* OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Operations Overview</h1>
                <p className="text-xs text-zinc-500 mt-1">
                  Real-time platform custody, live market feed, open risk, and compliance queues.
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Total Traders', value: data.stats.totalUsers, sub: `${data.stats.verifiedUsers} KYC approved` },
                  { label: 'Wallet Custody', value: formatUsdCents(data.stats.totalWalletCustodyCents), sub: 'Off-margin vaults' },
                  { label: 'Real Account Equity', value: formatUsdCents(data.stats.totalRealAccountBalanceCents), sub: 'Active real desks' },
                  { label: 'Live Open Positions', value: data.stats.openPositionsCount, sub: `${data.stats.liveQuotesCount} live feeds` },
                  { label: 'Pending KYC', value: data.stats.pendingKycCount, sub: 'Awaiting review', onClick: () => setSection('kyc') },
                  { label: 'Pending Deposits', value: data.stats.pendingDepositsCount, sub: 'Manual verification', onClick: () => setSection('treasury') },
                  { label: 'Pending Withdrawals', value: data.stats.pendingWithdrawalsCount, sub: 'Payout queue', onClick: () => setSection('treasury') },
                  { label: 'Open Support Tickets', value: data.stats.openTicketsCount, sub: 'Client inquiries', onClick: () => setSection('support') },
                ].map((kpi) => (
                  <Card key={kpi.label} className="p-4" onClick={kpi.onClick}>
                    <div className="text-[11px] font-medium text-zinc-500">{kpi.label}</div>
                    <div className="text-xl font-semibold tabular-nums mt-1">{kpi.value}</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">{kpi.sub}</div>
                  </Card>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-sm font-semibold">Broadcast Notification to Traders</h2>
                    <Badge tone="blue">Live Sync</Badge>
                  </div>
                  <form onSubmit={handleBroadcast} className="space-y-2.5 text-xs">
                    <select
                      value={broadcastTarget}
                      onChange={(e) => setBroadcastTarget(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] outline-none"
                    >
                      <option value="ALL" className="bg-white dark:bg-[#1C1C1E]">All Traders ({data.users.length})</option>
                      {data.users.map((u) => (
                        <option key={u.id} value={u.id} className="bg-white dark:bg-[#1C1C1E]">{u.email}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={broadcastTitle}
                      onChange={(e) => setBroadcastTitle(e.target.value)}
                      placeholder="Notification title"
                      className="w-full h-9 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={broadcastBody}
                      onChange={(e) => setBroadcastBody(e.target.value)}
                      placeholder="Message body (appears instantly in user bell)"
                      className="w-full h-9 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] outline-none"
                    />
                    <Button type="submit" size="sm" className="w-full">Send Live Notification</Button>
                  </form>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-sm font-semibold">Completed Cashflow</h2>
                    <Badge tone="green">Live Ledger</Badge>
                  </div>
                  <div className="space-y-4 text-xs">
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-zinc-500">Total Completed Deposits</span>
                        <span className="font-semibold tabular-nums">{formatUsdCents(data.stats.completedDepositsCents)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                        <div className="h-full bg-[#34C759] rounded-full" style={{ width: '78%' }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-zinc-500">Total Completed Withdrawals</span>
                        <span className="font-semibold tabular-nums">{formatUsdCents(data.stats.completedWithdrawalsCents)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full bg-[#1D1D1F] dark:bg-white rounded-full"
                          style={{
                            width: `${
                              data.stats.completedDepositsCents > 0
                                ? Math.min(100, (data.stats.completedWithdrawalsCents / data.stats.completedDepositsCents) * 100)
                                : 15
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-sm font-semibold">Broadcast Notification to Traders</h2>
                    <Badge tone="blue">Live Sync</Badge>
                  </div>
                  <form onSubmit={handleBroadcast} className="space-y-2.5 text-xs">
                    <select
                      value={broadcastTarget}
                      onChange={(e) => setBroadcastTarget(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] outline-none"
                    >
                      <option value="ALL" className="bg-white dark:bg-[#1C1C1E]">All Traders ({data.users.length})</option>
                      {data.users.map((u) => (
                        <option key={u.id} value={u.id} className="bg-white dark:bg-[#1C1C1E]">{u.email}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={broadcastTitle}
                      onChange={(e) => setBroadcastTitle(e.target.value)}
                      placeholder="Notification title"
                      className="w-full h-9 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={broadcastBody}
                      onChange={(e) => setBroadcastBody(e.target.value)}
                      placeholder="Message body (appears instantly in user bell)"
                      className="w-full h-9 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] outline-none"
                    />
                    <Button type="submit" size="sm" className="w-full">Send Live Notification</Button>
                  </form>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-sm font-semibold">System Health</h2>
                    <Badge tone="green">Operational</Badge>
                  </div>
                  <div className="space-y-2.5 text-xs">
                    <div className="flex justify-between py-1 border-b border-black/[0.05] dark:border-white/[0.06]">
                      <span className="text-zinc-500">Market Price Feed</span>
                      <span className="font-medium text-[#248A3D] dark:text-[#30D158]">
                        Streaming ({data.stats.liveQuotesCount} symbols)
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-black/[0.05] dark:border-white/[0.06]">
                      <span className="text-zinc-500">Server Risk Worker</span>
                      <span className="font-medium text-[#248A3D] dark:text-[#30D158]">Active (1s interval)</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-500">Stop-Out / Margin Call</span>
                      <span className="font-mono font-medium">
                        {String(data.settings['risk.stopOutLevel'] ?? 20)}% / {String(data.settings['risk.marginCallLevel'] ?? 60)}%
                      </span>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* TRADERS (USER 360) */}
          {section === 'traders' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight">Traders Directory</h1>
                  <p className="text-xs text-zinc-500 mt-1">Click any trader to open their User 360 profile and controls.</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      downloadCsv(
                        'apextrade-traders.csv',
                        ['Email', 'Name', 'Role', 'Status', 'KYC', 'WalletUSD', 'Accounts'],
                        filteredUsers.map((u) => [
                          u.email,
                          `${u.firstName} ${u.lastName}`,
                          u.role,
                          u.status,
                          u.kycStatus,
                          (u.walletBalanceCents / 100).toFixed(2),
                          u.accountsCount,
                        ])
                      )
                    }
                  >
                    Export CSV
                  </Button>
                  <span className="text-xs text-zinc-500 tabular-nums">{filteredUsers.length} users</span>
                </div>
              </div>

              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] uppercase tracking-wider text-zinc-500">
                        <th className="py-3 px-4">Trader</th>
                        <th className="py-3 px-3">Role / Status</th>
                        <th className="py-3 px-3">KYC</th>
                        <th className="py-3 px-3 text-right">Wallet</th>
                        <th className="py-3 px-3 text-right">Accounts</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                      {filteredUsers.map((u) => (
                        <tr
                          key={u.id}
                          onClick={() => setSelectedUser(u)}
                          className="cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                        >
                          <td className={`${cellPy} px-4`}>
                            <div className="font-semibold">{u.firstName} {u.lastName}</div>
                            <div className="text-zinc-500">{u.email}</div>
                          </td>
                          <td className={`${cellPy} px-3 space-x-1`}>
                            <Badge tone={u.role === 'ADMIN' ? 'blue' : 'neutral'}>{u.role}</Badge>
                            <Badge tone={u.status === 'ACTIVE' ? 'green' : 'red'}>{u.status}</Badge>
                          </td>
                          <td className={`${cellPy} px-3`}>
                            <Badge tone={u.kycStatus === 'APPROVED' ? 'green' : u.kycStatus === 'PENDING' ? 'amber' : 'neutral'}>
                              {u.kycStatus}
                            </Badge>
                          </td>
                          <td className={`${cellPy} px-3 text-right font-mono tabular-nums font-semibold`}>
                            {formatUsdCents(u.walletBalanceCents)}
                          </td>
                          <td className={`${cellPy} px-3 text-right tabular-nums`}>{u.accountsCount}</td>
                          <td className={`${cellPy} px-4 text-right`} onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex gap-1.5">
                              <Button size="sm" variant="secondary" onClick={() => setCreditModalUser(u)}>
                                Credit
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => void toggleUserStatus(u)}>
                                {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* ACCOUNTS & OPEN POSITIONS */}
          {section === 'positions' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Live Open Positions ({data.openPositions.length})</h1>
                <p className="text-xs text-zinc-500 mt-1">Monitor platform-wide exposure and force-close positions if needed.</p>
              </div>

              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] uppercase tracking-wider text-zinc-500">
                        <th className="py-3 px-4">Ticket / Trader</th>
                        <th className="py-3 px-3">Account</th>
                        <th className="py-3 px-3">Symbol</th>
                        <th className="py-3 px-3">Side / Lots</th>
                        <th className="py-3 px-3 text-right">Open → Market</th>
                        <th className="py-3 px-3 text-right">Floating P/L</th>
                        <th className="py-3 px-4 text-right">Control</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                      {data.openPositions.length === 0 ? (
                        <tr><td colSpan={7} className="py-8 text-center text-zinc-500">No open positions on the platform.</td></tr>
                      ) : (
                        data.openPositions.map((p) => (
                          <tr key={p.id}>
                            <td className={`${cellPy} px-4`}>
                              <div className="font-mono font-semibold">#{p.ticket}</div>
                              <div className="text-zinc-500">{p.userEmail}</div>
                            </td>
                            <td className={`${cellPy} px-3 font-mono`}>
                              #{p.accountNumber} ({p.accountMode})
                            </td>
                            <td className={`${cellPy} px-3 font-semibold`}>{p.symbol}</td>
                            <td className={`${cellPy} px-3`}>
                              <Badge tone={p.side === 'BUY' ? 'green' : 'red'}>{p.side}</Badge>{' '}
                              <span className="tabular-nums">{p.volume.toFixed(2)}</span>
                            </td>
                            <td className={`${cellPy} px-3 text-right font-mono tabular-nums`}>
                              {p.openPrice.toFixed(p.digits)} → {p.currentPrice?.toFixed(p.digits) ?? '—'}
                            </td>
                            <td
                              className={`${cellPy} px-3 text-right font-semibold tabular-nums ${
                                p.profitCents >= 0 ? 'text-[#248A3D] dark:text-[#30D158]' : 'text-[#D70015] dark:text-[#FF453A]'
                              }`}
                            >
                              {formatUsdCents(p.profitCents, { sign: true })}
                            </td>
                            <td className={`${cellPy} px-4 text-right`}>
                              <Button size="sm" variant="danger" onClick={() => void forceClosePosition(p.id)}>
                                Force Close
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              <div>
                <h2 className="text-lg font-semibold mb-3">All Trading Accounts ({data.accounts.length})</h2>
                <Card className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] uppercase tracking-wider text-zinc-500">
                          <th className="py-3 px-4">Account</th>
                          <th className="py-3 px-3">Owner</th>
                          <th className="py-3 px-3">Mode / Tier</th>
                          <th className="py-3 px-3 text-right">Leverage</th>
                          <th className="py-3 px-3 text-right">Balance</th>
                          <th className="py-3 px-4 text-right">Full Control</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                        {data.accounts.map((a) => (
                          <tr key={a.id}>
                            <td className={`${cellPy} px-4 font-mono font-semibold`}>#{a.number}</td>
                            <td className={`${cellPy} px-3 text-zinc-500`}>{a.user.email}</td>
                            <td className={`${cellPy} px-3 space-x-1`}>
                              <Badge tone={a.mode === 'REAL' ? 'blue' : 'neutral'}>{a.mode}</Badge>
                              <span>{a.type}</span>
                            </td>
                            <td className={`${cellPy} px-3 text-right tabular-nums`}>1:{a.leverage}</td>
                            <td className={`${cellPy} px-3 text-right font-mono tabular-nums font-semibold`}>
                              {formatUsdCents(a.balanceCents)}
                            </td>
                            <td className={`${cellPy} px-4 text-right`}>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setEditingAccount(a);
                                  setAccBalanceUsd((a.balanceCents / 100).toFixed(2));
                                  setAccLeverage(String(a.leverage));
                                  setAccStatus(a.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE');
                                }}
                              >
                                Edit Account
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* KYC QUEUE */}
          {section === 'kyc' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight">KYC Verification</h1>
                  <p className="text-xs text-zinc-500 mt-1">Review uploaded identity and address documents.</p>
                </div>
                <SegmentedControl
                  value={kycFilter}
                  onChange={setKycFilter}
                  options={[
                    { label: 'Pending', value: 'PENDING', count: data.pendingKyc.length },
                    { label: 'All Documents', value: 'ALL', count: data.allKyc.length },
                  ]}
                />
              </div>

              <Card className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {(kycFilter === 'PENDING' ? data.pendingKyc : data.allKyc).length === 0 ? (
                  <p className="p-8 text-center text-xs text-zinc-500">No KYC documents in this view.</p>
                ) : (
                  (kycFilter === 'PENDING' ? data.pendingKyc : data.allKyc).map((doc) => (
                    <div key={doc.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold">{doc.user.firstName} {doc.user.lastName}</span>
                          <Badge tone={doc.status === 'APPROVED' ? 'green' : doc.status === 'REJECTED' ? 'red' : 'amber'}>
                            {doc.status}
                          </Badge>
                        </div>
                        <div className="text-xs text-zinc-500 mt-0.5">
                          {doc.user.email} · {doc.type} · {doc.originalName} ({Math.round(doc.sizeBytes / 1024)} KB)
                        </div>
                        {doc.reviewNote && <div className="text-xs text-zinc-400 mt-1">Note: {doc.reviewNote}</div>}
                      </div>
                      {doc.status === 'PENDING' && (
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => void decideKyc(doc.id, 'APPROVED')}>Approve</Button>
                          <Button size="sm" variant="danger" onClick={() => void decideKyc(doc.id, 'REJECTED')}>Reject</Button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </Card>
            </div>
          )}

          {/* TREASURY & PAYMENT METHODS */}
          {section === 'treasury' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight">Treasury &amp; Payment Methods</h1>
                  <p className="text-xs text-zinc-500 mt-1">Approve deposits/withdrawals and configure payment rails.</p>
                </div>
                <SegmentedControl
                  value={treasuryTab}
                  onChange={setTreasuryTab}
                  options={[
                    { label: 'Pending', value: 'PENDING', count: data.pendingTx.length },
                    { label: 'Full Ledger', value: 'LEDGER', count: data.recentTx.length },
                    { label: 'Payment Rails', value: 'METHODS', count: data.paymentMethods.length },
                  ]}
                />
              </div>

              {treasuryTab === 'PENDING' && (
                <Card className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                  {data.pendingTx.length === 0 ? (
                    <p className="p-8 text-center text-xs text-zinc-500">No pending deposits or withdrawals.</p>
                  ) : (
                    data.pendingTx.map((tx) => (
                      <div key={tx.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold">{tx.reference}</span>
                            <Badge tone={tx.type === 'DEPOSIT' ? 'green' : 'amber'}>{tx.type}</Badge>
                            <span className="font-semibold text-sm tabular-nums">{formatUsdCents(tx.amountCents)}</span>
                          </div>
                          <div className="text-xs text-zinc-500 mt-1">
                            {tx.user.email} · {TX_METHOD_LABEL[tx.method] || tx.method}
                            {tx.externalRef ? ` · Ref: ${tx.externalRef}` : ''}
                            {typeof tx.details?.destination === 'string' ? ` · To: ${tx.details.destination}` : ''}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => void decideTx(tx.id, 'APPROVE')}>Approve</Button>
                          <Button size="sm" variant="danger" onClick={() => void decideTx(tx.id, 'REJECT')}>Reject</Button>
                        </div>
                      </div>
                    ))
                  )}
                </Card>
              )}

              {treasuryTab === 'LEDGER' && (
                <Card className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] uppercase tracking-wider text-zinc-500">
                          <th className="py-3 px-4">Reference</th>
                          <th className="py-3 px-3">User</th>
                          <th className="py-3 px-3">Type / Method</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-4 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                        {data.recentTx.map((tx) => (
                          <tr key={tx.id}>
                            <td className={`${cellPy} px-4 font-mono`}>{tx.reference}</td>
                            <td className={`${cellPy} px-3 text-zinc-500`}>{tx.user.email}</td>
                            <td className={`${cellPy} px-3`}>{tx.type} · {TX_METHOD_LABEL[tx.method] || tx.method}</td>
                            <td className={`${cellPy} px-3`}>
                              <Badge tone={tx.status === 'COMPLETED' ? 'green' : tx.status === 'PENDING' ? 'amber' : 'red'}>
                                {tx.status}
                              </Badge>
                            </td>
                            <td className={`${cellPy} px-4 text-right font-mono tabular-nums font-semibold`}>
                              {formatUsdCents(tx.amountCents)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {treasuryTab === 'METHODS' && (
                <Card className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                  {data.paymentMethods.map((pm) => (
                    <div key={pm.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold">{pm.name}</div>
                        <div className="text-xs text-zinc-500">
                          {pm.kind} · {formatUsdCents(pm.minCents)} – {formatUsdCents(pm.maxCents)} · Fee {pm.feePercent}% · {pm.processingTime}
                        </div>
                      </div>
                      <div className="flex items-center gap-4 text-xs">
                        <Switch
                          label="Deposits"
                          checked={pm.depositEnabled}
                          onChange={(v) => void togglePaymentMethod(pm.id, 'depositEnabled', v)}
                        />
                        <Switch
                          label="Withdrawals"
                          checked={pm.withdrawEnabled}
                          onChange={(v) => void togglePaymentMethod(pm.id, 'withdrawEnabled', v)}
                        />
                      </div>
                    </div>
                  ))}
                </Card>
              )}
            </div>
          )}

          {/* INSTRUMENTS */}
          {section === 'instruments' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Instruments &amp; Live Feed ({data.instruments.length})</h1>
                <p className="text-xs text-zinc-500 mt-1">Enable or disable tradable instruments and inspect live exchange quotes.</p>
              </div>

              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] uppercase tracking-wider text-zinc-500">
                        <th className="py-3 px-4">Symbol</th>
                        <th className="py-3 px-3">Source</th>
                        <th className="py-3 px-3 text-right">Live Bid / Ask</th>
                        <th className="py-3 px-3 text-right">Base Spread</th>
                        <th className="py-3 px-4 text-right">Tradable</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                      {data.instruments.map((inst) => (
                        <tr key={inst.symbol}>
                          <td className={`${cellPy} px-4`}>
                            <div className="font-semibold">{inst.symbol}</div>
                            <div className="text-zinc-500">{inst.name}</div>
                          </td>
                          <td className={`${cellPy} px-3 text-zinc-500`}>{inst.source} · {inst.category}</td>
                          <td className={`${cellPy} px-3 text-right font-mono tabular-nums`}>
                            {inst.bid !== null && inst.ask !== null
                              ? `${inst.bid.toFixed(inst.digits)} / ${inst.ask.toFixed(inst.digits)}`
                              : '—'}
                          </td>
                          <td className={`${cellPy} px-3 text-right font-mono tabular-nums`}>{inst.baseSpread}</td>
                          <td className={`${cellPy} px-4 text-right`}>
                            <Switch
                              checked={inst.enabled}
                              onChange={(v) => void toggleInstrument(inst.symbol, v)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* SUPPORT DESK */}
          {section === 'support' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Support Desk ({data.tickets.length})</h1>
                <p className="text-xs text-zinc-500 mt-1">Reply to client tickets and update resolution status.</p>
              </div>

              <Card className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {data.tickets.length === 0 ? (
                  <p className="p-8 text-center text-xs text-zinc-500">No support tickets submitted.</p>
                ) : (
                  data.tickets.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTicket(t)}
                      className="p-4 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-zinc-500">#{t.number}</span>
                          <span className="text-sm font-semibold">{t.subject}</span>
                          <Badge tone={t.status === 'OPEN' ? 'amber' : t.status === 'RESOLVED' ? 'green' : 'neutral'}>
                            {t.status}
                          </Badge>
                        </div>
                        <div className="text-xs text-zinc-500 mt-0.5">
                          {t.user.email} · {t.category} · {t.messages.length} messages
                        </div>
                      </div>
                      <Button size="sm" variant="secondary">Open Thread</Button>
                    </div>
                  ))
                )}
              </Card>
            </div>
          )}

          {/* PARTNERSHIP */}
          {section === 'partnership' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Partnership &amp; IB Commissions</h1>
                <p className="text-xs text-zinc-500 mt-1">Real-time referral commissions generated from closed Real trades.</p>
              </div>

              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-[10px] uppercase tracking-wider text-zinc-500">
                        <th className="py-3 px-4">Partner</th>
                        <th className="py-3 px-3">Referred Client</th>
                        <th className="py-3 px-3 text-right">Ticket / Lots</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-4 text-right">Commission</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                      {data.commissions.length === 0 ? (
                        <tr><td colSpan={5} className="py-8 text-center text-zinc-500">No partner commissions recorded yet.</td></tr>
                      ) : (
                        data.commissions.map((c) => (
                          <tr key={c.id}>
                            <td className={`${cellPy} px-4`}>{c.partner.email} ({c.partner.referralCode})</td>
                            <td className={`${cellPy} px-3 text-zinc-500`}>{c.referredUser.email}</td>
                            <td className={`${cellPy} px-3 text-right font-mono tabular-nums`}>#{c.positionTicket} · {c.volume} lots</td>
                            <td className={`${cellPy} px-3`}>
                              <Badge tone={c.paidOut ? 'green' : 'amber'}>{c.paidOut ? 'Paid Out' : 'Unpaid'}</Badge>
                            </td>
                            <td className={`${cellPy} px-4 text-right font-mono tabular-nums font-semibold`}>
                              {formatUsdCents(c.amountCents)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* AUDIT LOG & RISK SETTINGS */}
          {section === 'audit' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Card className="lg:col-span-5 p-6">
                <h2 className="text-base font-semibold mb-4">Risk &amp; Compliance Rules</h2>
                <form onSubmit={saveSettings} className="space-y-4 text-xs">
                  <div>
                    <label className="block font-medium text-zinc-500 mb-1">Stop-Out Level (%)</label>
                    <input
                      type="number"
                      value={stopOut}
                      onChange={(e) => setStopOut(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-zinc-500 mb-1">Margin Call Level (%)</label>
                    <input
                      type="number"
                      value={marginCall}
                      onChange={(e) => setMarginCall(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-zinc-500 mb-1">Partner Commission (Cents / Lot)</label>
                    <input
                      type="number"
                      value={partnerComm}
                      onChange={(e) => setPartnerComm(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-zinc-500 mb-1">Max Demo Balance (Cents)</label>
                    <input
                      type="number"
                      value={maxDemo}
                      onChange={(e) => setMaxDemo(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="font-medium">Require KYC for Withdrawals</span>
                    <Switch checked={kycWithdraw} onChange={setKycWithdraw} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Require KYC for P2P Transfers</span>
                    <Switch checked={kycTransfer} onChange={setKycTransfer} />
                  </div>
                  <Button type="submit" className="w-full">Save Risk Settings</Button>
                </form>
              </Card>

              <Card className="lg:col-span-7 overflow-hidden">
                <div className="px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
                  <h2 className="text-base font-semibold">Security &amp; Audit Log</h2>
                  <History className="w-4 h-4 text-zinc-400" />
                </div>
                <div className="max-h-[480px] overflow-y-auto divide-y divide-black/[0.05] dark:divide-white/[0.06] text-xs">
                  {data.auditLogs.map((log) => (
                    <div key={log.id} className="px-5 py-3 flex items-start justify-between gap-3">
                      <div>
                        <div className="font-mono font-semibold">{log.action}</div>
                        <div className="text-zinc-500 mt-0.5">
                          {log.user?.email || 'System'} · IP {log.ip || '127.0.0.1'}
                        </div>
                      </div>
                      <span className="text-[11px] text-zinc-400 shrink-0">{formatDateTime(log.createdAt)}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}
        </main>
      </div>

      {/* User 360 Slide-Over Drawer */}
      <Drawer
        open={!!selectedUser}
        onClose={() => setSelectedUser(null)}
        title={selectedUser ? `${selectedUser.firstName} ${selectedUser.lastName}` : 'Trader'}
        subtitle={selectedUser?.email}
      >
        {selectedUser && (
          <div className="space-y-5 text-xs">
            <div className="p-4 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] space-y-2">
              <div className="flex justify-between">
                <span className="text-zinc-500">Funding Wallet</span>
                <span className="font-semibold tabular-nums">{formatUsdCents(selectedUser.walletBalanceCents)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">KYC Status</span>
                <Badge tone={selectedUser.kycStatus === 'APPROVED' ? 'green' : 'amber'}>{selectedUser.kycStatus}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">2FA TOTP</span>
                <span>{selectedUser.totpEnabled ? 'Enabled' : 'Disabled'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Referral Code</span>
                <span className="font-mono">{selectedUser.referralCode}</span>
              </div>
            </div>

            <div>
              <h3 className="font-semibold mb-2">Trading Accounts ({selectedUser.accounts.length})</h3>
              <div className="space-y-2">
                {selectedUser.accounts.map((acc) => (
                  <div key={acc.id} className="p-3 rounded-xl border border-black/[0.06] dark:border-white/[0.08] flex justify-between">
                    <div>
                      <div className="font-mono font-semibold">#{acc.number}</div>
                      <div className="text-zinc-500">{acc.mode} · {acc.type} · 1:{acc.leverage}</div>
                    </div>
                    <div className="font-mono font-semibold tabular-nums">{formatUsdCents(acc.balanceCents)}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 space-y-2 border-t border-black/[0.06] dark:border-white/[0.08]">
              <Button className="w-full" onClick={() => setCreditModalUser(selectedUser)}>
                Credit Funding Wallet
              </Button>
              <Button variant="secondary" className="w-full" onClick={() => void toggleUserRole(selectedUser)}>
                {selectedUser.role === 'ADMIN' ? 'Demote to User' : 'Promote to Admin'}
              </Button>
              <Button variant="danger" className="w-full" onClick={() => void toggleUserStatus(selectedUser)}>
                {selectedUser.status === 'ACTIVE' ? 'Suspend User' : 'Activate User'}
              </Button>
            </div>
          </div>
        )}
      </Drawer>

      {/* Edit Trading Account Modal */}
      <Modal
        open={!!editingAccount}
        onClose={() => setEditingAccount(null)}
        title={editingAccount ? `Edit Account #${editingAccount.number}` : 'Edit Account'}
      >
        <form onSubmit={handleSaveAccount} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1">Balance (USD)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={accBalanceUsd}
              onChange={(e) => setAccBalanceUsd(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1">Max Leverage</label>
            <select
              value={accLeverage}
              onChange={(e) => setAccLeverage(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-sm outline-none"
            >
              {[2, 10, 20, 50, 100, 200, 400, 500, 1000, 2000].map((l) => (
                <option key={l} value={l} className="bg-white dark:bg-[#1C1C1E]">1:{l}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1">Status</label>
            <select
              value={accStatus}
              onChange={(e) => setAccStatus(e.target.value as 'ACTIVE' | 'ARCHIVED')}
              className="w-full h-10 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-sm outline-none"
            >
              <option value="ACTIVE" className="bg-white dark:bg-[#1C1C1E]">ACTIVE</option>
              <option value="ARCHIVED" className="bg-white dark:bg-[#1C1C1E]">ARCHIVED</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingAccount(null)}>Cancel</Button>
            <Button type="submit">Save &amp; Sync to User</Button>
          </div>
        </form>
      </Modal>

      {/* Credit Wallet Modal */}
      <Modal
        open={!!creditModalUser}
        onClose={() => setCreditModalUser(null)}
        title={creditModalUser ? `Credit Wallet — ${creditModalUser.email}` : 'Credit Wallet'}
      >
        <form onSubmit={handleCreditWallet} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1">Amount (USD)</label>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={creditUsd}
              onChange={(e) => setCreditUsd(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1">Audit Note</label>
            <input
              type="text"
              value={creditNote}
              onChange={(e) => setCreditNote(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-sm outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreditModalUser(null)}>Cancel</Button>
            <Button type="submit">Credit Funds</Button>
          </div>
        </form>
      </Modal>

      {/* Ticket Thread Drawer */}
      <Drawer
        open={!!selectedTicket}
        onClose={() => setSelectedTicket(null)}
        title={selectedTicket ? `#${selectedTicket.number} — ${selectedTicket.subject}` : 'Ticket'}
        subtitle={selectedTicket?.user.email}
      >
        {selectedTicket && (
          <div className="flex flex-col h-full justify-between gap-4">
            <div className="space-y-3">
              <div className="flex gap-2">
                {['OPEN', 'AWAITING_CLIENT', 'RESOLVED', 'CLOSED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => void updateTicketStatus(selectedTicket.id, st)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-medium ${
                      selectedTicket.status === st
                        ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                        : 'bg-black/[0.05] dark:bg-white/[0.08]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div className="space-y-2.5">
                {selectedTicket.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-2xl text-xs ${
                      m.isStaff
                        ? 'bg-[#0071E3]/10 border border-[#0071E3]/20'
                        : 'bg-black/[0.04] dark:bg-white/[0.06]'
                    }`}
                  >
                    <div className="font-semibold mb-1">
                      {m.author.firstName} {m.author.lastName} {m.isStaff ? '(Staff)' : ''}
                    </div>
                    <p className="text-zinc-700 dark:text-zinc-300">{m.body}</p>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={sendTicketReply} className="space-y-2 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
              <textarea
                rows={3}
                required
                value={ticketReply}
                onChange={(e) => setTicketReply(e.target.value)}
                placeholder="Write a staff reply…"
                className="w-full p-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-xs outline-none"
              />
              <Button type="submit" className="w-full">Send Staff Reply</Button>
            </form>
          </div>
        )}
      </Drawer>

      {/* Command Palette (Ctrl+K) */}
      <Modal open={paletteOpen} onClose={() => setPaletteOpen(false)} title="Command Palette">
        <div className="space-y-3">
          <input
            type="text"
            autoFocus
            value={paletteQuery}
            onChange={(e) => setPaletteQuery(e.target.value)}
            placeholder="Jump to section…"
            className="w-full h-10 px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm outline-none"
          />
          <div className="space-y-1 max-h-64 overflow-y-auto">
            {NAV_GROUPS.flatMap((g) => g.items)
              .filter((i) => !paletteQuery || i.label.toLowerCase().includes(paletteQuery.toLowerCase()))
              .map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setPaletteOpen(false);
                      setPaletteQuery('');
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                  >
                    <Icon className="w-4 h-4 text-zinc-500" />
                    <span>{item.label}</span>
                    {badgeCount(item.id) > 0 && (
                      <Badge tone="blue">{badgeCount(item.id)}</Badge>
                    )}
                  </button>
                );
              })}
          </div>
        </div>
      </Modal>
    </div>
  );
}
