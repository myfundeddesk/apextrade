import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireUser } from '@/lib/auth/session';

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

  if (data.ticketId) {
    const ticket = await db.supportTicket.findFirst({
      where: user.role === 'ADMIN' ? { id: data.ticketId } : { id: data.ticketId, userId: user.id },
    });
    if (!ticket) throw new ApiError(404, 'Ticket not found.');

    const msg = await db.$transaction(async (tx) => {
      const m = await tx.ticketMessage.create({
        data: {
          ticketId: ticket.id,
          authorId: user.id,
          isStaff: user.role === 'ADMIN',
          body: data.body,
        },
      });
      await tx.supportTicket.update({
        where: { id: ticket.id },
        data: { status: user.role === 'ADMIN' ? 'AWAITING_CLIENT' : 'OPEN' },
      });
      return m;
    });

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

  return ok({ ticket }, { status: 201 });
});
