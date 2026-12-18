import nodemailer from 'nodemailer';
import { prisma } from './prisma';
import { logError, logInfo } from './logger';

export type SendEmailInput = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  tokenPurpose?: string;
};

export async function sendTransactionalEmail(input: SendEmailInput): Promise<{ delivered: boolean; mode: string }> {
  const smtpHost = process.env.SMTP_HOST;
  const from = process.env.SMTP_FROM || 'OTIKON AWARD <noreply@otikonaward.local>';

  let mode = 'DEV_OUTBOX';
  let delivered = true;

  if (smtpHost) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT || 587) === 465,
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
      });
      await transporter.sendMail({
        from,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      });
      mode = 'SMTP';
      logInfo('email.sent', { to: input.to, subject: input.subject, mode });
    } catch (err) {
      delivered = false;
      mode = 'SMTP_FAILED';
      logError('email.smtp_failed', err, { to: input.to, subject: input.subject });
    }
  } else {
    logInfo('email.dev_outbox', { to: input.to, subject: input.subject });
  }

  try {
    await prisma.emailOutbox.create({
      data: {
        toEmail: input.to,
        subject: input.subject,
        bodyText: input.text,
        tokenPurpose: input.tokenPurpose,
        deliveryMode: mode,
      },
    });
  } catch (err) {
    logError('email.outbox_log_failed', err);
  }

  return { delivered, mode };
}
