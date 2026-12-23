import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import BookingCard from '../components/BookingCard';
import {
  COMMON_SERVICES,
  QUOTE_STATUS_BADGE,
  formatBDT,
  formatEventDate,
} from '../utils/bookingHelpers';

export default function OrganizerBookings() {
  const [activeTab, setActiveTab] = useState('requests'); // 'requests' | 'bookings'
  const [requests, setRequests] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Quote modal state
  const [quoteTarget, setQuoteTarget] = useState(null);
  const [quotePrice, setQuotePrice] = useState('');
  const [selectedServices, setSelectedServices] = useState(['Stage & Floral Decor']);
  const [customService, setCustomService] = useState('');
  const [quoteMessage, setQuoteMessage] = useState('');
  const [submittingQuote, setSubmittingQuote] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [reqRes, bookRes] = await Promise.all([
        api.get('/bookings/requests/all'),
        api.get('/bookings'),
      ]);
      setRequests(reqRes.data?.data || []);
      setBookings(bookRes.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load organizer requests & bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openQuoteModal = (reqItem) => {
    setQuoteTarget(reqItem);
    setQuotePrice(String(reqItem.budget || ''));
    setSelectedServices(['Stage & Floral Decor', 'Full Sound & Lighting']);
    setCustomService('');
    setQuoteMessage('');
    setError('');
    setSuccessMsg('');
  };

  const toggleService = (service) => {
    setSelectedServices((prev) =>
      prev.includes(service) ? prev.filter((s) => s !== service) : [...prev, service]
    );
  };

  const handleAddCustomService = () => {
    const trimmed = customService.trim();
    if (!trimmed) return;
    if (!selectedServices.includes(trimmed)) {
      setSelectedServices((prev) => [...prev, trimmed]);
    }
    setCustomService('');
  };

  const handleSubmitQuote = async (e) => {
    e.preventDefault();
    if (!quoteTarget) return;
    setSubmittingQuote(true);
    setError('');

    try {
      await api.post(`/bookings/requests/${quoteTarget._id}/quotes`, {
        price: Number(quotePrice),
        services: selectedServices,
        message: quoteMessage.trim(),
      });
      setSuccessMsg(`Quote submitted for "${quoteTarget.title}"!`);
      setQuoteTarget(null);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit quote');
    } finally {
      setSubmittingQuote(false);
    }
  };

  const handleBookingUpdated = (updated) => {
    setBookings((prev) => prev.map((b) => (b._id === updated._id ? updated : b)));
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header Banner */}
      <div className="card bg-base-200 border border-base-300 shadow-sm p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Link
              to="/organizer"
              className="text-xs text-primary font-semibold hover:underline inline-flex items-center gap-1 mb-2"
            >
              &larr; Back to Organizer Studio
            </Link>
            <h1 className="text-3xl font-extrabold tracking-tight">
              Client Requests &amp; Bookings
            </h1>
            <p className="text-base-content/70 mt-1 text-sm">
              Browse open event requests, submit competitive quotes, and manage confirmed bookings.
            </p>
          </div>

          <div className="tabs tabs-boxed bg-base-100 p-1 rounded-xl self-start sm:self-center">
            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`tab rounded-lg font-semibold text-xs sm:text-sm ${
                activeTab === 'requests' ? 'tab-active bg-indigo-600 text-white' : ''
              }`}
            >
              Open Requests ({requests.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('bookings')}
              className={`tab rounded-lg font-semibold text-xs sm:text-sm ${
                activeTab === 'bookings' ? 'tab-active bg-indigo-600 text-white' : ''
              }`}
            >
              My Bookings ({bookings.length})
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="alert alert-error text-white text-sm rounded-xl">
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="alert alert-success text-white text-sm rounded-xl">
          <span>{successMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center">
          <span className="loading loading-spinner loading-lg text-primary"></span>
        </div>
      ) : activeTab === 'requests' ? (
        requests.length === 0 ? (
          <div className="card bg-base-100 border border-base-300 p-12 text-center rounded-xl space-y-2">
            <h2 className="text-lg font-bold">No Open Event Requests Right Now</h2>
            <p className="text-xs text-base-content/60">
              When clients post new event requests, they will appear here for you to quote.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {requests.map((reqItem) => {
              const myQuote = reqItem.myQuote;
              return (
                <div
                  key={reqItem._id}
                  className="card bg-base-100 border border-base-300 shadow-sm rounded-xl p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="badge badge-sm badge-primary badge-outline font-semibold">
                        {reqItem.eventType}
                      </span>
                      {reqItem.venue?.isOutdoor && (
                        <span className="badge badge-xs bg-sky-100 text-sky-800 border-0 font-medium">
                          Outdoor Venue
                        </span>
                      )}
                    </div>

                    <h3 className="text-lg font-bold text-base-content">{reqItem.title}</h3>

                    <div className="text-xs text-base-content/70 space-y-1">
                      <div>Date: {formatEventDate(reqItem.dateTime)}</div>
                      <div>Venue: {reqItem.venue?.address}</div>
                      <div>
                        Guests: <strong>{reqItem.guestCount}</strong> &bull; Client:{' '}
                        <strong>{reqItem.user?.name || 'Client'}</strong>
                      </div>
                    </div>

                    {reqItem.specialRequirements && (
                      <p className="text-xs bg-base-200/50 p-2.5 rounded-lg text-base-content/80">
                        {reqItem.specialRequirements}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-base-200 flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-base-content/50 block">
                        Client Target Budget
                      </span>
                      <span className="text-lg font-extrabold text-indigo-600">
                        {formatBDT(reqItem.budget)}
                      </span>
                    </div>

                    {myQuote ? (
                      <div className="text-right">
                        <span
                          className={`badge badge-sm font-semibold ${
                            QUOTE_STATUS_BADGE[myQuote.status] || 'badge-ghost'
                          }`}
                        >
                          Quoted: {formatBDT(myQuote.price)} ({myQuote.status})
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openQuoteModal(reqItem)}
                        className="btn btn-sm btn-primary bg-indigo-600 hover:bg-pink-600 border-0 text-white rounded-xl"
                      >
                        Submit Quote &rarr;
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : bookings.length === 0 ? (
        <div className="card bg-base-100 border border-base-300 p-12 text-center rounded-xl space-y-2">
          <h2 className="text-lg font-bold">No Bookings Assigned Yet</h2>
          <p className="text-xs text-base-content/60">
            Submit quotes on open event requests. Once a client accepts your quote, the confirmed booking will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <BookingCard
              key={booking._id}
              booking={booking}
              isOrganizer
              onBookingUpdated={handleBookingUpdated}
            />
          ))}
        </div>
      )}

      {/* Submit Quote Modal */}
      {quoteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="card bg-base-100 border border-base-300 shadow-2xl max-w-lg w-full rounded-2xl">
            <div className="card-body p-6 space-y-4">
              <div className="flex items-start justify-between border-b border-base-200 pb-3">
                <div>
                  <span className="badge badge-xs badge-secondary text-white mb-1">
                    Submit Proposal
                  </span>
                  <h3 className="font-bold text-lg">{quoteTarget.title}</h3>
                  <p className="text-xs text-base-content/60">
                    Target Budget: {formatBDT(quoteTarget.budget)} &bull; {quoteTarget.guestCount} Guests
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setQuoteTarget(null)}
                  className="btn btn-ghost btn-circle btn-xs"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmitQuote} className="space-y-4">
                <div>
                  <label className="label py-1">
                    <span className="label-text font-semibold text-xs">Your Quoted Price (BDT ৳)</span>
                  </label>
                  <input
                    type="number"
                    min="1000"
                    required
                    value={quotePrice}
                    onChange={(e) => setQuotePrice(e.target.value)}
                    className="input input-bordered w-full rounded-xl"
                  />
                </div>

                <div>
                  <label className="label py-1">
                    <span className="label-text font-semibold text-xs">Included Services</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {COMMON_SERVICES.map((srv) => {
                      const active = selectedServices.includes(srv);
                      return (
                        <button
                          key={srv}
                          type="button"
                          onClick={() => toggleService(srv)}
                          className={`badge badge-sm cursor-pointer py-3 px-3 ${
                            active
                              ? 'badge-primary text-white'
                              : 'badge-outline text-base-content/70'
                          }`}
                        >
                          {active ? `✓ ${srv}` : `+ ${srv}`}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customService}
                      onChange={(e) => setCustomService(e.target.value)}
                      placeholder="Add custom service..."
                      className="input input-bordered input-xs flex-1 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomService}
                      className="btn btn-xs btn-outline rounded-lg"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div>
                  <label className="label py-1">
                    <span className="label-text font-semibold text-xs">Proposal Message</span>
                  </label>
                  <textarea
                    rows="3"
                    value={quoteMessage}
                    onChange={(e) => setQuoteMessage(e.target.value)}
                    placeholder="Tell the client why your team is the best fit for this event..."
                    className="textarea textarea-bordered w-full rounded-xl text-sm"
                  ></textarea>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-base-200">
                  <button
                    type="button"
                    onClick={() => setQuoteTarget(null)}
                    className="btn btn-sm btn-ghost rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingQuote}
                    className="btn btn-sm btn-primary bg-indigo-600 border-0 text-white rounded-xl px-5"
                  >
                    {submittingQuote ? 'Submitting...' : 'Send Quote'}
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
