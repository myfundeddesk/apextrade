import { z } from 'zod';
import { db } from '@/lib/db';
import { handle, ok, parseJson } from '@/lib/api';
import { randomToken, sha256 } from '@/lib/auth/password';
import { getAppUrl, sendEmailSafe } from '@/lib/mail';
import { passwordResetEmail } from '@/lib/email/templates';

const Schema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const POST = handle(async (req: Request) => {
  const { email } = await parseJson(req, Schema);
  const user = await db.user.findUnique({ where: { email } });
  if (user) {
    const raw = randomToken(24);
    await db.verificationToken.create({
      data: {
        userId: user.id,
        type: 'PASSWORD_RESET',
        tokenHash: sha256(raw),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    const baseUrl = getAppUrl();
    const resetLink = `${baseUrl}/forgot-password?token=${raw}`;
    const mail = passwordResetEmail({
      firstName: user.firstName,
      resetUrl: resetLink,
    });
    await sendEmailSafe({
      to: user.email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    });
  }
  return ok({
    ok: true,
    message: 'If an account exists for this email, a reset link has been sent.',
  });
});
