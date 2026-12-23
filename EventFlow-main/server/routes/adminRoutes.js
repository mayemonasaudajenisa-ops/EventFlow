import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import {
  getUsers,
  updateUserStatus,
  getOrganizers,
  updateOrganizerVerification,
  getAdminStats,
} from '../controllers/adminController.js';
import {
  getCategories,
  createCategory,
  updateCategory,
  toggleCategoryStatus,
} from '../controllers/categoryController.js';

const router = express.Router();

// Apply authentication and admin role authorization to all admin routes
router.use(protect, authorize('admin'));

// Platform statistics overview
router.get('/stats', getAdminStats);

// User Management
router.get('/users', getUsers);
router.patch('/users/:id/status', updateUserStatus);

// Category Management
router.get('/categories', getCategories);
router.post('/categories', createCategory);
router.put('/categories/:id', updateCategory);
router.patch('/categories/:id', updateCategory);
router.patch('/categories/:id/status', toggleCategoryStatus);

// Organizer Verification & Management (list by status, approve/reject with reason)
router.get('/organizers', getOrganizers);
router.get('/organizers/status/:status', getOrganizers);
router.patch('/organizers/:id', updateOrganizerVerification);
router.patch('/organizers/:id/status', updateOrganizerVerification);

export default router;

