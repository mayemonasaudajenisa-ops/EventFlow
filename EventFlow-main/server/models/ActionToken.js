import mongoose from 'mongoose';

const actionTokenSchema = new mongoose.Schema(
  {
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    listId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GuestList',
      required: true,
      index: true,
    },
    guestId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EventPlan',
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }, // MongoDB TTL auto-cleanup after expiration
    },
    usedAt: {
      type: Date,
      default: null,
    },
    usedAction: {
      type: String,
      enum: ['accept', 'reject', null],
      default: null,
    },
  },
  { timestamps: true }
);

const ActionToken = mongoose.model('ActionToken', actionTokenSchema);
export default ActionToken;
