// Shared domain types and constants. Mirrors the string "enums" in prisma/schema.prisma.

export type Role = 'USER' | 'ADMIN';
export type KycStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type AccountMode = 'REAL' | 'DEMO';
export type AccountType = 'STANDARD' | 'STANDARD_CENT' | 'PRO' | 'RAW_SPREAD' | 'ZERO';
export type Side = 'BUY' | 'SELL';
export type OrderType = 'LIMIT' | 'STOP';
export type InstrumentCategory = 'FOREX' | 'METALS' | 'CRYPTO' | 'INDICES' | 'STOCKS' | 'ENERGIES';
export type TxType = 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'ADJUSTMENT' | 'PARTNER_PAYOUT';
export type TxStatus = 'PENDING' | 'COMPLETED' | 'REJECTED' | 'CANCELLED';
export type TxEndpoint = 'WALLET' | 'ACCOUNT' | 'EXTERNAL';
export type CloseReason = 'MANUAL' | 'STOP_LOSS' | 'TAKE_PROFIT' | 'STOP_OUT';
export type TicketCategory =
  | 'ACCOUNT'
  | 'DEPOSIT'
  | 'WITHDRAWAL'
  | 'TRADING'
  | 'VERIFICATION'
  | 'VPS'
  | 'PARTNERSHIP'
  | 'OTHER';

export interface AccountTypeSpec {
  id: AccountType;
  name: string;
  group: 'Standard' | 'Professional';
  description: string;
  minDepositCents: number;
  spreadMultiplier: number;
  commissionPerLotCents: number;
  maxLeverage: number;
  displayUnit: 'USD' | 'USC';
}

export const ACCOUNT_TYPES: Record<AccountType, AccountTypeSpec> = {
  STANDARD: {
    id: 'STANDARD',
    name: 'Standard',
    group: 'Standard',
    description: 'No commission. Suitable for most traders.',
    minDepositCents: 1000,
    spreadMultiplier: 1,
    commissionPerLotCents: 0,
    maxLeverage: 2000,
    displayUnit: 'USD',
  },
  STANDARD_CENT: {
    id: 'STANDARD_CENT',
    name: 'Standard Cent',
    group: 'Standard',
    description: 'Balances shown in US cents. Smaller position sizes for practice with real money.',
    minDepositCents: 1000,
    spreadMultiplier: 1.2,
    commissionPerLotCents: 0,
    maxLeverage: 2000,
    displayUnit: 'USC',
  },
  PRO: {
    id: 'PRO',
    name: 'Pro',
    group: 'Professional',
    description: 'Tighter spreads, no commission.',
    minDepositCents: 20000,
    spreadMultiplier: 0.6,
    commissionPerLotCents: 0,
    maxLeverage: 2000,
    displayUnit: 'USD',
  },
  RAW_SPREAD: {
    id: 'RAW_SPREAD',
    name: 'Raw Spread',
    group: 'Professional',
    description: 'Near-raw spreads with a fixed commission per lot.',
    minDepositCents: 20000,
    spreadMultiplier: 0.15,
    commissionPerLotCents: 350,
    maxLeverage: 2000,
    displayUnit: 'USD',
  },
  ZERO: {
    id: 'ZERO',
    name: 'Zero',
    group: 'Professional',
    description: 'Zero spread on most instruments. Commission per lot.',
    minDepositCents: 20000,
    spreadMultiplier: 0,
    commissionPerLotCents: 400,
    maxLeverage: 2000,
    displayUnit: 'USD',
  },
};

export const LEVERAGE_OPTIONS = [2, 10, 20, 50, 100, 200, 400, 500, 1000, 2000] as const;

export const CATEGORY_MAX_LEVERAGE: Record<InstrumentCategory, number> = {
  FOREX: 2000,
  METALS: 2000,
  ENERGIES: 200,
  INDICES: 200,
  CRYPTO: 200,
  STOCKS: 20,
};

export const CATEGORY_LABEL: Record<InstrumentCategory, string> = {
  FOREX: 'Forex',
  METALS: 'Metals',
  CRYPTO: 'Crypto',
  INDICES: 'Indices',
  STOCKS: 'Stocks',
  ENERGIES: 'Energies',
};

export const TX_METHOD_LABEL: Record<string, string> = {
  STRIPE_CARD: 'Bank card',
  CRYPTO_USDT_TRC20: 'USDT (TRC20)',
  CRYPTO_USDT_ERC20: 'USDT (ERC20)',
  CRYPTO_BTC: 'Bitcoin',
  BANK_TRANSFER: 'Bank transfer',
  UPI: 'UPI',
  INTERNAL: 'Internal transfer',
  ADMIN: 'Adjustment',
};

export interface PublicUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  kycStatus: KycStatus;
  emailVerified: boolean;
  totpEnabled: boolean;
  referralCode: string;
  country: string | null;
}
