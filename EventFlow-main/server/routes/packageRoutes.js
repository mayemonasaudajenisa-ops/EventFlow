import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { uploadPackageImages } from '../middleware/upload.js';
import {
  createPackage,
  getMyPackages,
  getAllPackages,
  getPackageById,
  updatePackage,
  updatePackageStatus,
  deletePackage,
  getYouTubePreview,
} from '../controllers/packageController.js';

const router = express.Router();

// Public routes: list packages and view package details
router.get('/', getAllPackages);

// Organizer routes (protected)
// NOTE: /mine must come before /:id so "mine" is not treated as an ID param
router.get('/mine', protect, authorize('organizer'), getMyPackages);

// Organizer YouTube video preview helper
router.post(
  '/youtube-preview',
  protect,
  authorize('organizer'),
  getYouTubePreview
);


router.get('/:id', getPackageById);


router.post(
  '/',
  protect,
  authorize('organizer'),
  uploadPackageImages,
  createPackage
);

router.put(
  '/:id',
  protect,
  authorize('organizer'),
  uploadPackageImages,
  updatePackage
);

router.patch(
  '/:id/status',
  protect,
  authorize('organizer'),
  updatePackageStatus
);

router.delete(
  '/:id',
  protect,
  authorize('organizer'),
  deletePackage
);

export default router;

