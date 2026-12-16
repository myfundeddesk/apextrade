import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { INSTRUMENTS } from '../src/lib/market/instruments';

const DEFAULT_SETTINGS: Record<string, unknown> = {
  'risk.stopOutLevel': 20,
  'risk.marginCallLevel': 60,
  'partner.commissionPerLotCents': 300,
  'demo.maxBalanceCents': 100_000_000,
  'kyc.requiredForWithdrawal': true,
  'kyc.requiredForTransferToUser': true,
};

const db = new PrismaClient();

const PAYMENT_METHODS = [
  {
    id: 'STRIPE_CARD',
    name: 'Bank Card (Visa / Mastercard)',
    kind: 'CARD',
    depositEnabled: true,
    withdrawEnabled: true,
    minCents: 1000,
    maxCents: 1000000,
    feePercent: 0,
    processingTime: 'Instant',
    instructions: 'Processed securely via Stripe Checkout. Requires STRIPE_SECRET_KEY in .env.',
    receiveDetails: JSON.stringify({ provider: 'Stripe' }),
    sortOrder: 1,
  },
  {
    id: 'CRYPTO_USDT_TRC20',
    name: 'Tether USDT (TRC20)',
    kind: 'CRYPTO',
    depositEnabled: true,
    withdrawEnabled: true,
    minCents: 1000,
    maxCents: 10000000,
    feePercent: 0,
    processingTime: '1–5 mins',
    instructions: 'Send only USDT on the TRON (TRC20) network to the address below, then submit your TXID.',
    receiveDetails: JSON.stringify({
      network: 'TRON (TRC20)',
      address: 'TX9kGolt7Wv3LmPq92KsR41nB88dQvK29P',
    }),
    sortOrder: 2,
  },
  {
    id: 'CRYPTO_USDT_ERC20',
    name: 'Tether USDT (ERC20)',
    kind: 'CRYPTO',
    depositEnabled: true,
    withdrawEnabled: true,
    minCents: 2000,
    maxCents: 10000000,
    feePercent: 0,
    processingTime: '2–10 mins',
    instructions: 'Send only USDT on the Ethereum (ERC20) network, then submit your TXID.',
    receiveDetails: JSON.stringify({
      network: 'Ethereum (ERC20)',
      address: '0x71C9Goltree89A2F4c8E12b904D1A5B8832E91',
    }),
    sortOrder: 3,
  },
  {
    id: 'CRYPTO_BTC',
    name: 'Bitcoin (BTC)',
    kind: 'CRYPTO',
    depositEnabled: true,
    withdrawEnabled: true,
    minCents: 5000,
    maxCents: 10000000,
    feePercent: 0,
    processingTime: '10–30 mins',
    instructions: 'Send BTC (Native SegWit) to the address below and submit the transaction hash.',
    receiveDetails: JSON.stringify({
      network: 'Bitcoin (SegWit)',
      address: 'bc1qgoltree9x8s7d6f5g4h3j2k1l0m9n8p7q6r5',
    }),
    sortOrder: 4,
  },
  {
    id: 'UPI',
    name: 'UPI Instant Transfer',
    kind: 'UPI',
    depositEnabled: true,
    withdrawEnabled: true,
    minCents: 1000,
    maxCents: 200000,
    feePercent: 0,
    processingTime: 'Instant – 15 mins',
    instructions: 'Pay to the verified UPI ID below and submit your 12-digit UTR reference.',
    receiveDetails: JSON.stringify({
      upiId: 'goltree@icici',
      payeeName: 'Goltree Markets Ltd',
    }),
    sortOrder: 5,
  },
  {
    id: 'BANK_TRANSFER',
    name: 'Wire / Bank Transfer',
    kind: 'BANK',
    depositEnabled: true,
    withdrawEnabled: true,
    minCents: 10000,
    maxCents: 50000000,
    feePercent: 0,
    processingTime: '1–3 business days',
    instructions: 'Include your account email in the wire reference and submit the transfer reference.',
    receiveDetails: JSON.stringify({
      bankName: 'ClearBank Institutional Custody',
      accountName: 'Goltree Markets Client Segregated',
      iban: 'GB29CLRB04084012345678',
      swift: 'CLRBGB22',
    }),
    sortOrder: 6,
  },
];

async function main() {
  // 1. Settings
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.setting.upsert({
      where: { key },
      create: { key, value: JSON.stringify(value) },
      update: {},
    });
  }

  // 2. Instruments
  for (let i = 0; i < INSTRUMENTS.length; i++) {
    const inst = INSTRUMENTS[i];
    await db.instrument.upsert({
      where: { symbol: inst.symbol },
      create: { ...inst, sortOrder: i, enabled: true },
      update: { ...inst, sortOrder: i },
    });
  }

  // 3. Payment methods
  for (const pm of PAYMENT_METHODS) {
    await db.paymentMethod.upsert({
      where: { id: pm.id },
      create: pm,
      update: {},
    });
  }

  // 4. Default Admin + Sample Trader
  const adminHash = await bcrypt.hash('Admin@1234', 12);
  const admin = await db.user.upsert({
    where: { email: 'admin@apextrade.local' },
    create: {
      email: 'admin@apextrade.local',
      passwordHash: adminHash,
      firstName: 'Platform',
      lastName: 'Admin',
      role: 'ADMIN',
      kycStatus: 'APPROVED',
      emailVerifiedAt: new Date(),
      referralCode: 'ADMIN001',
      country: 'United Kingdom',
    },
    update: {},
  });
  await db.wallet.upsert({
    where: { userId: admin.id },
    create: { userId: admin.id, balanceCents: 0 },
    update: {},
  });

  const goltreeAdmin = await db.user.upsert({
    where: { email: 'admin@goltree.com' },
    create: {
      email: 'admin@goltree.com',
      passwordHash: adminHash,
      firstName: 'Goltree',
      lastName: 'Admin',
      role: 'ADMIN',
      kycStatus: 'APPROVED',
      emailVerifiedAt: new Date(),
      referralCode: 'GOLTADMIN',
      country: 'United Kingdom',
    },
    update: {},
  });
  await db.wallet.upsert({
    where: { userId: goltreeAdmin.id },
    create: { userId: goltreeAdmin.id, balanceCents: 0 },
    update: {},
  });

  const traderHash = await bcrypt.hash('Trader@1234', 12);
  const trader = await db.user.upsert({
    where: { email: 'trader@apextrade.local' },
    create: {
      email: 'trader@apextrade.local',
      passwordHash: traderHash,
      firstName: 'Alex',
      lastName: 'Mercer',
      role: 'USER',
      kycStatus: 'APPROVED',
      emailVerifiedAt: new Date(),
      referralCode: 'ALEX2026',
      country: 'United States',
    },
    update: {},
  });
  await db.wallet.upsert({
    where: { userId: trader.id },
    create: { userId: trader.id, balanceCents: 500000 }, // $5,000.00
    update: {},
  });

  const existingAccounts = await db.tradingAccount.count({ where: { userId: trader.id } });
  if (existingAccounts === 0) {
    await db.tradingAccount.createMany({
      data: [
        {
          userId: trader.id,
          number: 20481024,
          type: 'PRO',
          mode: 'REAL',
          leverage: 500,
          balanceCents: 1000000, // $10,000.00
          nickname: 'Primary Pro',
        },
        {
          userId: trader.id,
          number: 91044812,
          type: 'RAW_SPREAD',
          mode: 'DEMO',
          leverage: 1000,
          balanceCents: 1000000, // $10,000.00
          nickname: 'Demo Sandbox',
        },
      ],
    });
  }

  console.log('[seed] Completed: settings, instruments, payment methods, admin@goltree.com / Admin@1234, admin@apextrade.local / Admin@1234, trader@apextrade.local / Trader@1234');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
