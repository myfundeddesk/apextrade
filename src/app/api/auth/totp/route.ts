import { z } from 'zod';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { getAppUrl, sendEmailSafe } from '@/lib/mail';
import { securityChangedEmail } from '@/lib/email/templates';

export const GET = handle(async () => {
  const user = await requireUser();
  const secret = user.totpSecret || authenticator.generateSecret();
  if (!user.totpSecret) {
    await db.user.update({ where: { id: user.id }, data: { totpSecret: secret } });
  }
  const otpauth = authenticator.keyuri(user.email, 'Goltree', secret);
  const qrDataUrl = await QRCode.toDataURL(otpauth);
  return ok({ enabled: user.totpEnabled, secret, qrDataUrl });
});

const PostSchema = z.object({
  action: z.enum(['ENABLE', 'DISABLE']),
  code: z.string().trim().min(6).max(8),
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const { action, code } = await parseJson(req, PostSchema);
  if (!user.totpSecret) throw new ApiError(400, 'Generate a 2FA secret first.');
  const valid = authenticator.verify({ token: code, secret: user.totpSecret });
  if (!valid) throw new ApiError(400, 'Invalid authenticator code.');

  const enabled = action === 'ENABLE';
  await db.user.update({
    where: { id: user.id },
    data: { totpEnabled: enabled },
  });

  const mail = securityChangedEmail({
    firstName: user.firstName,
    changeTitle: enabled ? 'Two-Factor Authentication Enabled' : 'Two-Factor Authentication Disabled',
    details: enabled
      ? 'TOTP two-factor authentication is now active on your Goltree account.'
      : 'TOTP two-factor authentication was disabled on your Goltree account.',
    securityUrl: `${getAppUrl()}/pa/settings/security`,
  });
  await sendEmailSafe({
    to: user.email,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
  });

  return ok({ enabled });
});
