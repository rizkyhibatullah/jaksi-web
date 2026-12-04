import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;

export function isEmailConfigured() {
  return env.emailEnabled;
}

function getTransporter() {
  if (!isEmailConfigured()) {
    throw new Error('SMTP belum dikonfigurasi. Isi SMTP_HOST dan SMTP_FROM.');
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: env.smtpUser
        ? { user: env.smtpUser, pass: env.smtpPassword ?? '' }
        : undefined,
    });
  }
  return transporter;
}

export async function sendEmail({ to, subject, text }) {
  if (!to) {
    throw new Error('Alamat email penerima tidak tersedia.');
  }
  return getTransporter().sendMail({
    from: env.smtpFrom,
    to,
    subject,
    text,
  });
}
