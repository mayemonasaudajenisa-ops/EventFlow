import jwt from 'jsonwebtoken';
import GuestList from '../models/GuestList.js';
import EventPlan from '../models/EventPlan.js';
import { getEmailTransportInfo, sendRsvpEmail } from '../services/emailService.js';
import { createSingleUseActionToken } from '../utils/actionTokens.js';

const buildRsvpPayload = ({ guest, plan, list }) => {
  const token = jwt.sign(
    {
      guestId: guest._id.toString(),
      planId: plan._id.toString(),
      listId: list._id.toString(),
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
  const rsvpLink = `${clientUrl}/rsvp/${token}`;
  const eventDate = plan.eventDate ? new Date(plan.eventDate).toDateString() : 'TBD';

  return { token, rsvpLink, eventDate };
};

// GET /api/guests/email-status — protected — tells UI which Email API/transport is active
export const getEmailStatus = async (req, res) => {
  return res.json({
    success: true,
    data: getEmailTransportInfo(),
  });
};

// GET /api/guests/:planId/:guestId/invite-link — protected — generate RSVP link for a guest
export const getGuestInviteLink = async (req, res) => {
  try {
    const list = await GuestList.findOne({ plan: req.params.planId, user: req.user._id });
    if (!list) return res.status(404).json({ success: false, message: 'Guest list not found' });

    const guest = list.guests.id(req.params.guestId);
    if (!guest) return res.status(404).json({ success: false, message: 'Guest not found' });

    const plan = await EventPlan.findById(req.params.planId);
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });

    const { rsvpLink } = buildRsvpPayload({ guest, plan, list });

    return res.json({
      success: true,
      message: 'RSVP link generated',
      data: {
        guestId: guest._id,
        name: guest.name,
        email: guest.email || '',
        rsvpLink,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Helper — get or create GuestList doc for a plan
const getOrCreateGuestList = async (planId, userId) => {
  let list = await GuestList.findOne({ plan: planId, user: userId });
  if (!list) {
    list = await GuestList.create({ plan: planId, user: userId, guests: [] });
  }
  return list;
};

// GET /api/guests/:planId
export const getGuestList = async (req, res) => {
  try {
    const list = await GuestList.findOne({ plan: req.params.planId, user: req.user._id });
    if (!list) return res.json({ success: true, message: 'No guests yet', data: { guests: [] } });
    return res.json({ success: true, message: 'Guest list retrieved', data: list });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/guests/:planId — add guest(s): accepts { guests: [...] } or single guest object
export const addGuests = async (req, res) => {
  try {
    const list = await getOrCreateGuestList(req.params.planId, req.user._id);
    const incoming = req.body.guests ?? [req.body];
    list.guests.push(...incoming);
    await list.save();
    return res.status(201).json({ success: true, message: 'Guest(s) added', data: list });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/guests/:planId/:guestId
export const updateGuest = async (req, res) => {
  try {
    const list = await GuestList.findOne({ plan: req.params.planId, user: req.user._id });
    if (!list) return res.status(404).json({ success: false, message: 'Guest list not found' });
    const guest = list.guests.id(req.params.guestId);
    if (!guest) return res.status(404).json({ success: false, message: 'Guest not found' });
    if (req.body.rsvpStatus && req.body.rsvpStatus !== guest.rsvpStatus) {
      guest.responseAt = new Date();
    }
    Object.assign(guest, req.body);
    await list.save();
    return res.json({ success: true, message: 'Guest updated', data: guest });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE /api/guests/:planId/:guestId
export const removeGuest = async (req, res) => {
  try {
    const list = await GuestList.findOne({ plan: req.params.planId, user: req.user._id });
    if (!list) return res.status(404).json({ success: false, message: 'Guest list not found' });
    const guest = list.guests.id(req.params.guestId);
    if (!guest) return res.status(404).json({ success: false, message: 'Guest not found' });
    guest.deleteOne();
    await list.save();
    return res.json({ success: true, message: 'Guest removed', data: null });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/guests/:planId/invite — send RSVP emails to selected guests
export const sendInvites = async (req, res) => {
  try {
    const { guestIds } = req.body;
    const list = await GuestList.findOne({ plan: req.params.planId, user: req.user._id });
    if (!list) return res.status(404).json({ success: false, message: 'Guest list not found' });

    const plan = await EventPlan.findById(req.params.planId);
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });

    const targets = guestIds
      ? list.guests.filter((g) => guestIds.includes(g._id.toString()))
      : list.guests;

    const results = [];
    for (const guest of targets) {
      if (!guest.email) {
        results.push({
          guestId: guest._id,
          name: guest.name,
          status: 'skipped',
          reason: 'no email',
        });
        continue;
      }

      const eventDate = plan.eventDate ? new Date(plan.eventDate).toDateString() : 'TBD';
      try {
        // Generate cryptographically random, single-use, expiring token for Accept / Reject links
        const { acceptUrl, rejectUrl, expiresAt } = await createSingleUseActionToken({
          listId: list._id,
          guestId: guest._id,
          planId: plan._id,
        });

        const emailResult = await sendRsvpEmail({
          to: guest.email,
          guestName: guest.name,
          hostName: req.user.name,
          eventTitle: plan.title,
          eventDate,
          eventType: plan.eventType || 'Event',
          acceptUrl,
          rejectUrl,
        });

        guest.inviteSentAt = new Date();
        results.push({
          guestId: guest._id,
          name: guest.name,
          status: 'sent',
          email: guest.email,
          provider: emailResult?.provider || null,
          messageId: emailResult?.id || null,
          expiresAt,
        });
      } catch (err) {
        results.push({
          guestId: guest._id,
          name: guest.name,
          status: 'failed',
          email: guest.email,
          reason: err.message,
        });
      }
    }

    await list.save();

    const summary = {
      sent: results.filter((r) => r.status === 'sent').length,
      failed: results.filter((r) => r.status === 'failed').length,
      skipped: results.filter((r) => r.status === 'skipped').length,
    };

    const firstFailure = results.find((r) => r.status === 'failed')?.reason;
    const message =
      summary.failed === 0 && summary.skipped === 0
        ? `Sent ${summary.sent} email invitation(s) successfully.`
        : summary.sent === 0 && summary.failed > 0
          ? `Failed to send ${summary.failed} invitation(s): ${firstFailure}`
          : `Processed invitations: ${summary.sent} sent, ${summary.failed} failed, ${summary.skipped} skipped.${firstFailure ? ` (${firstFailure})` : ''}`;

    const httpStatus = summary.sent === 0 && summary.failed > 0 ? 502 : 200;
    return res.status(httpStatus).json({
      success: summary.sent > 0 || summary.failed === 0,
      message,
      summary,
      data: results,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/guests/rsvp/:token — PUBLIC — handle RSVP response
export const handleRsvp = async (req, res) => {
  try {
    const { token } = req.params;
    const { status } = req.query; // attending | declined | maybe

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return res.status(400).json({ success: false, message: 'Invalid or expired RSVP link' });
    }

    const { guestId, listId, planId } = decoded;
    const list = await GuestList.findById(listId);
    if (!list) return res.status(404).json({ success: false, message: 'Guest list not found' });

    const guest = list.guests.id(guestId);
    if (!guest) return res.status(404).json({ success: false, message: 'Guest not found' });

    const allowed = ['attending', 'declined', 'maybe'];
    if (status && allowed.includes(status)) {
      guest.rsvpStatus = status;
      guest.responseAt = new Date();
      await list.save();
    }

    const plan = planId ? await EventPlan.findById(planId).select('title eventDate eventType venue') : null;

    return res.json({
      success: true,
      message: status && allowed.includes(status) ? 'RSVP recorded' : 'Invitation loaded',
      data: {
        name: guest.name,
        rsvpStatus: guest.rsvpStatus,
        event: plan
          ? {
              title: plan.title,
              eventType: plan.eventType,
              eventDate: plan.eventDate,
              venue: plan.venue,
            }
          : null,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
