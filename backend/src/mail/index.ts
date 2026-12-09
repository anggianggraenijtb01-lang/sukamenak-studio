import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

export const passwordResetAvailable = () =>
  env.PASSWORD_RESET_ENABLED && Boolean(env.SMTP_USER && env.SMTP_APP_PASSWORD);

function transport() {
  if (!env.SMTP_USER || !env.SMTP_APP_PASSWORD) throw new Error('SMTP is not configured');
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: env.SMTP_USER, pass: env.SMTP_APP_PASSWORD.replace(/\s/g, '') },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

/** Gmail accepted the message for delivery. Inbox arrival is checked separately with a real account. */
export async function sendResetMail(message: MailMessage): Promise<void> {
  const result = await transport().sendMail({
    from: `Sukamenak Studio <${env.SMTP_USER}>`,
    to: message.to,
    subject: message.subject,
    text: message.text,
  });
  if (!result.accepted.some((address) => address.toLowerCase() === message.to.toLowerCase())) {
    throw new Error('SMTP did not accept the recipient');
  }
}

export async function verifyResetMailConnection(): Promise<void> {
  await transport().verify();
}
