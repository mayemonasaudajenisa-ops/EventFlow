import { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import BookingCard from '../components/BookingCard';
import {
  BOOKING_STATUS_BADGE,
  QUOTE_STATUS_BADGE,
  formatBDT,
  formatEventDate,
} from '../utils/bookingHelpers';

export default function BookingQuotes() {
  const { requestId } = useParams();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('quotes'); // 'quotes' | 'bookings'
  const [requests, setRequests] = useState([]);
  const [selectedRequestId, setSelectedRequestId] = useState(requestId || '');
  const [quotes, setQuotes] = useState([]);
  const [bookings, setBookings] = useState([]);

  const [loadingPage, setLoadingPage] = useState(true);
  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [error, setError] = useState('');
  const [bannerSuccess, setBannerSuccess] = useState('');
  const [paymentNotice, setPaymentNotice] = useState(null);

  const selectedRequest = requests.find((r) => r._id === selectedRequestId) || null;

  const loadInitialData = useCallback(async () => {
    setLoadingPage(true);
    setError('');
    try {
      const [reqRes, bookRes] = await Promise.all([
        api.get('/bookings/requests'),
        api.get('/bookings'),
      ]);
      const reqList = reqRes.data?.data || [];
      const bookingList = bookRes.data?.data || [];
      setRequests(reqList);
      setBookings(bookingList);

      if (requestId && reqList.some((r) => r._id === requestId)) {
        setSelectedRequestId(requestId);
      } else if (reqList.length > 0) {
        setSelectedRequestId((prev) =>
          prev && reqList.some((r) => r._id === prev) ? prev : reqList[0]._id
        );
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load requests and bookings');
    } finally {
      setLoadingPage(false);
    }
  }, [requestId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Show the result when SSLCommerz redirects the browser back to the app.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('payment');
    if (!payment) return;

    if (payment === 'success') {
      setActiveTab('bookings');
      setPaymentNotice({
        type: 'success',
        message: 'SSLCommerz payment successful. Your booking is now Advance Paid.',
      });
    } else {
      setPaymentNotice({
        type: 'error',
        message:
          payment === 'cancel'
            ? 'Payment was cancelled. Your booking is still Unpaid.'
            : 'Payment failed or could not be verified. Your booking is still Unpaid.',
      });
    }

    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('payment');
    cleanUrl.searchParams.delete('booking');
    window.history.replaceState({}, '', cleanUrl.toString());
  }, []);

  const loadQuotesForSelected = useCallback(async (id) => {
    if (!id) {
      setQuotes([]);
      return;
    }
    setLoadingQuotes(true);
    try {
      const res = await api.get(`/bookings/requests/${id}/quotes`);
      setQuotes(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load quotes');
    } finally {
      setLoadingQuotes(false);
    }
  }, []);

  useEffect(() => {
    if (selectedRequestId) {
      loadQuotesForSelected(selectedRequestId);
    }
  }, [selectedRequestId, loadQuotesForSelected]);

  const handleSelectRequest = (id) => {
    setSelectedRequestId(id);
    setBannerSuccess('');
    navigate(`/booking-quotes/${id}`, { replace: true });
  };

  const handleAcceptQuote = async (quote) => {
    if (!selectedRequest) return;
    setError('');
    setBannerSuccess('');
    setActionLoadingId(quote._id);
    try {
      const res = await api.post(
        `/bookings/requests/${selectedRequest._id}/quotes/${quote._id}/accept`
      );
      const createdBooking = res.data?.data;
      setBannerSuccess(
        `Quote accepted from ${quote.organizer?.name || 'Organizer'} for ${formatBDT(
          quote.price
        )}. Your booking is now Confirmed!`
      );
      await loadInitialData();
      await loadQuotesForSelected(selectedRequest._id);
      if (createdBooking) {
        setActiveTab('bookings');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to accept quote');
    } finally {
      setActionLoadingId('');
    }
  };

  const handleDeclineQuote = async (quoteId) => {
    if (!selectedRequest) return;
    setError('');
    setActionLoadingId(quoteId);
    try {
      await api.patch(`/bookings/requests/${selectedRequest._id}/quotes/${quoteId}/decline`);
      await loadQuotesForSelected(selectedRequest._id);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to decline quote');
    } finally {
      setActionLoadingId('');
    }
  };

  const handleBookingUpdated = (updatedBooking) => {
    setBookings((prev) =>
      prev.map((b) => (b._id === updatedBooking._id ? updatedBooking : b))
    );
    loadInitialData();
  };

  const lowestPendingPrice = quotes
    .filter((q) => q.status === 'Pending')
    .reduce((min, q) => (q.price < min ? q.price : min), Infinity);

  const requestStatus = selectedRequest?.status || 'Pending';

  const selectedBooking = bookings.find((b) => {
    const reqId =
      typeof b.eventRequest === 'string' ? b.eventRequest : b.eventRequest?._id;
    return reqId === selectedRequestId;
  });
  const refundBooking =
    selectedBooking?.payment?.refundStatus === 'Processed' ? selectedBooking : null;
  const refundAmount = Number(refundBooking?.payment?.refundAmount) || 0;
  const refundAdvancePaid =
    Number(refundBooking?.payment?.amountPaid) || Number(refundBooking?.advanceAmount) || 0;
  const refundOrganizerRetained = Math.max(refundAdvancePaid - refundAmount, 0);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/event-request"
          className="text-xs font-semibold text-base-content/70 hover:text-indigo-600 flex items-center gap-1"
        >
          &larr; Post Another Event Request
        </Link>

        {/* Tab Switcher */}
        <div className="tabs tabs-boxed bg-base-200 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('quotes')}
            className={`tab rounded-lg font-semibold text-xs sm:text-sm ${
              activeTab === 'quotes' ? 'tab-active bg-indigo-600 text-white' : ''
            }`}
          >
            Compare Quotes ({quotes.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bookings')}
            className={`tab rounded-lg font-semibold text-xs sm:text-sm ${
              activeTab === 'bookings' ? 'tab-active bg-indigo-600 text-white' : ''
            }`}
          >
            My Bookings &amp; Payments ({bookings.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error text-white text-sm rounded-xl">
          <span>{error}</span>
        </div>
      )}

      {bannerSuccess && (
        <div className="alert alert-success text-white text-sm rounded-xl flex justify-between">
          <span>{bannerSuccess}</span>
          <button
            type="button"
            onClick={() => setActiveTab('bookings')}
            className="btn btn-xs bg-white text-emerald-700 border-0"
          >
            Open Booking &amp; Pay Advance &rarr;
          </button>
        </div>
      )}

      {paymentNotice && (
        <div
          className={`alert text-sm rounded-xl flex justify-between ${
            paymentNotice.type === 'success'
              ? 'alert-success text-white'
              : 'alert-warning'
          }`}
        >
          <span>{paymentNotice.message}</span>
          <button
            type="button"
            onClick={() => setPaymentNotice(null)}
            className="btn btn-xs btn-ghost"
          >
            ✕
          </button>
        </div>
      )}

      {loadingPage ? (
        <div className="py-16 text-center">
          <span className="loading loading-spinner loading-lg text-primary"></span>
          <p className="text-sm text-base-content/60 mt-2">Loading your requests and bookings...</p>
        </div>
      ) : activeTab === 'bookings' ? (
        /* TAB 2: MY BOOKINGS */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">My Confirmed Bookings</h1>
              <p className="text-xs text-base-content/70">
                Pay your 30% advance deposit via SSLCommerz, download PDF invoices, check outdoor weather forecasts, or update booking status.
              </p>
            </div>
            <button type="button" onClick={loadInitialData} className="btn btn-xs btn-outline self-start">
              Refresh
            </button>
          </div>

          {bookings.length === 0 ? (
            <div className="card bg-base-100 border border-base-300 p-10 text-center space-y-3 rounded-xl">
              <h2 className="text-lg font-bold">No Bookings Yet</h2>
              <p className="text-xs text-base-content/60 max-w-md mx-auto">
                Accept a quote from an organizer on one of your event requests to create a confirmed booking.
              </p>
              <div>
                <button
                  type="button"
                  onClick={() => setActiveTab('quotes')}
                  className="btn btn-sm btn-primary bg-indigo-600 border-0 text-white"
                >
                  View Event Request Quotes
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {bookings.map((booking) => (
                <BookingCard
                  key={booking._id}
                  booking={booking}
                  onBookingUpdated={handleBookingUpdated}
                />
              ))}
            </div>
          )}
        </div>
      ) : requests.length === 0 ? (
        /* NO REQUESTS EMPTY STATE */
        <div className="card bg-base-100 border border-base-300 p-12 text-center space-y-3 rounded-xl">
          <h2 className="text-xl font-bold">No Event Requests Found</h2>
          <p className="text-sm text-base-content/60 max-w-md mx-auto">
            Post your first event request with your venue, guest count, and budget to start receiving organizer quotes.
          </p>
          <div>
            <Link
              to="/event-request"
              className="btn btn-primary bg-indigo-600 border-0 text-white rounded-xl"
            >
              + Post an Event Request
            </Link>
          </div>
        </div>
      ) : (
        /* TAB 1: QUOTES FOR SELECTED REQUEST */
        <div className="space-y-6">
          {/* Request Switcher & Title */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1">
              <span className="badge badge-sm badge-secondary text-white font-semibold">
                MODULE 2: QUOTES &amp; BOOKING
              </span>
              <h1 className="text-3xl font-extrabold tracking-tight text-base-content">
                {selectedRequest?.title}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-base-content/70">
                <span>{formatEventDate(selectedRequest?.dateTime)}</span>
                <span>&bull;</span>
                <span>{selectedRequest?.venue?.address}</span>
                {selectedRequest?.venue?.isOutdoor && (
                  <span className="badge badge-xs bg-sky-100 text-sky-800 border-0">Outdoor</span>
                )}
              </div>
            </div>

            {requests.length > 1 && (
              <div className="w-full md:w-72">
                <label className="label py-1">
                  <span className="label-text text-xs font-semibold text-base-content/60">
                    Switch Event Request
                  </span>
                </label>
                <select
                  value={selectedRequestId}
                  onChange={(e) => handleSelectRequest(e.target.value)}
                  className="select select-bordered select-sm w-full rounded-xl"
                >
                  {requests.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.title} ({r.status} - {r.quoteCount || 0} quotes)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Pipeline Stepper */}
          <div className="card bg-base-100 border border-base-300 shadow-sm rounded-xl p-4 md:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-base-content/60">
                  Booking Lifecycle
                </span>
                <p className="text-xs text-base-content/70">
                  {requestStatus === 'Pending'
                    ? 'Compare organizer quotes and accept the best fit'
                    : requestStatus === 'Confirmed'
                    ? 'Quote accepted! Manage payment & completion in My Bookings'
                    : `Booking is ${requestStatus}`}
                </p>
              </div>

              <ul className="steps steps-horizontal text-xs">
                <li className="step step-primary">Pending Quotes</li>
                <li
                  className={`step ${
                    requestStatus === 'Confirmed' || requestStatus === 'Completed'
                      ? 'step-primary'
                      : ''
                  }`}
                >
                  Confirmed
                </li>
                <li
                  className={`step ${
                    requestStatus === 'Completed'
                      ? 'step-primary'
                      : requestStatus === 'Cancelled'
                      ? 'step-error'
                      : ''
                  }`}
                >
                  {requestStatus === 'Cancelled' ? 'Cancelled' : 'Completed'}
                </li>
              </ul>

              <span
                className={`badge text-xs font-semibold py-3 px-3 ${
                  BOOKING_STATUS_BADGE[requestStatus] || 'badge-ghost'
                }`}
              >
                {requestStatus}
              </span>
            </div>
          </div>

          {/* Main Two-Column Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Quotes List */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-base-content">
                    Received Quotes ({quotes.length})
                  </h2>
                  <p className="text-xs text-base-content/60">
                    Quotes are sorted lowest price first. Accepting a quote confirms the booking immediately.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => loadQuotesForSelected(selectedRequestId)}
                  className="btn btn-xs btn-ghost"
                >
                  Refresh
                </button>
              </div>

              {loadingQuotes ? (
                <div className="py-10 text-center">
                  <span className="loading loading-spinner loading-md text-primary"></span>
                </div>
              ) : quotes.length === 0 ? (
                <div className="card bg-base-100 border border-base-300 rounded-xl p-8 text-center space-y-2">
                  <p className="font-bold text-sm">No Organizer Quotes Yet</p>
                  <p className="text-xs text-base-content/60 max-w-md mx-auto">
                    Your event request is live for organizers to view. Once an organizer submits a quote, it will appear here automatically.
                  </p>
                </div>
              ) : (
                quotes.map((quote) => {
                  const isBestOffer =
                    quote.status === 'Pending' && quote.price === lowestPendingPrice;
                  const diff = (selectedRequest?.budget || 0) - quote.price;
                  const orgName = quote.organizer?.name || 'Verified Organizer';
                  const initials = orgName
                    .split(' ')
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();

                  return (
                    <div
                      key={quote._id}
                      className={`card bg-base-100 border ${
                        quote.status === 'Accepted'
                          ? 'border-emerald-500 ring-1 ring-emerald-500/20 shadow-md'
                          : isBestOffer
                          ? 'border-indigo-500 shadow-md ring-1 ring-indigo-500/20'
                          : 'border-base-300 shadow-sm'
                      } rounded-xl p-6 transition-all`}
                    >
                      {/* Badges */}
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`badge badge-sm font-semibold ${
                              QUOTE_STATUS_BADGE[quote.status] || 'badge-ghost'
                            }`}
                          >
                            {quote.status}
                          </span>
                          {isBestOffer && (
                            <span className="badge bg-indigo-100 text-indigo-700 border-0 text-xs font-semibold">
                              Best Price Offer
                            </span>
                          )}
                        </div>
                        {diff > 0 && (
                          <span className="badge bg-emerald-50 text-emerald-700 border-0 text-xs font-medium">
                            {formatBDT(diff)} below your target budget
                          </span>
                        )}
                      </div>

                      {/* Organizer Header & Price */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-sm shadow-sm">
                            {initials}
                          </div>
                          <div>
                            <h3 className="font-bold text-base text-base-content">
                              {orgName}
                            </h3>
                            <p className="text-xs text-base-content/60">
                              {quote.organizer?.city || 'Bangladesh'} &bull;{' '}
                              {quote.organizer?.email}
                            </p>
                          </div>
                        </div>

                        <div className="text-left sm:text-right">
                          <span className="text-[10px] uppercase font-bold text-base-content/50 block">
                            Quoted Price (30% Advance: {formatBDT(Math.round(quote.price * 0.3))})
                          </span>
                          <span className="text-2xl font-extrabold text-indigo-600">
                            {formatBDT(quote.price)}
                          </span>
                        </div>
                      </div>

                      {quote.message && (
                        <p className="mt-3 text-xs text-base-content/80 bg-base-200/40 p-3 rounded-lg">
                          &ldquo;{quote.message}&rdquo;
                        </p>
                      )}

                      {/* Included Services */}
                      {quote.services?.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-base-200">
                          <span className="text-xs font-semibold text-base-content/70 block mb-2">
                            Included services:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {quote.services.map((srv, idx) => (
                              <span
                                key={idx}
                                className="px-2.5 py-1 rounded-md text-xs bg-base-200 text-base-content/80 font-medium"
                              >
                                {srv}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="mt-5 flex flex-wrap items-center gap-3">
                        {quote.status === 'Pending' && requestStatus === 'Pending' && (
                          <>
                            <button
                              type="button"
                              disabled={actionLoadingId === quote._id}
                              onClick={() => handleAcceptQuote(quote)}
                              className="btn btn-sm btn-primary bg-indigo-600 hover:bg-pink-600 border-0 text-white rounded-xl font-semibold px-5"
                            >
                              {actionLoadingId === quote._id
                                ? 'Confirming...'
                                : 'Accept Quote & Book ->'}
                            </button>
                            <button
                              type="button"
                              disabled={actionLoadingId === quote._id}
                              onClick={() => handleDeclineQuote(quote._id)}
                              className="btn btn-sm btn-ghost rounded-xl text-base-content/70"
                            >
                              Decline
                            </button>
                          </>
                        )}

                        {quote.status === 'Accepted' && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('bookings')}
                            className="btn btn-sm btn-success text-white rounded-xl"
                          >
                            Accepted &bull; Go to Booking &amp; Payment &rarr;
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Right Sidebar: Request Overview */}
            <div className="space-y-4">
              <div className="card bg-base-100 border border-base-300 shadow-sm rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-base-200">
                  <h3 className="font-bold text-base">Request Overview</h3>
                  <span
                    className={`badge badge-xs font-semibold ${
                      BOOKING_STATUS_BADGE[requestStatus] || 'badge-ghost'
                    }`}
                  >
                    {requestStatus}
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-base-content/60">Event Type:</span>
                    <span className="font-semibold text-right">{selectedRequest?.eventType}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-base-content/60">Date &amp; Time:</span>
                    <span className="font-semibold text-right">
                      {formatEventDate(selectedRequest?.dateTime)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-base-content/60">Venue:</span>
                    <span className="font-semibold text-right">
                      {selectedRequest?.venue?.address}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-base-content/60">Environment:</span>
                    <span className="font-semibold">
                      {selectedRequest?.venue?.isOutdoor ? 'Outdoor (Weather Enabled)' : 'Indoor'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-base-content/60">Expected Guests:</span>
                    <span className="font-semibold">{selectedRequest?.guestCount}</span>
                  </div>
                  {selectedRequest?.specialRequirements && (
                    <div className="pt-2 border-t border-base-200">
                      <span className="text-base-content/60 block mb-1">Special Requirements:</span>
                      <p className="text-base-content/80 leading-relaxed">
                        {selectedRequest.specialRequirements}
                      </p>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-base-200">
                    <span className="text-base-content/60">Target Budget:</span>
                    <span className="font-extrabold text-sm text-indigo-600">
                      {formatBDT(selectedRequest?.budget)}
                    </span>
                  </div>

                  {refundBooking && refundAmount > 0 && (
                    <div className="pt-3 mt-1 border-t border-emerald-200 bg-emerald-50/70 rounded-xl p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                          Refund Summary
                        </span>
                        <span className="badge badge-xs badge-success text-white font-semibold">
                          Processed
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-base-content/60">Advance Paid:</span>
                        <span className="font-semibold">{formatBDT(refundAdvancePaid)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-base-content/60">Refund (22% of total):</span>
                        <span className="font-bold text-success">
                          {formatBDT(refundAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-base-content/60">Organizer Kept:</span>
                        <span className="font-semibold">
                          {formatBDT(refundOrganizerRetained)}
                        </span>
                      </div>
                      {refundBooking.payment?.refundTransactionId && (
                        <div className="flex justify-between">
                          <span className="text-base-content/60">Refund ID:</span>
                          <span className="font-mono font-semibold">
                            {refundBooking.payment.refundTransactionId}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
