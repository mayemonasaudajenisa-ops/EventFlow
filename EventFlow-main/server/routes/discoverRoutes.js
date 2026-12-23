import express from 'express';
import {
  searchPackages,
  getPackageById,
  createPackage,
  seedSamplePackages,
} from '../controllers/discoverController.js';

const router = express.Router();

// Search and filter endpoint (Module 1 - Member 2 SHAHIB)
router.get('/', searchPackages);
router.get('/search', searchPackages);

// Seed sample data helper
router.post('/seed', seedSamplePackages);

// Single package detail
router.get('/:id', getPackageById);

// Create package
router.post('/', createPackage);

export default router;
