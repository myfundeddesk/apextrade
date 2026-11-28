import { z } from 'zod';
import { db } from '@/lib/db';
import { handle, ok, parseJson, ApiError } from '@/lib/api';
import { getSession, requireUser, toPublicUser } from '@/lib/auth/session';
import { getOrCreateWallet } from '@/lib/ledger';
import { hashPassword, validatePasswordStrength, verifyPassword } from '@/lib/auth/password';

export const GET = handle(async () => {
  const session = await getSession();
  if (!session) return ok({ user: null });
  const { user } = session;
  const wallet = await getOrCreateWallet(user.id);
  const unreadCount = await db.notification.count({ where: { userId: user.id, readAt: null } });
  return ok({
    user: toPublicUser(user),
    wallet: { balanceCents: wallet.balanceCents, currency: wallet.currency },
    unreadNotifications: unreadCount,
    antiPhishingCode: user.antiPhishingCode,
    phone: user.phone,
    dateOfBirth: user.dateOfBirth,
    addressLine: user.addressLine,
    city: user.city,
    postalCode: user.postalCode,
    preferences: (() => {
      try {
        return JSON.parse(user.preferences);
      } catch {
        return {};
      }
    })(),
  });
});

const PatchSchema = z.object({
  firstName: z.string().trim().min(1).max(60).optional(),
  lastName: z.string().trim().min(1).max(60).optional(),
  phone: z.string().trim().max(30).optional().nullable(),
  country: z.string().trim().max(80).optional().nullable(),
  dateOfBirth: z.string().trim().max(20).optional().nullable(),
  addressLine: z.string().trim().max(150).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  postalCode: z.string().trim().max(24).optional().nullable(),
  antiPhishingCode: z.string().trim().max(32).optional().nullable(),
  preferences: z.record(z.string(), z.unknown()).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().optional(),
});

export const PATCH = handle(async (req: Request) => {
  const user = await requireUser();
  const data = await parseJson(req, PatchSchema);

  let passwordHash: string | undefined;
  if (data.newPassword) {
    if (!data.currentPassword) throw new ApiError(400, 'Current password is required.');
    const okPw = await verifyPassword(data.currentPassword, user.passwordHash);
    if (!okPw) throw new ApiError(400, 'Current password is incorrect.');
    const pwErr = validatePasswordStrength(data.newPassword);
    if (pwErr) throw new ApiError(400, pwErr);
    passwordHash = await hashPassword(data.newPassword);
  }

  let nextPrefs = user.preferences;
  if (data.preferences) {
    try {
      const curr = JSON.parse(user.preferences);
      nextPrefs = JSON.stringify({ ...curr, ...data.preferences });
    } catch {
      nextPrefs = JSON.stringify(data.preferences);
    }
  }

  const updated = await db.user.update({
    where: { id: user.id },
    data: {
      firstName: data.firstName ?? user.firstName,
      lastName: data.lastName ?? user.lastName,
      phone: data.phone === undefined ? user.phone : data.phone,
      country: data.country === undefined ? user.country : data.country,
      dateOfBirth: data.dateOfBirth === undefined ? user.dateOfBirth : data.dateOfBirth,
      addressLine: data.addressLine === undefined ? user.addressLine : data.addressLine,
      city: data.city === undefined ? user.city : data.city,
      postalCode: data.postalCode === undefined ? user.postalCode : data.postalCode,
      antiPhishingCode: data.antiPhishingCode === undefined ? user.antiPhishingCode : data.antiPhishingCode,
      preferences: nextPrefs,
      ...(passwordHash ? { passwordHash } : {}),
    },
  });

  return ok({ user: toPublicUser(updated) });
});
