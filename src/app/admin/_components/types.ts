export type AdminSection =
  | 'overview'
  | 'users'
  | 'trading'
  | 'treasury'
  | 'kyc'
  | 'instruments'
  | 'support'
  | 'system';

export interface AdminUserAccount {
  id: string;
  number: number;
  type: string;
  mode: string;
  leverage: number;
  balanceCents: number;
  status: string;
  nickname?: string | null;
}

export interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  country: string | null;
  role: string;
  status: string;
  kycStatus: string;
  kycNote?: string | null;
  emailVerified: boolean;
  activeSessionsCount: number;
  totpEnabled: boolean;
  referralCode: string;
  walletBalanceCents: number;
  accounts: AdminUserAccount[];
  accountsCount: number;
  createdAt: string;
}

export interface AdminSecurityStatus {
  cfAccessConfigured: boolean;
  cfAccessTeamDomain: string | null;
  cfAccessAudConfigured: boolean;
  cfAccessDetectedEmail: string | null;
  adminAllowEmails: string[];
  emailDeliveryConfigured: boolean;
}

export interface AdminKycDoc {
  id: string;
  type: string;
  originalName: string;
  sizeBytes: number;
  status: string;
  reviewNote: string | null;
  createdAt: string;
  user: { id: string; email: string; firstName: string; lastName: string };
}

export interface AdminTx {
  id: string;
  reference: string;
  type: string;
  status: string;
  method: string;
  amountCents: number;
  feeCents: number;
  externalRef: string | null;
  adminNote: string | null;
  details: Record<string, unknown> | string;
  createdAt: string;
  user: { id?: string; email: string; firstName: string; lastName: string };
}

export interface AdminPosition {
  id: string;
  ticket: number;
  accountId: string;
  accountNumber: number;
  accountMode: string;
  userId?: string;
  userEmail: string;
  userName: string;
  symbol: string;
  side: string;
  volume: number;
  openPrice: number;
  currentPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  profitCents: number;
  marginCents: number;
  digits: number;
  openedAt: string;
}

export interface AdminPendingOrder {
  id: string;
  ticket: number;
  accountId: string;
  accountNumber: number;
  accountMode: string;
  userId: string;
  userEmail: string;
  userName: string;
  symbol: string;
  side: string;
  orderType: string;
  price: number;
  volume: number;
  stopLoss: number | null;
  takeProfit: number | null;
  status: string;
  createdAt: string;
}

export interface AdminInstrument {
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

export interface AdminPaymentMethod {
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

export interface AdminTicket {
  id: string;
  number: number;
  subject: string;
  category: string;
  priority: string;
  status: string;
  createdAt: string;
  user: { id?: string; email: string; firstName: string; lastName: string };
  messages: {
    id: string;
    isStaff: boolean;
    body: string;
    createdAt: string;
    author: { firstName: string; lastName: string; role: string };
  }[];
}

export interface AdminAuditLog {
  id: string;
  action: string;
  details: string;
  ip: string | null;
  createdAt: string;
  user: { email: string; firstName: string; lastName: string } | null;
}

export interface AdminOverviewData {
  admin?: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
  };
  stats: {
    totalUsers: number;
    verifiedUsers: number;
    pendingKycCount: number;
    pendingDepositsCount: number;
    pendingWithdrawalsCount: number;
    openPositionsCount: number;
    pendingOrdersCount?: number;
    totalFloatingPnlCents?: number;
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
  pendingOrders?: AdminPendingOrder[];
  instruments: AdminInstrument[];
  paymentMethods: AdminPaymentMethod[];
  tickets: AdminTicket[];
  auditLogs: AdminAuditLog[];
  settings: Record<string, unknown>;
  security?: AdminSecurityStatus;
}
