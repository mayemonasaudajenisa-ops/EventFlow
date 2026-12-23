import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

export default function AdminApplications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Status filter: defaults to 'pending' as requested!
  const [statusFilter, setStatusFilter] = useState('pending');
  const [searchQuery, setSearchQuery] = useState('');

  // Rejection modal & loading states
  const [rejectingApp, setRejectingApp] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      setError(null);
      // Query applications by status using GET /api/admin/organizers?status=...
      const endpoint =
        statusFilter === 'all'
          ? '/admin/organizers'
          : `/admin/organizers?status=${statusFilter}`;
      const res = await api.get(endpoint);
      setApplications(res.data.organizers || []);
    } catch (err) {
      console.error('Fetch organizer applications error:', err);
      setError(err.response?.data?.message || 'Failed to load organizer applications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, [statusFilter]);

  // Handle Approve: PATCH /api/admin/organizers/:id with { status: 'approved' }
  const handleApprove = async (id, applicantName) => {
    try {
      setActionLoadingId(id);
      setError(null);

      // PATCH /api/admin/organizers/:id (approving also sets user's role to organizer)
      const res = await api.patch(`/admin/organizers/${id}`, {
        status: 'approved',
      });

      setSuccessMsg(
        `Application approved! ${applicantName || 'Applicant'} has been upgraded to organizer role.`
      );

      // Remove from pending list or refresh
      fetchApplications();
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err) {
      console.error('Approve application error:', err);
      setError(err.response?.data?.message || 'Failed to approve application');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handle Reject: PATCH /api/admin/organizers/:id with { status: 'rejected', reason: rejectionReason }
  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectingApp) return;

    if (!rejectionReason.trim()) {
      setError('Please provide a reason for rejecting this application.');
      return;
    }

    try {
      setActionLoadingId(rejectingApp._id);
      setError(null);

      // PATCH /api/admin/organizers/:id to reject with a reason
      await api.patch(`/admin/organizers/${rejectingApp._id}`, {
        status: 'rejected',
        reason: rejectionReason.trim(),
      });

      setSuccessMsg(
        `Application for "${rejectingApp.businessName}" has been rejected.`
      );
      setRejectingApp(null);
      setRejectionReason('');
      fetchApplications();
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err) {
      console.error('Reject application error:', err);
      setError(err.response?.data?.message || 'Failed to reject application');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Filter applications by search query
  const filteredApps = applications.filter((app) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      app.businessName?.toLowerCase().includes(q) ||
      app.city?.toLowerCase().includes(q) ||
      app.address?.toLowerCase().includes(q) ||
      app.user?.name?.toLowerCase().includes(q) ||
      app.user?.email?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-in fade-in duration-150">
      {/* Top Breadcrumb & Navigation Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-base-100 p-6 rounded-2xl border border-base-300 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link to="/admin" className="text-xs text-primary font-semibold hover:underline flex items-center gap-1">
              &larr; Admin Console
            </Link>
            <span className="text-base-content/40">•</span>
            <span className="badge badge-error text-white font-bold text-[10px] uppercase">
              Admin Protected
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Organizer Applications Review
          </h1>
          <p className="text-xs sm:text-sm text-base-content/70 mt-1">
            Review incoming verification applications. Approving an application will automatically set that user's role to <strong>organizer</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            onClick={fetchApplications}
            className="btn btn-ghost btn-sm border border-base-300 flex items-center gap-1.5"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="alert alert-success shadow-sm py-2.5 px-4 text-xs font-semibold text-white flex items-center justify-between animate-in fade-in">
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg(null)} className="btn btn-ghost btn-xs text-white">✕</button>
        </div>
      )}

      {error && (
        <div className="alert alert-error shadow-sm py-2.5 px-4 text-xs font-semibold text-white flex items-center justify-between animate-in fade-in">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="btn btn-ghost btn-xs text-white">✕</button>
        </div>
      )}

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-base-100 p-4 rounded-xl border border-base-300 shadow-xs">
        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setStatusFilter('pending')}
            className={`btn btn-sm ${
              statusFilter === 'pending'
                ? 'btn-warning text-white font-bold shadow-xs'
                : 'btn-ghost'
            }`}
          >
            <span>Pending Applications</span>
            {statusFilter === 'pending' && (
              <span className="badge badge-xs bg-black/20 text-white border-none ml-1">
                {filteredApps.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setStatusFilter('approved')}
            className={`btn btn-sm ${
              statusFilter === 'approved'
                ? 'btn-success text-white font-bold shadow-xs'
                : 'btn-ghost'
            }`}
          >
            Approved
          </button>

          <button
            onClick={() => setStatusFilter('rejected')}
            className={`btn btn-sm ${
              statusFilter === 'rejected'
                ? 'btn-error text-white font-bold shadow-xs'
                : 'btn-ghost'
            }`}
          >
            Rejected
          </button>

          <button
            onClick={() => setStatusFilter('all')}
            className={`btn btn-sm ${
              statusFilter === 'all'
                ? 'btn-neutral font-bold'
                : 'btn-ghost'
            }`}
          >
            All
          </button>
        </div>

        {/* Search Input */}
        <div className="relative flex-1 max-w-sm">
          <input
            type="text"
            placeholder="Search by business, applicant, city..."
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
      </div>

      {/* Main Applications List */}
      {loading ? (
        <div className="card bg-base-100 border border-base-300 p-12 text-center">
          <span className="loading loading-spinner loading-md text-primary"></span>
          <p className="text-xs text-base-content/60 mt-2">Loading applications...</p>
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="card bg-base-100 border border-base-300 p-12 text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-base-200 flex items-center justify-center mx-auto text-base-content/40">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="font-bold text-sm">
            {statusFilter === 'pending'
              ? 'No pending applications'
              : `No ${statusFilter} applications found`}
          </h3>
          <p className="text-xs text-base-content/60 max-w-sm mx-auto">
            {statusFilter === 'pending'
              ? 'All organizer verification applications have been reviewed.'
              : 'Try selecting a different status filter or clearing your search query.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredApps.map((app) => {
            const isLoading = actionLoadingId === app._id;
            const isPending = app.verificationStatus === 'pending';

            return (
              <div
                key={app._id}
                className="card bg-base-100 border border-base-300 shadow-sm hover:shadow-md transition p-5 sm:p-6 space-y-4"
              >
                {/* Header row: Business Name & Status */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-base-300/70 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-bold text-base-content">
                        {app.businessName || 'Unnamed Organization'}
                      </h3>
                      <span
                        className={`badge badge-sm font-bold uppercase text-[10px] ${
                          app.verificationStatus === 'approved'
                            ? 'badge-success text-white'
                            : app.verificationStatus === 'rejected'
                            ? 'badge-error text-white'
                            : 'badge-warning text-white'
                        }`}
                      >
                        {app.verificationStatus}
                      </span>
                    </div>

                    <p className="text-xs text-base-content/60 mt-0.5">
                      Submitted on{' '}
                      {app.createdAt
                        ? new Date(app.createdAt).toLocaleString(undefined, {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })
                        : 'Unknown Date'}
                    </p>
                  </div>

                  {/* Actions for this card */}
                  <div className="flex items-center gap-2 self-start sm:self-center">
                    {/* Approve Button */}
                    <button
                      onClick={() => handleApprove(app._id, app.user?.name || app.businessName)}
                      disabled={isLoading || app.verificationStatus === 'approved'}
                      className="btn btn-success btn-sm text-white font-bold flex items-center gap-1.5 shadow-xs"
                      title="Approve application and promote user to organizer"
                    >
                      {isLoading ? (
                        <span className="loading loading-spinner loading-xs"></span>
                      ) : (
                        <>
                          <span>✓</span>
                          <span>Approve</span>
                        </>
                      )}
                    </button>

                    {/* Reject Button */}
                    <button
                      onClick={() => {
                        setRejectingApp(app);
                        setRejectionReason(app.rejectionReason || '');
                      }}
                      disabled={isLoading}
                      className="btn btn-outline btn-error btn-sm font-semibold flex items-center gap-1.5"
                      title="Reject application with a reason"
                    >
                      <span>✕</span>
                      <span>Reject</span>
                    </button>
                  </div>
                </div>

                {/* Description / Bio */}
                {app.description && (
                  <div className="bg-base-200/40 p-3 rounded-xl border border-base-300/60 text-xs">
                    <span className="font-semibold text-base-content/60 block text-[10px] uppercase tracking-wider mb-1">
                      Organization Mission / Bio
                    </span>
                    <p className="text-base-content/80 leading-relaxed">
                      {app.description}
                    </p>
                  </div>
                )}

                {/* Rejection note if previously rejected */}
                {app.verificationStatus === 'rejected' && app.rejectionReason && (
                  <div className="alert alert-error bg-error/10 border-error/30 text-error p-3 rounded-xl text-xs">
                    <span className="font-bold">Rejection Reason:</span> {app.rejectionReason}
                  </div>
                )}

                {/* Applicant, Categories & Location Info Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-1">
                  {/* Applicant User Contact */}
                  <div className="space-y-1">
                    <span className="font-bold text-[10px] uppercase tracking-wider text-base-content/60 block">
                      Applicant User
                    </span>
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs uppercase shrink-0">
                        {app.user?.name?.charAt(0) || 'U'}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-base-content truncate">
                          {app.user?.name || 'Unknown User'}
                        </p>
                        <p className="text-base-content/60 text-[11px] truncate">
                          {app.user?.email}
                        </p>
                        {app.user?.phone && (
                          <p className="text-base-content/60 text-[11px]">
                            {app.user?.phone}
                          </p>
                        )}
                        <p className="text-[10px] text-base-content/50">
                          Current Role: <span className="badge badge-outline badge-xs">{app.user?.role || 'user'}</span>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Location & Headquarters */}
                  <div className="space-y-1">
                    <span className="font-bold text-[10px] uppercase tracking-wider text-base-content/60 block">
                      Headquarters
                    </span>
                    <p className="font-semibold text-base-content">
                      {app.city || 'No city specified'}
                    </p>
                    {app.address && (
                      <p className="text-base-content/70 text-[11px]">
                        {app.address}
                      </p>
                    )}
                    {app.location?.lat !== undefined && app.location?.lng !== undefined && (
                      <p className="text-base-content/50 font-mono text-[10px]">
                        GPS: {app.location.lat}, {app.location.lng}
                      </p>
                    )}
                  </div>

                  {/* Categories */}
                  <div className="space-y-1">
                    <span className="font-bold text-[10px] uppercase tracking-wider text-base-content/60 block">
                      Selected Categories
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {app.categories && app.categories.length > 0 ? (
                        app.categories.map((cat) => (
                          <span
                            key={cat._id || cat}
                            className="badge badge-primary badge-xs font-medium"
                          >
                            {cat.name || 'Category'}
                          </span>
                        ))
                      ) : (
                        <span className="text-base-content/50 italic text-[11px]">
                          No categories specified
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reject Application Modal */}
      {rejectingApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="card bg-base-100 border border-base-300 shadow-2xl max-w-md w-full animate-in zoom-in-95 duration-150">
            <div className="card-body p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-base-300 pb-3">
                <h3 className="font-bold text-lg text-error">Reject Organizer Application</h3>
                <button
                  type="button"
                  onClick={() => setRejectingApp(null)}
                  className="btn btn-ghost btn-circle btn-xs"
                >
                  ✕
                </button>
              </div>

              <p className="text-xs text-base-content/70">
                Please provide a clear reason for rejecting the application for{' '}
                <strong className="text-base-content">{rejectingApp.businessName || 'this organizer'}</strong>.
                This feedback will be displayed to the applicant so they can revise their submission.
              </p>

              <form onSubmit={handleConfirmReject} className="space-y-4">
                <div className="form-control">
                  <label className="label py-1">
                    <span className="label-text font-bold text-xs">Rejection Reason <span className="text-error">*</span></span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="e.g. Incomplete business address or unverified credentials..."
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    className="textarea textarea-bordered textarea-sm w-full"
                    autoFocus
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-base-300">
                  <button
                    type="button"
                    onClick={() => setRejectingApp(null)}
                    className="btn btn-ghost btn-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoadingId === rejectingApp._id || !rejectionReason.trim()}
                    className="btn btn-error btn-sm text-white font-bold"
                  >
                    {actionLoadingId === rejectingApp._id ? (
                      <span className="loading loading-spinner loading-xs"></span>
                    ) : (
                      'Confirm Rejection'
                    )}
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

