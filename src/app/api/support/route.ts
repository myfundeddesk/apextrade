import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';
import { getAppUrl, sendEmailSafe } from '@/lib/mail';
import { adminNoticeEmail, supportTicketEmail } from '@/lib/email/templates';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  const user = await requireUser();
  const tickets = await db.supportTicket.findMany({
    where: user.role === 'ADMIN' ? {} : { userId: user.id },
    include: {
      user: { select: { email: true, firstName: true, lastName: true } },
      messages: {
        include: { author: { select: { firstName: true, lastName: true, role: true } } },
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });
  return ok({ tickets });
});

const PostSchema = z.object({
  ticketId: z.string().optional(),
  subject: z.string().trim().min(3).max(120).optional(),
  category: z
    .enum(['ACCOUNT', 'DEPOSIT', 'WITHDRAWAL', 'TRADING', 'VERIFICATION', 'VPS', 'PARTNERSHIP', 'OTHER'])
    .optional(),
  priority: z.enum(['NORMAL', 'HIGH']).optional(),
  body: z.string().trim().min(2).max(2000),
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const data = await parseJson(req, PostSchema);

  const adminEmail =
    process.env.ADMIN_ALLOW_EMAILS?.split(',')[0]?.trim() || 'goltree2@gmail.com';
  const baseUrl = getAppUrl();

  if (data.ticketId) {
    const ticket = await db.supportTicket.findFirst({
      where: user.role === 'ADMIN' ? { id: data.ticketId } : { id: data.ticketId, userId: user.id },
      include: {
        user: { select: { email: true, firstName: true, lastName: true } },
      },
    });
    if (!ticket) throw new ApiError(404, 'Ticket not found.');

    const isStaffReply = user.role === 'ADMIN';
    const nextStatus = isStaffReply ? 'AWAITING_CLIENT' : 'OPEN';

    const msg = await db.$transaction(async (tx) => {
      const m = await tx.ticketMessage.create({
        data: {
          ticketId: ticket.id,
          authorId: user.id,
          isStaff: isStaffReply,
          body: data.body,
        },
      });
      await tx.supportTicket.update({
        where: { id: ticket.id },
        data: { status: nextStatus },
      });
      return m;
    });

    if (isStaffReply) {
      const userMail = supportTicketEmail({
        firstName: ticket.user.firstName,
        ticketNumber: ticket.number,
        subject: ticket.subject,
        status: nextStatus,
        messageBody: data.body,
        isStaffReply: true,
        supportUrl: `${baseUrl}/pa/support`,
      });
      await sendEmailSafe({
        to: ticket.user.email,
        subject: userMail.subject,
        html: userMail.html,
        text: userMail.text,
      });
    } else {
      const adminMail = adminNoticeEmail({
        firstName: 'Goltree Support Desk',
        title: `Client Reply on Ticket #${ticket.number}`,
        body: `Client: ${user.firstName} ${user.lastName} (${user.email})\nSubject: ${ticket.subject}\n\n${data.body}`,
        ctaUrl: `${baseUrl}/admin`,
        ctaLabel: 'Open Admin Desk',
      });
      await sendEmailSafe({
        to: adminEmail,
        subject: adminMail.subject,
        html: adminMail.html,
        text: adminMail.text,
      });
    }

    return ok({ message: msg }, { status: 201 });
  }

  if (!data.subject) throw new ApiError(400, 'Subject is required.');
  const number = 10000 + Math.floor(Math.random() * 89999);
  const ticket = await db.supportTicket.create({
    data: {
      number,
      userId: user.id,
      subject: data.subject,
      category: data.category || 'OTHER',
      priority: data.priority || 'NORMAL',
      messages: {
        create: {
          authorId: user.id,
          isStaff: false,
          body: data.body,
        },
      },
    },
    include: { messages: true },
  });

  const clientMail = supportTicketEmail({
    firstName: user.firstName,
    ticketNumber: ticket.number,
    subject: ticket.subject,
    status: ticket.status,
    messageBody: data.body,
    isStaffReply: false,
    supportUrl: `${baseUrl}/pa/support`,
  });
  await sendEmailSafe({
    to: user.email,
    subject: clientMail.subject,
    html: clientMail.html,
    text: clientMail.text,
  });

  const adminMail = adminNoticeEmail({
    firstName: 'Goltree Support Desk',
    title: `New Support Ticket #${ticket.number}`,
    body: `Client: ${user.firstName} ${user.lastName} (${user.email})\nSubject: ${ticket.subject}\nCategory: ${ticket.category} | Priority: ${ticket.priority}\n\n${data.body}`,
    ctaUrl: `${baseUrl}/admin`,
    ctaLabel: 'Review Ticket in Admin',
  });
  await sendEmailSafe({
    to: adminEmail,
    subject: adminMail.subject,
    html: adminMail.html,
    text: adminMail.text,
  });

  return ok({ ticket }, { status: 201 });
});
