import express from 'express';
import { protect } from '../middleware/auth.js';
import {
  getGuestList,
  addGuests,
  updateGuest,
  removeGuest,
  sendInvites,
  handleRsvp,
} from '../controllers/guestController.js';

const router = express.Router();

// Public RSVP response route
router.get('/rsvp/:token', handleRsvp);

// Protected guest management routes
router.get('/:planId', protect, getGuestList);
router.post('/:planId', protect, addGuests);
router.put('/:planId/:guestId', protect, updateGuest);
router.delete('/:planId/:guestId', protect, removeGuest);
router.post('/:planId/invite', protect, sendInvites);

export default router;
