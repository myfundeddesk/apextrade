import { z } from 'zod';
import { db } from '@/lib/db';
import { handle, ok, parseJson } from '@/lib/api';
import { randomToken, sha256 } from '@/lib/auth/password';
import { sendEmail } from '@/lib/mail';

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
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3080';
    const resetLink = `${baseUrl}/forgot-password?token=${raw}`;
    await sendEmail(
      user.email,
      'Reset your ApexTrade password',
      `<p>Reset link: <a href="${resetLink}">${resetLink}</a></p>`,
      `Reset your ApexTrade password: ${resetLink}`
    );
  }
  return ok({
    ok: true,
    message: 'If an account exists for this email, a reset link has been sent.',
  });
});
