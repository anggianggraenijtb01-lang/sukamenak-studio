import { env } from '../config/env.js';
import { sendResetMail, verifyResetMailConnection } from '../mail/index.js';

if (!env.SMTP_USER || !env.SMTP_APP_PASSWORD) {
  throw new Error('Set SMTP_USER and SMTP_APP_PASSWORD before testing mail');
}

await verifyResetMailConnection();
console.log('Gmail SMTP authentication succeeded.');

const recipient = process.argv[2] ?? env.SMTP_USER;
await sendResetMail({
  to: recipient,
  subject: 'Tes email Sukamenak Studio',
  text: 'Email tes dari Sukamenak Studio berhasil dikirim. Tidak ada tautan reset dalam pesan ini.',
});
console.log('Gmail accepted the test email for delivery. Check the recipient inbox and Spam folder.');
