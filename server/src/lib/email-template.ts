/**
 * HTML for the "new contact message" notification. Email clients ignore most modern CSS, so this uses tables,
 * inline styles and bgcolor attributes. Everything user-supplied is escaped.
 */
export interface NotificationData {
  name: string;
  email: string;
  inquiryType: string;
  subject: string;
  message: string;
  receivedAt: Date;
  adminUrl?: string;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const label = (t: string) => t.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export function notificationHtml(d: NotificationData): string {
  const initial = esc((d.name.trim()[0] ?? '?').toUpperCase());
  const when = d.receivedAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  const reply = `mailto:${encodeURIComponent(d.email)}?subject=${encodeURIComponent('Re: ' + d.subject)}`;
  const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"></head>
<body style="margin:0;padding:0;background:#eef1f8;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(d.name)}: ${esc(d.subject)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#eef1f8" style="background:#eef1f8;"><tr><td align="center" style="padding:28px 12px;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;border-radius:18px;overflow:hidden;background:#ffffff;box-shadow:0 12px 40px rgba(20,24,60,.14);font-family:${FONT};">
    <tr><td bgcolor="#0b1020" style="background:#0b1020;background-image:linear-gradient(135deg,#0b1020 0%,#1d1550 60%,#2b1a73 100%);padding:30px 32px 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td style="font-family:${FONT};font-size:13px;letter-spacing:.18em;text-transform:uppercase;color:#a99cff;font-weight:700;">Om Nikhade &middot; Portfolio</td>
        <td align="right"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:#7c5cff;color:#ffffff;font-family:${FONT};font-size:12px;font-weight:700;letter-spacing:.04em;">NEW MESSAGE</span></td>
      </tr></table>
      <h1 style="margin:22px 0 6px;font-family:${FONT};font-size:24px;line-height:1.3;font-weight:800;color:#ffffff;">${esc(d.subject)}</h1>
      <p style="margin:0;font-family:${FONT};font-size:13px;color:#b9bfe6;">Received ${esc(when)} IST</p>
    </td></tr>
    <tr><td style="padding:28px 32px 8px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td width="56" valign="top"><div style="width:48px;height:48px;line-height:48px;border-radius:50%;background:#7c5cff;background-image:linear-gradient(135deg,#7c5cff,#38bdf8);color:#ffffff;text-align:center;font-family:${FONT};font-size:20px;font-weight:800;">${initial}</div></td>
        <td valign="middle" style="font-family:${FONT};">
          <div style="font-size:17px;font-weight:700;color:#12162b;">${esc(d.name)}</div>
          <div style="font-size:14px;margin-top:2px;"><a href="mailto:${esc(d.email)}" style="color:#5b3df5;text-decoration:none;">${esc(d.email)}</a></div>
        </td>
        <td align="right" valign="middle"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:#eceaff;color:#4a32d6;font-family:${FONT};font-size:12px;font-weight:700;">${esc(label(d.inquiryType))}</span></td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:18px 32px 6px;">
      <div style="font-family:${FONT};font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#7b819e;font-weight:700;margin-bottom:10px;">Message</div>
      <div style="font-family:${FONT};font-size:16px;line-height:1.7;color:#1d2140;background:#f6f7fd;border-left:4px solid #7c5cff;border-radius:6px 12px 12px 6px;padding:18px 20px;white-space:pre-wrap;word-wrap:break-word;">${esc(d.message)}</div>
    </td></tr>
    <tr><td style="padding:24px 32px 32px;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td bgcolor="#7c5cff" style="border-radius:12px;background:#7c5cff;background-image:linear-gradient(135deg,#7c5cff,#5b3df5);"><a href="${reply}" style="display:inline-block;padding:14px 26px;font-family:${FONT};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;">Reply to ${esc(d.name.split(/\s+/)[0] ?? d.name)} &rarr;</a></td>
        ${d.adminUrl ? `<td width="12"></td><td style="border-radius:12px;border:1px solid #cfd3ee;"><a href="${esc(d.adminUrl)}" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:15px;font-weight:600;color:#3b3f66;text-decoration:none;">Open dashboard</a></td>` : ''}
      </tr></table>
    </td></tr>
    <tr><td bgcolor="#f6f7fd" style="background:#f6f7fd;padding:18px 32px;border-top:1px solid #e6e9f6;font-family:${FONT};font-size:12px;line-height:1.6;color:#7b819e;">
      Sent from the contact form on your portfolio. Replying goes straight to ${esc(d.email)}.
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

export function notificationText(d: NotificationData): string {
  return `New message on your portfolio\n\nFrom: ${d.name} <${d.email}>\nType: ${label(d.inquiryType)}\nSubject: ${d.subject}\n\n${d.message}\n\n---\nReply to this email to answer ${d.name}.\n`;
}
