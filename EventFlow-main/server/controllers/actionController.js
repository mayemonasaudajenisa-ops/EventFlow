import ActionToken from '../models/ActionToken.js';
import GuestList from '../models/GuestList.js';
import EventPlan from '../models/EventPlan.js';
import {
  hashActionToken,
  isValidRawTokenFormat,
  normalizeActionStatus,
} from '../utils/actionTokens.js';

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const wantsJson = (req) => {
  const accept = String(req.get('accept') || '').toLowerCase();
  return req.is('application/json') || (accept.includes('application/json') && !accept.includes('text/html'));
};

const renderPage = ({ title, accent, badge, heading, message, detailsHtml = '', bodyHtml = '' }) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex,nofollow" />
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: #f3f4f6;
      color: #111827;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
    }
    .card {
      width: 100%;
      max-width: 460px;
      background: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 16px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.07);
      padding: 36px 28px;
      text-align: center;
    }
    .badge {
      display: inline-block;
      padding: 6px 14px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      background: ${accent.bg};
      color: ${accent.fg};
      margin-bottom: 16px;
    }
    h1 {
      margin: 0 0 10px;
      font-size: 24px;
      line-height: 1.25;
      color: #111827;
    }
    p {
      margin: 0 0 20px;
      font-size: 15px;
      line-height: 1.55;
      color: #4b5563;
    }
    .details {
      text-align: left;
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 14px 16px;
      margin: 0 0 24px;
      font-size: 14px;
      color: #374151;
    }
    .details div { margin: 4px 0; }
    .btn {
      display: inline-block;
      width: 100%;
      border: 0;
      border-radius: 10px;
      padding: 14px 20px;
      font-size: 16px;
      font-weight: 600;
      cursor: pointer;
      color: #ffffff;
      background: ${accent.btn};
      text-decoration: none;
    }
    .btn:hover { filter: brightness(0.95); }
    .alt {
      display: inline-block;
      margin-top: 14px;
      font-size: 13px;
      color: #6b7280;
      text-decoration: underline;
    }
    .foot {
      margin-top: 22px;
      font-size: 12px;
      color: #9ca3af;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="badge">${escapeHtml(badge)}</div>
    <h1>${escapeHtml(heading)}</h1>
    <p>${escapeHtml(message)}</p>
    ${detailsHtml}
    ${bodyHtml}
    <div class="foot">EventFlow Invitation Response</div>
  </main>
</body>
</html>`;

const ACCENTS = {
  accept: { bg: '#dcfce7', fg: '#166534', btn: '#16a34a' },
  reject: { bg: '#fee2e2', fg: '#991b1b', btn: '#dc2626' },
  error: { bg: '#fef3c7', fg: '#92400e', btn: '#4b5563' },
};

const buildDetailsHtml = ({ guestName, plan }) => {
  const rows = [];
  if (guestName) rows.push(`<div><strong>Guest:</strong> ${escapeHtml(guestName)}</div>`);
  if (plan?.title) rows.push(`<div><strong>Event:</strong> ${escapeHtml(plan.title)}</div>`);
  if (plan?.eventType) rows.push(`<div><strong>Type:</strong> ${escapeHtml(plan.eventType)}</div>`);
  if (plan?.eventDate) {
    rows.push(`<div><strong>Date:</strong> ${escapeHtml(new Date(plan.eventDate).toDateString())}</div>`);
  }
  if (plan?.venue) rows.push(`<div><strong>Venue:</strong> ${escapeHtml(plan.venue)}</div>`);
  return rows.length ? `<div class="details">${rows.join('')}</div>` : '';
};

const sendError = (req, res, statusCode, message) => {
  if (wantsJson(req)) {
    return res.status(statusCode).json({ success: false, message });
  }
  return res.status(statusCode).send(
    renderPage({
      title: 'Invitation Link Error',
      accent: ACCENTS.error,
      badge: 'Unavailable',
      heading: 'Unable to Process Link',
      message,
    })
  );
};

// GET /action?token=&status= — ANTI-SCANNER confirmation page.
// Strictly read-only: NEVER mutates the database on GET.
export const renderActionConfirmation = async (req, res) => {
  try {
    const rawToken = String(req.query.token || '').trim();
    const action = normalizeActionStatus(req.query.status);

    if (!isValidRawTokenFormat(rawToken) || !action) {
      return sendError(req, res, 400, 'This invitation link is invalid or incomplete.');
    }

    const tokenHash = hashActionToken(rawToken);
    const tokenDoc = await ActionToken.findOne({ tokenHash }).lean();

    if (!tokenDoc) {
      return sendError(req, res, 400, 'This invitation link is invalid or no longer exists.');
    }
    if (tokenDoc.usedAt) {
      return sendError(
        req,
        res,
        410,
        'This invitation link has already been used and cannot be reused.'
      );
    }
    if (new Date(tokenDoc.expiresAt) <= new Date()) {
      return sendError(req, res, 410, 'This invitation link has expired.');
    }

    const [list, plan] = await Promise.all([
      GuestList.findById(tokenDoc.listId).lean(),
      EventPlan.findById(tokenDoc.planId).select('title eventType eventDate venue').lean(),
    ]);
    const guest = list?.guests?.find((g) => String(g._id) === String(tokenDoc.guestId));
    if (!list || !guest) {
      return sendError(req, res, 404, 'The invitation record could not be found.');
    }

    const isAccept = action === 'accept';
    const altAction = isAccept ? 'reject' : 'accept';
    const altLabel = isAccept ? 'Reject instead' : 'Accept instead';

    if (wantsJson(req)) {
      return res.status(200).json({
        success: true,
        message: isAccept ? 'Confirm Accept?' : 'Confirm Reject?',
        data: {
          action,
          guestName: guest.name,
          event: plan
            ? {
                title: plan.title,
                eventType: plan.eventType,
                eventDate: plan.eventDate,
                venue: plan.venue,
              }
            : null,
          expiresAt: tokenDoc.expiresAt,
        },
      });
    }

    return res.status(200).send(
      renderPage({
        title: isAccept ? 'Confirm Accept' : 'Confirm Reject',
        accent: isAccept ? ACCENTS.accept : ACCENTS.reject,
        badge: 'Confirmation Required',
        heading: isAccept ? 'Confirm Accept?' : 'Confirm Reject?',
        message: isAccept
          ? 'Please confirm below to accept this invitation. This link can only be used once.'
          : 'Please confirm below to reject this invitation. This link can only be used once.',
        detailsHtml: buildDetailsHtml({ guestName: guest.name, plan }),
        bodyHtml: `
          <form method="POST" action="/action">
            <input type="hidden" name="token" value="${escapeHtml(rawToken)}" />
            <input type="hidden" name="status" value="${escapeHtml(action)}" />
            <button type="submit" class="btn">${isAccept ? 'Yes, Accept' : 'Yes, Reject'}</button>
          </form>
          <a class="alt" href="/action?token=${encodeURIComponent(rawToken)}&status=${altAction}">${altLabel}</a>
        `,
      })
    );
  } catch (error) {
    return sendError(req, res, 500, 'Something went wrong while loading this invitation.');
  }
};

// POST /action — atomically validates & consumes the single-use token and updates DB.
export const submitActionResponse = async (req, res) => {
  try {
    const rawToken = String(req.body?.token || req.query?.token || '').trim();
    const action = normalizeActionStatus(req.body?.status || req.query?.status);

    if (!isValidRawTokenFormat(rawToken) || !action) {
      return sendError(req, res, 400, 'Invalid request: missing or invalid token/status.');
    }

    const tokenHash = hashActionToken(rawToken);
    const now = new Date();

    // Atomic single-use claim prevents double submission and replay races
    const claimed = await ActionToken.findOneAndUpdate(
      {
        tokenHash,
        usedAt: null,
        expiresAt: { $gt: now },
      },
      {
        $set: { usedAt: now, usedAction: action },
      },
      { new: true }
    );

    if (!claimed) {
      const existing = await ActionToken.findOne({ tokenHash }).lean();
      if (!existing) {
        return sendError(req, res, 400, 'This invitation link is invalid or no longer exists.');
      }
      if (existing.usedAt) {
        return sendError(
          req,
          res,
          410,
          'This invitation link has already been used and cannot be reused.'
        );
      }
      return sendError(req, res, 410, 'This invitation link has expired.');
    }

    const list = await GuestList.findById(claimed.listId);
    const guest = list?.guests?.id(claimed.guestId);
    if (!list || !guest) {
      return sendError(req, res, 404, 'The invitation record could not be found.');
    }

    const mappedStatus = action === 'accept' ? 'attending' : 'declined';
    guest.rsvpStatus = mappedStatus;
    guest.responseAt = now;
    await list.save();

    const plan = await EventPlan.findById(claimed.planId)
      .select('title eventType eventDate venue')
      .lean();

    const isAccept = action === 'accept';
    const resultMessage = isAccept
      ? 'Request Accepted Successfully'
      : 'Request Rejected Successfully';

    if (wantsJson(req)) {
      return res.status(200).json({
        success: true,
        message: resultMessage,
        data: {
          action,
          rsvpStatus: mappedStatus,
          guestName: guest.name,
        },
      });
    }

    return res.status(200).send(
      renderPage({
        title: resultMessage,
        accent: isAccept ? ACCENTS.accept : ACCENTS.reject,
        badge: isAccept ? 'Accepted' : 'Rejected',
        heading: resultMessage,
        message: isAccept
          ? 'Thank you for accepting the invitation. Your response has been recorded. You may close this page.'
          : 'Your response has been recorded. You may close this page.',
        detailsHtml: buildDetailsHtml({ guestName: guest.name, plan }),
      })
    );
  } catch (error) {
    return sendError(req, res, 500, 'Something went wrong while recording your response.');
  }
};
