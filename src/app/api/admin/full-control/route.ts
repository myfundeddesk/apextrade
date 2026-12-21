import { cookies } from 'next/headers';
import { z } from 'zod';
import type { Instrument } from '@prisma/client';
import { db, type Tx } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { getCookieDomain, getRequestMeta, requireAdmin } from '@/lib/auth/session';
import {
  ADMIN_SESSION_COOKIE,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifyAdminSessionToken,
  verifySessionToken,
} from '@/lib/auth/jwt';
import { generateReferralCode, hashPassword } from '@/lib/auth/password';
import {
  audit,
  creditAccount,
  creditWallet,
  debitWallet,
  genReference,
  InsufficientFundsError,
  notify,
} from '@/lib/ledger';
import { convertToUsd, ensureFeedStarted, getQuote } from '@/lib/market/feed';
import {
  closePosition,
  effectiveContractSize,
  requiredMarginCents,
} from '@/lib/trading/engine';
import { LEVERAGE_OPTIONS, type AccountType, type Side } from '@/lib/types';

export const dynamic = 'force-dynamic';

const ADMIN_ORIG_COOKIE = 'gt_admin_orig';

const AccountTypeEnum = z.enum(['STANDARD', 'STANDARD_CENT', 'PRO', 'RAW_SPREAD', 'ZERO']);
const AccountModeEnum = z.enum(['REAL', 'DEMO']);
const SideEnum = z.enum(['BUY', 'SELL']);
const CloseReasonEnum = z.enum(['MANUAL', 'STOP_LOSS', 'TAKE_PROFIT', 'STOP_OUT']);

const Schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('CREATE_USER'),
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(6).max(128),
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    phone: z.string().trim().max(40).optional().nullable(),
    country: z.string().trim().max(80).optional().nullable(),
    role: z.enum(['USER', 'ADMIN']).optional(),
    kycStatus: z.enum(['NONE', 'PENDING', 'APPROVED', 'REJECTED']).optional(),
    initialWalletUsd: z.number().min(0).max(100_000_000).optional(),
    createAccount: z
      .object({
        mode: AccountModeEnum,
        type: AccountTypeEnum,
        leverage: z.number().int(),
        balanceUsd: z.number().min(0).max(100_000_000).optional().default(0),
        nickname: z.string().trim().max(40).optional().nullable(),
      })
      .optional(),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('DELETE_USER'),
    userId: z.string().min(1),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('IMPERSONATE_USER'),
    userId: z.string().min(1),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('STOP_IMPERSONATE'),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('ADD_TRADE'),
    accountId: z.string().min(1),
    symbol: z.string().trim().min(1).max(32),
    side: SideEnum,
    volume: z.number().positive().max(10_000),
    openPrice: z.number().positive(),
    closePrice: z.number().positive().optional().nullable(),
    stopLoss: z.number().positive().optional().nullable(),
    takeProfit: z.number().positive().optional().nullable(),
    pnlUsd: z.number().min(-100_000_000).max(100_000_000).optional().nullable(),
    status: z.enum(['OPEN', 'CLOSED']).optional(),
    closeReason: CloseReasonEnum.optional().nullable(),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('EDIT_TRADE'),
    positionId: z.string().min(1),
    symbol: z.string().trim().min(1).max(32).optional(),
    side: SideEnum.optional(),
    volume: z.number().positive().max(10_000).optional(),
    openPrice: z.number().positive().optional(),
    closePrice: z.number().positive().optional().nullable(),
    stopLoss: z.number().positive().optional().nullable(),
    takeProfit: z.number().positive().optional().nullable(),
    status: z.enum(['OPEN', 'CLOSED']).optional(),
    profitUsd: z.number().min(-100_000_000).max(100_000_000).optional().nullable(),
    pnlUsd: z.number().min(-100_000_000).max(100_000_000).optional().nullable(),
    closeReason: CloseReasonEnum.optional().nullable(),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('CLOSE_TRADE_CUSTOM'),
    positionId: z.string().min(1),
    exitPrice: z.number().positive().optional().nullable(),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('REOPEN_TRADE'),
    positionId: z.string().min(1),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('DELETE_TRADE'),
    positionId: z.string().min(1),
    keepBalance: z.boolean().optional().default(false),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('DELETE_ACCOUNT'),
    accountId: z.string().min(1),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('UPDATE_PAYMENT_DETAILS'),
    id: z.string().min(1),
    name: z.string().trim().min(1).max(100).optional(),
    depositEnabled: z.boolean().optional(),
    withdrawEnabled: z.boolean().optional(),
    minCents: z.number().int().min(0).optional(),
    maxCents: z.number().int().min(100).optional(),
    feePercent: z.number().min(0).max(50).optional(),
    processingTime: z.string().trim().max(80).optional(),
    instructions: z.string().max(4000).optional(),
    receiveDetails: z.union([z.record(z.string(), z.unknown()), z.string()]).optional(),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('CREATE_MANUAL_TRANSACTION'),
    userId: z.string().min(1),
    type: z.enum(['DEPOSIT', 'WITHDRAWAL', 'ADJUSTMENT', 'PARTNER_PAYOUT']),
    amountUsd: z
      .number()
      .refine((v) => v !== 0 && Math.abs(v) <= 100_000_000, {
        message: 'Amount must be non-zero and within $100,000,000.',
      }),
    method: z.string().trim().min(1).max(60),
    status: z.enum(['COMPLETED', 'PENDING']),
    targetAccountId: z.string().trim().optional().nullable(),
    note: z.string().trim().max(500).optional().default(''),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('PAY_COMMISSION'),
    commissionId: z.string().min(1),
    paidOut: z.boolean(),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('REVOKE_API_KEY'),
    apiKeyId: z.string().min(1),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('REVOKE_SESSION'),
    sessionId: z.string().min(1),
    reason: z.string().trim().max(500).optional().default(''),
  }),
  z.object({
    action: z.literal('GLOBAL_CLOSE_ALL_POSITIONS'),
    reason: z.string().trim().max(500).optional().default(''),
  }),
]);

async function nextPositionTicket(tx: Tx): Promise<number> {
  for (let i = 0; i < 15; i++) {
    const ticket = 10_000_000 + Math.floor(Math.random() * 89_999_999);
    const exists = await tx.position.findUnique({ where: { ticket } });
    if (!exists) return ticket;
  }
  throw new ApiError(500, 'Could not allocate position ticket.');
}

async function nextAccountNumber(tx: Tx): Promise<number> {
  for (let i = 0; i < 15; i++) {
    const num = 20_000_000 + Math.floor(Math.random() * 79_999_999);
    const exists = await tx.tradingAccount.findUnique({ where: { number: num } });
    if (!exists) return num;
  }
  throw new ApiError(500, 'Could not allocate trading account number.');
}

async function nextReferralCode(tx: Tx): Promise<string> {
  for (let i = 0; i < 15; i++) {
    const code = generateReferralCode();
    const exists = await tx.user.findUnique({ where: { referralCode: code } });
    if (!exists) return code;
  }
  throw new ApiError(500, 'Could not allocate referral code.');
}

function computeRealizedProfitCents(
  inst: Instrument | null,
  accountType: string,
  side: Side,
  volume: number,
  openPrice: number,
  closePrice: number
): number {
  const sideSign = side === 'BUY' ? 1 : -1;
  const contractSize = inst ? effectiveContractSize(inst, accountType) : 100_000;
  const plQuote = (closePrice - openPrice) * sideSign * volume * contractSize;
  const quoteCurrency = inst?.quoteCurrency ?? 'USD';
  let plUsd = plQuote;
  if (quoteCurrency !== 'USD') {
    try {
      plUsd = convertToUsd(plQuote, quoteCurrency);
    } catch {
      if (inst?.baseCurrency === 'USD' && closePrice > 0) {
        plUsd = plQuote / closePrice;
      } else {
        plUsd = plQuote;
      }
    }
  }
  return Math.round(plUsd * 100);
}

function safeMarginCents(
  account: { leverage: number; type: string },
  inst: Instrument | null,
  volume: number,
  openPrice: number
): number {
  if (!inst) return 0;
  try {
    return requiredMarginCents(account, inst, volume, openPrice);
  } catch {
    return 0;
  }
}

export const POST = handle(async (req: Request) => {
  const data = await parseJson(req, Schema);
  const meta = await getRequestMeta();
  const domain = await getCookieDomain();
  const isHttps =
    (process.env.NEXT_PUBLIC_APP_URL || '').startsWith('https://') ||
    meta.host.endsWith('goltree.com');

  const clearCookie = (jar: Awaited<ReturnType<typeof cookies>>, name: string) => {
    jar.delete(name);
    if (domain) {
      jar.set(name, '', {
        httpOnly: true,
        sameSite: 'lax',
        secure: isHttps,
        path: '/',
        domain,
        maxAge: 0,
      });
    }
  };

  // Special case: STOP_IMPERSONATE validates the signed gt_admin_orig cookie instead of current session.
  if (data.action === 'STOP_IMPERSONATE') {
    const jar = await cookies();
    const origToken = jar.get(ADMIN_ORIG_COOKIE)?.value;
    if (!origToken) {
      throw new ApiError(401, 'No active admin impersonation session found.');
    }

    const claims = await verifySessionToken(origToken);
    if (!claims || claims.role !== 'ADMIN') {
      clearCookie(jar, ADMIN_ORIG_COOKIE);
      throw new ApiError(403, 'Invalid or expired admin restoration token.');
    }

    const adminSession = await db.session.findUnique({
      where: { id: claims.sid },
      include: { user: true },
    });
    if (
      !adminSession ||
      adminSession.revokedAt ||
      adminSession.userId !== claims.uid ||
      adminSession.user.status !== 'ACTIVE' ||
      adminSession.user.role !== 'ADMIN'
    ) {
      clearCookie(jar, ADMIN_ORIG_COOKIE);
      throw new ApiError(403, 'Original admin session is no longer valid.');
    }

    let impersonatedUserId: string | null = null;
    const currentToken = jar.get(SESSION_COOKIE)?.value;
    if (currentToken) {
      const currentClaims = await verifySessionToken(currentToken);
      if (currentClaims && currentClaims.sid !== claims.sid) {
        impersonatedUserId = currentClaims.uid;
        await db.session
          .update({ where: { id: currentClaims.sid }, data: { revokedAt: new Date() } })
          .catch(() => undefined);
      }
    }

    // Clear the impersonated user session cookie and impersonation marker without
    // touching or revoking the admin's isolated gt_admin_session cookie.
    clearCookie(jar, SESSION_COOKIE);
    clearCookie(jar, ADMIN_ORIG_COOKIE);

    await audit(
      adminSession.user.id,
      'ADMIN_IMPERSONATE_END',
      {
        impersonatedUserId,
        reason: data.reason || 'Returned to admin session',
      },
      meta.ip
    );

    const adminRedirect = domain ? 'https://admin.goltree.com' : '/admin';
    return ok({
      ok: true,
      redirectTo: adminRedirect,
      redirectUrl: adminRedirect,
    });
  }

  // All other actions strictly require an authenticated Admin.
  const admin = await requireAdmin();

  if (data.action === 'CREATE_USER') {
    const existing = await db.user.findUnique({ where: { email: data.email } });
    if (existing) throw new ApiError(409, 'A user with this email already exists.');

    if (
      data.createAccount &&
      !LEVERAGE_OPTIONS.includes(data.createAccount.leverage as (typeof LEVERAGE_OPTIONS)[number])
    ) {
      throw new ApiError(400, 'Invalid leverage selection.');
    }

    const passwordHash = await hashPassword(data.password);
    const walletCents = Math.round((data.initialWalletUsd ?? 0) * 100);

    const created = await db.$transaction(async (tx) => {
      const referralCode = await nextReferralCode(tx);
      const user = await tx.user.create({
        data: {
          email: data.email,
          passwordHash,
          firstName: data.firstName,
          lastName: data.lastName,
          phone: data.phone || null,
          country: data.country || null,
          role: data.role ?? 'USER',
          status: 'ACTIVE',
          kycStatus: data.kycStatus ?? 'NONE',
          emailVerifiedAt: new Date(),
          referralCode,
        },
      });

      const wallet = await tx.wallet.create({
        data: {
          userId: user.id,
          currency: 'USD',
          balanceCents: walletCents,
        },
      });

      let account = null;
      if (data.createAccount) {
        const number = await nextAccountNumber(tx);
        account = await tx.tradingAccount.create({
          data: {
            userId: user.id,
            number,
            mode: data.createAccount.mode,
            type: data.createAccount.type,
            leverage: data.createAccount.leverage,
            balanceCents: Math.round((data.createAccount.balanceUsd ?? 0) * 100),
            nickname: data.createAccount.nickname || null,
            status: 'ACTIVE',
          },
        });
      }

      await audit(
        admin.id,
        'ADMIN_CREATE_USER',
        {
          targetUserId: user.id,
          email: user.email,
          role: user.role,
          kycStatus: user.kycStatus,
          initialWalletUsd: walletCents / 100,
          createdAccountNumber: account?.number ?? null,
          reason: data.reason || null,
        },
        meta.ip,
        tx
      );

      return { user, wallet, account };
    });

    return ok(
      {
        ok: true,
        user: {
          id: created.user.id,
          email: created.user.email,
          firstName: created.user.firstName,
          lastName: created.user.lastName,
          phone: created.user.phone,
          country: created.user.country,
          role: created.user.role,
          status: created.user.status,
          kycStatus: created.user.kycStatus,
          referralCode: created.user.referralCode,
          walletBalanceCents: created.wallet.balanceCents,
          createdAt: created.user.createdAt.toISOString(),
        },
        account: created.account,
      },
      { status: 201 }
    );
  }

  if (data.action === 'DELETE_USER') {
    if (data.userId === admin.id) {
      throw new ApiError(400, 'You cannot delete your own admin account.');
    }

    const target = await db.user.findUnique({ where: { id: data.userId } });
    if (!target) throw new ApiError(404, 'User not found.');

    await db.$transaction(async (tx) => {
      // Nullify non-cascading foreign keys referencing this user before deleting.
      await tx.user.updateMany({
        where: { referredById: target.id },
        data: { referredById: null },
      });
      await tx.transaction.updateMany({
        where: { processedById: target.id },
        data: { processedById: null },
      });

      await tx.user.delete({ where: { id: target.id } });

      await audit(
        admin.id,
        'ADMIN_DELETE_USER',
        {
          deletedUserId: target.id,
          email: target.email,
          name: `${target.firstName} ${target.lastName}`,
          reason: data.reason || null,
        },
        meta.ip,
        tx
      );
    });

    return ok({ ok: true, deletedUserId: target.id });
  }

  if (data.action === 'IMPERSONATE_USER') {
    if (data.userId === admin.id) {
      throw new ApiError(400, 'You are already signed in as this account.');
    }
    const targetUser = await db.user.findUnique({ where: { id: data.userId } });
    if (!targetUser) throw new ApiError(404, 'Target user not found.');
    if (targetUser.status !== 'ACTIVE') {
      throw new ApiError(400, 'Cannot impersonate a suspended user. Reactivate the user first.');
    }

    // Preserve the admin's isolated gt_admin_session cookie untouched; read it as
    // the verification anchor for gt_admin_orig so the admin console session stays intact.
    const jar = await cookies();
    const adminSessionToken = jar.get(ADMIN_SESSION_COOKIE)?.value;
    const existingOrigToken = jar.get(ADMIN_ORIG_COOKIE)?.value;

    let origAdminToken: string | undefined;
    if (adminSessionToken && (await verifyAdminSessionToken(adminSessionToken))) {
      origAdminToken = adminSessionToken;
    } else if (existingOrigToken) {
      const existingClaims = await verifySessionToken(existingOrigToken);
      if (existingClaims && existingClaims.role === 'ADMIN') {
        origAdminToken = existingOrigToken;
      }
    }

    if (!origAdminToken) {
      // Admin may have authenticated via Cloudflare Access without a gt_admin_session cookie.
      const adminAnchorSession = await db.session.create({
        data: {
          userId: admin.id,
          ip: meta.ip,
          userAgent: `${meta.userAgent} (Admin Impersonation Anchor)`,
        },
      });
      origAdminToken = await signSessionToken({
        sid: adminAnchorSession.id,
        uid: admin.id,
        role: 'ADMIN',
        scope: 'ADMIN',
      });
    }

    const impSession = await db.session.create({
      data: {
        userId: targetUser.id,
        ip: meta.ip,
        userAgent: `${meta.userAgent} (Impersonated by ${admin.email})`,
      },
    });
    const impToken = await signSessionToken({
      sid: impSession.id,
      uid: targetUser.id,
      role: 'USER',
      scope: 'USER',
    });

    jar.set(ADMIN_ORIG_COOKIE, origAdminToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps,
      path: '/',
      ...(domain ? { domain } : {}),
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    jar.set(SESSION_COOKIE, impToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps,
      path: '/',
      ...(domain ? { domain } : {}),
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    await audit(
      admin.id,
      'ADMIN_IMPERSONATE_START',
      {
        targetUserId: targetUser.id,
        targetEmail: targetUser.email,
        impersonatedSessionId: impSession.id,
        reason: data.reason || null,
      },
      meta.ip
    );

    const redirectUrl = domain
      ? 'https://dash.goltree.com/pa/trading/accounts'
      : '/pa/trading/accounts';

    return ok({
      ok: true,
      redirectTo: redirectUrl,
      redirectUrl,
    });
  }

  if (data.action === 'ADD_TRADE') {
    await ensureFeedStarted();
    const symbol = data.symbol.toUpperCase();
    const inst = await db.instrument.findUnique({ where: { symbol } });
    if (!inst) throw new ApiError(404, `Unknown instrument ${symbol}.`);

    const isClosed =
      data.status === 'CLOSED' || (data.closePrice != null && data.status !== 'OPEN');

    const created = await db.$transaction(async (tx) => {
      const account = await tx.tradingAccount.findUnique({ where: { id: data.accountId } });
      if (!account) throw new ApiError(404, 'Trading account not found.');

      const effectiveClosePrice = isClosed ? (data.closePrice ?? data.openPrice) : null;
      let profitCents = 0;
      if (isClosed) {
        if (data.pnlUsd != null) {
          profitCents = Math.round(data.pnlUsd * 100);
        } else if (effectiveClosePrice != null) {
          profitCents = computeRealizedProfitCents(
            inst,
            account.type,
            data.side,
            data.volume,
            data.openPrice,
            effectiveClosePrice
          );
        }
      }

      const marginCents = safeMarginCents(account, inst, data.volume, data.openPrice);
      const ticket = await nextPositionTicket(tx);

      const position = await tx.position.create({
        data: {
          accountId: account.id,
          ticket,
          symbol: inst.symbol,
          side: data.side,
          volume: data.volume,
          openPrice: data.openPrice,
          closePrice: effectiveClosePrice,
          stopLoss: data.stopLoss ?? null,
          takeProfit: data.takeProfit ?? null,
          status: isClosed ? 'CLOSED' : 'OPEN',
          closeReason: isClosed ? (data.closeReason ?? 'MANUAL') : null,
          profitCents,
          marginCents,
          closedAt: isClosed ? new Date() : null,
        },
      });

      if (isClosed && profitCents !== 0) {
        await tx.tradingAccount.update({
          where: { id: account.id },
          data: { balanceCents: { increment: profitCents } },
        });
      }

      await audit(
        admin.id,
        'ADMIN_ADD_TRADE',
        {
          positionId: position.id,
          ticket: position.ticket,
          accountId: account.id,
          accountNumber: account.number,
          symbol: position.symbol,
          side: position.side,
          volume: position.volume,
          openPrice: position.openPrice,
          closePrice: position.closePrice,
          status: position.status,
          profitCents,
          reason: data.reason || null,
        },
        meta.ip,
        tx
      );

      return position;
    });

    return ok({ ok: true, position: created }, { status: 201 });
  }

  if (data.action === 'EDIT_TRADE') {
    await ensureFeedStarted();
    const incomingProfitUsd =
      data.profitUsd !== undefined ? data.profitUsd : data.pnlUsd !== undefined ? data.pnlUsd : undefined;

    const result = await db.$transaction(async (tx) => {
      const pos = await tx.position.findUnique({
        where: { id: data.positionId },
        include: { account: true },
      });
      if (!pos) throw new ApiError(404, 'Position not found.');

      const nextSymbol = data.symbol ? data.symbol.toUpperCase() : pos.symbol;
      const inst = await tx.instrument.findUnique({ where: { symbol: nextSymbol } });
      if (data.symbol && !inst) throw new ApiError(404, `Unknown instrument ${nextSymbol}.`);

      const nextSide = (data.side ?? pos.side) as Side;
      const nextVolume = data.volume ?? pos.volume;
      const nextOpenPrice = data.openPrice ?? pos.openPrice;
      const nextStatus = data.status ?? pos.status;
      const nextStopLoss = data.stopLoss === undefined ? pos.stopLoss : data.stopLoss;
      const nextTakeProfit = data.takeProfit === undefined ? pos.takeProfit : data.takeProfit;

      let nextClosePrice =
        data.closePrice === undefined ? pos.closePrice : data.closePrice;
      let nextCloseReason =
        data.closeReason === undefined ? pos.closeReason : data.closeReason;
      let nextClosedAt = pos.closedAt;

      if (nextStatus === 'OPEN') {
        nextClosePrice = null;
        nextCloseReason = null;
        nextClosedAt = null;
      } else {
        if (nextClosePrice == null) nextClosePrice = nextOpenPrice;
        if (!nextCloseReason) nextCloseReason = 'MANUAL';
        if (!nextClosedAt) nextClosedAt = new Date();
      }

      let nextProfitCents = 0;
      if (nextStatus === 'CLOSED') {
        if (incomingProfitUsd !== undefined && incomingProfitUsd !== null) {
          nextProfitCents = Math.round(incomingProfitUsd * 100);
        } else {
          const pricingChanged =
            nextSymbol !== pos.symbol ||
            nextSide !== pos.side ||
            nextVolume !== pos.volume ||
            nextOpenPrice !== pos.openPrice ||
            nextClosePrice !== pos.closePrice ||
            pos.status !== 'CLOSED';
          if (pricingChanged && nextClosePrice != null) {
            nextProfitCents = computeRealizedProfitCents(
              inst,
              pos.account.type,
              nextSide,
              nextVolume,
              nextOpenPrice,
              nextClosePrice
            );
          } else {
            nextProfitCents = pos.profitCents;
          }
        }
      }

      const oldBooked = pos.status === 'CLOSED' ? pos.profitCents : 0;
      const newBooked = nextStatus === 'CLOSED' ? nextProfitCents : 0;
      const balanceDelta = newBooked - oldBooked;

      const marginChanged =
        nextSymbol !== pos.symbol ||
        nextVolume !== pos.volume ||
        nextOpenPrice !== pos.openPrice;
      const nextMarginCents = marginChanged
        ? safeMarginCents(pos.account, inst, nextVolume, nextOpenPrice)
        : pos.marginCents;

      const updated = await tx.position.update({
        where: { id: pos.id },
        data: {
          symbol: nextSymbol,
          side: nextSide,
          volume: nextVolume,
          openPrice: nextOpenPrice,
          closePrice: nextClosePrice,
          stopLoss: nextStopLoss,
          takeProfit: nextTakeProfit,
          status: nextStatus,
          closeReason: nextCloseReason,
          profitCents: nextProfitCents,
          marginCents: nextMarginCents,
          closedAt: nextClosedAt,
        },
      });

      if (balanceDelta !== 0) {
        await tx.tradingAccount.update({
          where: { id: pos.accountId },
          data: { balanceCents: { increment: balanceDelta } },
        });
      }

      await audit(
        admin.id,
        'ADMIN_EDIT_TRADE',
        {
          positionId: pos.id,
          ticket: pos.ticket,
          accountId: pos.accountId,
          before: {
            symbol: pos.symbol,
            side: pos.side,
            volume: pos.volume,
            openPrice: pos.openPrice,
            closePrice: pos.closePrice,
            status: pos.status,
            profitCents: pos.profitCents,
          },
          after: {
            symbol: updated.symbol,
            side: updated.side,
            volume: updated.volume,
            openPrice: updated.openPrice,
            closePrice: updated.closePrice,
            status: updated.status,
            profitCents: updated.profitCents,
          },
          balanceDelta,
          reason: data.reason || null,
        },
        meta.ip,
        tx
      );

      return { updated, balanceDelta };
    });

    return ok({ ok: true, position: result.updated, balanceDelta: result.balanceDelta });
  }

  if (data.action === 'CLOSE_TRADE_CUSTOM') {
    if (data.exitPrice === undefined || data.exitPrice === null) {
      const closed = await closePosition(data.positionId, { userId: null, reason: 'MANUAL' });
      const sign = closed.profitCents >= 0 ? '+' : '-';
      await notify(
        closed.account.userId,
        `Position #${closed.ticket} (${closed.symbol}) closed by administrator`,
        `Closed at ${closed.closePrice}. Realized PnL: ${sign}$${(
          Math.abs(closed.profitCents) / 100
        ).toFixed(2)}${data.reason ? ` (${data.reason})` : ''}.`,
        '/pa/order-history'
      );
      await audit(
        admin.id,
        'ADMIN_CLOSE_TRADE_CUSTOM',
        {
          positionId: closed.id,
          ticket: closed.ticket,
          symbol: closed.symbol,
          exitPrice: closed.closePrice,
          profitCents: closed.profitCents,
          customPrice: false,
          reason: data.reason || null,
        },
        meta.ip
      );
      return ok({ ok: true, position: closed });
    }

    await ensureFeedStarted();
    const exitPrice = data.exitPrice;
    const closed = await db.$transaction(async (tx) => {
      const pos = await tx.position.findUnique({
        where: { id: data.positionId },
        include: { account: true },
      });
      if (!pos) throw new ApiError(404, 'Position not found.');
      if (pos.status !== 'OPEN') throw new ApiError(400, 'Position is already closed.');

      const inst = await tx.instrument.findUnique({ where: { symbol: pos.symbol } });
      const profitCents = computeRealizedProfitCents(
        inst,
        pos.account.type,
        pos.side as Side,
        pos.volume,
        pos.openPrice,
        exitPrice
      );

      const upd = await tx.position.updateMany({
        where: { id: pos.id, status: 'OPEN' },
        data: {
          status: 'CLOSED',
          closePrice: exitPrice,
          closeReason: 'MANUAL',
          profitCents,
          closedAt: new Date(),
        },
      });
      if (upd.count === 0) throw new ApiError(409, 'Position was closed concurrently.');

      if (profitCents !== 0) {
        await tx.tradingAccount.update({
          where: { id: pos.accountId },
          data: { balanceCents: { increment: profitCents } },
        });
      }

      const sign = profitCents >= 0 ? '+' : '-';
      await notify(
        pos.account.userId,
        `Position #${pos.ticket} (${pos.symbol}) closed by administrator`,
        `Closed at ${exitPrice}. Realized PnL: ${sign}$${(Math.abs(profitCents) / 100).toFixed(2)}${
          data.reason ? ` (${data.reason})` : ''
        }.`,
        '/pa/order-history',
        tx
      );

      await audit(
        admin.id,
        'ADMIN_CLOSE_TRADE_CUSTOM',
        {
          positionId: pos.id,
          ticket: pos.ticket,
          symbol: pos.symbol,
          exitPrice,
          profitCents,
          customPrice: true,
          reason: data.reason || null,
        },
        meta.ip,
        tx
      );

      return tx.position.findUnique({ where: { id: pos.id } });
    });

    return ok({ ok: true, position: closed });
  }

  if (data.action === 'REOPEN_TRADE') {
    const reopened = await db.$transaction(async (tx) => {
      const pos = await tx.position.findUnique({
        where: { id: data.positionId },
        include: { account: true },
      });
      if (!pos) throw new ApiError(404, 'Position not found.');
      if (pos.status !== 'CLOSED') throw new ApiError(400, 'Position is already open.');

      const upd = await tx.position.updateMany({
        where: { id: pos.id, status: 'CLOSED' },
        data: {
          status: 'OPEN',
          closePrice: null,
          closedAt: null,
          closeReason: null,
          profitCents: 0,
        },
      });
      if (upd.count === 0) throw new ApiError(409, 'Position was modified concurrently.');

      if (pos.profitCents !== 0) {
        await tx.tradingAccount.update({
          where: { id: pos.accountId },
          data: { balanceCents: { decrement: pos.profitCents } },
        });
      }

      await audit(
        admin.id,
        'ADMIN_REOPEN_TRADE',
        {
          positionId: pos.id,
          ticket: pos.ticket,
          accountId: pos.accountId,
          symbol: pos.symbol,
          reversedProfitCents: pos.profitCents,
          reason: data.reason || null,
        },
        meta.ip,
        tx
      );

      return tx.position.findUnique({ where: { id: pos.id } });
    });

    return ok({ ok: true, position: reopened });
  }

  if (data.action === 'DELETE_TRADE') {
    const result = await db.$transaction(async (tx) => {
      const pos = await tx.position.findUnique({
        where: { id: data.positionId },
        include: { account: true },
      });
      if (!pos) throw new ApiError(404, 'Position not found.');

      await tx.position.delete({ where: { id: pos.id } });

      let reversedProfitCents = 0;
      if (pos.status === 'CLOSED' && !data.keepBalance && pos.profitCents !== 0) {
        reversedProfitCents = pos.profitCents;
        await tx.tradingAccount.update({
          where: { id: pos.accountId },
          data: { balanceCents: { decrement: pos.profitCents } },
        });
      }

      await audit(
        admin.id,
        'ADMIN_DELETE_TRADE',
        {
          positionId: pos.id,
          ticket: pos.ticket,
          accountId: pos.accountId,
          symbol: pos.symbol,
          wasStatus: pos.status,
          keepBalance: data.keepBalance,
          reversedProfitCents,
          reason: data.reason || null,
        },
        meta.ip,
        tx
      );

      return { deletedPositionId: pos.id, reversedProfitCents };
    });

    return ok({ ok: true, ...result });
  }

  if (data.action === 'DELETE_ACCOUNT') {
    const deleted = await db.$transaction(async (tx) => {
      const acc = await tx.tradingAccount.findUnique({
        where: { id: data.accountId },
        include: { user: { select: { email: true } } },
      });
      if (!acc) throw new ApiError(404, 'Trading account not found.');

      await tx.tradingAccount.delete({ where: { id: acc.id } });

      await audit(
        admin.id,
        'ADMIN_DELETE_ACCOUNT',
        {
          accountId: acc.id,
          accountNumber: acc.number,
          userId: acc.userId,
          userEmail: acc.user.email,
          mode: acc.mode,
          type: acc.type,
          balanceCents: acc.balanceCents,
          reason: data.reason || null,
        },
        meta.ip,
        tx
      );

      return acc.id;
    });

    return ok({ ok: true, deletedAccountId: deleted });
  }

  if (data.action === 'UPDATE_PAYMENT_DETAILS') {
    const existing = await db.paymentMethod.findUnique({ where: { id: data.id } });
    if (!existing) throw new ApiError(404, `Payment method ${data.id} not found.`);

    let receiveDetailsStr: string | undefined;
    if (data.receiveDetails !== undefined) {
      if (typeof data.receiveDetails === 'string') {
        try {
          const parsed = JSON.parse(data.receiveDetails);
          receiveDetailsStr = JSON.stringify(parsed);
        } catch {
          throw new ApiError(400, 'receiveDetails must be valid JSON.');
        }
      } else {
        receiveDetailsStr = JSON.stringify(data.receiveDetails);
      }
    }

    const updated = await db.paymentMethod.update({
      where: { id: data.id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.depositEnabled !== undefined ? { depositEnabled: data.depositEnabled } : {}),
        ...(data.withdrawEnabled !== undefined ? { withdrawEnabled: data.withdrawEnabled } : {}),
        ...(data.minCents !== undefined ? { minCents: data.minCents } : {}),
        ...(data.maxCents !== undefined ? { maxCents: data.maxCents } : {}),
        ...(data.feePercent !== undefined ? { feePercent: data.feePercent } : {}),
        ...(data.processingTime !== undefined ? { processingTime: data.processingTime } : {}),
        ...(data.instructions !== undefined ? { instructions: data.instructions } : {}),
        ...(receiveDetailsStr !== undefined ? { receiveDetails: receiveDetailsStr } : {}),
      },
    });

    await audit(
      admin.id,
      'ADMIN_UPDATE_PAYMENT_DETAILS',
      {
        id: updated.id,
        name: updated.name,
        depositEnabled: updated.depositEnabled,
        withdrawEnabled: updated.withdrawEnabled,
        minCents: updated.minCents,
        maxCents: updated.maxCents,
        feePercent: updated.feePercent,
        processingTime: updated.processingTime,
        instructionsUpdated: data.instructions !== undefined,
        receiveDetailsUpdated: data.receiveDetails !== undefined,
        reason: data.reason || null,
      },
      meta.ip
    );

    return ok({
      ok: true,
      paymentMethod: {
        ...updated,
        receiveDetails: (() => {
          try {
            return JSON.parse(updated.receiveDetails);
          } catch {
            return {};
          }
        })(),
      },
    });
  }

  if (data.action === 'CREATE_MANUAL_TRANSACTION') {
    const amountCents = Math.round(data.amountUsd * 100);
    if (amountCents === 0) throw new ApiError(400, 'Transaction amount cannot be zero.');
    if (data.type !== 'ADJUSTMENT' && amountCents < 0) {
      throw new ApiError(400, `Amount must be positive for ${data.type}.`);
    }

    const targetAccountId = data.targetAccountId?.trim() || null;

    try {
      const txRow = await db.$transaction(async (tx) => {
        const user = await tx.user.findUnique({ where: { id: data.userId } });
        if (!user) throw new ApiError(404, 'User not found.');

        let account = null;
        if (targetAccountId) {
          account = await tx.tradingAccount.findFirst({
            where: { id: targetAccountId, userId: user.id },
          });
          if (!account) {
            throw new ApiError(404, 'Target trading account not found for this user.');
          }
        }

        const isCredit =
          data.type === 'DEPOSIT' ||
          data.type === 'PARTNER_PAYOUT' ||
          (data.type === 'ADJUSTMENT' && amountCents > 0);
        const absCents = Math.abs(amountCents);

        if (data.status === 'COMPLETED') {
          if (account) {
            if (isCredit) {
              await creditAccount(tx, account.id, absCents);
            } else {
              const debited = await tx.tradingAccount.updateMany({
                where: { id: account.id, balanceCents: { gte: absCents } },
                data: { balanceCents: { decrement: absCents } },
              });
              if (debited.count === 0) {
                throw new InsufficientFundsError(
                  `Insufficient balance on account #${account.number} for this debit.`
                );
              }
            }
          } else {
            if (isCredit) {
              await creditWallet(tx, user.id, absCents);
            } else {
              await debitWallet(tx, user.id, absCents);
            }
          }
        }

        const ref = genReference(data.type === 'ADJUSTMENT' ? 'ADJ' : 'TX');
        const createdTx = await tx.transaction.create({
          data: {
            userId: user.id,
            reference: ref,
            type: data.type,
            status: data.status,
            method: data.method,
            amountCents: data.type === 'ADJUSTMENT' ? amountCents : absCents,
            fromType: isCredit ? 'EXTERNAL' : account ? 'ACCOUNT' : 'WALLET',
            fromId: isCredit ? null : account ? account.id : user.id,
            toType: isCredit ? (account ? 'ACCOUNT' : 'WALLET') : 'EXTERNAL',
            toId: isCredit ? (account ? account.id : user.id) : null,
            adminNote: data.note || data.reason || null,
            details: JSON.stringify({
              manual: true,
              note: data.note || null,
              accountNumber: account?.number ?? null,
            }),
            processedById: data.status === 'COMPLETED' ? admin.id : null,
            processedAt: data.status === 'COMPLETED' ? new Date() : null,
          },
        });

        await notify(
          user.id,
          `${data.type.replace('_', ' ')} ${data.status.toLowerCase()} (${ref})`,
          `$${(absCents / 100).toFixed(2)} ${data.type.toLowerCase().replace('_', ' ')} via ${data.method}${
            account ? ` on account #${account.number}` : ' on Funding Wallet'
          }${data.note ? `: ${data.note}` : '.'}`,
          '/pa/payments/history',
          tx
        );

        await audit(
          admin.id,
          'ADMIN_CREATE_MANUAL_TRANSACTION',
          {
            transactionId: createdTx.id,
            reference: ref,
            targetUserId: user.id,
            type: data.type,
            status: data.status,
            method: data.method,
            amountCents: createdTx.amountCents,
            targetAccountId: account?.id ?? null,
            note: data.note || null,
            reason: data.reason || data.note || null,
          },
          meta.ip,
          tx
        );

        return createdTx;
      });

      return ok({ ok: true, transaction: txRow }, { status: 201 });
    } catch (err) {
      if (err instanceof InsufficientFundsError) {
        throw new ApiError(400, err.message);
      }
      throw err;
    }
  }

  if (data.action === 'PAY_COMMISSION') {
    const updated = await db.$transaction(async (tx) => {
      const comm = await tx.referralCommission.findUnique({
        where: { id: data.commissionId },
        include: { partner: { select: { id: true, email: true } } },
      });
      if (!comm) throw new ApiError(404, 'Referral commission not found.');

      const wasPaidOut = comm.paidOut;
      const next = await tx.referralCommission.update({
        where: { id: comm.id },
        data: { paidOut: data.paidOut },
      });

      if (!wasPaidOut && data.paidOut && comm.amountCents > 0) {
        await creditWallet(tx, comm.partnerId, comm.amountCents);
        const ref = genReference('IB');
        await tx.transaction.create({
          data: {
            userId: comm.partnerId,
            reference: ref,
            type: 'PARTNER_PAYOUT',
            status: 'COMPLETED',
            method: 'INTERNAL',
            amountCents: comm.amountCents,
            fromType: 'EXTERNAL',
            toType: 'WALLET',
            toId: comm.partnerId,
            adminNote: data.reason || `Partner commission payout for ticket #${comm.positionTicket}`,
            details: JSON.stringify({ commissionId: comm.id, positionTicket: comm.positionTicket }),
            processedById: admin.id,
            processedAt: new Date(),
          },
        });
        await notify(
          comm.partnerId,
          `Partner commission paid ($${(comm.amountCents / 100).toFixed(2)})`,
          `Your partner rebate for position #${comm.positionTicket} has been credited to your Funding Wallet.`,
          '/pa/partner',
          tx
        );
      }

      await audit(
        admin.id,
        'ADMIN_PAY_COMMISSION',
        {
          commissionId: comm.id,
          partnerId: comm.partnerId,
          partnerEmail: comm.partner.email,
          amountCents: comm.amountCents,
          wasPaidOut,
          paidOut: data.paidOut,
          reason: data.reason || null,
        },
        meta.ip,
        tx
      );

      return next;
    });

    return ok({ ok: true, commission: updated });
  }

  if (data.action === 'REVOKE_API_KEY') {
    const existing = await db.apiKey.findUnique({ where: { id: data.apiKeyId } });
    if (!existing) throw new ApiError(404, 'API key not found.');

    const updated = await db.apiKey.update({
      where: { id: existing.id },
      data: { revokedAt: existing.revokedAt ?? new Date() },
    });

    await notify(
      existing.userId,
      `API key "${existing.name}" revoked`,
      `An administrator revoked your API key (${existing.prefix}...)${
        data.reason ? `: ${data.reason}` : '.'
      }`,
      '/pa/settings/api-keys'
    );

    await audit(
      admin.id,
      'ADMIN_REVOKE_API_KEY',
      {
        apiKeyId: existing.id,
        userId: existing.userId,
        name: existing.name,
        prefix: existing.prefix,
        reason: data.reason || null,
      },
      meta.ip
    );

    return ok({ ok: true, apiKey: updated });
  }

  if (data.action === 'REVOKE_SESSION') {
    const existing = await db.session.findUnique({ where: { id: data.sessionId } });
    if (!existing) throw new ApiError(404, 'Session not found.');

    const updated = await db.session.update({
      where: { id: existing.id },
      data: { revokedAt: existing.revokedAt ?? new Date() },
    });

    await audit(
      admin.id,
      'ADMIN_REVOKE_SESSION',
      {
        sessionId: existing.id,
        userId: existing.userId,
        ip: existing.ip,
        reason: data.reason || null,
      },
      meta.ip
    );

    return ok({ ok: true, session: updated });
  }

  if (data.action === 'GLOBAL_CLOSE_ALL_POSITIONS') {
    await ensureFeedStarted();
    const openPositions = await db.position.findMany({
      where: { status: 'OPEN' },
      include: { account: true },
    });

    let closedCount = 0;
    let totalProfitCents = 0;
    const affectedUsers = new Map<string, number>();

    for (const p of openPositions) {
      try {
        const closed = await closePosition(p.id, { userId: null, reason: 'MANUAL' });
        closedCount++;
        totalProfitCents += closed.profitCents;
        affectedUsers.set(p.account.userId, (affectedUsers.get(p.account.userId) ?? 0) + 1);
      } catch (err) {
        // If already closed concurrently, skip.
        if (err instanceof ApiError && err.status === 409) continue;
        // Emergency desk panic fallback when market is closed or quote is stale: close at last quote or openPrice.
        try {
          const fallbackQuote = getQuote(p.symbol, p.account.type as AccountType);
          const fallbackPrice = fallbackQuote
            ? p.side === 'BUY'
              ? fallbackQuote.bid
              : fallbackQuote.ask
            : p.openPrice;
          const inst = await db.instrument.findUnique({ where: { symbol: p.symbol } });
          const profitCents = computeRealizedProfitCents(
            inst,
            p.account.type,
            p.side as Side,
            p.volume,
            p.openPrice,
            fallbackPrice
          );
          const closedInTx = await db.$transaction(async (tx) => {
            const upd = await tx.position.updateMany({
              where: { id: p.id, status: 'OPEN' },
              data: {
                status: 'CLOSED',
                closePrice: fallbackPrice,
                closeReason: 'MANUAL',
                profitCents,
                closedAt: new Date(),
              },
            });
            if (upd.count === 0) return false;
            if (profitCents !== 0) {
              await tx.tradingAccount.update({
                where: { id: p.accountId },
                data: { balanceCents: { increment: profitCents } },
              });
            }
            return true;
          });
          if (closedInTx) {
            closedCount++;
            totalProfitCents += profitCents;
            affectedUsers.set(p.account.userId, (affectedUsers.get(p.account.userId) ?? 0) + 1);
          }
        } catch {
          // Skip unclosable position
        }
      }
    }

    for (const [userId, count] of affectedUsers.entries()) {
      await notify(
        userId,
        `${count} position(s) closed by Risk Desk`,
        `A global desk liquidation closed ${count} open position(s) on your account(s)${
          data.reason ? `: ${data.reason}` : '.'
        }`,
        '/pa/order-history'
      ).catch(() => undefined);
    }

    await audit(
      admin.id,
      'ADMIN_GLOBAL_CLOSE_ALL_POSITIONS',
      {
        closedCount,
        totalProfitCents,
        affectedUsersCount: affectedUsers.size,
        reason: data.reason || null,
      },
      meta.ip
    );

    return ok({ ok: true, closedCount, totalProfitCents });
  }

  throw new ApiError(400, 'Unsupported admin action.');
});
