import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema({
  category: { type: String, required: true, trim: true },
  description: { type: String, trim: true },
  amount: { type: Number, required: true, default: 0 },
  paid: { type: Boolean, default: false },
  paymentDate: { type: Date, default: null },
  notes: { type: String, trim: true, default: '' },
  receiptUrl: { type: String, trim: true, default: '' },
  date: { type: Date, default: Date.now },
});

const checklistItemSchema = new mongoose.Schema({
  task: { type: String, required: true, trim: true },
  category: { type: String, trim: true },
  dueDate: { type: Date },
  isCompleted: { type: Boolean, default: false },
  completedAt: { type: Date },
});

const eventPlanSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Plan title is required'],
      trim: true,
    },
    eventDate: { type: Date },
    eventType: { type: String, trim: true },
    venue: { type: String, trim: true, default: '' },
    guestCount: { type: Number, default: 0 },
    totalBudget: { type: Number, default: 0 },
    coverImage: { type: String, trim: true, default: '' },
    expenses: [expenseSchema],
    checklist: [checklistItemSchema],
    aiBudget: {
      costBreakdown: { type: [mongoose.Schema.Types.Mixed], default: [] },
      totalEstimated: { type: Number, default: 0 },
      suggestions: { type: [String], default: [] },
      matchingOrganizers: { type: [mongoose.Schema.Types.Mixed], default: [] },
      generatedAt: { type: Date, default: null },
    },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

// Enforce 1 EventPlan per real Booking while allowing unlimited personal plans (booking: null).
eventPlanSchema.index(
  { booking: 1 },
  {
    unique: true,
    partialFilterExpression: { booking: { $type: 'objectId' } },
  }
);

const EventPlan = mongoose.model('EventPlan', eventPlanSchema);
export default EventPlan;
