import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';

const STATUS_OPTIONS = [
  { value: 'attending', label: 'Attending', style: 'btn-success' },
  { value: 'maybe', label: 'Maybe', style: 'btn-info' },
  { value: 'declined', label: 'Decline', style: 'btn-error' },
];

const STATUS_BADGE = {
  pending: 'badge-warning',
  attending: 'badge-success',
  maybe: 'badge-info',
  declined: 'badge-error',
};

export default function RsvpResponse() {
  const { token } = useParams();
  const [guest, setGuest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadInvite = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.get(`/guests/rsvp/${token}`);
        if (active) setGuest(res.data?.data || null);
      } catch (err) {
        if (active) setError(err.response?.data?.message || 'Invalid or expired RSVP link.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadInvite();
    return () => {
      active = false;
    };
  }, [token]);

  const handleRespond = async (status) => {
    setSubmitting(status);
    setError('');
    setMessage('');
    try {
      const res = await api.get(`/guests/rsvp/${token}`, { params: { status } });
      setGuest(res.data?.data || null);
      setMessage(`Your RSVP has been recorded as "${status}".`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not record your RSVP. Please try again.');
    } finally {
      setSubmitting('');
    }
  };

  return (
    <div className="max-w-lg mx-auto py-10">
      <div className="card bg-base-100 border border-base-300 shadow-sm">
        <div className="card-body items-center text-center space-y-4">
          <div className="badge badge-primary badge-outline px-4 py-3">EventFlow Invitation</div>

          {loading ? (
            <div className="py-10">
              <span className="loading loading-spinner loading-lg text-primary" />
              <p className="text-sm text-base-content/60 mt-3">Loading your invitation...</p>
            </div>
          ) : error && !guest ? (
            <div className="space-y-4 py-6">
              <h1 className="text-2xl font-bold">Invitation Unavailable</h1>
              <div className="alert alert-error text-sm"><span>{error}</span></div>
              <Link to="/" className="btn btn-primary btn-sm">Go to EventFlow</Link>
            </div>
          ) : (
            <>
              <h1 className="text-3xl font-extrabold">
                {guest?.event?.title || "You're Invited!"}
              </h1>
              <p className="text-base-content/70">
                Hello <strong>{guest?.name}</strong>, please confirm whether you can attend.
              </p>

              {guest?.event && (
                <div className="w-full rounded-lg bg-base-200 border border-base-300 p-4 text-sm space-y-1">
                  {guest.event.eventType && (
                    <p><span className="font-semibold">Type:</span> {guest.event.eventType}</p>
                  )}
                  <p>
                    <span className="font-semibold">Date:</span>{' '}
                    {guest.event.eventDate ? new Date(guest.event.eventDate).toDateString() : 'TBD'}
                  </p>
                  {guest.event.venue && (
                    <p><span className="font-semibold">Venue:</span> {guest.event.venue}</p>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2 text-sm">
                <span>Current status:</span>
                <span className={`badge capitalize ${STATUS_BADGE[guest?.rsvpStatus] || 'badge-ghost'}`}>
                  {guest?.rsvpStatus || 'pending'}
                </span>
              </div>

              {message && <div className="alert alert-success text-sm w-full"><span>{message}</span></div>}
              {error && <div className="alert alert-error text-sm w-full"><span>{error}</span></div>}

              <div className="flex flex-wrap justify-center gap-3 pt-2 w-full">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={Boolean(submitting)}
                    onClick={() => handleRespond(opt.value)}
                    className={`btn ${opt.style} ${guest?.rsvpStatus === opt.value ? 'btn-active' : 'btn-outline'}`}
                  >
                    {submitting === opt.value ? (
                      <span className="loading loading-spinner loading-xs" />
                    ) : null}
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
