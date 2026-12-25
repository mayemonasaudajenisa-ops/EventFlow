import express from 'express';
import { protect } from '../middleware/auth.js';
import {
  getGuestList,
  addGuests,
  updateGuest,
  removeGuest,
  sendInvites,
  handleRsvp,
  getGuestInviteLink,
  getEmailStatus,
} from '../controllers/guestController.js';

const router = express.Router();

// Public RSVP response route
router.get('/rsvp/:token', handleRsvp);

// Active email transport status (Brevo API / Gmail SMTP)
router.get('/email-status', protect, getEmailStatus);

// Protected guest management routes
router.get('/:planId', protect, getGuestList);
router.post('/:planId', protect, addGuests);
router.get('/:planId/:guestId/invite-link', protect, getGuestInviteLink);
router.put('/:planId/:guestId', protect, updateGuest);
router.delete('/:planId/:guestId', protect, removeGuest);
router.post('/:planId/invite', protect, sendInvites);

export default router;
