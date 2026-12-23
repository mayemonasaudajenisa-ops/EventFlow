import { useState } from 'react';
import api from '../services/api';
import {
  BOOKING_STATUS_BADGE,
  EVENT_TYPES,
  WEATHER_ADVISORY_STYLE,
  formatBDT,
  formatEventDate,
} from '../utils/bookingHelpers';

const toLocalDateTimeInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

// Card helpers — the full number/CVV stay in this component only.
// The backend receives just the brand and last 4 digits.
const detectCardBrand = (number = '') => {
  const digits = String(number).replace(/\D/g, '');
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^(6011|65|64[4-9])/.test(digits)) return 'Discover';
  return 'Card';
};

const formatCardNumber = (value = '') => {
  const digits = String(value).replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(.{4})/g, '$1 ').trim();
};

const formatCardExpiry = (value = '') => {
  const digits = String(value).replace(/\D/g, '').slice(0, 4);
  return digits.length <= 2 ? digits : `${digits.slice(0, 2)}/${digits.slice(2)}`;
};

const emptyCardForm = { name: '', number: '', expiry: '', cvv: '' };

/**
 * Reusable booking card showing status pipeline, SSLCommerz advance payment,
 * PDF invoice download, and OpenWeather outdoor forecast.
 */
export default function BookingCard({ booking, isOrganizer = false, onBookingUpdated }) {
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [paymentStep, setPaymentStep] = useState(null); // null | { bookingId, advanceAmount, redirectUrl, ... }
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [weatherInfo, setWeatherInfo] = useState(() =>
    booking.weatherData?.condition ? booking.weatherData : null
  );
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [cardForm, setCardForm] = useState(emptyCardForm);
  const [cardError, setCardError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [editError, setEditError] = useState('');
  const [editLoading, setEditLoading] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    eventType: EVENT_TYPES[0],
    dateTime: '',
    venueAddress: '',
    isOutdoor: false,
    guestCount: 10,
    budget: 0,
    specialRequirements: '',
  });

  const eventReq = booking.eventRequest || {};
  const venue = eventReq.venue || {};
  const payment = booking.payment || {};
  const isOutdoor = Boolean(venue.isOutdoor);
  const isConfirmed = booking.status === 'Confirmed';
  const isPaid = payment.paymentStatus === 'Advance Paid' || payment.paymentStatus === 'Fully Paid';

  const handleStatusChange = async (nextStatus) => {
    setActionError('');
    setUpdatingStatus(true);
    try {
      const res = await api.patch(`/bookings/${booking._id}/status`, { status: nextStatus });
      if (res.data?.data && onBookingUpdated) {
        onBookingUpdated(res.data.data);
      }
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to update booking status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleInitiatePayment = async () => {
    setActionError('');
    setPaymentLoading(true);
    try {
      const res = await api.post(`/bookings/${booking._id}/payment/initiate`);
      const data = res.data.data;
      if (data?.mode === 'gateway' && data?.redirectUrl) {
        // Real SSLCommerz checkout is enabled — hand off to their hosted page.
        window.location.assign(data.redirectUrl);
        return;
      }
      setPaymentStep(data);
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to initiate SSLCommerz payment');
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleCardChange = (e) => {
    const { name, value } = e.target;
    let next = value;
    if (name === 'number') next = formatCardNumber(value);
    if (name === 'expiry') next = formatCardExpiry(value);
    if (name === 'cvv') next = value.replace(/\D/g, '').slice(0, 4);
    setCardForm((prev) => ({ ...prev, [name]: next }));
    if (cardError) setCardError('');
  };

  const handleFillTestCard = () => {
    setCardForm({
      name: 'TEST CARDHOLDER',
      number: '4242 4242 4242 4242',
      expiry: '12/29',
      cvv: '123',
    });
    setCardError('');
  };

  const validateCard = () => {
    const name = cardForm.name.trim();
    const digits = cardForm.number.replace(/\D/g, '');
    const [mm, yy] = cardForm.expiry.split('/');
    const month = Number(mm);
    const year = Number(yy);

    if (name.length < 2) return 'Enter the cardholder name.';
    if (digits.length < 15) return 'Enter a valid 15–16 digit card number.';
    if (!mm || mm.length !== 2 || !yy || yy.length !== 2 || month < 1 || month > 12) {
      return 'Expiry must be in MM/YY format.';
    }
    const expiryDate = new Date(2000 + year, month, 1); // first day of the month after expiry
    const currentMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    if (expiryDate <= currentMonth) return 'This card has expired.';
    if (cardForm.cvv.length < 3) return 'Enter a valid 3–4 digit CVV.';
    return '';
  };

  const handleConfirmPayment = async (e) => {
    e.preventDefault();
    setActionError('');
    const validationError = validateCard();
    if (validationError) {
      setCardError(validationError);
      return;
    }
    setCardError('');
    setPaymentLoading(true);
    try {
      const generatedTxn = `TXN-SSL-${Date.now().toString().slice(-6)}`;
      const res = await api.post(`/bookings/${booking._id}/payment/confirm`, {
        transactionId: generatedTxn,
        cardBrand: detectCardBrand(cardForm.number),
        cardLast4: cardForm.number.replace(/\D/g, '').slice(-4),
      });
      const paid = res.data.data;
      setPaymentStep(null);
      setCardForm(emptyCardForm);
      if (onBookingUpdated) {
        onBookingUpdated({
          ...booking,
          payment: {
            ...booking.payment,
            transactionId: paid.transactionId,
            gateway: 'SSLCommerz',
            cardBrand: paid.cardBrand,
            cardLast4: paid.cardLast4,
            amountPaid: paid.amountPaid,
            paymentStatus: paid.paymentStatus,
            paidAt: paid.paidAt,
            invoiceUrl: paid.invoiceUrl,
          },
        });
      }
    } catch (err) {
      setCardError(err.response?.data?.message || 'Failed to confirm payment');
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleFetchWeather = async () => {
    setActionError('');
    setWeatherLoading(true);
    try {
      const res = await api.get(`/bookings/${booking._id}/weather`);
      if (res.data?.data) {
        setWeatherInfo(res.data.data);
      }
    } catch (err) {
      setActionError(err.response?.data?.message || 'Could not load weather forecast');
    } finally {
      setWeatherLoading(false);
    }
  };

  const openEditModal = () => {
    setEditForm({
      title: eventReq.title || '',
      eventType: eventReq.eventType || EVENT_TYPES[0],
      dateTime: toLocalDateTimeInput(eventReq.dateTime),
      venueAddress: venue.address || '',
      isOutdoor: Boolean(venue.isOutdoor),
      guestCount: eventReq.guestCount || 10,
      budget: eventReq.budget || 0,
      specialRequirements: eventReq.specialRequirements || '',
    });
    setEditError('');
    setEditOpen(true);
  };

  const handleEditChange = (e) => {
    const { name, value, type, checked } = e.target;
    setEditForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError('');
    setEditLoading(true);
    try {
      const payload = {
        title: editForm.title.trim(),
        eventType: editForm.eventType,
        dateTime: new Date(editForm.dateTime).toISOString(),
        venue: {
          address: editForm.venueAddress.trim(),
          isOutdoor: editForm.isOutdoor,
        },
        guestCount: Number(editForm.guestCount),
        budget: Number(editForm.budget),
        specialRequirements: editForm.specialRequirements.trim(),
      };
      const res = await api.patch(`/bookings/${booking._id}`, payload);
      if (onBookingUpdated) onBookingUpdated(res.data.data);
      setEditOpen(false);
    } catch (err) {
      setEditError(err.response?.data?.message || 'Failed to update booking');
    } finally {
      setEditLoading(false);
    }
  };

  const handleCancelBooking = () => {
    const paid = ['Advance Paid', 'Fully Paid'].includes(payment.paymentStatus);
    const message = paid
      ? 'Cancel this booking? A 22% refund of the total booking amount will be processed from your advance only if the event is at least 15 days away. The organizer keeps the remaining advance. Otherwise, no refund will be issued.'
      : 'Cancel this booking?';
    if (window.confirm(message)) {
      handleStatusChange('Cancelled');
    }
  };

  const counterparty = isOrganizer ? booking.user : booking.organizer;
  const advancePaidAmount =
    Number(payment.amountPaid) || Number(booking.advanceAmount) || 0;
  const organizerRetained = Math.max(
    advancePaidAmount - (Number(payment.refundAmount) || 0),
    0
  );

  return (
    <div className="card bg-base-100 border border-base-300 shadow-sm rounded-xl p-5 md:p-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-base-200 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`badge badge-sm font-semibold ${BOOKING_STATUS_BADGE[booking.status] || 'badge-ghost'}`}>
              {booking.status}
            </span>
            <span className="badge badge-sm badge-outline">{eventReq.eventType || 'Event'}</span>
            {isOutdoor && (
              <span className="badge badge-sm bg-sky-100 text-sky-800 border-0 font-medium">
                Outdoor Venue
              </span>
            )}
          </div>
          <h3 className="text-xl font-extrabold text-base-content">
            {eventReq.title || 'Confirmed Event Booking'}
          </h3>
          <div className="flex flex-wrap items-center gap-3 text-xs text-base-content/70">
            <span>{formatEventDate(eventReq.dateTime)}</span>
            <span>&bull;</span>
            <span>{venue.address || 'Venue TBD'}</span>
            {eventReq.guestCount && (
              <>
                <span>&bull;</span>
                <span>{eventReq.guestCount} Guests</span>
              </>
            )}
          </div>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <span className="text-[11px] uppercase font-bold text-base-content/50 block">
            Agreed Total
          </span>
          <span className="text-2xl font-extrabold text-indigo-600">
            {formatBDT(booking.totalAmount)}
          </span>
        </div>
      </div>

      {/* Pipeline Stepper */}
      <div className="bg-base-200/40 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <ul className="steps steps-horizontal text-xs w-full sm:w-auto">
          <li className="step step-primary">Pending</li>
          <li className={`step ${booking.status !== 'Cancelled' ? 'step-primary' : ''}`}>
            Confirmed
          </li>
          <li
            className={`step ${
              booking.status === 'Completed'
                ? 'step-primary'
                : booking.status === 'Cancelled'
                ? 'step-error'
                : ''
            }`}
          >
            {booking.status === 'Cancelled' ? 'Cancelled' : 'Completed'}
          </li>
        </ul>

        <div className="text-xs text-base-content/80">
          <span className="text-base-content/60">
            {isOrganizer ? 'Client:' : 'Organizer:'}{' '}
          </span>
          <span className="font-bold">{counterparty?.name || 'EventFlow Member'}</span>
          {counterparty?.email && (
            <span className="text-base-content/60"> ({counterparty.email})</span>
          )}
        </div>
      </div>

      {actionError && (
        <div className="alert alert-error text-xs py-2 rounded-lg text-white">
          <span>{actionError}</span>
        </div>
      )}

      {/* Financial & Payment Breakdown + Outdoor Weather Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Advance Payment Card */}
        <div className="rounded-xl border border-base-200 bg-base-200/25 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-base-content/70">
              Advance Payment (30%)
            </span>
            <span
              className={`badge badge-sm font-semibold ${
                isPaid ? 'badge-success text-white' : 'badge-warning'
              }`}
            >
              {payment.paymentStatus || 'Unpaid'}
            </span>
          </div>

          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-base-content/60">30% Advance Deposit:</span>
              <span className="font-bold text-indigo-600">{formatBDT(booking.advanceAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-base-content/60">Remaining on Event Day:</span>
              <span className="font-semibold">{formatBDT(booking.remainingAmount)}</span>
            </div>
            {payment.refundStatus === 'Processed' && (
              <>
                <div className="flex justify-between pt-1 border-t border-base-200">
                  <span className="text-base-content/60">Refund (22% of total):</span>
                  <span className="font-semibold text-success">
                    {formatBDT(payment.refundAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-base-content/60">Organizer Kept:</span>
                  <span className="font-semibold">{formatBDT(organizerRetained)}</span>
                </div>
                {payment.refundTransactionId && (
                  <div className="flex justify-between">
                    <span className="text-base-content/60">Refund ID:</span>
                    <span className="font-mono font-semibold">{payment.refundTransactionId}</span>
                  </div>
                )}
              </>
            )}
          </div>

          {!isOrganizer && isConfirmed && !isPaid && !paymentStep && (
            <button
              type="button"
              onClick={handleInitiatePayment}
              disabled={paymentLoading}
              className="btn btn-sm btn-primary bg-indigo-600 hover:bg-pink-600 border-0 text-white w-full rounded-lg"
            >
              {paymentLoading ? 'Connecting SSLCommerz...' : `Pay 30% Advance (${formatBDT(booking.advanceAmount)})`}
            </button>
          )}

          {paymentStep && !isPaid && (
            <form
              onSubmit={handleConfirmPayment}
              className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <p className="font-bold text-indigo-900">SSLCommerz Card Payment</p>
                <span className="badge badge-xs bg-amber-400 text-amber-950 border-0 font-bold">
                  TEST MODE
                </span>
              </div>

              {/* Live card preview */}
              <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-slate-900 via-indigo-800 to-violet-700 p-3 text-white shadow-md">
                <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-white/10" />
                <div className="absolute -bottom-10 -left-6 h-24 w-24 rounded-full bg-white/5" />
                <div className="relative flex items-center justify-between">
                  <span className="text-[9px] uppercase tracking-widest text-white/60">
                    SSLCommerz Sandbox
                  </span>
                  <span className="text-xs font-bold">{detectCardBrand(cardForm.number)}</span>
                </div>
                <div className="relative mt-4 font-mono text-sm tracking-widest">
                  {cardForm.number || '•••• •••• •••• ••••'}
                </div>
                <div className="relative mt-3 flex items-end justify-between text-[9px] uppercase text-white/60">
                  <div className="min-w-0">
                    <div>Card Holder</div>
                    <div className="truncate text-[11px] font-semibold normal-case text-white">
                      {cardForm.name || 'YOUR NAME'}
                    </div>
                  </div>
                  <div className="text-right">
                    <div>Expires</div>
                    <div className="text-[11px] font-semibold text-white">
                      {cardForm.expiry || 'MM/YY'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Developer / test-card strip */}
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-900">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">Developer test card</span>
                  <button
                    type="button"
                    onClick={handleFillTestCard}
                    className="btn btn-xs btn-warning text-amber-950 border-0"
                  >
                    Use test card
                  </button>
                </div>
                <p className="mt-1 font-mono">4242 4242 4242 4242 · 12/29 · CVV 123</p>
                <p className="text-[10px] text-amber-800/80">
                  Sandbox only — no real money is charged. Full card number and CVV are never saved.
                </p>
              </div>

              {cardError && (
                <div className="rounded-lg bg-error/10 px-2 py-1.5 text-[11px] font-medium text-error">
                  {cardError}
                </div>
              )}

              <div className="space-y-2">
                <div>
                  <label className="label py-0">
                    <span className="label-text-alt font-semibold">Cardholder Name</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={cardForm.name}
                    onChange={handleCardChange}
                    placeholder="Name on card"
                    autoComplete="cc-name"
                    className="input input-bordered input-sm w-full rounded-lg"
                  />
                </div>
                <div>
                  <label className="label py-0">
                    <span className="label-text-alt font-semibold">Card Number</span>
                  </label>
                  <input
                    type="text"
                    name="number"
                    value={cardForm.number}
                    onChange={handleCardChange}
                    placeholder="4242 4242 4242 4242"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    className="input input-bordered input-sm w-full rounded-lg font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label py-0">
                      <span className="label-text-alt font-semibold">Expiry (MM/YY)</span>
                    </label>
                    <input
                      type="text"
                      name="expiry"
                      value={cardForm.expiry}
                      onChange={handleCardChange}
                      placeholder="MM/YY"
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      className="input input-bordered input-sm w-full rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="label py-0">
                      <span className="label-text-alt font-semibold">CVV</span>
                    </label>
                    <input
                      type="password"
                      name="cvv"
                      value={cardForm.cvv}
                      onChange={handleCardChange}
                      placeholder="123"
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      className="input input-bordered input-sm w-full rounded-lg font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-white/70 px-2 py-1.5">
                <span className="text-base-content/60">Amount to authorize</span>
                <span className="font-extrabold text-indigo-700">
                  {formatBDT(paymentStep.advanceAmount)}
                </span>
              </div>

              <button
                type="submit"
                disabled={paymentLoading}
                className="btn btn-sm btn-success w-full rounded-lg text-white"
              >
                {paymentLoading
                  ? 'Processing card...'
                  : `Pay ${formatBDT(paymentStep.advanceAmount)}`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaymentStep(null);
                  setCardError('');
                }}
                className="btn btn-xs btn-ghost w-full"
              >
                Cancel payment
              </button>
            </form>
          )}

          {isPaid && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-800">Payment Slip</span>
                <span className="badge badge-xs badge-success text-white font-semibold">Paid</span>
              </div>
              <div className="flex justify-between">
                <span className="text-base-content/60">Card</span>
                <span className="font-mono font-semibold">
                  {payment.cardBrand || 'Card'} •••• {payment.cardLast4 || '****'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-base-content/60">Amount</span>
                <span className="font-semibold">
                  {formatBDT(payment.amountPaid || booking.advanceAmount)}
                </span>
              </div>
              {payment.transactionId && (
                <div className="flex justify-between">
                  <span className="text-base-content/60">Transaction</span>
                  <span className="font-mono font-semibold">{payment.transactionId}</span>
                </div>
              )}
              {payment.paidAt && (
                <div className="flex justify-between">
                  <span className="text-base-content/60">Date</span>
                  <span className="font-semibold">{formatEventDate(payment.paidAt)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-base-content/60">Gateway</span>
                <span className="font-semibold">SSLCommerz (Sandbox)</span>
              </div>
            </div>
          )}

          {isPaid && payment.invoiceUrl && (
            <a
              href={payment.invoiceUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-sm btn-outline btn-success w-full rounded-lg"
            >
              Download PDF Invoice
            </a>
          )}
        </div>

        {/* Outdoor Weather Card */}
        <div className="rounded-xl border border-base-200 bg-base-200/25 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-base-content/70">
              Outdoor Weather Advisory
            </span>
            {isOutdoor && (
              <button
                type="button"
                onClick={handleFetchWeather}
                disabled={weatherLoading}
                className="btn btn-xs btn-outline btn-primary"
              >
                {weatherLoading ? 'Loading...' : weatherInfo ? 'Refresh' : 'Check Forecast'}
              </button>
            )}
          </div>

          {!isOutdoor ? (
            <p className="text-xs text-base-content/60">
              Indoor venue selected — weather monitoring is disabled for indoor bookings.
            </p>
          ) : weatherInfo ? (
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xl font-extrabold">{weatherInfo.temperature}°C</span>
                  <span className="ml-2 capitalize font-medium text-base-content/80">
                    {weatherInfo.condition}
                  </span>
                </div>
                <div className="text-right text-base-content/70">
                  <div>Rain Chance: {weatherInfo.rainChance}%</div>
                  <div>
                    Humidity: {weatherInfo.humidity}% &bull; Wind: {weatherInfo.windSpeed} km/h
                  </div>
                </div>
              </div>
              {weatherInfo.advisory && (
                <div
                  className={`p-2 rounded-lg border text-[11px] font-medium ${
                    WEATHER_ADVISORY_STYLE[weatherInfo.advisoryLevel] || WEATHER_ADVISORY_STYLE.safe
                  }`}
                >
                  {weatherInfo.advisory}
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-base-content/60">
              Click <strong>Check Forecast</strong> to load OpenWeather outdoor risk insights for{' '}
              {venue.address}.
            </p>
          )}
        </div>
      </div>

      {/* Booking Lifecycle Controls (Confirmed -> Completed / Cancelled) */}
      {isConfirmed && (
        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-base-200">
          {!isOrganizer && !isPaid && (
            <button
              type="button"
              onClick={openEditModal}
              className="btn btn-sm btn-outline btn-primary rounded-xl mr-auto"
            >
              Edit Booking
            </button>
          )}
          {!isPaid && (
            <span className={`text-xs font-medium text-warning ${!isOrganizer ? '' : 'mr-auto'}`}>
              30% advance payment is required before marking this booking Completed.
            </span>
          )}
          <button
            type="button"
            disabled={updatingStatus || !isPaid}
            title={!isPaid ? 'Pay the 30% advance first' : 'Mark this booking as Completed'}
            onClick={() => handleStatusChange('Completed')}
            className="btn btn-sm btn-outline btn-info rounded-xl"
          >
            Mark as Completed
          </button>
          {!isOrganizer && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={handleCancelBooking}
              className="btn btn-sm btn-outline btn-error rounded-xl"
            >
              Cancel Booking
            </button>
          )}
        </div>
      )}

      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="card bg-base-100 border border-base-300 shadow-2xl max-w-2xl w-full rounded-2xl max-h-[90vh] overflow-y-auto">
            <div className="card-body p-6 space-y-4">
              <div className="flex items-start justify-between border-b border-base-200 pb-3">
                <div>
                  <span className="badge badge-xs badge-primary text-white mb-1">Edit Booking</span>
                  <h3 className="font-bold text-lg">Edit Event Details</h3>
                  <p className="text-xs text-base-content/60">
                    You can edit these details until the 30% advance is paid. The accepted quote
                    amount will not change.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="btn btn-ghost btn-circle btn-xs"
                >
                  ✕
                </button>
              </div>

              {editError && (
                <div className="alert alert-error text-xs py-2 rounded-lg text-white">
                  <span>{editError}</span>
                </div>
              )}

              <form onSubmit={handleEditSubmit} className="space-y-4">
                <div>
                  <label className="label py-1">
                    <span className="label-text font-semibold text-xs">Event Title</span>
                  </label>
                  <input
                    type="text"
                    name="title"
                    value={editForm.title}
                    onChange={handleEditChange}
                    className="input input-bordered w-full rounded-xl"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="label py-1">
                      <span className="label-text font-semibold text-xs">Event Type</span>
                    </label>
                    <select
                      name="eventType"
                      value={editForm.eventType}
                      onChange={handleEditChange}
                      className="select select-bordered w-full rounded-xl"
                    >
                      {EVENT_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="label py-1">
                      <span className="label-text font-semibold text-xs">
                        Event Date &amp; Time
                      </span>
                    </label>
                    <input
                      type="datetime-local"
                      name="dateTime"
                      value={editForm.dateTime}
                      onChange={handleEditChange}
                      className="input input-bordered w-full rounded-xl"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="label py-1">
                    <span className="label-text font-semibold text-xs">Venue Address / City</span>
                  </label>
                  <input
                    type="text"
                    name="venueAddress"
                    value={editForm.venueAddress}
                    onChange={handleEditChange}
                    className="input input-bordered w-full rounded-xl"
                    required
                  />
                  <div className="mt-2 p-3 bg-base-200/50 rounded-xl flex items-center justify-between border border-base-200">
                    <span className="text-xs font-semibold">Outdoor / Open-Air Venue</span>
                    <input
                      type="checkbox"
                      name="isOutdoor"
                      checked={editForm.isOutdoor}
                      onChange={handleEditChange}
                      className="toggle toggle-primary toggle-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="label py-1">
                      <span className="label-text font-semibold text-xs">Guest Count</span>
                    </label>
                    <input
                      type="number"
                      name="guestCount"
                      min="10"
                      value={editForm.guestCount}
                      onChange={handleEditChange}
                      className="input input-bordered w-full rounded-xl"
                      required
                    />
                  </div>
                  <div>
                    <label className="label py-1">
                      <span className="label-text font-semibold text-xs">Target Budget (BDT ৳)</span>
                    </label>
                    <input
                      type="number"
                      name="budget"
                      min="0"
                      value={editForm.budget}
                      onChange={handleEditChange}
                      className="input input-bordered w-full rounded-xl"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="label py-1">
                    <span className="label-text font-semibold text-xs">
                      Special Requirements / Notes
                    </span>
                  </label>
                  <textarea
                    name="specialRequirements"
                    value={editForm.specialRequirements}
                    onChange={handleEditChange}
                    rows="3"
                    className="textarea textarea-bordered w-full rounded-xl"
                  ></textarea>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={editLoading}
                    className="btn btn-primary flex-1 rounded-xl text-white bg-indigo-600 hover:bg-pink-600 border-0"
                  >
                    {editLoading ? 'Saving...' : 'Save Changes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditOpen(false)}
                    className="btn btn-outline rounded-xl"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
