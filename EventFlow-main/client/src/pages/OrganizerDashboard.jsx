import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export default function OrganizerDashboard() {
  const { user } = useAuth();
  const [organizerProfile, setOrganizerProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showApplicationModal, setShowApplicationModal] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true);
        const res = await api.get('/organizers/me');
        if (res.data.organizer) {
          setOrganizerProfile(res.data.organizer);
        }
      } catch (err) {
        console.error('Error fetching organizer profile:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const isPending = organizerProfile?.verificationStatus === 'pending';
  const isRejected = organizerProfile?.verificationStatus === 'rejected';

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="card bg-base-200 border border-base-300 shadow-sm p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="badge badge-secondary font-semibold">Organizer Portal</span>
              {organizerProfile && (
                <span
                  className={`badge font-bold uppercase text-[10px] ${
                    organizerProfile.verificationStatus === 'approved'
                      ? 'badge-success text-white'
                      : organizerProfile.verificationStatus === 'rejected'
                      ? 'badge-error text-white'
                      : 'badge-warning text-white'
                  }`}
                >
                  Status: {organizerProfile.verificationStatus}
                </span>
              )}
              <span className="badge badge-outline">{user?.email}</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight">
              {organizerProfile?.businessName || 'Organizer Studio'}
            </h1>
            <p className="text-base-content/70 mt-1">
              Welcome back! Manage your service packages, availability, and bookings.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 self-start sm:self-center">
            <Link to="/organizer/bookings" className="btn btn-secondary btn-sm text-white">
              Client Requests &amp; Bookings
            </Link>
            <Link to="/organizer/packages" className="btn btn-primary btn-sm">
              My Service Packages
            </Link>
          </div>
        </div>

        {/* Verification Status Banner if Pending or Rejected */}
        {isPending && (
          <div className="alert alert-warning bg-warning/15 border-warning/40 text-warning-content mt-4 p-3.5 rounded-xl text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0 text-warning" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>
                <strong>Application Pending Review:</strong> Your organizer profile is currently waiting for administrator approval.
              </span>
            </div>
            <Link to="/organizer/status" className="btn btn-warning btn-xs text-white">
              View Status
            </Link>
          </div>
        )}

        {isRejected && (
          <div className="alert alert-error bg-error/15 border-error/40 text-error-content mt-4 p-3.5 rounded-xl text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0 text-error" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>
                <strong>Application Needs Revision:</strong> {organizerProfile.rejectionReason || 'Please review your application credentials.'}
              </span>
            </div>
            <Link to="/organizer/status" className="btn btn-error btn-xs text-white">
              View Status
            </Link>
          </div>
        )}
      </div>

      {/* Business Details, Location, Categories & View Application */}
      {organizerProfile && (
        <div className="card bg-base-100 border border-base-300 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-base-300 pb-3">
            <h2 className="font-bold text-base text-base-content flex items-center gap-2">
              <span>Organization Details</span>
              <span
                className={`badge badge-xs font-semibold ${
                  organizerProfile.verificationStatus === 'approved'
                    ? 'badge-success text-white'
                    : 'badge-outline'
                }`}
              >
                {organizerProfile.verificationStatus}
              </span>
            </h2>
            <button
              type="button"
              onClick={() => setShowApplicationModal(true)}
              className="btn btn-ghost btn-xs border border-base-300 font-medium hover:border-primary"
            >
              View Application
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {/* Business Info */}
            <div className="space-y-1">
              <span className="text-base-content/60 font-semibold uppercase tracking-wider block text-[10px]">
                Business Name
              </span>
              <p className="font-bold text-sm text-base-content">
                {organizerProfile.businessName || 'Unnamed Business'}
              </p>
              {organizerProfile.description && (
                <p className="text-base-content/70 text-[11px] mt-1 line-clamp-2 leading-relaxed">
                  {organizerProfile.description}
                </p>
              )}
            </div>

            {/* Location */}
            <div className="space-y-1">
              <span className="text-base-content/60 font-semibold uppercase tracking-wider block text-[10px]">
                Operating Location
              </span>
              <p className="font-bold text-sm text-base-content">
                {organizerProfile.city || 'City not specified'}
              </p>
              {organizerProfile.address && (
                <p className="text-base-content/70 text-[11px] mt-0.5">
                  {organizerProfile.address}
                </p>
              )}
              {organizerProfile.location?.lat !== undefined && organizerProfile.location?.lng !== undefined && (
                <p className="font-mono text-base-content/50 text-[10px] mt-0.5">
                  GPS: {organizerProfile.location.lat}, {organizerProfile.location.lng}
                </p>
              )}
            </div>

            {/* Categories */}
            <div className="space-y-1">
              <span className="text-base-content/60 font-semibold uppercase tracking-wider block text-[10px] mb-1">
                Offered Categories
              </span>
              <div className="flex flex-wrap gap-1">
                {organizerProfile.categories && organizerProfile.categories.length > 0 ? (
                  organizerProfile.categories.map((c) => (
                    <span key={c._id || c} className="badge badge-primary badge-xs font-medium">
                      {c.name || 'Category'}
                    </span>
                  ))
                ) : (
                  <span className="text-base-content/50 italic">None assigned</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Application Details Modal */}
      {showApplicationModal && organizerProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="card bg-base-100 border border-base-300 shadow-2xl max-w-lg w-full animate-in zoom-in-95 duration-150">
            <div className="card-body p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-base-300 pb-3">
                <div>
                  <h3 className="font-bold text-lg">Organizer Application Details</h3>
                  <span className="badge badge-sm font-semibold uppercase text-[10px] mt-1">
                    Status: {organizerProfile.verificationStatus}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowApplicationModal(false)}
                  className="btn btn-ghost btn-circle btn-xs"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-base-content/60 block text-[11px] font-semibold uppercase">Business Name</span>
                  <p className="font-bold text-sm text-base-content">{organizerProfile.businessName}</p>
                </div>

                {organizerProfile.description && (
                  <div>
                    <span className="text-base-content/60 block text-[11px] font-semibold uppercase">Bio / Description</span>
                    <p className="text-base-content/80 mt-0.5 leading-relaxed bg-base-200/50 p-3 rounded-lg">
                      {organizerProfile.description}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-base-content/60 block text-[11px] font-semibold uppercase">City</span>
                    <p className="font-semibold">{organizerProfile.city}</p>
                  </div>
                  <div>
                    <span className="text-base-content/60 block text-[11px] font-semibold uppercase">Address</span>
                    <p className="font-semibold">{organizerProfile.address || '—'}</p>
                  </div>
                </div>

                <div>
                  <span className="text-base-content/60 block text-[11px] font-semibold uppercase mb-1">
                    Event Categories
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {organizerProfile.categories && organizerProfile.categories.length > 0 ? (
                      organizerProfile.categories.map((c) => (
                        <span key={c._id || c} className="badge badge-primary badge-sm font-medium">
                          {c.name || 'Category'}
                        </span>
                      ))
                    ) : (
                      <span className="text-base-content/50 italic">None</span>
                    )}
                  </div>
                </div>

                {organizerProfile.location?.lat !== undefined && organizerProfile.location?.lng !== undefined && (
                  <div>
                    <span className="text-base-content/60 block text-[11px] font-semibold uppercase">Coordinates</span>
                    <p className="font-mono text-base-content/70">
                      Latitude: {organizerProfile.location.lat}, Longitude: {organizerProfile.location.lng}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-3 border-t border-base-300">
                <button
                  type="button"
                  onClick={() => setShowApplicationModal(false)}
                  className="btn btn-primary btn-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
