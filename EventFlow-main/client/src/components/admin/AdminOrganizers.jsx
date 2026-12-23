import { useState, useEffect } from 'react';
import api from '../../services/api';

export default function AdminOrganizers({ onStatsChange }) {
  const [organizers, setOrganizers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Filters & Search
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Action states
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [rejectingOrg, setRejectingOrg] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const fetchOrganizers = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get('/admin/organizers');
      setOrganizers(res.data.organizers || []);
      if (onStatsChange) {
        onStatsChange();
      }
    } catch (err) {
      console.error('Fetch organizers error:', err);
      setError(err.response?.data?.message || 'Failed to load organizers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrganizers();
  }, []);

  const handleUpdateStatus = async (id, newStatus, reason = '') => {
    try {
      setActionLoadingId(id);
      setError(null);
      const res = await api.patch(`/admin/organizers/${id}`, {
        status: newStatus,
        reason: reason,
      });

      setSuccessMsg(
        `Organizer verification updated to "${newStatus.toUpperCase()}" successfully!`
      );
      setRejectingOrg(null);
      setRejectionReason('');
      fetchOrganizers();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      console.error('Update organizer status error:', err);
      setError(err.response?.data?.message || 'Failed to update organizer verification status');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Filter organizers
  const filteredOrganizers = organizers.filter((org) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      org.businessName?.toLowerCase().includes(q) ||
      org.city?.toLowerCase().includes(q) ||
      org.user?.name?.toLowerCase().includes(q) ||
      org.user?.email?.toLowerCase().includes(q);

    const matchesStatus =
      statusFilter === 'all' || org.verificationStatus === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-base-100 p-5 rounded-2xl border border-base-300 shadow-sm">
        <div>
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <span>Organizer Verification &amp; Management</span>
            <span className="badge badge-secondary badge-sm font-semibold">
              {organizers.length} Profiles
            </span>
          </h2>
          <p className="text-xs text-base-content/70 mt-1">
            Review host business credentials, approve or reject event organizer applications, and manage venue categories.
          </p>
        </div>
        <button
          onClick={fetchOrganizers}
          className="btn btn-ghost btn-sm border border-base-300 flex items-center gap-1.5 self-start sm:self-center"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>Refresh</span>
        </button>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="alert alert-success shadow-sm py-2 px-4 text-xs font-medium text-white flex items-center justify-between animate-in fade-in">
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg(null)} className="btn btn-ghost btn-xs text-white">✕</button>
        </div>
      )}

      {error && (
        <div className="alert alert-error shadow-sm py-2 px-4 text-xs font-medium text-white flex items-center justify-between animate-in fade-in">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="btn btn-ghost btn-xs text-white">✕</button>
        </div>
      )}

      {/* Filters & Search Row */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <input
            type="text"
            placeholder="Search by business name, city, owner..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input input-sm input-bordered w-full pl-9"
          />
          <svg
            className="w-4 h-4 absolute left-3 top-2.5 text-base-content/50"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>

        <div className="flex items-center gap-2">
          <div className="join">
            <button
              onClick={() => setStatusFilter('all')}
              className={`join-item btn btn-xs ${statusFilter === 'all' ? 'btn-active btn-neutral' : 'btn-ghost'}`}
            >
              All ({organizers.length})
            </button>
            <button
              onClick={() => setStatusFilter('pending')}
              className={`join-item btn btn-xs ${statusFilter === 'pending' ? 'btn-active btn-warning text-white' : 'btn-ghost'}`}
            >
              Pending ({organizers.filter((o) => o.verificationStatus === 'pending').length})
            </button>
            <button
              onClick={() => setStatusFilter('approved')}
              className={`join-item btn btn-xs ${statusFilter === 'approved' ? 'btn-active btn-success text-white' : 'btn-ghost'}`}
            >
              Approved ({organizers.filter((o) => o.verificationStatus === 'approved').length})
            </button>
            <button
              onClick={() => setStatusFilter('rejected')}
              className={`join-item btn btn-xs ${statusFilter === 'rejected' ? 'btn-active btn-error text-white' : 'btn-ghost'}`}
            >
              Rejected ({organizers.filter((o) => o.verificationStatus === 'rejected').length})
            </button>
          </div>
        </div>
      </div>

      {/* Organizers Cards Grid */}
      {loading ? (
        <div className="card bg-base-100 border border-base-300 p-12 text-center">
          <span className="loading loading-spinner loading-md text-primary"></span>
          <p className="text-xs text-base-content/60 mt-2">Loading organizers...</p>
        </div>
      ) : filteredOrganizers.length === 0 ? (
        <div className="card bg-base-100 border border-base-300 p-12 text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-base-200 flex items-center justify-center mx-auto text-base-content/40">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <h3 className="font-semibold text-sm">No organizer profiles found</h3>
          <p className="text-xs text-base-content/60 max-w-sm mx-auto">
            {searchQuery || statusFilter !== 'all'
              ? 'Try modifying your search query or status filter.'
              : 'No users have registered or completed an organizer profile yet.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredOrganizers.map((org) => {
            const isLoading = actionLoadingId === org._id;

            return (
              <div
                key={org._id}
                className="card bg-base-100 border border-base-300 shadow-sm hover:shadow-md transition p-5 space-y-4"
              >
                {/* Header row: Business Name & Status */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-base-300/60 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold">
                        {org.businessName || 'Unnamed Business'}
                      </h3>
                      <span
                        className={`badge badge-sm font-semibold uppercase text-[10px] ${
                          org.verificationStatus === 'approved'
                            ? 'badge-success text-white'
                            : org.verificationStatus === 'rejected'
                            ? 'badge-error text-white'
                            : 'badge-warning text-white'
                        }`}
                      >
                        {org.verificationStatus || 'pending'}
                      </span>
                    </div>
                    {org.city && (
                      <p className="text-xs text-base-content/60 mt-0.5">
                        Location: {org.city} {org.address ? `• ${org.address}` : ''}
                      </p>
                    )}
                  </div>

                  {/* Rating & Reviews */}
                  <div className="flex items-center gap-3 text-xs text-base-content/70">
                    <span className="flex items-center gap-1 font-medium">
                      ★ {org.averageRating || 0}
                    </span>
                    <span>•</span>
                    <span>{org.reviewCount || 0} reviews</span>
                  </div>
                </div>

                {/* Description */}
                {org.description && (
                  <p className="text-xs text-base-content/80 leading-relaxed bg-base-200/40 p-3 rounded-lg border border-base-300/40">
                    {org.description}
                  </p>
                )}

                {/* Rejection Reason notice if rejected */}
                {org.verificationStatus === 'rejected' && org.rejectionReason && (
                  <div className="alert alert-error bg-error/10 border-error/30 text-error p-3 text-xs rounded-lg">
                    <span className="font-semibold">Rejection Note:</span> {org.rejectionReason}
                  </div>
                )}

                {/* Categories & Owner info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* Assigned Categories */}
                  <div>
                    <span className="font-semibold text-base-content/60 text-[11px] uppercase tracking-wider block mb-1.5">
                      Assigned Categories
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {org.categories && org.categories.length > 0 ? (
                        org.categories.map((cat) => (
                          <span
                            key={cat._id || cat}
                            className="badge badge-outline badge-xs font-medium"
                          >
                            {cat.name || 'Category'}
                          </span>
                        ))
                      ) : (
                        <span className="text-base-content/50 italic">None assigned</span>
                      )}
                    </div>
                  </div>

                  {/* Owner Contact */}
                  <div>
                    <span className="font-semibold text-base-content/60 text-[11px] uppercase tracking-wider block mb-1.5">
                      Organizer Account
                    </span>
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-secondary/20 text-secondary flex items-center justify-center font-bold text-[10px]">
                        {org.user?.name?.charAt(0) || 'O'}
                      </div>
                      <div>
                        <p className="font-medium">{org.user?.name || 'Unknown User'}</p>
                        <p className="text-base-content/60 text-[11px]">
                          {org.user?.email} {org.user?.phone ? `• ${org.user.phone}` : ''}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-base-300/60">
                  <span className="text-[11px] text-base-content/50">
                    Profile created:{' '}
                    {org.createdAt ? new Date(org.createdAt).toLocaleDateString() : '—'}
                  </span>

                  <div className="flex items-center gap-2">
                    {org.verificationStatus !== 'approved' && (
                      <button
                        onClick={() => handleUpdateStatus(org._id, 'approved')}
                        disabled={isLoading}
                        className="btn btn-success btn-xs text-white"
                      >
                        {isLoading ? <span className="loading loading-spinner loading-xs"></span> : '✓ Approve'}
                      </button>
                    )}

                    {org.verificationStatus !== 'rejected' && (
                      <button
                        onClick={() => {
                          setRejectingOrg(org);
                          setRejectionReason(org.rejectionReason || '');
                        }}
                        disabled={isLoading}
                        className="btn btn-error btn-xs text-white"
                      >
                        ✕ Reject
                      </button>
                    )}

                    {org.verificationStatus !== 'pending' && (
                      <button
                        onClick={() => handleUpdateStatus(org._id, 'pending')}
                        disabled={isLoading}
                        className="btn btn-ghost btn-xs border border-base-300"
                      >
                        Reset to Pending
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reject Modal */}
      {rejectingOrg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="card bg-base-100 border border-base-300 shadow-2xl max-w-md w-full animate-in zoom-in-95 duration-150">
            <div className="card-body p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-base-300 pb-3">
                <h3 className="font-bold text-lg text-error">Reject Organizer Application</h3>
                <button
                  type="button"
                  onClick={() => setRejectingOrg(null)}
                  className="btn btn-ghost btn-circle btn-xs"
                >
                  ✕
                </button>
              </div>

              <p className="text-xs text-base-content/70">
                Provide a reason for rejecting{' '}
                <strong className="text-base-content">{rejectingOrg.businessName || 'this organizer'}</strong>.
                This feedback will help the applicant understand what is missing or required.
              </p>

              <div className="form-control">
                <label className="label">
                  <span className="label-text font-medium text-xs">Rejection Reason</span>
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Incomplete business address or unverifiable company registration..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="textarea textarea-bordered textarea-sm w-full"
                  autoFocus
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-base-300">
                <button
                  type="button"
                  onClick={() => setRejectingOrg(null)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateStatus(rejectingOrg._id, 'rejected', rejectionReason)}
                  disabled={actionLoadingId === rejectingOrg._id || !rejectionReason.trim()}
                  className="btn btn-error btn-sm text-white"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

