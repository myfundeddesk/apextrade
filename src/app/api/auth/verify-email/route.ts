import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { sha256 } from '@/lib/auth/password';
import { getAppUrl } from '@/lib/mail';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get('token')?.trim();
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ? getAppUrl() : url.origin;

  if (!token || token.length < 10) {
    return NextResponse.redirect(new URL('/pa/settings/verification?verified=0&error=missing', baseUrl));
  }

  const row = await db.verificationToken.findUnique({
    where: { tokenHash: sha256(token) },
  });

  if (!row || row.type !== 'EMAIL_VERIFY' || row.usedAt || row.expiresAt < new Date()) {
    return NextResponse.redirect(new URL('/pa/settings/verification?verified=0&error=invalid', baseUrl));
  }

  const now = new Date();
  await db.$transaction([
    db.user.update({
      where: { id: row.userId },
      data: { emailVerifiedAt: now },
    }),
    db.verificationToken.update({
      where: { id: row.id },
      data: { usedAt: now },
    }),
  ]);

  return NextResponse.redirect(new URL('/pa/settings/verification?verified=1', baseUrl));
}
