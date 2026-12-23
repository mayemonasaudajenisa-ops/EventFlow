import express from 'express';
import { protect } from '../middleware/auth.js';
import { getBudgetPlan } from '../controllers/aiController.js';

const router = express.Router();

router.use(protect);

router.post('/budget-plan', getBudgetPlan);

export default router;
