import express from 'express';
import { protect } from '../middleware/auth.js';
import { uploadPlanCover, uploadExpenseReceipt } from '../middleware/upload.js';
import {
  createPlan,
  getPlans,
  getPlan,
  updatePlan,
  deletePlan,
  addChecklistItem,
  updateChecklistItem,
  deleteChecklistItem,
  addExpense,
  updateExpense,
  deleteExpense,
  downloadExpenseVoucher,
} from '../controllers/plannerController.js';

const router = express.Router();

router.use(protect);

// Plan CRUD
router.route('/').post(uploadPlanCover, createPlan).get(getPlans);
router.route('/:id').get(getPlan).put(uploadPlanCover, updatePlan).delete(deletePlan);

// Checklist sub-routes
router.post('/:id/checklist', addChecklistItem);
router.route('/:id/checklist/:itemId').put(updateChecklistItem).delete(deleteChecklistItem);

// Expense sub-routes
router.post('/:id/expenses', uploadExpenseReceipt, addExpense);
router.get('/:id/expenses/:expId/voucher', downloadExpenseVoucher);
router.route('/:id/expenses/:expId').put(uploadExpenseReceipt, updateExpense).delete(deleteExpense);

export default router;
