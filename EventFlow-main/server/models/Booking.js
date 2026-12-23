import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    eventRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EventRequest',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    quote: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quote',
      required: true,
    },
    totalAmount: {
      type: Number,
      required: true,
    },
    advanceAmount: {
      type: Number,
      required: true,
    },
    remainingAmount: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Completed', 'Cancelled'],
      default: 'Confirmed',
    },
    payment: {
      transactionId: { type: String, default: null },
      gateway: { type: String, default: 'SSLCommerz' },
      cardBrand: { type: String, default: null },
      cardLast4: { type: String, default: null },
      amountPaid: { type: Number, default: 0 },
      paymentStatus: {
        type: String,
        enum: ['Unpaid', 'Advance Paid', 'Fully Paid'],
        default: 'Unpaid',
      },
      paidAt: { type: Date, default: null },
      invoiceUrl: { type: String, default: null },
      refundAmount: { type: Number, default: 0 },
      refundStatus: {
        type: String,
        enum: ['None', 'Processed'],
        default: 'None',
      },
      refundTransactionId: { type: String, default: null },
      refundedAt: { type: Date, default: null },
    },
    weatherData: {
      condition: { type: String, default: null },
      temperature: { type: Number, default: null },
      rainChance: { type: Number, default: null },
      humidity: { type: Number, default: null },
      windSpeed: { type: Number, default: null },
      fetchedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

const Booking = mongoose.model('Booking', bookingSchema);
export default Booking;

