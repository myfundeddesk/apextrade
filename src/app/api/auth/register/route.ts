import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import {
  generateReferralCode,
  hashPassword,
  randomToken,
  sha256,
  validatePasswordStrength,
} from '@/lib/auth/password';
import { createSession, toPublicUser } from '@/lib/auth/session';
import { notify } from '@/lib/ledger';
import { getAppUrl, sendEmailSafe } from '@/lib/mail';
import { welcomeVerifyEmail } from '@/lib/email/templates';

const Schema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string(),
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  country: z.string().trim().max(80).optional(),
  referralCode: z.string().trim().max(24).optional(),
});

export const POST = handle(async (req: Request) => {
  const data = await parseJson(req, Schema);
  const pwErr = validatePasswordStrength(data.password);
  if (pwErr) throw new ApiError(400, pwErr);

  const existing = await db.user.findUnique({ where: { email: data.email } });
  if (existing) throw new ApiError(409, 'An account with this email already exists.');

  let referredById: string | null = null;
  if (data.referralCode) {
    const partner = await db.user.findUnique({ where: { referralCode: data.referralCode.toUpperCase() } });
    if (partner) referredById = partner.id;
  }

  const passwordHash = await hashPassword(data.password);
  const referralCode = generateReferralCode();
  const demoNumber = 90_000_000 + Math.floor(Math.random() * 9_999_999);

  const user = await db.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        country: data.country || null,
        referralCode,
        referredById,
      },
    });
    await tx.wallet.create({ data: { userId: created.id, balanceCents: 0 } });
    await tx.tradingAccount.create({
      data: {
        userId: created.id,
        number: demoNumber,
        type: 'STANDARD',
        mode: 'DEMO',
        leverage: 500,
        balanceCents: 1_000_000, // $10,000 demo
        nickname: 'Demo Account',
      },
    });
    return created;
  });

  const rawToken = randomToken(24);
  await db.verificationToken.create({
    data: {
      userId: user.id,
      type: 'EMAIL_VERIFY',
      tokenHash: sha256(rawToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  const verifyUrl = `${getAppUrl()}/api/auth/verify-email?token=${encodeURIComponent(rawToken)}`;
  const welcomeEmail = welcomeVerifyEmail({
    firstName: user.firstName,
    demoNumber,
    verifyUrl,
  });

  await sendEmailSafe({
    to: user.email,
    subject: welcomeEmail.subject,
    html: welcomeEmail.html,
    text: welcomeEmail.text,
  });

  await notify(
    user.id,
    'Welcome to Goltree',
    `Your $10,000 Demo account (#${demoNumber}) is ready. Verify your email and complete KYC to unlock real withdrawals.`,
    '/pa/settings/verification'
  );

  await createSession(user);
  return ok({ user: toPublicUser(user) }, { status: 201 });
});
