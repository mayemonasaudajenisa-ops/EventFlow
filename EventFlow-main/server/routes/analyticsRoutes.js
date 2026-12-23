import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { getMyAnalytics } from '../controllers/analyticsController.js';

const router = express.Router();

router.get('/me', protect, authorize('organizer'), getMyAnalytics);

export default router;

