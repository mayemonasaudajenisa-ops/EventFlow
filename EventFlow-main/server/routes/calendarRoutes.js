import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import {
  getMyCalendar,
  blockDate,
  unblockDate,
  getOrganizerCalendar,
  checkDateAvailability,
} from '../controllers/calendarController.js';

const router = express.Router();

// Organizer calendar management (Protected - organizer only)
router.get('/me', protect, authorize('organizer'), getMyCalendar);
router.post('/block', protect, authorize('organizer'), blockDate);
router.delete('/block/:date', protect, authorize('organizer'), unblockDate);

// Public routes (Read-only for clients / public discovery)
// Note: /check must come before /:organizerId so 'check' is not treated as an ID
router.get('/organizer/:organizerId/check', checkDateAvailability);
router.get('/organizer/:organizerId', getOrganizerCalendar);

export default router;

