import mongoose from 'mongoose';

const quoteSchema = new mongoose.Schema(
  {
    eventRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EventRequest',
      required: true,
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    price: {
      type: Number,
      required: [true, 'Quote price is required'],
      min: [0, 'Price cannot be negative'],
    },
    services: {
      type: [String],
      default: [],
    },
    message: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['Pending', 'Accepted', 'Declined'],
      default: 'Pending',
    },
  },
  { timestamps: true }
);

const Quote = mongoose.model('Quote', quoteSchema);
export default Quote;

