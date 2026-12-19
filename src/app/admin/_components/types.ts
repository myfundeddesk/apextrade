export type AdminSection =
  | 'overview'
  | 'users'
  | 'trading'
  | 'terminal_controls'
  | 'treasury'
  | 'kyc'
  | 'instruments'
  | 'partners'
  | 'support'
  | 'website'
  | 'accessibility'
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

export interface AdminClosedPosition {
  id: string;
  ticket: number;
  accountId: string;
  accountNumber: number;
  accountMode: string;
  accountType?: string;
  userId?: string;
  userEmail: string;
  userName: string;
  symbol: string;
  side: string;
  volume: number;
  openPrice: number;
  closePrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  profitCents: number;
  commissionCents?: number;
  swapCents?: number;
  closeReason: string | null;
  digits?: number;
  openedAt: string;
  closedAt: string | null;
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
  instructions?: string;
  receiveDetails?: string | Record<string, unknown>;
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

export interface AdminCommission {
  id: string;
  partnerId: string;
  partner: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    referralCode?: string;
  };
  referredUserId?: string;
  referredUser: {
    id?: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  positionTicket: number;
  volume: number;
  amountCents: number;
  paidOut: boolean;
  createdAt: string;
}

export interface AdminApiKey {
  id: string;
  userId: string;
  user?: { id?: string; email: string; firstName: string; lastName: string };
  userEmail?: string;
  userName?: string;
  name: string;
  prefix: string;
  permissions: string;
  ipWhitelist: string | null;
  lastUsedAt: string | null;
  createdAt: string;
  revokedAt: string | null;
}

export interface AdminSession {
  id: string;
  userId: string;
  user?: { id?: string; email: string; firstName: string; lastName: string };
  userEmail?: string;
  userAgent: string | null;
  ip: string | null;
  createdAt: string;
  lastSeenAt: string;
  revokedAt?: string | null;
}

export interface AdminRiskAccount {
  id?: string;
  accountId?: string;
  number?: number;
  accountNumber?: number;
  type?: string;
  mode?: string;
  accountMode?: string;
  leverage?: number;
  userId?: string;
  userEmail?: string;
  userName?: string;
  user?: { id: string; email: string; firstName: string; lastName: string };
  balanceCents: number;
  equityCents: number;
  floatingCents?: number;
  floatingPnlCents?: number;
  profitCents?: number;
  usedMarginCents?: number;
  marginCents?: number;
  freeMarginCents?: number;
  marginLevel: number | null;
  openPositionsCount?: number;
  positionsCount?: number;
}

export interface AdminAnalyticsDaily {
  date: string;
  depositsCents: number;
  withdrawalsCents: number;
  signups: number;
  realizedPnlCents: number;
}

export interface AdminAnalytics {
  daily: AdminAnalyticsDaily[];
  topSymbols: {
    symbol: string;
    trades?: number;
    tradesCount?: number;
    volume: number;
    realizedPnlCents?: number;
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

export interface AdminAccountRow {
  id: string;
  number: number;
  type: string;
  mode: string;
  leverage: number;
  balanceCents: number;
  status: string;
  user: { id: string; email: string; firstName: string; lastName: string };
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
  accounts: AdminAccountRow[];
  openPositions: AdminPosition[];
  closedPositions?: AdminClosedPosition[];
  pendingOrders?: AdminPendingOrder[];
  instruments: AdminInstrument[];
  paymentMethods: AdminPaymentMethod[];
  tickets: AdminTicket[];
  commissions?: AdminCommission[];
  apiKeys?: AdminApiKey[];
  activeSessions?: AdminSession[];
  riskAccounts?: AdminRiskAccount[];
  analytics?: AdminAnalytics;
  auditLogs: AdminAuditLog[];
  settings: Record<string, unknown>;
  security?: AdminSecurityStatus;
}
