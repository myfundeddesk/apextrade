import { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError, handle, ok, parseJson } from '@/lib/api';
import { requireAdmin } from '@/lib/auth/session';
import { audit, notify } from '@/lib/ledger';
import { closePosition, modifyPosition } from '@/lib/trading/engine';
import { sendEmail } from '@/lib/mail';
import { LEVERAGE_OPTIONS } from '@/lib/types';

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
              <span style="float:right;font-size:11px;color:#9A8050;text-transform:uppercase;letter-spacing:0.12em;">Operations Desk</span>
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
              Goltree Brokerage Operations · Automated client communication
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

const AccountTypeEnum = z.enum(['STANDARD', 'STANDARD_CENT', 'PRO', 'RAW_SPREAD', 'ZERO']);
const AccountModeEnum = z.enum(['REAL', 'DEMO']);

const Schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('FORCE_CLOSE_POSITION'),
    positionId: z.string().min(1),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal('FORCE_CLOSE_ALL_USER_POSITIONS'),
    userId: z.string().min(1),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal('MODIFY_POSITION'),
    positionId: z.string().min(1),
    stopLoss: z.number().positive().nullable(),
    takeProfit: z.number().positive().nullable(),
  }),
  z.object({
    action: z.literal('CANCEL_PENDING_ORDER'),
    orderId: z.string().min(1),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal('TOGGLE_INSTRUMENT'),
    symbol: z.string().min(1),
    enabled: z.boolean().optional(),
    baseSpread: z.number().min(0).optional(),
    minLot: z.number().positive().optional(),
    maxLot: z.number().positive().optional(),
  }),
  z.object({
    action: z.literal('UPDATE_PAYMENT_METHOD'),
    id: z.string().min(1),
    depositEnabled: z.boolean().optional(),
    withdrawEnabled: z.boolean().optional(),
    minCents: z.number().int().min(0).optional(),
    maxCents: z.number().int().min(100).optional(),
    feePercent: z.number().min(0).max(20).optional(),
    processingTime: z.string().trim().max(60).optional(),
  }),
  z.object({
    action: z.literal('UPDATE_TICKET_STATUS'),
    ticketId: z.string().min(1),
    status: z.enum(['OPEN', 'IN_PROGRESS', 'AWAITING_CLIENT', 'RESOLVED', 'CLOSED']),
  }),
  z.object({
    action: z.literal('REPLY_TICKET'),
    ticketId: z.string().min(1),
    body: z.string().trim().min(1).max(3000),
    status: z.enum(['OPEN', 'IN_PROGRESS', 'AWAITING_CLIENT', 'RESOLVED', 'CLOSED']).optional(),
  }),
  z.object({
    action: z.literal('CREATE_USER_ACCOUNT'),
    userId: z.string().min(1),
    mode: AccountModeEnum,
    type: AccountTypeEnum,
    leverage: z.number().int(),
    initialBalanceUsd: z.number().min(0).max(100_000_000).optional(),
    nickname: z.string().trim().max(40).optional(),
  }),
  z.object({
    action: z.literal('UPDATE_TRADING_ACCOUNT'),
    accountId: z.string().min(1),
    balanceUsd: z.number().min(0).max(100_000_000).optional(),
    leverage: z.number().int().optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED', 'ARCHIVED']).optional(),
    type: AccountTypeEnum.optional(),
    mode: AccountModeEnum.optional(),
    nickname: z.string().trim().max(40).nullable().optional(),
  }),
  z.object({
    action: z.literal('BROADCAST_NOTIFICATION'),
    targetUserId: z.string().min(1), // 'ALL' or specific userId
    title: z.string().trim().min(2).max(100),
    body: z.string().trim().min(2).max(500),
    sendEmail: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('EMAIL_USER'),
    userId: z.string().min(1),
    subject: z.string().trim().min(2).max(150),
    body: z.string().trim().min(2).max(4000),
    alsoNotify: z.boolean().optional(),
  }),
]);

export const POST = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const data = await parseJson(req, Schema);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://goltree.com';

  if (data.action === 'FORCE_CLOSE_POSITION') {
    const pos = await db.position.findUnique({
      where: { id: data.positionId },
      include: {
        account: {
          select: {
            userId: true,
            number: true,
            user: { select: { email: true } },
          },
        },
      },
    });
    const closed = await closePosition(data.positionId, { userId: null, reason: 'MANUAL' });
    if (pos) {
      await notify(
        pos.account.userId,
        `Position #${closed.ticket} (${closed.symbol}) force-closed`,
        `An administrator closed your position on account #${pos.account.number}${
          data.reason ? `: ${data.reason}` : '.'
        }`,
        '/webtrading'
      );
      const pnlSign = closed.profitCents >= 0 ? '+' : '-';
      const pnlUsd = `${pnlSign}$${(Math.abs(closed.profitCents) / 100).toFixed(2)}`;
      sendEmail(
        pos.account.user.email,
        `Goltree Position #${closed.ticket} (${closed.symbol}) Closed by Risk Desk`,
        goltreeEmailHtml(
          `Position #${closed.ticket} Force-Closed`,
          `<p>An administrator closed your <strong>${escHtml(closed.symbol)}</strong> position on trading account <strong>#${pos.account.number}</strong>.</p><p><strong>Realized PnL:</strong> ${escHtml(
            pnlUsd
          )}${data.reason ? `<br/><strong>Reason:</strong> ${escHtml(data.reason)}` : ''}</p>`,
          { label: 'View Order History', url: `${baseUrl}/pa/order-history` }
        )
      ).catch(console.error);
    }
    await audit(admin.id, 'ADMIN_FORCE_CLOSE', {
      ticket: closed.ticket,
      symbol: closed.symbol,
      profitCents: closed.profitCents,
      reason: data.reason || null,
    });
    return ok({ ok: true, position: closed });
  }

  if (data.action === 'FORCE_CLOSE_ALL_USER_POSITIONS') {
    const targetUser = await db.user.findUnique({ where: { id: data.userId } });
    if (!targetUser) throw new ApiError(404, 'User not found.');
    const openPositions = await db.position.findMany({
      where: { status: 'OPEN', account: { userId: targetUser.id } },
      select: { id: true, ticket: true, symbol: true },
    });
    let closedCount = 0;
    let totalProfitCents = 0;
    for (const p of openPositions) {
      try {
        const closed = await closePosition(p.id, { userId: null, reason: 'MANUAL' });
        closedCount++;
        totalProfitCents += closed.profitCents;
      } catch {
        // Ignore if already closed concurrently
      }
    }
    if (closedCount > 0) {
      await notify(
        targetUser.id,
        `${closedCount} position(s) closed by administrator`,
        `An administrator closed ${closedCount} open position(s) across your accounts${
          data.reason ? `: ${data.reason}` : '.'
        }`,
        '/pa/order-history'
      );
      const sign = totalProfitCents >= 0 ? '+' : '-';
      sendEmail(
        targetUser.email,
        `Goltree Notice: ${closedCount} Position(s) Closed by Risk Desk`,
        goltreeEmailHtml(
          `${closedCount} Open Position(s) Closed`,
          `<p>An administrator force-closed <strong>${closedCount}</strong> open position(s) on your Goltree accounts.</p><p><strong>Net Realized PnL:</strong> ${sign}$${(
            Math.abs(totalProfitCents) / 100
          ).toFixed(2)}${data.reason ? `<br/><strong>Reason:</strong> ${escHtml(data.reason)}` : ''}</p>`,
          { label: 'Review Order History', url: `${baseUrl}/pa/order-history` }
        )
      ).catch(console.error);
    }
    await audit(admin.id, 'ADMIN_FORCE_CLOSE_ALL', {
      targetUserId: targetUser.id,
      email: targetUser.email,
      closedCount,
      totalProfitCents,
      reason: data.reason || null,
    });
    return ok({ ok: true, closedCount, totalProfitCents });
  }

  if (data.action === 'MODIFY_POSITION') {
    const updated = await modifyPosition(data.positionId, null, data.stopLoss, data.takeProfit);
    const acc = await db.tradingAccount.findUnique({
      where: { id: updated.accountId },
      select: { userId: true, number: true },
    });
    if (acc) {
      await notify(
        acc.userId,
        `Position #${updated.ticket} (${updated.symbol}) SL/TP updated`,
        `Administrator set SL: ${data.stopLoss ?? 'None'} · TP: ${data.takeProfit ?? 'None'} on account #${acc.number}.`,
        '/webtrading'
      );
    }
    await audit(admin.id, 'ADMIN_MODIFY_POSITION', {
      positionId: updated.id,
      ticket: updated.ticket,
      symbol: updated.symbol,
      stopLoss: data.stopLoss,
      takeProfit: data.takeProfit,
    });
    return ok({ ok: true, position: updated });
  }

  if (data.action === 'CANCEL_PENDING_ORDER') {
    const order = await db.pendingOrder.findUnique({
      where: { id: data.orderId },
      include: { account: { select: { userId: true, number: true } } },
    });
    if (!order) throw new ApiError(404, 'Pending order not found.');
    if (order.status !== 'PENDING') throw new ApiError(400, 'Order is no longer pending.');
    const updated = await db.pendingOrder.update({
      where: { id: order.id },
      data: { status: 'CANCELLED', rejectReason: data.reason || 'Cancelled by admin' },
    });
    await notify(
      order.account.userId,
      `Order #${order.ticket} (${order.symbol}) cancelled`,
      `Your pending ${order.side} ${order.orderType} order on account #${order.account.number} was cancelled${
        data.reason ? `: ${data.reason}` : '.'
      }`,
      '/webtrading'
    );
    await audit(admin.id, 'ADMIN_CANCEL_ORDER', {
      orderId: order.id,
      ticket: order.ticket,
      symbol: order.symbol,
      reason: data.reason || null,
    });
    return ok({ ok: true, order: updated });
  }

  if (data.action === 'TOGGLE_INSTRUMENT') {
    const inst = await db.instrument.update({
      where: { symbol: data.symbol },
      data: {
        ...(data.enabled !== undefined ? { enabled: data.enabled } : {}),
        ...(data.baseSpread !== undefined ? { baseSpread: data.baseSpread } : {}),
        ...(data.minLot !== undefined ? { minLot: data.minLot } : {}),
        ...(data.maxLot !== undefined ? { maxLot: data.maxLot } : {}),
      },
    });
    await audit(admin.id, 'ADMIN_UPDATE_INSTRUMENT', {
      symbol: data.symbol,
      enabled: data.enabled,
      baseSpread: data.baseSpread,
      minLot: data.minLot,
      maxLot: data.maxLot,
    });
    return ok({ ok: true, instrument: inst });
  }

  if (data.action === 'UPDATE_PAYMENT_METHOD') {
    const pm = await db.paymentMethod.update({
      where: { id: data.id },
      data: {
        ...(data.depositEnabled !== undefined ? { depositEnabled: data.depositEnabled } : {}),
        ...(data.withdrawEnabled !== undefined ? { withdrawEnabled: data.withdrawEnabled } : {}),
        ...(data.minCents !== undefined ? { minCents: data.minCents } : {}),
        ...(data.maxCents !== undefined ? { maxCents: data.maxCents } : {}),
        ...(data.feePercent !== undefined ? { feePercent: data.feePercent } : {}),
        ...(data.processingTime !== undefined ? { processingTime: data.processingTime } : {}),
      },
    });
    await audit(admin.id, 'ADMIN_UPDATE_PAYMENT_METHOD', {
      id: data.id,
      depositEnabled: data.depositEnabled,
      withdrawEnabled: data.withdrawEnabled,
      minCents: data.minCents,
      maxCents: data.maxCents,
      feePercent: data.feePercent,
    });
    return ok({ ok: true, paymentMethod: pm });
  }

  if (data.action === 'UPDATE_TICKET_STATUS') {
    const ticket = await db.supportTicket.findUnique({ where: { id: data.ticketId } });
    if (!ticket) throw new ApiError(404, 'Ticket not found.');
    const updated = await db.supportTicket.update({
      where: { id: data.ticketId },
      data: { status: data.status },
    });
    await notify(
      ticket.userId,
      `Support ticket #${ticket.number} updated`,
      `Status changed to ${data.status}.`,
      '/pa/support'
    );
    await audit(admin.id, 'ADMIN_UPDATE_TICKET', {
      ticketId: data.ticketId,
      number: ticket.number,
      status: data.status,
    });
    return ok({ ok: true, ticket: updated });
  }

  if (data.action === 'REPLY_TICKET') {
    const ticket = await db.supportTicket.findUnique({
      where: { id: data.ticketId },
      include: { user: { select: { email: true, firstName: true } } },
    });
    if (!ticket) throw new ApiError(404, 'Ticket not found.');
    const nextStatus = data.status ?? 'IN_PROGRESS';
    const msg = await db.$transaction(async (tx) => {
      const created = await tx.ticketMessage.create({
        data: {
          ticketId: ticket.id,
          authorId: admin.id,
          isStaff: true,
          body: data.body,
        },
      });
      await tx.supportTicket.update({
        where: { id: ticket.id },
        data: { status: nextStatus },
      });
      await notify(
        ticket.userId,
        `New staff reply on ticket #${ticket.number}`,
        data.body.slice(0, 140),
        '/pa/support',
        tx
      );
      await audit(
        admin.id,
        'ADMIN_REPLY_TICKET',
        { ticketId: ticket.id, number: ticket.number, status: nextStatus },
        undefined,
        tx
      );
      return created;
    });

    sendEmail(
      ticket.user.email,
      `Goltree Support Reply [Ticket #${ticket.number}]: ${ticket.subject}`,
      goltreeEmailHtml(
        `Support Reply on Ticket #${ticket.number}`,
        `<p>Hi ${escHtml(ticket.user.firstName)}, our support team replied to your ticket <strong>${escHtml(
          ticket.subject
        )}</strong>:</p><blockquote style="margin:14px 0;padding:12px 16px;border-left:3px solid #C2A773;background:#0C0C0E;border-radius:8px;color:#F4F4F5;white-space:pre-wrap;">${escHtml(
          data.body
        )}</blockquote><p><strong>Ticket Status:</strong> ${escHtml(nextStatus)}</p>`,
        { label: 'View Ticket in Portal', url: `${baseUrl}/pa/support` }
      )
    ).catch(console.error);

    return ok({ ok: true, message: msg });
  }

  if (data.action === 'CREATE_USER_ACCOUNT') {
    const targetUser = await db.user.findUnique({ where: { id: data.userId } });
    if (!targetUser) throw new ApiError(404, 'User not found.');
    if (!LEVERAGE_OPTIONS.includes(data.leverage as (typeof LEVERAGE_OPTIONS)[number])) {
      throw new ApiError(400, 'Invalid leverage selection.');
    }

    let number = 20_000_000 + Math.floor(Math.random() * 79_999_999);
    for (let i = 0; i < 10; i++) {
      const exists = await db.tradingAccount.findUnique({ where: { number } });
      if (!exists) break;
      number = 20_000_000 + Math.floor(Math.random() * 79_999_999);
    }

    const balanceCents = Math.round((data.initialBalanceUsd ?? 0) * 100);
    const created = await db.tradingAccount.create({
      data: {
        userId: targetUser.id,
        number,
        mode: data.mode,
        type: data.type,
        leverage: data.leverage,
        balanceCents,
        nickname: data.nickname || null,
        status: 'ACTIVE',
      },
    });

    await notify(
      targetUser.id,
      `New ${data.mode} trading account #${created.number} created`,
      `An administrator created a ${data.type} (${data.mode}) trading account with 1:${data.leverage} leverage${
        balanceCents > 0 ? ` and $${(balanceCents / 100).toFixed(2)} starting balance` : ''
      }.`,
      '/pa/trading/accounts'
    );
    await audit(admin.id, 'ADMIN_CREATE_ACCOUNT', {
      targetUserId: targetUser.id,
      email: targetUser.email,
      accountId: created.id,
      number: created.number,
      mode: data.mode,
      type: data.type,
      leverage: data.leverage,
      balanceUsd: balanceCents / 100,
    });
    sendEmail(
      targetUser.email,
      `New Goltree ${data.mode} Trading Account #${created.number} Ready`,
      goltreeEmailHtml(
        `Trading Account #${created.number} Created`,
        `<p>An administrator provisioned a new <strong>${escHtml(data.mode)}</strong> (${escHtml(
          data.type
        )}) trading account for you.</p><p><strong>Account #:</strong> ${
          created.number
        }<br/><strong>Leverage:</strong> 1:${data.leverage}<br/><strong>Balance:</strong> $${(
          balanceCents / 100
        ).toFixed(2)}</p>`,
        { label: 'Open Trading Terminal', url: `${baseUrl}/webtrading` }
      )
    ).catch(console.error);

    return ok({ ok: true, account: created }, { status: 201 });
  }

  if (data.action === 'UPDATE_TRADING_ACCOUNT') {
    const acc = await db.tradingAccount.findUnique({ where: { id: data.accountId } });
    if (!acc) throw new ApiError(404, 'Trading account not found.');
    if (
      data.leverage !== undefined &&
      !LEVERAGE_OPTIONS.includes(data.leverage as (typeof LEVERAGE_OPTIONS)[number])
    ) {
      throw new ApiError(400, 'Invalid leverage.');
    }
    const updated = await db.tradingAccount.update({
      where: { id: acc.id },
      data: {
        ...(data.balanceUsd !== undefined ? { balanceCents: Math.round(data.balanceUsd * 100) } : {}),
        ...(data.leverage !== undefined ? { leverage: data.leverage } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.type !== undefined ? { type: data.type } : {}),
        ...(data.mode !== undefined ? { mode: data.mode } : {}),
        ...(data.nickname !== undefined ? { nickname: data.nickname || null } : {}),
      },
    });
    await notify(
      acc.userId,
      `Account #${acc.number} updated`,
      `An administrator updated your account settings${
        data.balanceUsd !== undefined ? ` (Balance: $${data.balanceUsd.toFixed(2)})` : ''
      }${data.status !== undefined ? ` (Status: ${data.status})` : ''}.`,
      '/pa/trading/accounts'
    );
    await audit(admin.id, 'ADMIN_UPDATE_ACCOUNT', {
      accountId: acc.id,
      number: acc.number,
      balanceUsd: data.balanceUsd,
      leverage: data.leverage,
      status: data.status,
      type: data.type,
      mode: data.mode,
      nickname: data.nickname,
    });
    return ok({ ok: true, account: updated });
  }

  if (data.action === 'BROADCAST_NOTIFICATION') {
    if (data.targetUserId === 'ALL') {
      const allUsers = await db.user.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true, email: true },
      });
      await db.notification.createMany({
        data: allUsers.map((u) => ({
          userId: u.id,
          title: data.title,
          body: data.body,
          link: '/pa/trading/accounts',
        })),
      });
      if (data.sendEmail) {
        const html = goltreeEmailHtml(
          data.title,
          `<p style="white-space:pre-wrap;">${escHtml(data.body)}</p>`,
          { label: 'Open Goltree Portal', url: `${baseUrl}/pa/trading/accounts` }
        );
        Promise.allSettled(
          allUsers.map((u) => sendEmail(u.email, `Goltree Notice: ${data.title}`, html, data.body))
        ).catch(console.error);
      }
      await audit(admin.id, 'ADMIN_BROADCAST_ALL', {
        count: allUsers.length,
        title: data.title,
        sendEmail: Boolean(data.sendEmail),
      });
      return ok({ ok: true, sentCount: allUsers.length });
    }
    const target = await db.user.findUnique({ where: { id: data.targetUserId } });
    if (!target) throw new ApiError(404, 'User not found.');
    await notify(target.id, data.title, data.body, '/pa/trading/accounts');
    if (data.sendEmail) {
      sendEmail(
        target.email,
        `Goltree Notice: ${data.title}`,
        goltreeEmailHtml(
          data.title,
          `<p style="white-space:pre-wrap;">${escHtml(data.body)}</p>`,
          { label: 'Open Goltree Portal', url: `${baseUrl}/pa/trading/accounts` }
        ),
        data.body
      ).catch(console.error);
    }
    await audit(admin.id, 'ADMIN_NOTIFY_USER', {
      targetUserId: target.id,
      title: data.title,
      sendEmail: Boolean(data.sendEmail),
    });
    return ok({ ok: true, sentCount: 1 });
  }

  if (data.action === 'EMAIL_USER') {
    const target = await db.user.findUnique({ where: { id: data.userId } });
    if (!target) throw new ApiError(404, 'User not found.');
    await sendEmail(
      target.email,
      data.subject,
      goltreeEmailHtml(
        data.subject,
        `<p>Hi ${escHtml(target.firstName)},</p><div style="white-space:pre-wrap;margin-top:10px;">${escHtml(
          data.body
        )}</div>`,
        { label: 'Go to Goltree', url: `${baseUrl}/pa/trading/accounts` }
      ),
      data.body
    );
    if (data.alsoNotify ?? true) {
      await notify(target.id, data.subject, data.body.slice(0, 180), '/pa/trading/accounts');
    }
    await audit(admin.id, 'ADMIN_EMAIL_USER', {
      targetUserId: target.id,
      email: target.email,
      subject: data.subject,
    });
    return ok({ ok: true });
  }

  throw new ApiError(400, 'Unsupported admin action.');
});
