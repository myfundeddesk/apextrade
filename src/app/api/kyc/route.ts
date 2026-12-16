import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { db } from '@/lib/db';
import { ApiError, handle, ok } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { notify } from '@/lib/ledger';
import { getAppUrl, sendEmailSafe } from '@/lib/mail';
import { kycStatusEmail } from '@/lib/email/templates';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  const user = await requireUser();
  const docs = await db.kycDocument.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
  });
  return ok({
    kycStatus: user.kycStatus,
    kycNote: user.kycNote,
    documents: docs.map((d) => ({
      id: d.id,
      type: d.type,
      originalName: d.originalName,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      status: d.status,
      reviewNote: d.reviewNote,
      createdAt: d.createdAt.toISOString(),
    })),
  });
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const form = await req.formData();
  const docType = String(form.get('type') || 'ID_FRONT');
  const file = form.get('file');

  if (!(file instanceof File)) {
    throw new ApiError(400, 'Please attach a document file (PNG, JPG, or PDF).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new ApiError(400, 'File must be smaller than 10 MB.');
  }

  const allowedTypes = ['ID_FRONT', 'ID_BACK', 'PROOF_OF_ADDRESS', 'SELFIE'];
  if (!allowedTypes.includes(docType)) {
    throw new ApiError(400, 'Invalid document type.');
  }

  const dir = path.join(process.cwd(), 'storage', 'kyc', user.id);
  await fs.mkdir(dir, { recursive: true });
  const ext = path.extname(file.name) || '.bin';
  const storedName = `${docType}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const fullPath = path.join(dir, storedName);
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(fullPath, buffer);

  const relPath = path.join('kyc', user.id, storedName).replace(/\\/g, '/');

  const doc = await db.$transaction(async (tx) => {
    const created = await tx.kycDocument.create({
      data: {
        userId: user.id,
        type: docType,
        filePath: relPath,
        originalName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        status: 'PENDING',
      },
    });
    await tx.user.update({
      where: { id: user.id },
      data: { kycStatus: 'PENDING' },
    });
    return created;
  });

  await notify(
    user.id,
    'Verification document received',
    `Your ${docType.replace(/_/g, ' ').toLowerCase()} was uploaded and is pending compliance review.`,
    '/pa/settings/verification'
  );

  const kycMail = kycStatusEmail({
    firstName: user.firstName,
    status: 'PENDING',
    docType: docType.replace(/_/g, ' '),
    note: 'Your verification document has been received and is pending compliance review.',
    verificationUrl: `${getAppUrl()}/pa/settings/verification`,
  });
  await sendEmailSafe({
    to: user.email,
    subject: kycMail.subject,
    html: kycMail.html,
    text: kycMail.text,
  });

  return ok({ document: doc }, { status: 201 });
});
