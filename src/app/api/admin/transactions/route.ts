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

function goltreeEmailHtml(
  title: string,
  bodyHtml: string,
  cta?: { label: string; url: string }
) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
</head>
<body style="margin:0;padding:0;background-color:#0A0A0C;color:#F4F2EC;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0A0A0C;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background-color:#131317;border:1px solid #24242C;border-radius:16px;overflow:hidden;box-shadow:0 18px 48px rgba(0,0,0,0.55);">
          <tr>
            <td style="height:3px;background:linear-gradient(90deg,#947840,#C8AC70,#D8BE86,#C8AC70,#947840);background-color:#C8AC70;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:22px 28px;border-bottom:1px solid #24242C;background-color:#0E0E12;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="font-size:20px;font-weight:800;letter-spacing:-0.03em;color:#F4F2EC;">
                    Gol<span style="color:#C8AC70;">tree</span>
                  </td>
                  <td align="right" style="font-size:11px;font-weight:700;color:#C8AC70;text-transform:uppercase;letter-spacing:0.14em;">
                    Treasury Desk
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 14px;font-size:20px;font-weight:700;line-height:1.3;letter-spacing:-0.02em;color:#F4F2EC;">${escHtml(title)}</h1>
              <div style="font-size:14px;line-height:1.65;color:#A6A298;">${bodyHtml}</div>
              ${
                cta
                  ? `<div style="margin-top:24px;"><a href="${escHtml(cta.url)}" style="display:inline-block;padding:12px 24px;background-color:#C8AC70;color:#0B0B0E;font-weight:700;font-size:13px;text-decoration:none;border-radius:10px;letter-spacing:-0.01em;">${escHtml(cta.label)}</a></div>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#0E0E12;border-top:1px solid #24242C;font-size:11px;line-height:1.5;color:#78746B;">
              Goltree Capital Markets · Institutional Treasury Receipt · Automated notification
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function parseDetailsObj(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

const Schema = z.object({
  transactionId: z.string().min(1),
  decision: z.enum(['APPROVE', 'REJECT']),
  adminNote: z.string().trim().max(300).optional(),
});

export const POST = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const { transactionId, decision, adminNote } = await parseJson(req, Schema);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://dash.goltree.com';

  const result = await db.$transaction(async (tx) => {
    const row = await tx.transaction.findUnique({
      where: { id: transactionId },
      include: { user: { select: { email: true, firstName: true } } },
    });
    if (!row) throw new ApiError(404, 'Transaction not found.');
    if (row.status !== 'PENDING') throw new ApiError(400, 'Transaction is already processed.');

    const details = parseDetailsObj(row.details);
    const inrAmount =
      typeof details.inrAmount === 'number' && Number.isFinite(details.inrAmount)
        ? details.inrAmount
        : null;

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
          externalRef: row.externalRef || null,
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
        externalRef: row.externalRef,
        inrAmount,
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
        externalRef: row.externalRef,
        inrAmount,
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
      ? 'Deposit Approved & Credited'
      : 'Deposit Request Rejected'
    : approved
      ? 'Withdrawal Processed'
      : 'Withdrawal Rejected & Refunded';

  const statusColor = approved ? '#10B981' : '#F43F5E';
  const statusLabel = approved ? 'COMPLETED' : 'REJECTED';

  const receiptRows: Array<[string, string]> = [
    ['Reference', result.reference],
    ['Payment Rail', result.method],
    ['Amount (USD)', `$${isDeposit && approved ? result.netUsd : result.amountUsd} USD`],
  ];
  if (result.inrAmount !== null) {
    receiptRows.push([
      'INR Paid',
      `₹${result.inrAmount.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} INR`,
    ]);
  }
  if (result.externalRef) {
    receiptRows.push(['UTR / Reference', result.externalRef]);
  }
  receiptRows.push(['Status', statusLabel]);

  const receiptTableHtml = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;border-collapse:collapse;background-color:#0E0E12;border:1px solid #24242C;border-radius:10px;overflow:hidden;">
    ${receiptRows
      .map(
        ([label, val], i) => `<tr>
          <td style="padding:10px 14px;${i > 0 ? 'border-top:1px solid #24242C;' : ''}font-size:12px;color:#78746B;font-weight:600;">${escHtml(label)}</td>
          <td align="right" style="padding:10px 14px;${i > 0 ? 'border-top:1px solid #24242C;' : ''}font-size:13px;font-weight:700;font-family:'JetBrains Mono','IBM Plex Mono',ui-monospace,Menlo,monospace;color:${label === 'Status' ? statusColor : '#F4F2EC'};">${escHtml(val)}</td>
        </tr>`
      )
      .join('')}
  </table>`;

  const noteHtml = adminNote
    ? `<div style="margin-top:14px;padding:12px 14px;background-color:#1A1A20;border-left:3px solid #C8AC70;border-radius:6px;font-size:13px;color:#F4F2EC;"><strong style="color:#D8BE86;">Desk Note:</strong> ${escHtml(adminNote)}</div>`
    : '';

  const introHtml = isDeposit
    ? approved
      ? `<p style="margin:0 0 10px;">Hi ${escHtml(result.firstName)}, your deposit has been verified by our treasury desk and <strong>$${escHtml(result.netUsd)} USD</strong> has been credited to your Goltree balance.</p>`
      : `<p style="margin:0 0 10px;">Hi ${escHtml(result.firstName)}, your deposit request <strong>${escHtml(result.reference)}</strong> ($${escHtml(result.amountUsd)} USD) could not be verified and was rejected.</p>`
    : approved
      ? `<p style="margin:0 0 10px;">Hi ${escHtml(result.firstName)}, your withdrawal of <strong>$${escHtml(result.amountUsd)} USD</strong> has been approved and dispatched by our treasury desk.</p>`
      : `<p style="margin:0 0 10px;">Hi ${escHtml(result.firstName)}, your withdrawal request <strong>${escHtml(result.reference)}</strong> was rejected and <strong>$${escHtml(result.amountUsd)} USD</strong> has been refunded to your Goltree balance.</p>`;

  const bodyHtml = `${introHtml}${receiptTableHtml}${noteHtml}`;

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
