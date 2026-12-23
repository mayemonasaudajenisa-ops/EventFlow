import EventRequest from '../models/EventRequest.js';
import Quote from '../models/Quote.js';
import Booking from '../models/Booking.js';
import EventPlan from '../models/EventPlan.js';
import { generateInvoicePdf } from '../services/invoiceService.js';
import {
  createSslczSession,
  validateSslczPayment,
  isSslczEnabled,
  isSslczSandbox,
} from '../services/sslcommerzService.js';

// ─────────────────────────────────────────────
// EVENT REQUESTS
// ─────────────────────────────────────────────

/**
 * @desc    Create a new event request (user)
 * @route   POST /api/bookings/requests
 * @access  Private (user)
 */
export const createEventRequest = async (req, res) => {
  try {
    const { title, eventType, dateTime, venue, guestCount, budget, specialRequirements } = req.body;

    if (!title || !eventType || !dateTime || !venue?.address || !guestCount || !budget) {
      return res.status(400).json({ success: false, message: 'Please fill all required fields' });
    }

    const eventRequest = await EventRequest.create({
      user: req.user._id,
      title,
      eventType,
      dateTime,
      venue,
      guestCount,
      budget,
      specialRequirements,
    });

    res.status(201).json({ success: true, message: 'Event request submitted successfully', data: eventRequest });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get all event requests of logged-in user
 * @route   GET /api/bookings/requests
 * @access  Private (user)
 */
export const getMyEventRequests = async (req, res) => {
  try {
    const requests = await EventRequest.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
    const requestIds = requests.map((r) => r._id);
    const quotes = await Quote.find({ eventRequest: { $in: requestIds } }).select('eventRequest status').lean();

    const quoteCountMap = quotes.reduce((acc, q) => {
      const key = q.eventRequest.toString();
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    const enriched = requests.map((r) => ({
      ...r,
      quoteCount: quoteCountMap[r._id.toString()] || 0,
    }));

    res.status(200).json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get a single event request by ID
 * @route   GET /api/bookings/requests/:id
 * @access  Private
 */
export const getEventRequestById = async (req, res) => {
  try {
    const eventRequest = await EventRequest.findById(req.params.id).populate('user', 'name email phone');

    if (!eventRequest) {
      return res.status(404).json({ success: false, message: 'Event request not found' });
    }

    res.status(200).json({ success: true, data: eventRequest });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get all pending event requests (organizers can browse)
 * @route   GET /api/bookings/requests/all
 * @access  Private (organizer, admin)
 */
export const getAllEventRequests = async (req, res) => {
  try {
    const requests = await EventRequest.find({ status: 'Pending' })
      .populate('user', 'name email city')
      .sort({ createdAt: -1 })
      .lean();

    const requestIds = requests.map((r) => r._id);
    const myQuotes = await Quote.find({
      eventRequest: { $in: requestIds },
      organizer: req.user._id,
    }).lean();

    const myQuoteMap = myQuotes.reduce((acc, q) => {
      acc[q.eventRequest.toString()] = q;
      return acc;
    }, {});

    const enriched = requests.map((r) => ({
      ...r,
      myQuote: myQuoteMap[r._id.toString()] || null,
    }));

    res.status(200).json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Cancel an event request
 * @route   PATCH /api/bookings/requests/:id/cancel
 * @access  Private (user - owner only)
 */
export const cancelEventRequest = async (req, res) => {
  try {
    const eventRequest = await EventRequest.findById(req.params.id);

    if (!eventRequest) {
      return res.status(404).json({ success: false, message: 'Event request not found' });
    }

    if (eventRequest.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this request' });
    }

    if (eventRequest.status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Request is already cancelled' });
    }

    eventRequest.status = 'Cancelled';
    await eventRequest.save();

    res.status(200).json({ success: true, message: 'Event request cancelled', data: eventRequest });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─────────────────────────────────────────────
// QUOTES
// ─────────────────────────────────────────────

/**
 * @desc    Organizer submits a quote for an event request
 * @route   POST /api/bookings/requests/:id/quotes
 * @access  Private (organizer)
 */
export const submitQuote = async (req, res) => {
  try {
    const eventRequest = await EventRequest.findById(req.params.id);

    if (!eventRequest) {
      return res.status(404).json({ success: false, message: 'Event request not found' });
    }

    if (eventRequest.status !== 'Pending') {
      return res.status(400).json({ success: false, message: 'This event request is no longer accepting quotes' });
    }

    const { price, services, message } = req.body;

    if (!price) {
      return res.status(400).json({ success: false, message: 'Quote price is required' });
    }

    // Check if organizer already quoted this request
    const existingQuote = await Quote.findOne({ eventRequest: req.params.id, organizer: req.user._id });
    if (existingQuote) {
      return res.status(400).json({ success: false, message: 'You have already submitted a quote for this request' });
    }

    const quote = await Quote.create({
      eventRequest: req.params.id,
      organizer: req.user._id,
      price,
      services: services || [],
      message: message || '',
    });

    await quote.populate('organizer', 'name email city');

    res.status(201).json({ success: true, message: 'Quote submitted successfully', data: quote });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get all quotes for an event request
 * @route   GET /api/bookings/requests/:id/quotes
 * @access  Private (user - owner)
 */
export const getQuotesForRequest = async (req, res) => {
  try {
    const quotes = await Quote.find({ eventRequest: req.params.id })
      .populate('organizer', 'name email city phone')
      .sort({ price: 1 });

    res.status(200).json({ success: true, count: quotes.length, data: quotes });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    User accepts a quote → creates a Booking (status: Confirmed)
 * @route   POST /api/bookings/requests/:id/quotes/:quoteId/accept
 * @access  Private (user - owner)
 */
export const acceptQuote = async (req, res) => {
  try {
    const eventRequest = await EventRequest.findById(req.params.id);

    if (!eventRequest) {
      return res.status(404).json({ success: false, message: 'Event request not found' });
    }

    if (eventRequest.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const quote = await Quote.findById(req.params.quoteId);
    if (!quote || quote.eventRequest.toString() !== req.params.id) {
      return res.status(404).json({ success: false, message: 'Quote not found' });
    }

    if (quote.status !== 'Pending') {
      return res.status(400).json({ success: false, message: 'This quote has already been processed' });
    }

    // Update quote status to Accepted
    quote.status = 'Accepted';
    await quote.save();

    // Decline all other quotes for the same request
    await Quote.updateMany(
      { eventRequest: req.params.id, _id: { $ne: quote._id } },
      { status: 'Declined' }
    );

    // Update event request status to Confirmed
    eventRequest.status = 'Confirmed';
    await eventRequest.save();

    // Calculate advance (30% of total)
    const totalAmount = quote.price;
    const advanceAmount = Math.round(totalAmount * 0.3);
    const remainingAmount = totalAmount - advanceAmount;

    // Create the Booking record
    const booking = await Booking.create({
      eventRequest: eventRequest._id,
      user: req.user._id,
      organizer: quote.organizer,
      quote: quote._id,
      totalAmount,
      advanceAmount,
      remainingAmount,
      status: 'Confirmed',
    });

    // Automatically create or link exactly one EventPlan for this confirmed booking
    await EventPlan.findOneAndUpdate(
      { booking: booking._id },
      {
        $setOnInsert: {
          user: req.user._id,
          organizer: quote.organizer,
          booking: booking._id,
          title: eventRequest.title || 'Booked Event',
          eventType: eventRequest.eventType || 'Other',
          eventDate: eventRequest.dateTime || null,
          venue:
            typeof eventRequest.venue === 'string'
              ? eventRequest.venue
              : [eventRequest.venue?.address, eventRequest.venue?.city].filter(Boolean).join(', '),
          guestCount: Number(eventRequest.guestCount) || 0,
          totalBudget: totalAmount,
        },
      },
      { upsert: true, new: true }
    );

    await booking.populate([
      { path: 'eventRequest', select: 'title eventType dateTime venue' },
      { path: 'organizer', select: 'name email phone city' },
      { path: 'quote', select: 'price services message' },
    ]);

    res.status(201).json({
      success: true,
      message: 'Quote accepted! Booking is now Confirmed.',
      data: booking,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    User declines a pending quote
 * @route   PATCH /api/bookings/requests/:id/quotes/:quoteId/decline
 * @access  Private (user - owner)
 */
export const declineQuote = async (req, res) => {
  try {
    const eventRequest = await EventRequest.findById(req.params.id);

    if (!eventRequest) {
      return res.status(404).json({ success: false, message: 'Event request not found' });
    }

    if (eventRequest.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const quote = await Quote.findById(req.params.quoteId);
    if (!quote || quote.eventRequest.toString() !== req.params.id) {
      return res.status(404).json({ success: false, message: 'Quote not found' });
    }

    if (quote.status !== 'Pending') {
      return res.status(400).json({ success: false, message: 'This quote has already been processed' });
    }

    quote.status = 'Declined';
    await quote.save();

    res.status(200).json({
      success: true,
      message: 'Quote declined',
      data: quote,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─────────────────────────────────────────────
// BOOKINGS
// ─────────────────────────────────────────────

/**
 * @desc    Get all bookings for logged-in user or organizer
 * @route   GET /api/bookings
 * @access  Private
 */
export const getMyBookings = async (req, res) => {
  try {
    const query =
      req.user.role === 'admin'
        ? {}
        : { $or: [{ user: req.user._id }, { organizer: req.user._id }] };

    const bookings = await Booking.find(query)
      .populate('eventRequest', 'title eventType dateTime venue guestCount budget specialRequirements')
      .populate('user', 'name email city phone')
      .populate('organizer', 'name email city phone')
      .populate('quote', 'price services message')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: bookings.length, data: bookings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get a single booking by ID
 * @route   GET /api/bookings/:id
 * @access  Private
 */
export const getBookingById = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('eventRequest', 'title eventType dateTime venue guestCount budget specialRequirements')
      .populate('user', 'name email phone')
      .populate('organizer', 'name email city phone')
      .populate('quote', 'price services message');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    res.status(200).json({ success: true, data: booking });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Edit booking details before the 30% advance payment
 * @route   PATCH /api/bookings/:id
 * @access  Private (client/owner)
 */
export const updateBookingDetails = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only the client can edit this booking' });
    }

    if (booking.status !== 'Confirmed') {
      return res.status(400).json({ success: false, message: 'Only confirmed bookings can be edited' });
    }

    if (booking.payment?.paymentStatus !== 'Unpaid') {
      return res.status(400).json({
        success: false,
        message: 'Booking details cannot be edited after the 30% advance payment',
      });
    }

    const { title, eventType, dateTime, venue, guestCount, budget, specialRequirements } = req.body;
    const updates = {};

    if (title !== undefined) {
      if (!String(title).trim()) {
        return res.status(400).json({ success: false, message: 'Event title is required' });
      }
      updates.title = String(title).trim();
    }

    if (eventType !== undefined) {
      updates.eventType = String(eventType).trim();
    }

    if (dateTime !== undefined) {
      const eventDate = new Date(dateTime);
      if (Number.isNaN(eventDate.getTime()) || eventDate <= new Date()) {
        return res.status(400).json({ success: false, message: 'Event date must be in the future' });
      }
      updates.dateTime = eventDate;
    }

    if (venue && typeof venue === 'object') {
      if (venue.address !== undefined) {
        if (!String(venue.address).trim()) {
          return res.status(400).json({ success: false, message: 'Venue address is required' });
        }
        updates['venue.address'] = String(venue.address).trim();
      }
      if (venue.isOutdoor !== undefined) {
        updates['venue.isOutdoor'] = Boolean(venue.isOutdoor);
      }
    }

    if (guestCount !== undefined) {
      const guests = Number(guestCount);
      if (!Number.isFinite(guests) || guests < 10) {
        return res.status(400).json({ success: false, message: 'Guest count must be at least 10' });
      }
      updates.guestCount = guests;
    }

    if (budget !== undefined) {
      const nextBudget = Number(budget);
      if (!Number.isFinite(nextBudget) || nextBudget < 0) {
        return res.status(400).json({ success: false, message: 'Budget cannot be negative' });
      }
      updates.budget = nextBudget;
    }

    if (specialRequirements !== undefined) {
      updates.specialRequirements = String(specialRequirements).trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'No editable fields were provided' });
    }

    const eventRequest = await EventRequest.findByIdAndUpdate(
      booking.eventRequest,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!eventRequest) {
      return res.status(404).json({ success: false, message: 'Linked event request not found' });
    }

    await booking.populate([
      { path: 'eventRequest', select: 'title eventType dateTime venue guestCount budget specialRequirements' },
      { path: 'user', select: 'name email city phone' },
      { path: 'organizer', select: 'name email city phone' },
      { path: 'quote', select: 'price services message' },
    ]);

    res.status(200).json({
      success: true,
      message: 'Booking details updated successfully',
      data: booking,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Update booking status to Completed or Cancelled
 * @route   PATCH /api/bookings/:id/status
 * @access  Private
 */
export const updateBookingStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!['Completed', 'Cancelled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be Completed or Cancelled' });
    }

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const isOwner = booking.user.toString() === req.user._id.toString();
    const isOrganizer = booking.organizer.toString() === req.user._id.toString();
    if (!isOwner && !isOrganizer && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to update this booking' });
    }

    if (status === 'Cancelled' && !isOwner) {
      return res.status(403).json({
        success: false,
        message: 'Only the client can cancel this booking',
      });
    }

    if (
      status === 'Completed' &&
      !['Advance Paid', 'Fully Paid'].includes(booking.payment?.paymentStatus)
    ) {
      return res.status(400).json({
        success: false,
        message: '30% advance payment must be completed before marking this booking as Completed',
      });
    }

    let refundMessage = '';
    let refundAdvancePaid = 0;
    let organizerRetained = 0;

    if (status === 'Cancelled') {
      const eventRequest = await EventRequest.findById(booking.eventRequest).select('dateTime');
      const eventDate = eventRequest?.dateTime ? new Date(eventRequest.dateTime) : null;
      const daysUntilEvent = eventDate
        ? (eventDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        : 0;
      const advanceWasPaid = ['Advance Paid', 'Fully Paid'].includes(
        booking.payment?.paymentStatus
      );
      const paidAdvance =
        Number(booking.payment?.amountPaid) || Number(booking.advanceAmount) || 0;
      refundAdvancePaid = paidAdvance;

      if (advanceWasPaid && eventDate && daysUntilEvent >= 15) {
        // Refund 22% of the total booking amount, but never more than the advance
        // actually paid. The rest of the advance stays with the organizer.
        const refundAmount = Math.min(
          Math.round(Number(booking.totalAmount) * 0.22),
          paidAdvance
        );
        organizerRetained = Math.max(paidAdvance - refundAmount, 0);

        booking.payment.refundAmount = refundAmount;
        booking.payment.refundStatus = 'Processed';
        booking.payment.refundTransactionId = `REF-${Date.now().toString().slice(-6)}`;
        booking.payment.refundedAt = new Date();
        refundMessage = ` 22% refund (৳${refundAmount.toLocaleString('en-BD')}) processed from the ৳${paidAdvance.toLocaleString('en-BD')} advance; organizer retains ৳${organizerRetained.toLocaleString('en-BD')}`;
      } else if (advanceWasPaid) {
        organizerRetained = paidAdvance;
        booking.payment.refundAmount = 0;
        booking.payment.refundStatus = 'None';
        refundMessage =
          ' No refund: cancellation is within 15 days of the event date; the organizer retains the advance';
      } else {
        booking.payment.refundAmount = 0;
        booking.payment.refundStatus = 'None';
        refundMessage = ' No refund: advance payment was not made';
      }
    }

    booking.status = status;
    await booking.save();

    // Also update event request status
    await EventRequest.findByIdAndUpdate(booking.eventRequest, { status });

    await booking.populate([
      { path: 'eventRequest', select: 'title eventType dateTime venue guestCount budget specialRequirements' },
      { path: 'user', select: 'name email city phone' },
      { path: 'organizer', select: 'name email city phone' },
      { path: 'quote', select: 'price services message' },
    ]);

    res.status(200).json({
      success: true,
      message: `Booking marked as ${status}${refundMessage ? ` —${refundMessage}` : ''}`,
      data: booking,
      refund: {
        amount: booking.payment?.refundAmount || 0,
        status: booking.payment?.refundStatus || 'None',
        transactionId: booking.payment?.refundTransactionId || null,
        advancePaid: refundAdvancePaid,
        organizerRetained,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─────────────────────────────────────────────
// ADVANCE PAYMENT (SSLCommerz Sandbox Simulation)
// ─────────────────────────────────────────────

/**
 * @desc    Initiate advance payment for a booking (SSLCommerz sandbox)
 * @route   POST /api/bookings/:id/payment/initiate
 * @access  Private (user)
 */
export const initiatePayment = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('eventRequest', 'title dateTime venue');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    if (booking.payment.paymentStatus !== 'Unpaid') {
      return res.status(400).json({ success: false, message: 'Advance payment has already been made for this booking' });
    }

    // Real SSLCommerz sandbox/live checkout — only when explicitly enabled and
    // credentials exist. Otherwise the safe simulated flow below is unchanged.
    if (isSslczEnabled()) {
      return initiateGatewayPayment(req, res, booking);
    }

    // Simulate SSLCommerz payment initiation (sandbox)
    const simulatedPaymentUrl = `https://sandbox.sslcommerz.com/gwprocess/v4/api.php?booking=${booking._id}&amount=${booking.advanceAmount}`;

    res.status(200).json({
      success: true,
      message: 'SSLCommerz sandbox payment initiated',
      data: {
        bookingId: booking._id,
        eventTitle: booking.eventRequest.title,
        totalAmount: booking.totalAmount,
        advanceAmount: booking.advanceAmount,
        remainingAmount: booking.remainingAmount,
        currency: 'BDT',
        paymentGateway: 'SSLCommerz (Sandbox)',
        redirectUrl: simulatedPaymentUrl,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Confirm advance payment & generate PDF invoice (SSLCommerz callback)
 * @route   POST /api/bookings/:id/payment/confirm
 * @access  Private (user)
 */
const CARD_BRANDS = ['Visa', 'Mastercard', 'Amex', 'Discover', 'Card'];

// Only ever store the brand + last 4 digits. Full card number and CVV are
// never persisted (or even accepted) by the backend.
const sanitizeCardBrand = (value = '') => {
  const normalized = String(value).trim().toLowerCase();
  if (normalized.startsWith('visa')) return 'Visa';
  if (normalized.startsWith('master')) return 'Mastercard';
  if (normalized.startsWith('amex') || normalized.startsWith('american')) return 'Amex';
  if (normalized.startsWith('discover')) return 'Discover';
  return CARD_BRANDS.includes(value) ? value : 'Card';
};

const sanitizeCardLast4 = (value = '') => {
  const digits = String(value).replace(/\D/g, '');
  return digits ? digits.slice(-4) : null;
};

export const confirmPayment = async (req, res) => {
  try {
    const { transactionId, cardBrand, cardLast4 } = req.body;

    if (!transactionId) {
      return res.status(400).json({ success: false, message: 'Transaction ID is required' });
    }

    const safeCardBrand = sanitizeCardBrand(cardBrand);
    const safeCardLast4 = sanitizeCardLast4(cardLast4);

    const booking = await Booking.findById(req.params.id)
      .populate('eventRequest', 'title eventType dateTime venue guestCount')
      .populate('user', 'name email phone')
      .populate('organizer', 'name email');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.payment.paymentStatus !== 'Unpaid') {
      return res.status(400).json({ success: false, message: 'Payment already confirmed for this booking' });
    }

    // Generate invoice number and PDF
    const invoiceNumber = `EF-${Date.now().toString().slice(-6)}`;
    const paidAt = new Date();

    // Update payment details (card info is stored masked only)
    booking.payment = {
      transactionId,
      gateway: 'SSLCommerz',
      cardBrand: safeCardBrand,
      cardLast4: safeCardLast4,
      amountPaid: booking.advanceAmount,
      paymentStatus: 'Advance Paid',
      paidAt,
      invoiceUrl: null,
    };

    const { invoiceUrl } = await generateInvoicePdf({ invoiceNumber, booking, transactionId });
    booking.payment.invoiceUrl = `${req.protocol}://${req.get('host')}${invoiceUrl}`;

    await booking.save();

    res.status(200).json({
      success: true,
      message: 'Advance payment confirmed! Booking is fully Confirmed.',
      data: {
        bookingId: booking._id,
        invoiceNumber,
        invoiceUrl: booking.payment.invoiceUrl,
        transactionId,
        cardBrand: booking.payment.cardBrand,
        cardLast4: booking.payment.cardLast4,
        amountPaid: booking.advanceAmount,
        remainingAmount: booking.remainingAmount,
        currency: 'BDT',
        paymentStatus: 'Advance Paid',
        paidAt: booking.payment.paidAt,
        eventTitle: booking.eventRequest.title,
        eventDate: booking.eventRequest.dateTime,
        clientName: booking.user.name,
        organizerName: booking.organizer.name,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─────────────────────────────────────────────
// REAL SSLCOMMERZ SANDBOX / LIVE CHECKOUT (optional, flag-gated)
// ─────────────────────────────────────────────

const clientBaseUrl = () =>
  (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');

const redirectToClient = (res, paymentStatus, bookingId) => {
  const params = new URLSearchParams({ payment: paymentStatus });
  if (bookingId) params.set('booking', String(bookingId));
  return res.redirect(`${clientBaseUrl()}/booking-quotes?${params.toString()}`);
};

const initiateGatewayPayment = async (req, res, booking) => {
  try {
    const amount = Number(booking.advanceAmount);
    if (!Number.isFinite(amount) || amount < 10 || amount > 500000) {
      return res.status(400).json({
        success: false,
        message: 'SSLCommerz accepts advance amounts between BDT 10 and BDT 500,000',
      });
    }

    // SSLCommerz allows up to 30 characters for tran_id.
    const tranId = `TXN-${booking._id.toString().slice(-12)}-${Date.now().toString().slice(-8)}`;
    const serverBase = (
      process.env.SERVER_URL || `${req.protocol}://${req.get('host')}`
    ).replace(/\/$/, '');
    const eventTitle = booking.eventRequest?.title || 'EventFlow Booking';
    const venueAddress = booking.eventRequest?.venue?.address || 'Dhaka';

    const session = await createSslczSession({
      amount,
      tranId,
      successUrl: `${serverBase}/api/bookings/payment/success`,
      failUrl: `${serverBase}/api/bookings/payment/fail`,
      cancelUrl: `${serverBase}/api/bookings/payment/cancel`,
      ipnUrl: `${serverBase}/api/bookings/payment/ipn`,
      customer: {
        name: req.user?.name || 'EventFlow Client',
        email: req.user?.email || 'client@eventflow.local',
        phone: req.user?.phone || '01700000000',
        address: venueAddress,
        city: 'Dhaka',
        state: 'Dhaka',
        postcode: '1000',
        country: 'Bangladesh',
      },
      product: {
        name: eventTitle,
        category: 'Event Booking',
        profile: 'general',
      },
      valueA: booking._id.toString(),
      valueB: req.user?._id?.toString() || '',
    });

    // Store the transaction ID now so the callback can find this booking.
    booking.payment.transactionId = tranId;
    booking.payment.gateway = 'SSLCommerz';
    await booking.save();

    return res.status(200).json({
      success: true,
      message: 'Redirecting to SSLCommerz checkout',
      data: {
        mode: 'gateway',
        bookingId: booking._id,
        eventTitle,
        totalAmount: booking.totalAmount,
        advanceAmount: booking.advanceAmount,
        remainingAmount: booking.remainingAmount,
        currency: 'BDT',
        paymentGateway: isSslczSandbox() ? 'SSLCommerz (Sandbox)' : 'SSLCommerz (Live)',
        redirectUrl: session.GatewayPageURL,
        transactionId: tranId,
      },
    });
  } catch (error) {
    console.error('SSLCommerz session error:', error.message);
    return res.status(502).json({
      success: false,
      message: `SSLCommerz could not start the payment: ${error.message}`,
    });
  }
};

const settleGatewayPayment = async (validation, req) => {
  const booking = await Booking.findOne({
    'payment.transactionId': validation.tran_id,
  })
    .populate('eventRequest', 'title eventType dateTime venue guestCount')
    .populate('user', 'name email phone')
    .populate('organizer', 'name email');

  if (!booking) {
    throw new Error('No booking matches this SSLCommerz transaction');
  }

  // Idempotent: IPN and the success redirect can both arrive.
  if (booking.payment.paymentStatus !== 'Unpaid') {
    return { booking, alreadyPaid: true };
  }

  const expectedAmount = Number(booking.advanceAmount);
  const validatedAmount = Number(validation.amount);
  if (
    !Number.isFinite(validatedAmount) ||
    Math.abs(validatedAmount - expectedAmount) > 0.01
  ) {
    throw new Error('Validated amount does not match the booking advance');
  }

  if (String(validation.currency || 'BDT').toUpperCase() !== 'BDT') {
    throw new Error('Validated currency does not match BDT');
  }

  const invoiceNumber = `EF-${Date.now().toString().slice(-6)}`;
  const parsedPaidAt = validation.tran_date
    ? new Date(String(validation.tran_date).replace(' ', 'T'))
    : new Date();
  const paidAt = Number.isNaN(parsedPaidAt.getTime()) ? new Date() : parsedPaidAt;

  booking.payment.transactionId = validation.tran_id;
  booking.payment.gateway = 'SSLCommerz';
  booking.payment.cardBrand = sanitizeCardBrand(validation.card_brand);
  booking.payment.cardLast4 = sanitizeCardLast4(validation.card_no);
  booking.payment.amountPaid = expectedAmount;
  booking.payment.paymentStatus = 'Advance Paid';
  booking.payment.paidAt = paidAt;

  try {
    const { invoiceUrl } = await generateInvoicePdf({
      invoiceNumber,
      booking,
      transactionId: validation.tran_id,
    });
    booking.payment.invoiceUrl = `${req.protocol}://${req.get('host')}${invoiceUrl}`;
  } catch (error) {
    // The payment is real/valid, so still mark it paid even if the PDF fails.
    console.error('Invoice generation failed after SSLCommerz payment:', error.message);
    booking.payment.invoiceUrl = null;
  }

  await booking.save();
  return { booking, alreadyPaid: false };
};

/**
 * @desc    SSLCommerz success callback (public — validated with SSLCommerz)
 * @route   POST /api/bookings/payment/success
 */
export const handleSslczSuccess = async (req, res) => {
  try {
    const payload = { ...req.query, ...req.body };
    if (!payload.val_id) {
      return redirectToClient(res, 'fail');
    }

    const validation = await validateSslczPayment(payload.val_id);
    const status = String(validation.status || '').toUpperCase();
    if (!['VALID', 'VALIDATED'].includes(status)) {
      return redirectToClient(res, 'fail');
    }

    const { booking } = await settleGatewayPayment(validation, req);
    return redirectToClient(res, 'success', booking._id);
  } catch (error) {
    console.error('SSLCommerz success callback error:', error.message);
    return redirectToClient(res, 'fail');
  }
};

/**
 * @desc    SSLCommerz fail callback (public)
 * @route   POST /api/bookings/payment/fail
 */
export const handleSslczFail = (req, res) => redirectToClient(res, 'fail');

/**
 * @desc    SSLCommerz cancel callback (public)
 * @route   POST /api/bookings/payment/cancel
 */
export const handleSslczCancel = (req, res) => redirectToClient(res, 'cancel');

/**
 * @desc    SSLCommerz IPN listener (public, validated before marking paid)
 * @route   POST /api/bookings/payment/ipn
 */
export const handleSslczIpn = async (req, res) => {
  try {
    const payload = { ...req.query, ...req.body };
    if (!payload.val_id) {
      return res.status(400).json({ success: false, message: 'Missing val_id' });
    }

    const validation = await validateSslczPayment(payload.val_id);
    const status = String(validation.status || '').toUpperCase();
    if (!['VALID', 'VALIDATED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Payment is not valid' });
    }

    await settleGatewayPayment(validation, req);
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('SSLCommerz IPN error:', error.message);
    return res.status(500).json({ success: false, message: 'IPN processing failed' });
  }
};

// ─────────────────────────────────────────────
// WEATHER FORECAST (OpenWeather API)
// ─────────────────────────────────────────────

// Common Bangladesh cities/areas so venue names like "Dhaka Boat Club"
// or "Banani Club" resolve to a city OpenWeather recognizes.
const BD_CITIES = [
  'Dhaka',
  'Chattogram',
  'Chittagong',
  'Khulna',
  'Rajshahi',
  'Sylhet',
  'Barishal',
  'Barisal',
  'Rangpur',
  'Mymensingh',
  'Cox\'s Bazar',
  'Gazipur',
  'Narayanganj',
  'Cumilla',
  'Comilla',
  'Bogura',
  'Bogra',
  'Jashore',
  'Jessore',
  'Dinajpur',
  'Pabna',
  'Noakhali',
  'Feni',
  'Brahmanbaria',
  'Kushtia',
  'Tangail',
  'Savar',
];

const resolveWeatherCity = (address = '') => {
  const normalized = address.toLowerCase();
  return BD_CITIES.find((city) => normalized.includes(city.toLowerCase())) || 'Dhaka';
};

/**
 * @desc    Get outdoor weather forecast for a booking's venue (OpenWeather API)
 * @route   GET /api/bookings/:id/weather
 * @access  Private (user)
 */
export const getWeatherForecast = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('eventRequest', 'title dateTime venue');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (!booking.eventRequest.venue.isOutdoor) {
      return res.status(200).json({
        success: true,
        message: 'Weather forecast is only available for outdoor venues.',
        data: null,
      });
    }

    // OpenWeather API integration
    const apiKey = process.env.OPENWEATHER_API_KEY;
    const city = resolveWeatherCity(booking.eventRequest?.venue?.address);

    if (!apiKey) {
      // Return simulated data if no API key is set (for Postman testing)
      const simulatedWeather = {
        city,
        country: 'BD',
        eventDate: booking.eventRequest.dateTime,
        temperature: 28,
        feelsLike: 31,
        condition: 'Partly Cloudy',
        icon: '02d',
        humidity: 65,
        windSpeed: 12,
        rainChance: 10,
        advisory: 'Ideal weather expected. Minimal risk for outdoor events.',
        advisoryLevel: 'safe',
        source: 'OpenWeather API (Simulated - Set OPENWEATHER_API_KEY in .env)',
        fetchedAt: new Date(),
      };

      // Save simulated weather to booking
      booking.weatherData = {
        condition: simulatedWeather.condition,
        temperature: simulatedWeather.temperature,
        rainChance: simulatedWeather.rainChance,
        humidity: simulatedWeather.humidity,
        windSpeed: simulatedWeather.windSpeed,
        fetchedAt: new Date(),
      };
      await booking.save();

      return res.status(200).json({ success: true, data: simulatedWeather });
    }

    // Real OpenWeather API call
    const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)},BD&units=metric&appid=${apiKey}`;

    const weatherRes = await fetch(weatherUrl);
    const weatherJson = await weatherRes.json();

    if (weatherJson.cod !== 200) {
      return res.status(400).json({ success: false, message: `OpenWeather API error: ${weatherJson.message}` });
    }

    const rainChance = weatherJson.rain?.['1h'] ? Math.min(Math.round(weatherJson.rain['1h'] * 50), 100) : 5;
    const advisory =
      rainChance > 60
        ? 'High rain risk! Consider indoor backup arrangements.'
        : rainChance > 30
        ? 'Moderate rain chance. Plan for weather contingencies.'
        : 'Ideal weather expected. Minimal risk for outdoor events.';

    const weatherData = {
      city: weatherJson.name,
      country: weatherJson.sys.country,
      eventDate: booking.eventRequest.dateTime,
      temperature: Math.round(weatherJson.main.temp),
      feelsLike: Math.round(weatherJson.main.feels_like),
      condition: weatherJson.weather[0].description,
      icon: weatherJson.weather[0].icon,
      humidity: weatherJson.main.humidity,
      windSpeed: Math.round(weatherJson.wind.speed * 3.6),
      rainChance,
      advisory,
      advisoryLevel: rainChance > 60 ? 'danger' : rainChance > 30 ? 'warning' : 'safe',
      source: 'OpenWeather API (Live)',
      fetchedAt: new Date(),
    };

    // Save to booking
    booking.weatherData = {
      condition: weatherData.condition,
      temperature: weatherData.temperature,
      rainChance,
      humidity: weatherData.humidity,
      windSpeed: weatherData.windSpeed,
      fetchedAt: new Date(),
    };
    await booking.save();

    res.status(200).json({ success: true, data: weatherData });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

