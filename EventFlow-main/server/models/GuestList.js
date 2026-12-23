import mongoose from 'mongoose';

const guestSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, trim: true, lowercase: true },
  phone: { type: String, trim: true },
  rsvpStatus: {
    type: String,
    enum: ['pending', 'attending', 'declined', 'maybe'],
    default: 'pending',
  },
  inviteSentAt: { type: Date },
  responseAt: { type: Date },
  plusOne: { type: Boolean, default: false },
  dietaryRestrictions: { type: String, trim: true },
  notes: { type: String, trim: true },
});

const guestListSchema = new mongoose.Schema(
  {
    plan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EventPlan',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    guests: [guestSchema],
  },
  { timestamps: true }
);

const GuestList = mongoose.model('GuestList', guestListSchema);
export default GuestList;
