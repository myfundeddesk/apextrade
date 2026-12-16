import 'server-only';
import nodemailer from 'nodemailer';

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface SendEmailResult {
  sent: boolean;
  mode: 'resend' | 'smtp' | 'console' | 'error';
  id?: string;
  error?: string;
}

/** Resolves the public base URL for links embedded inside emails. */
export function getAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3080').replace(/\/+$/, '');
}

/**
 * Sends transactional emails via Resend API when RESEND_API_KEY is configured,
 * falls back to SMTP via nodemailer when SMTP_HOST is set, or logs cleanly to console in dev.
 */
export async function sendEmail(
  to: string,
  subject: string,
  html: string,
  text?: string
): Promise<SendEmailResult> {
  const from = process.env.EMAIL_FROM || process.env.SMTP_FROM || 'Goltree <noreply@goltree.com>';
  const apiKey = process.env.RESEND_API_KEY?.trim();

  if (apiKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to,
        subject,
        html,
        text: text || subject,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Resend API error (${res.status}): ${errBody || res.statusText}`);
    }

    const data = (await res.json().catch(() => ({}))) as { id?: string };
    return { sent: true, mode: 'resend', id: data.id };
  }

  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;

  if (host) {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: user && pass ? { user, pass } : undefined,
    });
    await transporter.sendMail({ from, to, subject, text: text || subject, html });
    return { sent: true, mode: 'smtp' };
  }

  console.log(`\n[mail:dev] From: ${from} | To: ${to} | Subject: ${subject}\n${text || html}\n`);
  return { sent: true, mode: 'console' };
}

/**
 * Non-throwing email sender so delivery errors never disrupt DB transactions or API responses.
 */
export async function sendEmailSafe(payload: EmailPayload): Promise<SendEmailResult>;
export async function sendEmailSafe(
  to: string,
  subject: string,
  html: string,
  text?: string
): Promise<SendEmailResult>;
export async function sendEmailSafe(
  toOrPayload: string | EmailPayload,
  subject?: string,
  html?: string,
  text?: string
): Promise<SendEmailResult> {
  const resolved: EmailPayload =
    typeof toOrPayload === 'string'
      ? { to: toOrPayload, subject: subject || '', html: html || '', text }
      : toOrPayload;

  if (!resolved.to) {
    return { sent: false, mode: 'error', error: 'Missing recipient email' };
  }

  try {
    return await sendEmail(resolved.to, resolved.subject, resolved.html, resolved.text);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[mail:safe] Email delivery failed:', {
      to: resolved.to,
      subject: resolved.subject,
      error: message,
    });
    return { sent: false, mode: 'error', error: message };
  }
}
