import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import { audit, notify } from '@/lib/ledger';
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
              <span style="float:right;font-size:11px;color:#9A8050;text-transform:uppercase;letter-spacing:0.12em;">Compliance Desk</span>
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
              Goltree Brokerage Compliance · Automated KYC update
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
  documentId: z.string().min(1),
  decision: z.enum(['APPROVED', 'REJECTED']),
  note: z.string().trim().max(300).optional(),
});

export const POST = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const { documentId, decision, note } = await parseJson(req, Schema);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://goltree.com';

  const doc = await db.kycDocument.findUnique({
    where: { id: documentId },
    include: { user: { select: { email: true, firstName: true } } },
  });
  if (!doc) throw new ApiError(404, 'KYC document not found.');

  await db.$transaction(async (tx) => {
    await tx.kycDocument.update({
      where: { id: doc.id },
      data: { status: decision, reviewNote: note || null, reviewedAt: new Date() },
    });
    await tx.user.update({
      where: { id: doc.userId },
      data: { kycStatus: decision, kycNote: note || null },
    });
    await notify(
      doc.userId,
      decision === 'APPROVED' ? 'Identity verified' : 'Verification needs attention',
      decision === 'APPROVED'
        ? 'Your KYC verification has been approved. Withdrawals and P2P transfers are now unlocked.'
        : `Your document was rejected${note ? `: ${note}` : '. Please re-upload a clear copy.'}`,
      '/pa/settings/verification',
      tx
    );
    await audit(
      admin.id,
      `ADMIN_KYC_${decision}`,
      { documentId: doc.id, userId: doc.userId, docType: doc.type, note: note || null },
      undefined,
      tx
    );
  });

  const approved = decision === 'APPROVED';
  sendEmail(
    doc.user.email,
    approved
      ? 'Goltree KYC Approved — Full Account Access Unlocked'
      : 'Goltree KYC Verification Needs Attention',
    goltreeEmailHtml(
      approved ? 'Identity Verification Approved' : 'Verification Document Rejected',
      approved
        ? `<p>Hi ${escHtml(
            doc.user.firstName
          )}, your identity verification (${escHtml(
            doc.type
          )}) has been approved.</p><p>Withdrawals, P2P transfers, and higher account limits are now unlocked.</p>`
        : `<p>Hi ${escHtml(doc.user.firstName)}, your submitted document (<strong>${escHtml(
            doc.type
          )}</strong>) could not be approved.</p>${
            note ? `<p><strong>Compliance Note:</strong> ${escHtml(note)}</p>` : ''
          }<p>Please upload a clear, uncropped copy in Verification Settings.</p>`,
      { label: 'View Verification Status', url: `${baseUrl}/pa/settings/verification` }
    )
  ).catch(console.error);

  return ok({ ok: true });
});
