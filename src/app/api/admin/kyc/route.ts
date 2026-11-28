import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import { audit, notify } from '@/lib/ledger';

const Schema = z.object({
  documentId: z.string().min(1),
  decision: z.enum(['APPROVED', 'REJECTED']),
  note: z.string().trim().max(300).optional(),
});

export const POST = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const { documentId, decision, note } = await parseJson(req, Schema);

  const doc = await db.kycDocument.findUnique({ where: { id: documentId } });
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

  return ok({ ok: true });
});
