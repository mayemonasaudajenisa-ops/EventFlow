import nodemailer from 'nodemailer';

// Lazy SMTP client so missing email credentials never crash server startup.
let smtpTransporter = null;
let cachedSmtpKey = '';

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const isPlaceholder = (value, placeholder) => {
  const trimmed = String(value ?? '').trim();
  return !trimmed || trimmed === placeholder;
};

const getBrevoConfig = () => {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL || '').trim();
  if (
    isPlaceholder(apiKey, 'your_brevo_api_key_here') ||
    isPlaceholder(senderEmail, 'your_verified_sender@gmail.com')
  ) {
    return null;
  }
  const senderName = (process.env.BREVO_SENDER_NAME || 'EventFlow').trim();
  const replyToEmail = (process.env.BREVO_REPLY_TO || '').trim();
  return { apiKey, senderEmail, senderName, replyToEmail };
};

const getSmtpConfig = () => {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '').trim();
  if (
    isPlaceholder(user, 'your_gmail@gmail.com') ||
    isPlaceholder(pass, 'your_16_char_app_password')
  ) {
    return null;
  }

  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT) || 465;
  const secure = process.env.SMTP_SECURE
    ? String(process.env.SMTP_SECURE).toLowerCase() === 'true'
    : port === 465;
  const from = (process.env.SMTP_FROM || `EventFlow <${user}>`).trim();

  return { host, port, secure, user, pass, from };
};

const getSmtpTransporter = (config) => {
  const cacheKey = `${config.host}:${config.port}:${config.secure}:${config.user}:${config.pass}`;
  if (!smtpTransporter || cachedSmtpKey !== cacheKey) {
    smtpTransporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass,
      },
    });
    cachedSmtpKey = cacheKey;
  }
  return smtpTransporter;
};

export const getEmailTransportInfo = () => {
  const brevo = getBrevoConfig();
  if (brevo) {
    return { provider: 'brevo', from: `${brevo.senderName} <${brevo.senderEmail}>` };
  }
  const smtp = getSmtpConfig();
  if (smtp) {
    return { provider: 'smtp', host: smtp.host, from: smtp.from };
  }
  return { provider: 'none', from: '' };
};

const buildRsvpEmailHtml = ({
  guestName,
  hostName,
  eventTitle,
  eventDate,
  eventType,
  acceptUrl,
  rejectUrl,
}) => {
  const safeGuestName = escapeHtml(guestName || 'Guest');
  const safeHostName = escapeHtml(hostName || 'Your host');
  const safeEventTitle = escapeHtml(eventTitle || 'Special Event');
  const safeEventDate = escapeHtml(eventDate || 'TBD');
  const safeEventType = escapeHtml(eventType || 'Special Event');
  const safeAcceptUrl = escapeHtml(acceptUrl);
  const safeRejectUrl = escapeHtml(rejectUrl);

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>You're Invited!</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f7;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f7;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);padding:40px 32px;text-align:center;">
              <h1 style="color:#fff;margin:0;font-size:32px;font-weight:700;letter-spacing:-0.5px;">You're Invited!</h1>
              <p style="color:rgba(255,255,255,0.85);margin:8px 0 0;font-size:16px;">${safeEventType}</p>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:40px 32px;">
              <p style="font-size:16px;color:#374151;margin:0 0 16px;">Dear <strong>${safeGuestName}</strong>,</p>
              <p style="font-size:16px;color:#374151;margin:0 0 24px;">
                <strong>${safeHostName}</strong> cordially invites you to celebrate
              </p>
              <!-- Event Card -->
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;margin-bottom:28px;">
                <tr>
                  <td style="padding:24px;">
                    <h2 style="margin:0 0 12px;font-size:22px;color:#111827;">${safeEventTitle}</h2>
                    <p style="margin:0;font-size:15px;color:#6b7280;">Date: ${safeEventDate}</p>
                  </td>
                </tr>
              </table>
              <p style="font-size:15px;color:#374151;margin:0 0 24px;text-align:center;">
                Please respond to this invitation by selecting one of the options below:
              </p>
              <!-- Independent Accept / Reject Buttons -->
              <table cellpadding="0" cellspacing="0" style="margin:0 auto 24px;">
                <tr>
                  <td align="center" style="background:#16a34a;border-radius:8px;">
                    <a href="${safeAcceptUrl}" style="display:inline-block;padding:14px 36px;color:#fff;font-size:16px;font-weight:600;text-decoration:none;letter-spacing:0.3px;">
                      Accept
                    </a>
                  </td>
                  <td width="16"></td>
                  <td align="center" style="background:#dc2626;border-radius:8px;">
                    <a href="${safeRejectUrl}" style="display:inline-block;padding:14px 36px;color:#fff;font-size:16px;font-weight:600;text-decoration:none;letter-spacing:0.3px;">
                      Reject
                    </a>
                  </td>
                </tr>
              </table>
              <p style="font-size:12px;color:#9ca3af;text-align:center;margin:0;">
                These buttons open a secure single-use confirmation page. No login is required.
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background:#f9fafb;padding:20px 32px;border-top:1px solid #e5e7eb;text-align:center;">
              <p style="margin:0;font-size:12px;color:#9ca3af;">
                Sent via <strong>EventFlow</strong> &nbsp;&middot;&nbsp; If you believe this was sent in error, please disregard.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

const sendViaBrevo = async ({ config, to, guestName, subject, html, text }) => {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': config.apiKey,
    },
    body: JSON.stringify({
      sender: {
        name: config.senderName,
        email: config.senderEmail,
      },
      ...(config.replyToEmail
        ? { replyTo: { name: config.senderName, email: config.replyToEmail } }
        : {}),
      to: [{ email: to, name: guestName || undefined }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      `Brevo API error (${res.status}): ${data?.message || res.statusText || 'Failed to send email'}`
    );
    err.statusCode = res.status;
    err.name = 'BrevoError';
    throw err;
  }

  return {
    provider: 'brevo',
    id: data?.messageId || null,
  };
};

/**
 * Send RSVP invitation email to any email address.
 * Priority:
 *   1. Brevo REST API (BREVO_API_KEY + BREVO_SENDER_EMAIL) — free 300/day, single verified sender, NO domain needed.
 *   2. Gmail / SMTP (SMTP_USER + SMTP_PASS) — sends to ANY email address.
 */
export const sendRsvpEmail = async ({
  to,
  guestName,
  hostName,
  eventTitle,
  eventDate,
  eventType,
  acceptUrl,
  rejectUrl,
}) => {
  const subject = `You're invited to ${eventTitle || 'a special event'}!`;
  const text = `Hi ${guestName || 'Guest'}, ${hostName || 'Your host'} invites you to ${eventTitle || 'a special event'} (${eventDate || 'TBD'}). Please open the HTML email to Accept or Reject this invitation.`;
  const html = buildRsvpEmailHtml({
    guestName,
    hostName,
    eventTitle,
    eventDate,
    eventType,
    acceptUrl,
    rejectUrl,
  });

  // 1. Prefer Brevo REST API (HTTP API, works for any recipient email with a single verified sender)
  const brevo = getBrevoConfig();
  if (brevo) {
    return sendViaBrevo({ config: brevo, to, guestName, subject, html, text });
  }

  // 2. Fallback to SMTP / Gmail SMTP when configured
  const smtp = getSmtpConfig();
  if (smtp) {
    const info = await getSmtpTransporter(smtp).sendMail({
      from: smtp.from,
      to,
      subject,
      html,
      text,
    });
    return {
      provider: 'smtp',
      id: info?.messageId || null,
    };
  }

  const err = new Error(
    'Email service is not configured. Add BREVO_API_KEY and BREVO_SENDER_EMAIL (or SMTP_USER and SMTP_PASS) in server/.env.'
  );
  err.statusCode = 503;
  throw err;
};
