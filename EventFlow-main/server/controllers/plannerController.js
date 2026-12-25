import fs from 'fs';
import path from 'path';
import EventPlan from '../models/EventPlan.js';
import Booking from '../models/Booking.js';
import { uploadDir } from '../middleware/upload.js';
import { buildExpenseVoucherPdf } from '../services/voucherService.js';

const deleteUploadFile = (fileUrl) => {
  if (!fileUrl || typeof fileUrl !== 'string' || !fileUrl.startsWith('/uploads/')) return;
  const filePath = path.join(uploadDir, path.basename(fileUrl));
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch (err) {
      console.error(`Failed to delete file ${filePath}:`, err.message);
    }
  }
};

const parseBoolean = (val) => val === true || val === 'true';

const pickPlanFields = (body = {}) => {
  const fields = {};
  if (body.title !== undefined) fields.title = body.title;
  if (body.eventDate !== undefined) fields.eventDate = body.eventDate || null;
  if (body.eventType !== undefined) fields.eventType = body.eventType;
  if (body.venue !== undefined) fields.venue = body.venue;
  if (body.guestCount !== undefined) fields.guestCount = Number(body.guestCount) || 0;
  if (body.totalBudget !== undefined) fields.totalBudget = Number(body.totalBudget) || 0;
  if (body.notes !== undefined) fields.notes = body.notes;
  return fields;
};

const pickExpenseFields = (body = {}) => {
  const fields = {};
  if (body.category !== undefined) fields.category = body.category;
  if (body.description !== undefined) fields.description = body.description;
  if (body.amount !== undefined) fields.amount = Number(body.amount) || 0;
  if (body.paid !== undefined) fields.paid = parseBoolean(body.paid);
  if (body.paymentDate !== undefined) fields.paymentDate = body.paymentDate || null;
  if (body.notes !== undefined) fields.notes = body.notes;
  if (body.date !== undefined) fields.date = body.date || Date.now();
  return fields;
};

const getPlanAccess = (plan, user) => {
  const uid = String(user?._id || user);
  const isAdmin = user?.role === 'admin';
  const isClient = String(plan.user?._id || plan.user) === uid;
  const isOrganizer = Boolean(plan.organizer) && String(plan.organizer?._id || plan.organizer) === uid;
  const isBookingLinked = Boolean(plan.booking);
  const canView = isClient || isOrganizer || isAdmin;
  const canManage = isBookingLinked ? (isOrganizer || isAdmin) : (isClient || isAdmin);
  return { isClient, isOrganizer, isAdmin, isBookingLinked, canView, canManage };
};

const BOOKING_POPULATE = {
  path: 'booking',
  select: 'status totalAmount advanceAmount remainingAmount payment',
};

const pickChecklistFields = (body = {}) => {
  const fields = {};
  if (body.task !== undefined) fields.task = body.task;
  if (body.category !== undefined) fields.category = body.category;
  if (body.dueDate !== undefined) fields.dueDate = body.dueDate || null;
  if (body.isCompleted !== undefined) fields.isCompleted = parseBoolean(body.isCompleted);
  return fields;
};

// ── Plans CRUD ──────────────────────────────────────────────────────────────

export const createPlan = async (req, res) => {
  try {
    const planData = {
      ...pickPlanFields(req.body),
      user: req.user._id,
    };
    if (req.file) {
      planData.coverImage = `/uploads/${req.file.filename}`;
    }
    const plan = await EventPlan.create(planData);
    return res.status(201).json({ success: true, message: 'Plan created', data: plan });
  } catch (error) {
    if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getPlans = async (req, res) => {
  try {
    const query =
      req.user.role === 'admin'
        ? {}
        : { $or: [{ user: req.user._id }, { organizer: req.user._id }] };
    // Only bookings whose 30% advance has been paid (cancelled ones excluded)
    const paidBookingIds = await Booking.find({
      'payment.paymentStatus': { $in: ['Advance Paid', 'Fully Paid'] },
      status: { $ne: 'Cancelled' },
    }).distinct('_id');

    const plans = await EventPlan.find({ ...query, booking: { $in: paidBookingIds } })
      .populate(BOOKING_POPULATE)
      .populate('organizer', 'name email')
      .populate('user', 'name email')
      .sort({ createdAt: -1 });
    return res.json({ success: true, message: 'Plans retrieved', data: plans });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getPlan = async (req, res) => {
  try {
    const plan = await EventPlan.findById(req.params.id)
      .populate(BOOKING_POPULATE)
      .populate('organizer', 'name email')
      .populate('user', 'name email');
    if (!plan || !getPlanAccess(plan, req.user).canView) {
      return res.status(404).json({ success: false, message: 'Plan not found' });
    }
    return res.json({ success: true, message: 'Plan retrieved', data: plan });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updatePlan = async (req, res) => {
  try {
    const plan = await EventPlan.findById(req.params.id);
    if (!plan || !getPlanAccess(plan, req.user).canView) {
      if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
      return res.status(404).json({ success: false, message: 'Plan not found' });
    }
    if (!getPlanAccess(plan, req.user).canManage) {
      if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
      return res.status(403).json({
        success: false,
        message: 'Only the assigned organizer can modify a booking-linked event plan',
      });
    }

    Object.assign(plan, pickPlanFields(req.body));

    if (req.file) {
      deleteUploadFile(plan.coverImage);
      plan.coverImage = `/uploads/${req.file.filename}`;
    } else if (parseBoolean(req.body.removeCoverImage)) {
      deleteUploadFile(plan.coverImage);
      plan.coverImage = '';
    }

    await plan.save();
    await plan.populate([BOOKING_POPULATE, { path: 'organizer', select: 'name email' }, { path: 'user', select: 'name email' }]);
    return res.json({ success: true, message: 'Plan updated', data: plan });
  } catch (error) {
    if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deletePlan = async (req, res) => {
  try {
    const plan = await EventPlan.findById(req.params.id);
    if (!plan || !getPlanAccess(plan, req.user).canView) {
      return res.status(404).json({ success: false, message: 'Plan not found' });
    }
    if (!getPlanAccess(plan, req.user).canManage) {
      return res.status(403).json({
        success: false,
        message: 'Only the assigned organizer can delete a booking-linked event plan',
      });
    }
    await plan.deleteOne();

    deleteUploadFile(plan.coverImage);
    for (const exp of plan.expenses || []) {
      deleteUploadFile(exp?.receiptUrl);
    }

    return res.json({ success: true, message: 'Plan deleted', data: null });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ── Checklist ───────────────────────────────────────────────────────────────

export const addChecklistItem = async (req, res) => {
  try {
    const plan = await EventPlan.findById(req.params.id);
    if (!plan || !getPlanAccess(plan, req.user).canView) {
      return res.status(404).json({ success: false, message: 'Plan not found' });
    }
    if (!getPlanAccess(plan, req.user).canManage) {
      return res.status(403).json({ success: false, message: 'Only the assigned organizer can modify the checklist' });
    }
    plan.checklist.push(pickChecklistFields(req.body));
    await plan.save();
    await plan.populate([BOOKING_POPULATE, { path: 'organizer', select: 'name email' }, { path: 'user', select: 'name email' }]);
    return res.status(201).json({ success: true, message: 'Checklist item added', data: plan });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateChecklistItem = async (req, res) => {
  try {
    const plan = await EventPlan.findById(req.params.id);
    if (!plan || !getPlanAccess(plan, req.user).canView) {
      return res.status(404).json({ success: false, message: 'Plan not found' });
    }
    if (!getPlanAccess(plan, req.user).canManage) {
      return res.status(403).json({ success: false, message: 'Only the assigned organizer can modify the checklist' });
    }
    const item = plan.checklist.id(req.params.itemId);
    if (!item) return res.status(404).json({ success: false, message: 'Checklist item not found' });

    const updates = pickChecklistFields(req.body);
    Object.assign(item, updates);
    if (updates.isCompleted === true && !item.completedAt) item.completedAt = new Date();
    if (updates.isCompleted === false) item.completedAt = undefined;

    await plan.save();
    await plan.populate([BOOKING_POPULATE, { path: 'organizer', select: 'name email' }, { path: 'user', select: 'name email' }]);
    return res.json({ success: true, message: 'Checklist item updated', data: plan });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteChecklistItem = async (req, res) => {
  try {
    const plan = await EventPlan.findById(req.params.id);
    if (!plan || !getPlanAccess(plan, req.user).canView) {
      return res.status(404).json({ success: false, message: 'Plan not found' });
    }
    if (!getPlanAccess(plan, req.user).canManage) {
      return res.status(403).json({ success: false, message: 'Only the assigned organizer can modify the checklist' });
    }
    const item = plan.checklist.id(req.params.itemId);
    if (!item) return res.status(404).json({ success: false, message: 'Checklist item not found' });
    item.deleteOne();
    await plan.save();
    await plan.populate([BOOKING_POPULATE, { path: 'organizer', select: 'name email' }, { path: 'user', select: 'name email' }]);
    return res.json({ success: true, message: 'Checklist item deleted', data: plan });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ── Expenses ────────────────────────────────────────────────────────────────

export const addExpense = async (req, res) => {
  try {
    const plan = await EventPlan.findById(req.params.id);
    if (!plan || !getPlanAccess(plan, req.user).canView) {
      if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
      return res.status(404).json({ success: false, message: 'Plan not found' });
    }
    if (!getPlanAccess(plan, req.user).canManage) {
      if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
      return res.status(403).json({ success: false, message: 'Only the assigned organizer can modify expenses' });
    }
    const expenseData = pickExpenseFields(req.body);
    if (req.file) {
      expenseData.receiptUrl = `/uploads/${req.file.filename}`;
    }
    plan.expenses.push(expenseData);
    await plan.save();
    await plan.populate([BOOKING_POPULATE, { path: 'organizer', select: 'name email' }, { path: 'user', select: 'name email' }]);
    return res.status(201).json({ success: true, message: 'Expense added', data: plan });
  } catch (error) {
    if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateExpense = async (req, res) => {
  try {
    const plan = await EventPlan.findById(req.params.id);
    if (!plan || !getPlanAccess(plan, req.user).canView) {
      if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
      return res.status(404).json({ success: false, message: 'Plan not found' });
    }
    if (!getPlanAccess(plan, req.user).canManage) {
      if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
      return res.status(403).json({ success: false, message: 'Only the assigned organizer can modify expenses' });
    }
    const expense = plan.expenses.id(req.params.expId);
    if (!expense) {
      if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
      return res.status(404).json({ success: false, message: 'Expense not found' });
    }

    Object.assign(expense, pickExpenseFields(req.body));

    if (req.file) {
      deleteUploadFile(expense.receiptUrl);
      expense.receiptUrl = `/uploads/${req.file.filename}`;
    } else if (parseBoolean(req.body.removeReceipt)) {
      deleteUploadFile(expense.receiptUrl);
      expense.receiptUrl = '';
    }

    await plan.save();
    await plan.populate([BOOKING_POPULATE, { path: 'organizer', select: 'name email' }, { path: 'user', select: 'name email' }]);
    return res.json({ success: true, message: 'Expense updated', data: plan });
  } catch (error) {
    if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteExpense = async (req, res) => {
  try {
    const plan = await EventPlan.findById(req.params.id);
    if (!plan || !getPlanAccess(plan, req.user).canView) {
      return res.status(404).json({ success: false, message: 'Plan not found' });
    }
    if (!getPlanAccess(plan, req.user).canManage) {
      return res.status(403).json({ success: false, message: 'Only the assigned organizer can modify expenses' });
    }
    const expense = plan.expenses.id(req.params.expId);
    if (!expense) return res.status(404).json({ success: false, message: 'Expense not found' });

    deleteUploadFile(expense.receiptUrl);
    expense.deleteOne();
    await plan.save();
    await plan.populate([BOOKING_POPULATE, { path: 'organizer', select: 'name email' }, { path: 'user', select: 'name email' }]);
    return res.json({ success: true, message: 'Expense deleted', data: plan });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const downloadExpenseVoucher = async (req, res) => {
  try {
    const plan = await EventPlan.findById(req.params.id);
    if (!plan || !getPlanAccess(plan, req.user).canView) {
      return res.status(404).json({ success: false, message: 'Plan not found' });
    }

    const expense = plan.expenses.id(req.params.expId);
    if (!expense) return res.status(404).json({ success: false, message: 'Expense not found' });

    const voucherNumber = `EV-${expense._id.toString().slice(-6).toUpperCase()}`;
    const pdfBuffer = await buildExpenseVoucherPdf({ plan, expense, voucherNumber });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="voucher-${voucherNumber}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    return res.send(pdfBuffer);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};