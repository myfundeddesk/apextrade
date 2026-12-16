import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import { audit, creditAccount, creditWallet, notify } from '@/lib/ledger';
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
              <span style="float:right;font-size:11px;color:#9A8050;text-transform:uppercase;letter-spacing:0.12em;">Treasury Desk</span>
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
              Goltree Brokerage Treasury · Automated transaction receipt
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
  transactionId: z.string().min(1),
  decision: z.enum(['APPROVE', 'REJECT']),
  adminNote: z.string().trim().max(300).optional(),
});

export const POST = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const { transactionId, decision, adminNote } = await parseJson(req, Schema);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://goltree.com';

  const result = await db.$transaction(async (tx) => {
    const row = await tx.transaction.findUnique({
      where: { id: transactionId },
      include: { user: { select: { email: true, firstName: true } } },
    });
    if (!row) throw new ApiError(404, 'Transaction not found.');
    if (row.status !== 'PENDING') throw new ApiError(400, 'Transaction is already processed.');

    if (row.type === 'DEPOSIT') {
      const net = row.amountCents - row.feeCents;
      if (decision === 'APPROVE') {
        if (row.toType === 'ACCOUNT' && row.toId) {
          await creditAccount(tx, row.toId, net);
        } else {
          await creditWallet(tx, row.userId, net);
        }
        await tx.transaction.update({
          where: { id: row.id },
          data: {
            status: 'COMPLETED',
            adminNote: adminNote || null,
            processedById: admin.id,
            processedAt: new Date(),
          },
        });
        await notify(
          row.userId,
          `Deposit approved (${row.reference})`,
          `$${(net / 100).toFixed(2)} has been credited to your balance.`,
          '/pa/payments/history',
          tx
        );
      } else {
        await tx.transaction.update({
          where: { id: row.id },
          data: {
            status: 'REJECTED',
            adminNote: adminNote || null,
            processedById: admin.id,
            processedAt: new Date(),
          },
        });
        await notify(
          row.userId,
          `Deposit rejected (${row.reference})`,
          `Your deposit request was rejected${adminNote ? `: ${adminNote}` : '.'}`,
          '/pa/payments/history',
          tx
        );
      }
      await audit(
        admin.id,
        `ADMIN_DEPOSIT_${decision}`,
        {
          transactionId: row.id,
          reference: row.reference,
          amountCents: row.amountCents,
          adminNote: adminNote || null,
        },
        undefined,
        tx
      );
      return {
        email: row.user.email,
        firstName: row.user.firstName,
        type: 'DEPOSIT' as const,
        reference: row.reference,
        amountUsd: (row.amountCents / 100).toFixed(2),
        netUsd: (net / 100).toFixed(2),
        method: row.method,
      };
    }

    if (row.type === 'WITHDRAWAL') {
      if (decision === 'APPROVE') {
        await tx.transaction.update({
          where: { id: row.id },
          data: {
            status: 'COMPLETED',
            adminNote: adminNote || null,
            processedById: admin.id,
            processedAt: new Date(),
          },
        });
        await notify(
          row.userId,
          `Withdrawal sent (${row.reference})`,
          `Your $${(row.amountCents / 100).toFixed(2)} withdrawal has been processed.`,
          '/pa/payments/history',
          tx
        );
      } else {
        // Refund debited amount back to source
        if (row.fromType === 'ACCOUNT' && row.fromId) {
          await creditAccount(tx, row.fromId, row.amountCents);
        } else {
          await creditWallet(tx, row.userId, row.amountCents);
        }
        await tx.transaction.update({
          where: { id: row.id },
          data: {
            status: 'REJECTED',
            adminNote: adminNote || null,
            processedById: admin.id,
            processedAt: new Date(),
          },
        });
        await notify(
          row.userId,
          `Withdrawal rejected (${row.reference})`,
          `$${(row.amountCents / 100).toFixed(2)} has been refunded to your balance${
            adminNote ? `: ${adminNote}` : '.'
          }`,
          '/pa/payments/history',
          tx
        );
      }
      await audit(
        admin.id,
        `ADMIN_WITHDRAWAL_${decision}`,
        {
          transactionId: row.id,
          reference: row.reference,
          amountCents: row.amountCents,
          adminNote: adminNote || null,
        },
        undefined,
        tx
      );
      return {
        email: row.user.email,
        firstName: row.user.firstName,
        type: 'WITHDRAWAL' as const,
        reference: row.reference,
        amountUsd: (row.amountCents / 100).toFixed(2),
        netUsd: (row.amountCents / 100).toFixed(2),
        method: row.method,
      };
    }

    throw new ApiError(400, `Unsupported transaction type ${row.type}.`);
  });

  const isDeposit = result.type === 'DEPOSIT';
  const approved = decision === 'APPROVE';
  const subject = isDeposit
    ? approved
      ? `Goltree Deposit Approved: $${result.netUsd} (${result.reference})`
      : `Goltree Deposit Rejected (${result.reference})`
    : approved
      ? `Goltree Withdrawal Processed: $${result.amountUsd} (${result.reference})`
      : `Goltree Withdrawal Rejected & Refunded (${result.reference})`;

  const heading = isDeposit
    ? approved
      ? 'Deposit Approved'
      : 'Deposit Rejected'
    : approved
      ? 'Withdrawal Processed'
      : 'Withdrawal Rejected & Refunded';

  const bodyHtml = isDeposit
    ? approved
      ? `<p>Hi ${escHtml(result.firstName)}, your deposit <strong>${escHtml(
          result.reference
        )}</strong> via ${escHtml(result.method)} has been approved.</p><p><strong>Credited Amount:</strong> $${escHtml(
          result.netUsd
        )} USD</p>`
      : `<p>Hi ${escHtml(result.firstName)}, your deposit request <strong>${escHtml(
          result.reference
        )}</strong> ($${escHtml(result.amountUsd)} USD) was rejected.</p>${
          adminNote ? `<p><strong>Reason:</strong> ${escHtml(adminNote)}</p>` : ''
        }`
    : approved
      ? `<p>Hi ${escHtml(result.firstName)}, your withdrawal <strong>${escHtml(
          result.reference
        )}</strong> of <strong>$${escHtml(result.amountUsd)} USD</strong> via ${escHtml(
          result.method
        )} has been processed and dispatched.</p>`
      : `<p>Hi ${escHtml(result.firstName)}, your withdrawal request <strong>${escHtml(
          result.reference
        )}</strong> was rejected and <strong>$${escHtml(
          result.amountUsd
        )} USD</strong> has been refunded to your Goltree balance.</p>${
          adminNote ? `<p><strong>Reason:</strong> ${escHtml(adminNote)}</p>` : ''
        }`;

  sendEmail(
    result.email,
    subject,
    goltreeEmailHtml(heading, bodyHtml, {
      label: 'View Transaction History',
      url: `${baseUrl}/pa/payments/history`,
    })
  ).catch(console.error);

  return ok({ ok: true });
});
