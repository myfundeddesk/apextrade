import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { getRequestMeta, requireAdmin } from '@/lib/auth/session';
import { audit } from '@/lib/ledger';
import { sendEmail } from '@/lib/mail';
import { sendPushToUsers } from '@/lib/push';

export const dynamic = 'force-dynamic';

const BroadcastSchema = z.object({
  action: z.enum(['BROADCAST_NOTIFICATION', 'TEST_EMAIL']),
  audience: z.enum(['ALL', 'VERIFIED', 'UNVERIFIED', 'REAL_TRADERS', 'SPECIFIC_USER']).optional(),
  userId: z.string().optional(),
  email: z.string().email().optional(),
  title: z.string().min(2).max(160).optional(),
  body: z.string().min(2).max(2000).optional(),
  link: z.string().max(300).optional(),
  alsoSendEmail: z.boolean().optional(),
});

function buildBroadcastHtml(title: string, body: string, link?: string) {
  const safeTitle = title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeBody = body.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>');
  const cta = link
    ? `<div style="margin-top:24px"><a href="${link.startsWith('http') ? link : `https://dash.goltree.com${link}`}" style="display:inline-block;background:#C2A773;color:#0C0C0E;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:10px;font-size:14px;">Open Goltree</a></div>`
    : '';
  return `<!doctype html><html><body style="margin:0;padding:32px 16px;background:#0C0C0E;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F5F4F0;">
  <div style="max-width:560px;margin:0 auto;background:#141418;border:1px solid #2A2A32;border-radius:16px;padding:32px;">
    <div style="font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:#C2A773;font-weight:700;margin-bottom:12px;">GOLTREE ANNOUNCEMENT</div>
    <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:#FFFFFF;">${safeTitle}</h1>
    <div style="font-size:15px;line-height:1.65;color:#D4D2CC;">${safeBody}</div>
    ${cta}
    <hr style="border:none;border-top:1px solid #26262E;margin:28px 0 16px;" />
    <div style="font-size:12px;color:#8D8A82;">Goltree Multi-Asset Trading Platform · goltree.com</div>
  </div>
</body></html>`;
}

export const POST = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const data = await parseJson(req, BroadcastSchema);
  const meta = await getRequestMeta();

  if (data.action === 'TEST_EMAIL') {
    const to = data.email || admin.email;
    const html = buildBroadcastHtml(
      'Goltree Email Engine Diagnostic',
      `This is a live Resend deliverability test triggered from the Goltree Admin Command Center by ${admin.email} at ${new Date().toUTCString()}.`
    );
    await sendEmail(
      to,
      'Goltree · Live Email Delivery Test',
      html,
      `Goltree Email Engine Diagnostic triggered by ${admin.email}.`
    );
    await audit(admin.id, 'ADMIN_TEST_EMAIL', { to }, meta.ip);
    return ok({ ok: true, sentTo: to });
  }

  if (!data.title || !data.body) {
    throw new ApiError(400, 'Title and message body are required.');
  }

  const audience = data.audience || 'ALL';
  let recipients: { id: string; email: string }[] = [];

  if (audience === 'SPECIFIC_USER') {
    if (!data.userId) throw new ApiError(400, 'Select a recipient user.');
    const u = await db.user.findUnique({ where: { id: data.userId }, select: { id: true, email: true } });
    if (!u) throw new ApiError(404, 'Recipient user not found.');
    recipients = [u];
  } else if (audience === 'VERIFIED') {
    recipients = await db.user.findMany({ where: { kycStatus: 'APPROVED' }, select: { id: true, email: true } });
  } else if (audience === 'UNVERIFIED') {
    recipients = await db.user.findMany({ where: { kycStatus: { not: 'APPROVED' } }, select: { id: true, email: true } });
  } else if (audience === 'REAL_TRADERS') {
    recipients = await db.user.findMany({
      where: { accounts: { some: { mode: 'REAL' } } },
      select: { id: true, email: true },
    });
  } else {
    recipients = await db.user.findMany({ select: { id: true, email: true } });
  }

  if (recipients.length === 0) {
    throw new ApiError(400, 'No users match the selected audience.');
  }

  await db.notification.createMany({
    data: recipients.map((r) => ({
      userId: r.id,
      title: data.title!,
      body: data.body!,
      link: data.link?.trim() || null,
    })),
  });

  void sendPushToUsers(
    recipients.map((r) => r.id),
    {
      title: data.title!,
      body: data.body!,
      link: data.link?.trim() || undefined,
    }
  ).catch(() => undefined);

  let emailsSent = 0;
  if (data.alsoSendEmail) {
    const html = buildBroadcastHtml(data.title, data.body, data.link);
    for (const r of recipients.slice(0, 50)) {
      try {
        await sendEmail(r.email, `Goltree · ${data.title}`, html, `${data.title}\n\n${data.body}`);
        emailsSent += 1;
      } catch {
        // continue sending remaining recipients
      }
    }
  }

  await audit(
    admin.id,
    'ADMIN_BROADCAST_COMMS',
    { audience, recipientsCount: recipients.length, emailsSent, title: data.title },
    meta.ip
  );

  return ok({ ok: true, notificationsCreated: recipients.length, emailsSent });
});
