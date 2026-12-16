import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { hashPassword, sha256, validatePasswordStrength } from '@/lib/auth/password';
import { getAppUrl, sendEmailSafe } from '@/lib/mail';
import { securityChangedEmail } from '@/lib/email/templates';

const Schema = z.object({
  token: z.string().min(10),
  password: z.string(),
});

export const POST = handle(async (req: Request) => {
  const { token, password } = await parseJson(req, Schema);
  const pwErr = validatePasswordStrength(password);
  if (pwErr) throw new ApiError(400, pwErr);

  const row = await db.verificationToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row || row.type !== 'PASSWORD_RESET' || row.usedAt || row.expiresAt < new Date()) {
    throw new ApiError(400, 'This reset link is invalid or has expired.');
  }

  const passwordHash = await hashPassword(password);
  const [updatedUser] = await db.$transaction([
    db.user.update({ where: { id: row.userId }, data: { passwordHash } }),
    db.verificationToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    db.session.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);

  const mail = securityChangedEmail({
    firstName: updatedUser.firstName,
    changeTitle: 'Password Reset Completed',
    details: 'Your Goltree account password was updated and all active sessions were signed out.',
    securityUrl: `${getAppUrl()}/pa/settings/security`,
  });
  await sendEmailSafe({
    to: updatedUser.email,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
  });

  return ok({ ok: true });
});
