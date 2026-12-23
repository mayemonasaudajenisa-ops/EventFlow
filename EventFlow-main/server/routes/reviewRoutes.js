import express from 'express';
import {
  getPackageReviews,
  createReview,
  voteHelpful,
  seedReviews,
} from '../controllers/reviewController.js';

const router = express.Router();

// Public review endpoints (Module 3 - Member 2)
router.get('/package/:packageId', getPackageReviews);
router.post('/', createReview);
router.post('/:id/helpful', voteHelpful);
router.post('/seed', seedReviews);

export default router;
