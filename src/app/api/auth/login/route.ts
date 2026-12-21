import { z } from 'zod';
import { authenticator } from 'otplib';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { verifyPassword } from '@/lib/auth/password';
import { createSession, getRequestMeta, toPublicUser } from '@/lib/auth/session';
import { getAppUrl, sendEmailSafe } from '@/lib/mail';
import { loginAlertEmail } from '@/lib/email/templates';

const Schema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
  totpCode: z.string().trim().optional(),
});

export const POST = handle(async (req: Request) => {
  const data = await parseJson(req, Schema);
  const user = await db.user.findUnique({ where: { email: data.email } });
  if (!user) throw new ApiError(401, 'Invalid email or password.');
  if (user.status !== 'ACTIVE') throw new ApiError(403, 'This account has been suspended.');

  // Strictly separate Admin login from User website — staff must sign in at admin.goltree.com
  if (user.role === 'ADMIN') {
    throw new ApiError(
      403,
      'Administrator accounts cannot sign in on the client portal. Please use the dedicated Admin Console login.'
    );
  }

  const valid = await verifyPassword(data.password, user.passwordHash);
  if (!valid) throw new ApiError(401, 'Invalid email or password.');

  if (user.totpEnabled && user.totpSecret) {
    if (!data.totpCode) {
      return ok({ requiresTotp: true }, { status: 200 });
    }
    const totpValid = authenticator.verify({ token: data.totpCode, secret: user.totpSecret });
    if (!totpValid) throw new ApiError(401, 'Invalid 2FA authenticator code.');
  }

  await createSession(user);

  const meta = await getRequestMeta();
  const timeUtc = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const alert = loginAlertEmail({
    firstName: user.firstName,
    ip: meta.ip,
    userAgent: meta.userAgent,
    timeUtc,
    dashboardUrl: `${getAppUrl()}/pa/trading/accounts`,
  });
  void sendEmailSafe({
    to: user.email,
    subject: alert.subject,
    html: alert.html,
    text: alert.text,
  });

  return ok({ user: toPublicUser(user) });
});
