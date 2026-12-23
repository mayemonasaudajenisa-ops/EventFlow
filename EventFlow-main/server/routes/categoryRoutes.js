import express from 'express';
import {
  getCategories,
  createCategory,
  updateCategory,
  toggleCategoryStatus,
} from '../controllers/categoryController.js';

const router = express.Router();

// GET /api/categories - retrieve categories
router.get('/', getCategories);

// POST /api/categories - create a category
router.post('/', createCategory);

// PUT & PATCH /api/categories/:id - rename or update category
router.put('/:id', updateCategory);
router.patch('/:id', updateCategory);

// PATCH /api/categories/:id/status - deactivate or toggle category status
router.patch('/:id/status', toggleCategoryStatus);

export default router;
