import 'server-only';

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

interface DetailRow {
  label: string;
  value: string;
  highlight?: 'gold' | 'green' | 'red';
}

interface LayoutOptions {
  preheader: string;
  eyebrow: string;
  title: string;
  greeting: string;
  intro: string;
  rows?: DetailRow[];
  bodyParagraphs?: string[];
  callout?: string | null;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  securityNote?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMoney(amountUsd: number, signed = false): string {
  const abs = Math.abs(amountUsd).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (!signed) return `$${abs}`;
  if (amountUsd > 0) return `+$${abs}`;
  if (amountUsd < 0) return `-$${abs}`;
  return `$${abs}`;
}

function sanitizeUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

function renderGoltreeEmail(opts: LayoutOptions): { html: string; text: string } {
  const rows = opts.rows ?? [];
  const paragraphs = opts.bodyParagraphs ?? [];
  const safeCtaUrl = sanitizeUrl(opts.ctaUrl);

  const rowsHtml = rows.length
    ? `
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:24px 0;border-collapse:collapse;background-color:#0C0C0E;border:1px solid #2A251D;border-radius:10px;overflow:hidden;">
        ${rows
          .map((row, idx) => {
            const valueColor =
              row.highlight === 'gold'
                ? '#C2A773'
                : row.highlight === 'green'
                  ? '#4ADE80'
                  : row.highlight === 'red'
                    ? '#F87171'
                    : '#F1F0EC';
            const borderTop = idx === 0 ? '' : 'border-top:1px solid #1E1E24;';
            return `
              <tr>
                <td style="padding:12px 16px;${borderTop}font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:18px;letter-spacing:0.04em;text-transform:uppercase;color:#9A8050;width:40%;vertical-align:top;">
                  ${escapeHtml(row.label)}
                </td>
                <td style="padding:12px 16px;${borderTop}font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:13px;line-height:20px;font-weight:600;color:${valueColor};text-align:right;word-break:break-word;vertical-align:top;">
                  ${escapeHtml(row.value)}
                </td>
              </tr>`;
          })
          .join('')}
      </table>`
    : '';

  const bodyHtml = paragraphs
    .filter((p) => p.trim().length > 0)
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:22px;color:#D6D3CC;">${escapeHtml(p).replace(/\n/g, '<br />')}</p>`
    )
    .join('');

  const calloutHtml = opts.callout
    ? `
      <div style="margin:20px 0;padding:14px 16px;background-color:#0C0C0E;border-left:3px solid #C2A773;border-radius:6px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:13px;line-height:20px;color:#E5E2DA;">
        ${escapeHtml(opts.callout).replace(/\n/g, '<br />')}
      </div>`
    : '';

  const ctaHtml =
    safeCtaUrl && opts.ctaLabel
      ? `
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 8px;">
          <tr>
            <td align="center" bgcolor="#C2A773" style="border-radius:8px;background:linear-gradient(135deg,#C2A773 0%,#9A8050 100%);">
              <a href="${escapeHtml(safeCtaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 26px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#0C0C0E;text-decoration:none;border-radius:8px;">
                ${escapeHtml(opts.ctaLabel)}
              </a>
            </td>
          </tr>
        </table>
        <p style="margin:10px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;line-height:17px;color:#8E8B84;word-break:break-all;">
          If the button does not open, copy this link: <a href="${escapeHtml(safeCtaUrl)}" style="color:#C2A773;text-decoration:underline;">${escapeHtml(safeCtaUrl)}</a>
        </p>`
      : '';

  const securityNote =
    opts.securityNote ||
    'Goltree will never ask for your password, 2FA authenticator codes, or private keys via email.';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="dark" />
  <title>${escapeHtml(opts.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0C0C0E;color:#F1F0EC;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
    ${escapeHtml(opts.preheader)}
  </div>
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#0C0C0E;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;background-color:#141418;border:1px solid #2A251D;border-radius:14px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.45);">
          <!-- Top Champagne Gold Accent -->
          <tr>
            <td style="height:3px;background:linear-gradient(90deg,#9A8050 0%,#C2A773 50%,#9A8050 100%);font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <!-- Goltree Header -->
          <tr>
            <td style="padding:26px 32px 20px;border-bottom:1px solid #222229;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:24px;font-weight:700;letter-spacing:-0.02em;color:#F1F0EC;">
                    Gol<span style="color:#C2A773;">tree</span>
                  </td>
                  <td align="right" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:10px;font-weight:600;letter-spacing:0.16em;text-transform:uppercase;color:#9A8050;">
                    ${escapeHtml(opts.eyebrow)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Main Body -->
          <tr>
            <td style="padding:30px 32px 28px;">
              <h1 style="margin:0 0 14px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:21px;line-height:28px;font-weight:700;letter-spacing:-0.01em;color:#F1F0EC;">
                ${escapeHtml(opts.title)}
              </h1>
              <p style="margin:0 0 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:22px;color:#F1F0EC;">
                ${escapeHtml(opts.greeting)}
              </p>
              <p style="margin:0 0 18px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:22px;color:#D6D3CC;">
                ${escapeHtml(opts.intro)}
              </p>
              ${rowsHtml}
              ${bodyHtml}
              ${calloutHtml}
              ${ctaHtml}
            </td>
          </tr>
          <!-- Security Footer -->
          <tr>
            <td style="padding:20px 32px 24px;background-color:#0C0C0E;border-top:1px solid #222229;">
              <p style="margin:0 0 8px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;line-height:17px;color:#9A8050;">
                Security Notice: ${escapeHtml(securityNote)}
              </p>
              <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;line-height:17px;color:#74726D;">
                © 2026 Goltree · Automated transactional notification. CFDs are complex instruments and carry a high risk of losing money rapidly due to leverage.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines: string[] = [
    `GOLTREE — ${opts.eyebrow.toUpperCase()}`,
    opts.title,
    '',
    opts.greeting,
    '',
    opts.intro,
  ];

  if (rows.length) {
    textLines.push('');
    for (const r of rows) {
      textLines.push(`${r.label}: ${r.value}`);
    }
  }

  for (const p of paragraphs) {
    if (p.trim()) {
      textLines.push('', p.trim());
    }
  }

  if (opts.callout) {
    textLines.push('', opts.callout);
  }

  if (safeCtaUrl && opts.ctaLabel) {
    textLines.push('', `${opts.ctaLabel}: ${safeCtaUrl}`);
  }

  textLines.push('', `Security Notice: ${securityNote}`, '© 2026 Goltree');

  return { html, text: textLines.join('\n') };
}

/* -------------------------------------------------------------------------- */
/* 1. Welcome + Email Verification                                            */
/* -------------------------------------------------------------------------- */
export function welcomeVerifyEmail(params: {
  firstName: string;
  demoNumber: number | string;
  verifyUrl: string;
}): RenderedEmail {
  const subject = 'Welcome to Goltree — Verify your email address';
  const { html, text } = renderGoltreeEmail({
    preheader: 'Verify your Goltree email and activate your $10,000 Demo trading account.',
    eyebrow: 'Account Onboarding',
    title: 'Welcome to Goltree',
    greeting: `Dear ${params.firstName},`,
    intro:
      'Your Goltree client profile is now active, and your $10,000 Demo trading account has been provisioned. Please verify your email address within 24 hours to secure your account and unlock full verification.',
    rows: [
      { label: 'Demo Account', value: `#${params.demoNumber}`, highlight: 'gold' },
      { label: 'Demo Balance', value: '$10,000.00 USD', highlight: 'green' },
      { label: 'Account Type', value: 'Standard · 1:500 Leverage' },
    ],
    ctaLabel: 'Verify Email Address',
    ctaUrl: params.verifyUrl,
  });
  return { subject, html, text };
}

/* -------------------------------------------------------------------------- */
/* 2. Login Alert                                                             */
/* -------------------------------------------------------------------------- */
export function loginAlertEmail(params: {
  firstName: string;
  ip: string;
  userAgent: string;
  timeUtc: string;
  dashboardUrl: string;
}): RenderedEmail {
  const subject = 'Goltree Security Alert — New Sign-In Detected';
  const { html, text } = renderGoltreeEmail({
    preheader: `New sign-in to your Goltree account from ${params.ip}.`,
    eyebrow: 'Security Alert',
    title: 'New Sign-In to Your Account',
    greeting: `Dear ${params.firstName},`,
    intro:
      'A new session was just signed in to your Goltree Personal Area. If this was you, no action is required. If you do not recognize this activity, reset your password and enable two-factor authentication immediately.',
    rows: [
      { label: 'Time (UTC)', value: params.timeUtc },
      { label: 'IP Address', value: params.ip, highlight: 'gold' },
      { label: 'Device / Browser', value: params.userAgent.slice(0, 140) },
    ],
    ctaLabel: 'Review Account Activity',
    ctaUrl: params.dashboardUrl,
  });
  return { subject, html, text };
}

/* -------------------------------------------------------------------------- */
/* 3. Password Reset                                                          */
/* -------------------------------------------------------------------------- */
export function passwordResetEmail(params: {
  firstName: string;
  resetUrl: string;
}): RenderedEmail {
  const subject = 'Reset your Goltree password';
  const { html, text } = renderGoltreeEmail({
    preheader: 'Use this secure link to reset your Goltree password (expires in 1 hour).',
    eyebrow: 'Password Recovery',
    title: 'Password Reset Request',
    greeting: `Dear ${params.firstName},`,
    intro:
      'We received a request to reset the password for your Goltree account. This secure link expires in 60 minutes and can only be used once.',
    callout:
      'If you did not request a password reset, you can safely ignore this message — your credentials remain unchanged.',
    ctaLabel: 'Reset Password',
    ctaUrl: params.resetUrl,
  });
  return { subject, html, text };
}

/* -------------------------------------------------------------------------- */
/* 4. Security Settings Changed                                               */
/* -------------------------------------------------------------------------- */
export function securityChangedEmail(params: {
  firstName: string;
  changeTitle: string;
  details: string;
  securityUrl: string;
}): RenderedEmail {
  const subject = `Goltree Security Update — ${params.changeTitle}`;
  const { html, text } = renderGoltreeEmail({
    preheader: `${params.changeTitle} on your Goltree profile.`,
    eyebrow: 'Security Update',
    title: params.changeTitle,
    greeting: `Dear ${params.firstName},`,
    intro:
      'This is an automated confirmation that a security setting on your Goltree account was recently updated.',
    rows: [
      { label: 'Security Event', value: params.changeTitle, highlight: 'gold' },
      { label: 'Timestamp (UTC)', value: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC' },
    ],
    callout: params.details,
    ctaLabel: 'Open Security Settings',
    ctaUrl: params.securityUrl,
    securityNote:
      'If you did not authorize this change, contact Goltree Support and lock your account immediately.',
  });
  return { subject, html, text };
}

/* -------------------------------------------------------------------------- */
/* 5. Deposit Receipt                                                         */
/* -------------------------------------------------------------------------- */
export function depositReceiptEmail(params: {
  firstName: string;
  reference: string;
  amountUsd: number;
  methodName: string;
  status: string;
  note?: string | null;
}): RenderedEmail {
  const subject = `Goltree Deposit ${params.status} — ${formatMoney(params.amountUsd)} (${params.reference})`;
  const statusHighlight =
    params.status === 'COMPLETED' ? 'green' : params.status === 'REJECTED' ? 'red' : 'gold';
  const { html, text } = renderGoltreeEmail({
    preheader: `Deposit ${params.reference} for ${formatMoney(params.amountUsd)} is ${params.status}.`,
    eyebrow: 'Treasury · Deposit',
    title: 'Deposit Receipt',
    greeting: `Dear ${params.firstName},`,
    intro: 'Your deposit transaction has been recorded with the details below.',
    rows: [
      { label: 'Reference', value: params.reference, highlight: 'gold' },
      { label: 'Amount', value: `${formatMoney(params.amountUsd)} USD` },
      { label: 'Method', value: params.methodName },
      { label: 'Status', value: params.status, highlight: statusHighlight },
    ],
    callout: params.note || null,
  });
  return { subject, html, text };
}

/* -------------------------------------------------------------------------- */
/* 6. Withdrawal Receipt                                                      */
/* -------------------------------------------------------------------------- */
export function withdrawalReceiptEmail(params: {
  firstName: string;
  reference: string;
  amountUsd: number;
  methodName: string;
  destination: string;
  status: string;
  note?: string | null;
}): RenderedEmail {
  const subject = `Goltree Withdrawal ${params.status} — ${formatMoney(params.amountUsd)} (${params.reference})`;
  const statusHighlight =
    params.status === 'COMPLETED' ? 'green' : params.status === 'REJECTED' ? 'red' : 'gold';
  const { html, text } = renderGoltreeEmail({
    preheader: `Withdrawal ${params.reference} for ${formatMoney(params.amountUsd)} is ${params.status}.`,
    eyebrow: 'Treasury · Withdrawal',
    title: 'Withdrawal Request Receipt',
    greeting: `Dear ${params.firstName},`,
    intro: 'We have logged your withdrawal request with the details below.',
    rows: [
      { label: 'Reference', value: params.reference, highlight: 'gold' },
      { label: 'Amount', value: `${formatMoney(params.amountUsd)} USD` },
      { label: 'Method', value: params.methodName },
      { label: 'Destination', value: params.destination },
      { label: 'Status', value: params.status, highlight: statusHighlight },
    ],
    callout: params.note || null,
  });
  return { subject, html, text };
}

/* -------------------------------------------------------------------------- */
/* 7. Transfer Receipt                                                        */
/* -------------------------------------------------------------------------- */
export function transferReceiptEmail(params: {
  firstName: string;
  reference: string;
  amountUsd: number;
  direction: 'INBOUND' | 'OUTBOUND' | 'INTERNAL';
  counterparty: string;
  walletUrl: string;
}): RenderedEmail {
  const isInbound = params.direction === 'INBOUND';
  const subject = isInbound
    ? `Goltree Transfer Received — ${formatMoney(params.amountUsd)} (${params.reference})`
    : `Goltree Transfer Completed — ${formatMoney(params.amountUsd)} (${params.reference})`;
  const { html, text } = renderGoltreeEmail({
    preheader: `${formatMoney(params.amountUsd)} transfer (${params.reference}) completed.`,
    eyebrow: 'Treasury · Transfer',
    title: isInbound ? 'Funds Received' : 'Transfer Confirmation',
    greeting: `Dear ${params.firstName},`,
    intro: isInbound
      ? 'Funds have been credited to your Goltree Funding Wallet.'
      : 'Your transfer has been processed and settled immediately.',
    rows: [
      { label: 'Reference', value: params.reference, highlight: 'gold' },
      { label: 'Direction', value: params.direction },
      {
        label: 'Amount',
        value: `${formatMoney(params.amountUsd)} USD`,
        highlight: isInbound ? 'green' : 'gold',
      },
      { label: isInbound ? 'From' : 'Destination', value: params.counterparty },
      { label: 'Status', value: 'COMPLETED', highlight: 'green' },
    ],
    ctaLabel: 'View Wallet & History',
    ctaUrl: params.walletUrl,
  });
  return { subject, html, text };
}

/* -------------------------------------------------------------------------- */
/* 8. Trade Execution Confirmation                                            */
/* -------------------------------------------------------------------------- */
export function tradeConfirmationEmail(params: {
  firstName: string;
  action: 'OPEN' | 'CLOSE' | string;
  ticket: number | string;
  symbol: string;
  side: string;
  volume: number;
  price: number;
  pnlUsd?: number | null;
  accountNumber: number | string;
  terminalUrl: string;
}): RenderedEmail {
  const isClose = params.action.toUpperCase() === 'CLOSE';
  const subject = `Goltree Trade ${isClose ? 'Closed' : 'Opened'} — ${params.symbol} ${params.side} (#${params.ticket})`;
  const rows: DetailRow[] = [
    { label: 'Ticket', value: `#${params.ticket}`, highlight: 'gold' },
    { label: 'Account', value: `#${params.accountNumber}` },
    { label: 'Instrument', value: params.symbol },
    { label: 'Direction', value: params.side },
    { label: 'Volume', value: `${params.volume} lots` },
    { label: isClose ? 'Close Price' : 'Entry Price', value: String(params.price) },
  ];

  if (isClose && params.pnlUsd !== undefined && params.pnlUsd !== null) {
    rows.push({
      label: 'Realized P/L',
      value: `${formatMoney(params.pnlUsd, true)} USD`,
      highlight: params.pnlUsd >= 0 ? 'green' : 'red',
    });
  }

  const { html, text } = renderGoltreeEmail({
    preheader: `Position #${params.ticket} (${params.symbol} ${params.side} ${params.volume} lots) ${isClose ? 'closed' : 'opened'}.`,
    eyebrow: 'Execution Desk',
    title: isClose ? 'Position Closed' : 'Market Position Opened',
    greeting: `Dear ${params.firstName},`,
    intro: isClose
      ? 'Your trading position has been closed and settled on your account.'
      : 'Your market order has been executed on the Goltree trading server.',
    rows,
    ctaLabel: 'Open Trading Terminal',
    ctaUrl: params.terminalUrl,
  });
  return { subject, html, text };
}

/* -------------------------------------------------------------------------- */
/* 9. KYC Verification Status                                                 */
/* -------------------------------------------------------------------------- */
export function kycStatusEmail(params: {
  firstName: string;
  status: string;
  docType: string;
  note?: string | null;
  verificationUrl: string;
}): RenderedEmail {
  const subject = `Goltree KYC Verification — ${params.status}`;
  const statusHighlight =
    params.status === 'APPROVED' ? 'green' : params.status === 'REJECTED' ? 'red' : 'gold';
  const { html, text } = renderGoltreeEmail({
    preheader: `Your identity verification status is now ${params.status}.`,
    eyebrow: 'Compliance · KYC',
    title: 'Identity Verification Update',
    greeting: `Dear ${params.firstName},`,
    intro: 'Your Goltree identity verification record has been updated.',
    rows: [
      { label: 'Document', value: params.docType },
      { label: 'Verification Status', value: params.status, highlight: statusHighlight },
    ],
    callout: params.note || null,
    ctaLabel: 'View Verification Status',
    ctaUrl: params.verificationUrl,
  });
  return { subject, html, text };
}

/* -------------------------------------------------------------------------- */
/* 10. Support Ticket Notification                                            */
/* -------------------------------------------------------------------------- */
export function supportTicketEmail(params: {
  firstName: string;
  ticketNumber: number | string;
  subject: string;
  status: string;
  messageBody: string;
  isStaffReply?: boolean;
  supportUrl: string;
}): RenderedEmail {
  const mailSubject = params.isStaffReply
    ? `Goltree Support Reply [Ticket #${params.ticketNumber}] — ${params.subject}`
    : `Goltree Support Ticket Created [#${params.ticketNumber}] — ${params.subject}`;

  const { html, text } = renderGoltreeEmail({
    preheader: `Ticket #${params.ticketNumber}: ${params.subject}`,
    eyebrow: 'Client Desk · Support',
    title: params.isStaffReply ? `New Staff Reply on Ticket #${params.ticketNumber}` : `Support Ticket #${params.ticketNumber} Received`,
    greeting: `Dear ${params.firstName},`,
    intro: params.isStaffReply
      ? 'A Goltree support specialist has responded to your inquiry.'
      : 'We have received your support request and assigned it to our client desk.',
    rows: [
      { label: 'Ticket Number', value: `#${params.ticketNumber}`, highlight: 'gold' },
      { label: 'Subject', value: params.subject },
      { label: 'Status', value: params.status },
    ],
    callout: params.messageBody,
    ctaLabel: 'Open Support Desk',
    ctaUrl: params.supportUrl,
  });
  return { subject: mailSubject, html, text };
}

/* -------------------------------------------------------------------------- */
/* 11. Admin / System Notice                                                  */
/* -------------------------------------------------------------------------- */
export function adminNoticeEmail(params: {
  firstName: string;
  title: string;
  body: string;
  ctaUrl?: string | null;
  ctaLabel?: string | null;
}): RenderedEmail {
  const subject = `Goltree Notice — ${params.title}`;
  const { html, text } = renderGoltreeEmail({
    preheader: params.title,
    eyebrow: 'Goltree Notice',
    title: params.title,
    greeting: `Hello ${params.firstName},`,
    intro: 'Please review the following notification from Goltree.',
    bodyParagraphs: [params.body],
    ctaUrl: params.ctaUrl,
    ctaLabel: params.ctaLabel || (params.ctaUrl ? 'Open Goltree' : null),
  });
  return { subject, html, text };
}
