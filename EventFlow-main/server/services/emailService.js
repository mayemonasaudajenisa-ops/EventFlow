import { Resend } from 'resend';

// Lazy init so a missing RESEND_API_KEY does not crash the whole server at
// startup. Email features fail with a clear message only when actually used.
let resendClient = null;
let cachedApiKey = '';

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const getResend = () => {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey || apiKey === 'your_resend_api_key_here') {
    throw new Error('Email service is not configured (RESEND_API_KEY is missing)');
  }
  if (!resendClient || cachedApiKey !== apiKey) {
    resendClient = new Resend(apiKey);
    cachedApiKey = apiKey;
  }
  return resendClient;
};

const getFromAddress = () =>
  (process.env.RESEND_FROM_EMAIL || 'EventFlow <onboarding@resend.dev>').trim();

/**
 * Send RSVP invitation email to a guest.
 * @param {Object} options
 * @param {string} options.to         - Guest email address
 * @param {string} options.guestName  - Guest display name
 * @param {string} options.hostName   - Event host name
 * @param {string} options.eventTitle - Event title
 * @param {string} options.eventDate  - Formatted event date string
 * @param {string} options.eventType  - Event type (e.g. Wedding)
 * @param {string} options.rsvpLink   - Full RSVP URL with token
 */
export const sendRsvpEmail = async ({
  to,
  guestName,
  hostName,
  eventTitle,
  eventDate,
  eventType,
  rsvpLink,
}) => {
  const safeGuestName = escapeHtml(guestName || 'Guest');
  const safeHostName = escapeHtml(hostName || 'Your host');
  const safeEventTitle = escapeHtml(eventTitle || 'Special Event');
  const safeEventDate = escapeHtml(eventDate || 'TBD');
  const safeEventType = escapeHtml(eventType || 'Special Event');
  const safeRsvpLink = escapeHtml(rsvpLink);

  const html = `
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
              <h1 style="color:#fff;margin:0;font-size:32px;font-weight:700;letter-spacing:-0.5px;">🎉 You're Invited!</h1>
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
                    <p style="margin:0;font-size:15px;color:#6b7280;">📅 &nbsp;${safeEventDate}</p>
                  </td>
                </tr>
              </table>
              <p style="font-size:15px;color:#374151;margin:0 0 28px;">Please let us know if you'll be able to join us by clicking the button below.</p>
              <!-- CTA -->
              <table cellpadding="0" cellspacing="0" style="margin:0 auto 28px;">
                <tr>
                  <td align="center" style="background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);border-radius:8px;">
                    <a href="${safeRsvpLink}" style="display:inline-block;padding:14px 36px;color:#fff;font-size:16px;font-weight:600;text-decoration:none;letter-spacing:0.3px;">
                      RSVP Now →
                    </a>
                  </td>
                </tr>
              </table>
              <p style="font-size:13px;color:#9ca3af;text-align:center;margin:0;">
                Or copy this link: <a href="${safeRsvpLink}" style="color:#667eea;">${safeRsvpLink}</a>
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background:#f9fafb;padding:20px 32px;border-top:1px solid #e5e7eb;text-align:center;">
              <p style="margin:0;font-size:12px;color:#9ca3af;">
                Sent via <strong>EventFlow</strong> &nbsp;·&nbsp; If you believe this was sent in error, please disregard.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const response = await getResend().emails.send({
    from: getFromAddress(),
    to,
    subject: `You're invited to ${eventTitle || 'a special event'}!`,
    html,
  });

  if (response?.error) {
    const err = new Error(response.error.message || 'Resend failed to send email');
    err.statusCode = response.error.statusCode || 502;
    err.name = response.error.name || 'ResendError';
    throw err;
  }

  return response;
};
