import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import {
  createEventRequest,
  getMyEventRequests,
  getEventRequestById,
  getAllEventRequests,
  cancelEventRequest,
  submitQuote,
  getQuotesForRequest,
  acceptQuote,
  declineQuote,
  getMyBookings,
  getBookingById,
  updateBookingDetails,
  updateBookingStatus,
  initiatePayment,
  confirmPayment,
  handleSslczSuccess,
  handleSslczFail,
  handleSslczCancel,
  handleSslczIpn,
  getWeatherForecast,
} from '../controllers/bookingController.js';

const router = express.Router();
const sslczForm = express.urlencoded({ extended: false });

// ── EVENT REQUESTS ──────────────────────────────────────
// POST   /api/bookings/requests         → User creates event request
// GET    /api/bookings/requests         → User gets their own requests
// GET    /api/bookings/requests/all     → Organizer/Admin views all pending requests
// GET    /api/bookings/requests/:id     → Get single request by ID
// PATCH  /api/bookings/requests/:id/cancel → User cancels their request

router.post('/requests', protect, createEventRequest);
router.get('/requests', protect, getMyEventRequests);
router.get('/requests/all', protect, authorize('organizer', 'admin'), getAllEventRequests);
router.get('/requests/:id', protect, getEventRequestById);
router.patch('/requests/:id/cancel', protect, cancelEventRequest);

// ── QUOTES ──────────────────────────────────────────────
// POST /api/bookings/requests/:id/quotes              → Organizer submits quote
// GET  /api/bookings/requests/:id/quotes              → User views quotes for their request
// POST /api/bookings/requests/:id/quotes/:quoteId/accept → User accepts a quote (creates booking)

router.post('/requests/:id/quotes', protect, authorize('organizer'), submitQuote);
router.get('/requests/:id/quotes', protect, getQuotesForRequest);
router.post('/requests/:id/quotes/:quoteId/accept', protect, acceptQuote);
router.patch('/requests/:id/quotes/:quoteId/decline', protect, declineQuote);

// ── BOOKINGS ─────────────────────────────────────────────
// GET   /api/bookings          → User views all their bookings
// GET   /api/bookings/:id      → Get single booking by ID
// PATCH /api/bookings/:id      → Edit booking details before advance payment
// PATCH /api/bookings/:id/status → Update status to Completed or Cancelled

router.get('/', protect, getMyBookings);

// ── SSLCOMMERZ CALLBACKS (public, validated server-side) ─
// These must be declared before GET /:id so "payment" is not treated as an id.
router.post('/payment/success', sslczForm, handleSslczSuccess);
router.get('/payment/success', handleSslczSuccess);
router.post('/payment/fail', sslczForm, handleSslczFail);
router.get('/payment/fail', handleSslczFail);
router.post('/payment/cancel', sslczForm, handleSslczCancel);
router.get('/payment/cancel', handleSslczCancel);
router.post('/payment/ipn', sslczForm, handleSslczIpn);
router.get('/payment/ipn', handleSslczIpn);

router.get('/:id', protect, getBookingById);
router.patch('/:id', protect, updateBookingDetails);
router.patch('/:id/status', protect, updateBookingStatus);

// ── PAYMENT (SSLCommerz Sandbox) ─────────────────────────
// POST /api/bookings/:id/payment/initiate → Initiate advance payment
// POST /api/bookings/:id/payment/confirm  → Confirm payment + generate invoice

router.post('/:id/payment/initiate', protect, initiatePayment);
router.post('/:id/payment/confirm', protect, confirmPayment);

// ── WEATHER (OpenWeather API) ─────────────────────────────
// GET /api/bookings/:id/weather → Get weather forecast for outdoor venue

router.get('/:id/weather', protect, getWeatherForecast);

export default router;

