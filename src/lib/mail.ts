import 'server-only';
import nodemailer from 'nodemailer';

/**
 * Sends transactional emails via SMTP when configured (SMTP_HOST, SMTP_USER, SMTP_PASS),
 * or logs the email cleanly to the server console in local development.
 */
export async function sendEmail(to: string, subject: string, html: string, text?: string) {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || 'ApexTrade <noreply@apextrade.local>';

  if (host && user && pass) {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user, pass },
    });
    await transporter.sendMail({ from, to, subject, text: text || subject, html });
    return { sent: true, mode: 'smtp' as const };
  }

  console.log(`\n[mail:dev] To: ${to} | Subject: ${subject}\n${text || html}\n`);
  return { sent: true, mode: 'console' as const };
}
