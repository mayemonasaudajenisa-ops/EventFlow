import mongoose from 'mongoose';

const eventRequestSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
    },
    eventType: {
      type: String,
      required: [true, 'Event type is required'],
      enum: ['Wedding', 'Gaye Holud & Mehendi', 'Corporate Gala', 'Birthday Party', 'Concert & Festival', 'Conference / Seminar'],
    },
    dateTime: {
      type: Date,
      required: [true, 'Event date and time is required'],
    },
    venue: {
      address: { type: String, required: true, trim: true },
      isOutdoor: { type: Boolean, default: false },
    },
    guestCount: {
      type: Number,
      required: [true, 'Guest count is required'],
      min: [10, 'Minimum 10 guests required'],
    },
    budget: {
      type: Number,
      required: [true, 'Budget is required'],
      min: [0, 'Budget cannot be negative'],
    },
    specialRequirements: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Completed', 'Cancelled'],
      default: 'Pending',
    },
  },
  { timestamps: true }
);

const EventRequest = mongoose.model('EventRequest', eventRequestSchema);
export default EventRequest;

