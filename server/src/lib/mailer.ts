import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';

let transport: Pick<Transporter, 'sendMail'> | null | undefined;

export function getTransport() {
  if (transport !== undefined) return transport;
  transport = env.SMTP_HOST
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
      })
    : null;
  return transport;
}

/** Tests inject a fake transport. Pass null to simulate "email not configured". */
export function setTransport(t: Pick<Transporter, 'sendMail'> | null) {
  transport = t;
}
