import express from 'express';
import {
  renderActionConfirmation,
  submitActionResponse,
} from '../controllers/actionController.js';

const router = express.Router();

// Public, independent one-click email approval endpoints
// GET never mutates the DB (anti-scanner confirmation UI)
router.get('/action', renderActionConfirmation);
// POST atomically consumes the single-use token and updates DB
router.post('/action', express.urlencoded({ extended: false }), submitActionResponse);

export default router;
