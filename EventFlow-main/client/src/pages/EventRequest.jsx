import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import {
  EVENT_TYPES,
  BOOKING_STATUS_BADGE,
  formatBDT,
  formatEventDate,
} from '../utils/bookingHelpers';

export default function EventRequest() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    title: '',
    eventType: 'Wedding',
    dateTime: '',
    venueAddress: '',
    isOutdoor: false,
    guestCount: 250,
    budget: 250000,
    specialRequirements: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [myRequests, setMyRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(true);

  const fetchMyRequests = useCallback(async () => {
    try {
      setLoadingRequests(true);
      const res = await api.get('/bookings/requests');
      setMyRequests(res.data?.data || []);
    } catch (err) {
      console.error('Error loading event requests:', err);
    } finally {
      setLoadingRequests(false);
    }
  }, []);

  useEffect(() => {
    fetchMyRequests();
  }, [fetchMyRequests]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const payload = {
        title: formData.title.trim(),
        eventType: formData.eventType,
        dateTime: new Date(formData.dateTime).toISOString(),
        venue: {
          address: formData.venueAddress.trim(),
          isOutdoor: formData.isOutdoor,
        },
        guestCount: Number(formData.guestCount),
        budget: Number(formData.budget),
        specialRequirements: formData.specialRequirements.trim(),
      };

      const res = await api.post('/bookings/requests', payload);
      const created = res.data?.data;

      setSuccessMsg('Event request published! Verified organizers can now submit quotes.');
      setFormData({
        title: '',
        eventType: 'Wedding',
        dateTime: '',
        venueAddress: '',
        isOutdoor: false,
        guestCount: 250,
        budget: 250000,
        specialRequirements: '',
      });

      await fetchMyRequests();
      if (created?._id) {
        setTimeout(() => navigate(`/booking-quotes/${created._id}`), 900);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit event request');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRequest = async (requestId) => {
    setError('');
    try {
      await api.patch(`/bookings/requests/${requestId}/cancel`);
      await fetchMyRequests();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel event request');
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-indigo-600 to-pink-500 rounded-2xl p-6 md:p-8 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <span className="badge bg-white/20 text-white border-0 text-xs font-semibold mb-2">
            Module 1: Event Request
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight">Post a New Event Request</h1>
          <p className="text-white/90 text-sm mt-1">
            Specify your event type, date, venue, guests, and budget to receive competitive quotes from verified organizers.
          </p>
        </div>
        <Link
          to="/booking-quotes"
          className="btn btn-sm bg-white text-indigo-700 hover:bg-base-100 border-0 rounded-xl shrink-0"
        >
          View Quotes &amp; Bookings &rarr;
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Main Request Form Card (2 columns) */}
        <div className="lg:col-span-2 card bg-base-100 border border-base-300 shadow-sm rounded-xl p-6 md:p-8">
          <h2 className="text-xl font-bold mb-4">Request Details</h2>

          {error && (
            <div className="alert alert-error text-white text-sm rounded-xl mb-4">
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="alert alert-success text-white text-sm rounded-xl mb-4">
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Event Title */}
            <div>
              <label className="label">
                <span className="label-text font-semibold text-base-content">Event Title</span>
              </label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="e.g. Shafi & Sarah's Wedding Reception"
                className="input input-bordered w-full rounded-xl focus:border-indigo-600 focus:outline-none"
                required
              />
            </div>

            {/* Event Type & Date Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="label">
                  <span className="label-text font-semibold text-base-content">Event Type</span>
                </label>
                <select
                  name="eventType"
                  value={formData.eventType}
                  onChange={handleChange}
                  className="select select-bordered w-full rounded-xl focus:border-indigo-600 focus:outline-none"
                >
                  {EVENT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">
                  <span className="label-text font-semibold text-base-content">Event Date &amp; Time</span>
                </label>
                <input
                  type="datetime-local"
                  name="dateTime"
                  value={formData.dateTime}
                  onChange={handleChange}
                  className="input input-bordered w-full rounded-xl focus:border-indigo-600 focus:outline-none"
                  required
                />
              </div>
            </div>

            {/* Venue & Outdoor Toggle */}
            <div>
              <label className="label">
                <span className="label-text font-semibold text-base-content">Venue Address / City</span>
              </label>
              <input
                type="text"
                name="venueAddress"
                value={formData.venueAddress}
                onChange={handleChange}
                placeholder="e.g. Gulshan Club, Dhaka"
                className="input input-bordered w-full rounded-xl focus:border-indigo-600 focus:outline-none"
                required
              />

              <div className="mt-3 p-3 bg-base-200/50 rounded-xl flex items-center justify-between border border-base-200">
                <div>
                  <span className="text-sm font-semibold">Outdoor / Open-Air Venue</span>
                  <p className="text-xs text-base-content/70">
                    Enables live OpenWeather forecast advisories on your confirmed booking.
                  </p>
                </div>
                <input
                  type="checkbox"
                  name="isOutdoor"
                  checked={formData.isOutdoor}
                  onChange={handleChange}
                  className="toggle toggle-primary toggle-sm"
                />
              </div>
            </div>

            {/* Guest Count & Budget Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="label flex justify-between">
                  <span className="label-text font-semibold text-base-content">Expected Guests</span>
                  <span className="badge badge-primary badge-outline text-xs">{formData.guestCount} Guests</span>
                </label>
                <input
                  type="range"
                  name="guestCount"
                  min="10"
                  max="2000"
                  step="10"
                  value={formData.guestCount}
                  onChange={handleChange}
                  className="range range-primary range-sm"
                />
                <div className="flex justify-between text-xs text-base-content/60 px-1 mt-1">
                  <span>10 min</span>
                  <span>500</span>
                  <span>1000</span>
                  <span>2000+</span>
                </div>
              </div>

              <div>
                <label className="label flex justify-between">
                  <span className="label-text font-semibold text-base-content">Target Budget</span>
                  <span className="badge badge-secondary text-xs font-bold">
                    {formatBDT(formData.budget)}
                  </span>
                </label>
                <input
                  type="range"
                  name="budget"
                  min="20000"
                  max="1500000"
                  step="10000"
                  value={formData.budget}
                  onChange={handleChange}
                  className="range range-secondary range-sm"
                />
                <div className="flex justify-between text-xs text-base-content/60 px-1 mt-1">
                  <span>৳20K</span>
                  <span>৳3.5L</span>
                  <span>৳7.5L</span>
                  <span>৳15L</span>
                </div>
              </div>
            </div>

            {/* Special Requirements */}
            <div>
              <label className="label">
                <span className="label-text font-semibold text-base-content">Special Requirements / Notes</span>
              </label>
              <textarea
                name="specialRequirements"
                value={formData.specialRequirements}
                onChange={handleChange}
                rows="3"
                placeholder="e.g. Need floral stage decor, surround sound system, drone photography..."
                className="textarea textarea-bordered w-full rounded-xl focus:border-indigo-600 focus:outline-none"
              ></textarea>
            </div>

            {/* Submit Actions */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary flex-1 rounded-xl text-white font-semibold shadow-md bg-indigo-600 hover:bg-pink-600 border-0"
              >
                {submitting ? (
                  <>
                    <span className="loading loading-spinner loading-sm"></span>
                    Submitting Request...
                  </>
                ) : (
                  'Submit Event Request'
                )}
              </button>
              <button
                type="button"
                onClick={() => navigate('/booking-quotes')}
                className="btn btn-outline rounded-xl"
              >
                Go to Quotes &amp; Bookings &rarr;
              </button>
            </div>
          </form>
        </div>

        {/* Right Sidebar: My Submitted Event Requests */}
        <div className="space-y-4">
          <div className="card bg-base-100 border border-base-300 shadow-sm rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-base-200 pb-2">
              <h2 className="font-bold text-base">My Event Requests ({myRequests.length})</h2>
              <button
                type="button"
                onClick={fetchMyRequests}
                className="btn btn-ghost btn-xs"
              >
                Refresh
              </button>
            </div>

            {loadingRequests ? (
              <div className="py-8 text-center">
                <span className="loading loading-spinner loading-md text-primary"></span>
              </div>
            ) : myRequests.length === 0 ? (
              <p className="text-xs text-base-content/60 py-4 text-center">
                You haven&apos;t posted any event requests yet. Fill out the form to get started!
              </p>
            ) : (
              <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                {myRequests.map((req) => (
                  <div
                    key={req._id}
                    className="p-3.5 rounded-xl border border-base-200 bg-base-200/30 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-sm text-base-content leading-snug">
                        {req.title}
                      </h3>
                      <span
                        className={`badge badge-xs font-semibold shrink-0 ${
                          BOOKING_STATUS_BADGE[req.status] || 'badge-ghost'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    <div className="text-[11px] text-base-content/70 space-y-0.5">
                      <div>
                        {req.eventType} &bull; {req.guestCount} Guests
                      </div>
                      <div>{formatEventDate(req.dateTime)}</div>
                      <div>
                        {req.venue?.address}{' '}
                        {req.venue?.isOutdoor && (
                          <span className="text-sky-600 font-semibold">(Outdoor)</span>
                        )}
                      </div>
                      <div className="font-bold text-indigo-600 pt-0.5">
                        Budget: {formatBDT(req.budget)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-base-200">
                      <Link
                        to={`/booking-quotes/${req._id}`}
                        className="btn btn-xs btn-primary bg-indigo-600 border-0 text-white"
                      >
                        View Quotes ({req.quoteCount || 0})
                      </Link>
                      {req.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => handleCancelRequest(req._id)}
                          className="btn btn-xs btn-ghost text-error"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
