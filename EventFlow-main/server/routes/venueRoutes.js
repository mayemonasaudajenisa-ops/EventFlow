import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import {
  getVenues,
  getVenueMeta,
  getVenueById,
  scrapeVenues,
} from '../controllers/venueController.js';

const router = express.Router();

router.get('/', getVenues);
router.get('/meta', getVenueMeta);
router.get('/:id', getVenueById);
router.post('/scrape', protect, authorize('admin'), scrapeVenues);

export default router;

