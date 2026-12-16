import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import {
  hashPassword,
  randomToken,
  sha256,
  validatePasswordStrength,
} from '@/lib/auth/password';
import {
  audit,
  creditWallet,
  debitWallet,
  genReference,
  InsufficientFundsError,
  notify,
} from '@/lib/ledger';
import { sendEmail } from '@/lib/mail';

function escHtml(v: string) {
  return v
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function goltreeEmailHtml(title: string, bodyHtml: string, cta?: { label: string; url: string }) {
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#0C0C0E;color:#F4F4F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0C0C0E;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#141418;border:1px solid #2A251A;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:22px 28px;border-bottom:1px solid #24211A;background:#0C0C0E;">
              <span style="font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#FFFFFF;">Gol<span style="color:#C2A773;">tree</span></span>
              <span style="float:right;font-size:11px;color:#9A8050;text-transform:uppercase;letter-spacing:0.12em;">Client Notice</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#FFFFFF;">${escHtml(title)}</h1>
              <div style="font-size:14px;line-height:1.6;color:#D4D4D8;">${bodyHtml}</div>
              ${
                cta
                  ? `<div style="margin-top:24px;"><a href="${escHtml(cta.url)}" style="display:inline-block;padding:11px 22px;background:#C2A773;color:#0C0C0E;font-weight:700;font-size:13px;text-decoration:none;border-radius:10px;">${escHtml(cta.label)}</a></div>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;border-top:1px solid #24211A;font-size:11px;color:#71717A;">
              Goltree Brokerage Security &amp; Operations · Automated message
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

const Schema = z.object({
  userId: z.string().min(1),
  // Profile fields
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  country: z.string().trim().max(80).nullable().optional(),
  emailVerified: z.boolean().optional(),
  // Security controls
  newPassword: z.string().min(8).max(128).optional(),
  sendResetEmail: z.boolean().optional(),
  resetTotp: z.boolean().optional(),
  revokeSessions: z.boolean().optional(),
  // Role, status, KYC, wallet
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  role: z.enum(['USER', 'ADMIN']).optional(),
  kycStatus: z.enum(['NONE', 'UNVERIFIED', 'PENDING', 'APPROVED', 'REJECTED']).optional(),
  adjustWalletUsd: z
    .number()
    .refine((v) => v !== 0 && Math.abs(v) <= 10_000_000, {
      message: 'Amount must be non-zero and within $10,000,000.',
    })
    .optional(),
  note: z.string().trim().max(250).optional(),
});

export const PATCH = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const data = await parseJson(req, Schema);
  const target = await db.user.findUnique({ where: { id: data.userId } });
  if (!target) throw new ApiError(404, 'User not found.');

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://goltree.com';
  let recipientEmail = target.email;

  // Check email uniqueness if email is changing
  if (data.email && data.email !== target.email) {
    const existing = await db.user.findUnique({ where: { email: data.email } });
    if (existing && existing.id !== target.id) {
      throw new ApiError(409, 'Email address is already in use by another account.');
    }
    recipientEmail = data.email;
  }

  const normalizedKyc = data.kycStatus === 'UNVERIFIED' ? 'NONE' : data.kycStatus;

  const hasProfileOrAccessUpdate =
    data.firstName !== undefined ||
    data.lastName !== undefined ||
    data.email !== undefined ||
    data.phone !== undefined ||
    data.country !== undefined ||
    data.emailVerified !== undefined ||
    data.status !== undefined ||
    data.role !== undefined ||
    normalizedKyc !== undefined;

  if (hasProfileOrAccessUpdate) {
    await db.user.update({
      where: { id: target.id },
      data: {
        ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
        ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
        ...(data.country !== undefined ? { country: data.country || null } : {}),
        ...(data.emailVerified !== undefined
          ? { emailVerifiedAt: data.emailVerified ? target.emailVerifiedAt ?? new Date() : null }
          : {}),
        ...(data.status ? { status: data.status } : {}),
        ...(data.role ? { role: data.role } : {}),
        ...(normalizedKyc ? { kycStatus: normalizedKyc, kycNote: data.note || null } : {}),
      },
    });

    if (data.status === 'SUSPENDED') {
      await db.session.updateMany({
        where: { userId: target.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await audit(admin.id, 'ADMIN_UPDATE_USER', {
      targetUserId: target.id,
      email: recipientEmail,
      firstName: data.firstName,
      lastName: data.lastName,
      emailVerified: data.emailVerified,
      status: data.status,
      role: data.role,
      kycStatus: normalizedKyc,
      note: data.note,
    });

    if (data.status && data.status !== target.status) {
      const suspended = data.status === 'SUSPENDED';
      await notify(
        target.id,
        suspended ? 'Account suspended' : 'Account reactivated',
        suspended
          ? `Your Goltree account has been suspended by an administrator${data.note ? `: ${data.note}` : '.'}`
          : 'Your Goltree account has been reactivated and trading access is restored.',
        '/pa/settings/security'
      );
      sendEmail(
        recipientEmail,
        suspended ? 'Your Goltree account has been suspended' : 'Your Goltree account has been reactivated',
        goltreeEmailHtml(
          suspended ? 'Account Suspended' : 'Account Reactivated',
          suspended
            ? `<p>Your Goltree account access has been suspended by our compliance/operations team.${
                data.note ? `</p><p><strong>Reason:</strong> ${escHtml(data.note)}</p>` : '</p>'
              }<p>Contact Goltree Support if you believe this was in error.</p>`
            : `<p>Your Goltree account has been reactivated. You may now sign in and resume normal operations.</p>`,
          { label: 'Open Goltree Portal', url: `${baseUrl}/login` }
        )
      ).catch(console.error);
    }

    if (normalizedKyc) {
      await notify(
        target.id,
        `KYC status updated: ${normalizedKyc}`,
        `An administrator set your verification status to ${normalizedKyc}${data.note ? ` (${data.note})` : ''}.`,
        '/pa/settings/verification'
      );
      sendEmail(
        recipientEmail,
        `Goltree KYC Verification Update: ${normalizedKyc}`,
        goltreeEmailHtml(
          `Verification Status: ${normalizedKyc}`,
          `<p>An administrator updated your identity verification status to <strong>${escHtml(
            normalizedKyc
          )}</strong>.</p>${
            data.note ? `<p><strong>Compliance note:</strong> ${escHtml(data.note)}</p>` : ''
          }`,
          { label: 'View Verification Status', url: `${baseUrl}/pa/settings/verification` }
        )
      ).catch(console.error);
    }
  }

  // Admin directly sets a new password
  if (data.newPassword) {
    const pwErr = validatePasswordStrength(data.newPassword);
    if (pwErr) throw new ApiError(400, pwErr);
    const passwordHash = await hashPassword(data.newPassword);
    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: target.id },
        data: { passwordHash },
      });
      await tx.session.updateMany({
        where: { userId: target.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await notify(
        target.id,
        'Password updated by administrator',
        'Your Goltree account password was changed by an administrator and active sessions were signed out.',
        '/pa/settings/security',
        tx
      );
      await audit(admin.id, 'ADMIN_SET_PASSWORD', { targetUserId: target.id, email: recipientEmail }, undefined, tx);
    });
    sendEmail(
      recipientEmail,
      'Security Alert: Your Goltree password was updated',
      goltreeEmailHtml(
        'Password Updated by Administrator',
        `<p>An administrator set a new password for your Goltree account and revoked all active sessions for your security.</p><p>If you did not request this change, contact Goltree Support immediately.</p>`,
        { label: 'Sign In to Goltree', url: `${baseUrl}/login` }
      )
    ).catch(console.error);
  }

  // Send password reset token email
  if (data.sendResetEmail) {
    const raw = randomToken(24);
    await db.verificationToken.create({
      data: {
        userId: target.id,
        type: 'PASSWORD_RESET',
        tokenHash: sha256(raw),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    const resetLink = `${baseUrl}/forgot-password?token=${raw}`;
    await audit(admin.id, 'ADMIN_SEND_PASSWORD_RESET', {
      targetUserId: target.id,
      email: recipientEmail,
    });
    sendEmail(
      recipientEmail,
      'Reset your Goltree password',
      goltreeEmailHtml(
        'Password Reset Requested',
        `<p>A Goltree administrator issued a password reset link for your account. This link expires in 1 hour.</p>`,
        { label: 'Reset Password', url: resetLink }
      ),
      `Reset your Goltree password: ${resetLink}`
    ).catch(console.error);
  }

  // Disable / Reset 2FA (TOTP)
  if (data.resetTotp) {
    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: target.id },
        data: { totpEnabled: false, totpSecret: null },
      });
      await notify(
        target.id,
        'Two-Factor Authentication disabled',
        'An administrator disabled 2FA (TOTP) on your Goltree account. You can re-enable it in Security Settings.',
        '/pa/settings/security',
        tx
      );
      await audit(admin.id, 'ADMIN_RESET_TOTP', { targetUserId: target.id, email: recipientEmail }, undefined, tx);
    });
    sendEmail(
      recipientEmail,
      'Security Alert: 2FA Disabled on your Goltree account',
      goltreeEmailHtml(
        'Two-Factor Authentication Reset',
        `<p>An administrator disabled Two-Factor Authentication (TOTP) on your Goltree account.</p><p>We recommend re-enabling 2FA in Security Settings after signing in.</p>`,
        { label: 'Review Security Settings', url: `${baseUrl}/pa/settings/security` }
      )
    ).catch(console.error);
  }

  // Revoke all active sessions
  if (data.revokeSessions) {
    const res = await db.session.updateMany({
      where: { userId: target.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await notify(
      target.id,
      'All active sessions signed out',
      'An administrator signed out all active sessions on your Goltree account.',
      '/login'
    );
    await audit(admin.id, 'ADMIN_REVOKE_SESSIONS', {
      targetUserId: target.id,
      email: recipientEmail,
      revokedCount: res.count,
    });
  }

  // Wallet credit / debit
  if (data.adjustWalletUsd !== undefined) {
    const cents = Math.round(data.adjustWalletUsd * 100);
    const isCredit = cents > 0;
    const absCents = Math.abs(cents);
    let ref = '';
    try {
      await db.$transaction(async (tx) => {
        if (isCredit) {
          await creditWallet(tx, target.id, absCents);
        } else {
          await debitWallet(tx, target.id, absCents);
        }
        ref = genReference('ADJ');
        await tx.transaction.create({
          data: {
            userId: target.id,
            reference: ref,
            type: 'ADJUSTMENT',
            status: 'COMPLETED',
            method: 'ADMIN',
            amountCents: cents,
            fromType: isCredit ? 'EXTERNAL' : 'WALLET',
            fromId: isCredit ? null : target.id,
            toType: isCredit ? 'WALLET' : 'EXTERNAL',
            toId: isCredit ? target.id : null,
            adminNote: data.note || (isCredit ? 'Admin wallet credit' : 'Admin wallet debit'),
            processedById: admin.id,
            processedAt: new Date(),
          },
        });
        await notify(
          target.id,
          isCredit ? 'Funding Wallet credited' : 'Funding Wallet debited',
          `$${(absCents / 100).toFixed(2)} was ${isCredit ? 'credited to' : 'debited from'} your Funding Wallet${
            data.note ? `: ${data.note}` : '.'
          }`,
          '/pa/payments/funding-wallet',
          tx
        );
        await audit(
          admin.id,
          isCredit ? 'ADMIN_WALLET_CREDIT' : 'ADMIN_WALLET_DEBIT',
          {
            targetUserId: target.id,
            email: recipientEmail,
            amountUsd: data.adjustWalletUsd,
            reference: ref,
            note: data.note || null,
          },
          undefined,
          tx
        );
      });

      sendEmail(
        recipientEmail,
        `Goltree Funding Wallet ${isCredit ? 'Credited' : 'Debited'} (${ref})`,
        goltreeEmailHtml(
          isCredit ? 'Funding Wallet Credited' : 'Funding Wallet Debited',
          `<p>An adjustment of <strong>$${(absCents / 100).toFixed(2)} USD</strong> has been ${
            isCredit ? 'credited to' : 'debited from'
          } your Goltree Funding Wallet.</p><p><strong>Reference:</strong> ${escHtml(ref)}${
            data.note ? `<br/><strong>Note:</strong> ${escHtml(data.note)}` : ''
          }</p>`,
          { label: 'View Funding Wallet', url: `${baseUrl}/pa/payments/funding-wallet` }
        )
      ).catch(console.error);
    } catch (err) {
      if (err instanceof InsufficientFundsError) {
        throw new ApiError(400, err.message);
      }
      throw err;
    }
  }

  return ok({ ok: true });
});
