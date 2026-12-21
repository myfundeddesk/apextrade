export type AdminSection =
  | 'overview'
  | 'daily-report'
  | 'range-report'
  | 'live-activity'
  | 'analytics'
  | 'users'
  | 'kyc'
  | 'referrals'
  | 'staff'
  | 'accounts'
  | 'positions'
  | 'instruments'
  | 'rules'
  | 'transactions'
  | 'payouts'
  | 'payment-settings'
  | 'treasury'
  | 'promos'
  | 'tickets'
  | 'comms'
  | 'newsletter'
  | 'email-templates'
  | 'cms'
  | 'a11y'
  | 'mobile'
  | 'exports'
  | 'audit'
  | 'system'
  | 'health';

export interface AdminStaffMe {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  status?: string;
}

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
  nickname?: string | null;
  createdAt?: string;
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

export interface AdminAnalyticsSummary {
  totalDepositsCents: number;
  totalWithdrawalsCents: number;
  netFlowCents: number;
  pendingDepositsCents: number;
  pendingWithdrawalsCents: number;
  totalVolumeLots: number;
  totalClientRealizedCents: number;
  totalClientFloatingCents: number;
  brokerNetPnlCents: number;
  totalCommissionsCents: number;
  openPositionsCount: number;
  closedPositionsCount: number;
}

export interface AdminCashflowDay {
  date: string;
  depositsCents: number;
  withdrawalsCents: number;
  netCents: number;
  volumeLots: number;
  trades: number;
}

export interface AdminSymbolBookRow {
  symbol: string;
  name: string;
  category: string;
  openBuyLots: number;
  openSellLots: number;
  netExposureLots: number;
  openPositions: number;
  closedTrades: number;
  totalVolumeLots: number;
  clientRealizedPnlCents: number;
  clientFloatingPnlCents: number;
  brokerBookPnlCents: number;
  commissionCents: number;
}

export interface AdminAssetClassBreakdown {
  category: string;
  volumeLots: number;
  openLots: number;
  trades: number;
  clientPnlCents: number;
  commissionCents: number;
}

export interface AdminPnlBucket {
  label: string;
  count: number;
  tone: 'down' | 'neutral' | 'up' | string;
}

export interface AdminCohorts {
  totalUsers: number;
  newLast7d: number;
  emailVerified: number;
  kycApproved: number;
  kycPending: number;
  withRealAccounts: number;
  withOpenPositions: number;
  suspended: number;
}

export interface AdminTraderLeaderboardRow {
  userId: string;
  email: string;
  name: string;
  kycStatus: string;
  totalBalanceCents: number;
  realizedPnlCents: number;
  floatingPnlCents: number;
  volumeLots: number;
  trades: number;
  wins: number;
  openCount: number;
}

export interface AdminSystemTableCounts {
  users: number;
  accounts: number;
  openPositions: number;
  closedPositions: number;
  pendingOrders: number;
  transactions: number;
  instruments: number;
  sessions: number;
  activeSessions: number;
  kycDocuments: number;
  supportTickets: number;
  openTickets: number;
  notifications: number;
  auditLogs: number;
  activeApiKeys: number;
  referralCommissions: number;
}

export interface AdminSystemHealth {
  nodeVersion: string;
  uptimeSeconds: number;
  memoryRssMb: number;
  heapUsedMb: number;
  resendConfigured: boolean;
  emailFrom: string;
  cfAccessConfigured: boolean;
  serviceRole: string;
  tableCounts: AdminSystemTableCounts;
}

export interface AdminAnalyticsPayload {
  summary: AdminAnalyticsSummary;
  cashflow14d: AdminCashflowDay[];
  symbolBook: AdminSymbolBookRow[];
  assetClassBreakdown: AdminAssetClassBreakdown[];
  pnlDistribution: AdminPnlBucket[];
  cohorts: AdminCohorts;
  topProfitableTraders: AdminTraderLeaderboardRow[];
  topVolumeTraders: AdminTraderLeaderboardRow[];
  systemHealth: AdminSystemHealth;
  recentActiveUsers: {
    id: string;
    email: string;
    name: string;
    status: string;
  }[];
}

export interface SitePopupConfig {
  id: string;
  enabled: boolean;
  badge: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  tone: 'gold' | 'emerald' | 'crimson' | 'slate';
  places: {
    public: boolean;
    dashboard: boolean;
    terminal: boolean;
  };
}

export interface PromoOffer {
  id: string;
  code: string;
  title: string;
  description: string;
  bonusPct: number;
  maxBonusUsd: number;
  minDepositUsd: number;
  active: boolean;
  expiresAt?: string;
}
