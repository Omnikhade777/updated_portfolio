import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { getTransport } from '../../lib/mailer.js';
import { notificationHtml, notificationText } from '../../lib/email-template.js';
import { prisma } from '../../lib/prisma.js';
import { getSetting } from '../settings/settings.service.js';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();

async function recipient() {
  const n = await getSetting('notifications');
  if (!n.enabled) return null;
  if (n.toEmail) return n.toEmail;
  if (env.MAIL_TO) return env.MAIL_TO;
  const contact = await prisma.contentBlock.findUnique({ where: { key: 'contact' } });
  const data = (contact?.publishedData ?? contact?.draftData) as { email?: string } | null;
  return data?.email ?? null;
}

/** Sends the notification and records the outcome on the message. Never throws. */
export async function notifyMessage(messageId: string) {
  const msg = await prisma.contactMessage.findUnique({ where: { id: messageId } });
  if (!msg) return;
  const to = await recipient();
  const transport = getTransport();
  if (!to || !transport) {
    await prisma.contactMessage.update({
      where: { id: messageId },
      data: { notificationStatus: 'SKIPPED', notificationError: !to ? 'Notifications disabled or no recipient' : 'SMTP not configured' },
    });
    return;
  }
  const data = {
    name: msg.name,
    email: msg.email,
    inquiryType: msg.inquiryType,
    subject: msg.subject,
    message: msg.message,
    receivedAt: msg.createdAt,
    adminUrl: env.ADMIN_URL,
  };
  try {
    await transport.sendMail({
      from: env.MAIL_FROM,
      to,
      replyTo: msg.email,
      subject: oneLine(`[Portfolio] ${msg.inquiryType}: ${msg.subject}`).slice(0, 200),
      text: notificationText(data),
      html: notificationHtml(data),
    });
    await prisma.contactMessage.update({ where: { id: messageId }, data: { notificationStatus: 'SENT', notificationError: null } });
  } catch (err) {
    logger.error({ err: String(err) }, 'contact notification failed');
    await prisma.contactMessage.update({
      where: { id: messageId },
      data: { notificationStatus: 'FAILED', notificationError: String((err as Error).message).slice(0, 300) },
    });
  }
}
