import express from 'express';
import { protect } from '../middleware/auth.js';
import {
  applyOrganizer,
  getMyOrganizerProfile,
  getNearbyOrganizers,
  seedNearbyOrganizers,
} from '../controllers/organizerController.js';

const router = express.Router();

// Public Map-based search & nearby organizers (Module 2 - Member 2)
router.get('/nearby', getNearbyOrganizers);
router.post('/seed', seedNearbyOrganizers);

// Protected organizer application routes
router.post('/apply', protect, applyOrganizer);
router.get('/me', protect, getMyOrganizerProfile);

export default router;

