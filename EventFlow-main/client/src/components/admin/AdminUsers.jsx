import { useState, useEffect } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function AdminUsers({ onStatsChange }) {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Action loading state
  const [togglingUserId, setTogglingUserId] = useState(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get('/admin/users');
      setUsers(res.data.users || []);
      if (onStatsChange) {
        onStatsChange();
      }
    } catch (err) {
      console.error('Fetch users error:', err);
      setError(err.response?.data?.message || 'Failed to retrieve users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleToggleUserStatus = async (targetUser) => {
    // Safety check on client side
    if (currentUser && currentUser._id === targetUser._id) {
      setError('You cannot suspend your own active administrator account.');
      return;
    }

    try {
      setTogglingUserId(targetUser._id);
      setError(null);
      const nextStatus = !targetUser.isActive;

      // PATCH /api/admin/users/:id/status as explicitly requested!
      const res = await api.patch(`/admin/users/${targetUser._id}/status`, {
        isActive: nextStatus,
      });

      setSuccessMsg(
        `User ${targetUser.name} (${targetUser.email}) has been ${
          nextStatus ? 'reactivated' : 'suspended'
        } successfully!`
      );

      // Optimistically or by refetch update local state
      setUsers((prev) =>
        prev.map((u) => (u._id === targetUser._id ? { ...u, isActive: nextStatus } : u))
      );

      if (onStatsChange) {
        onStatsChange();
      }

      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      console.error('Update user status error:', err);
      setError(err.response?.data?.message || 'Failed to update user account status');
    } finally {
      setTogglingUserId(null);
    }
  };

  // Filter users based on search, role, and status
  const filteredUsers = users.filter((u) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.city?.toLowerCase().includes(q) ||
      u.phone?.toLowerCase().includes(q);

    const matchesRole = roleFilter === 'all' || u.role === roleFilter;

    const matchesStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'active'
        ? u.isActive !== false
        : u.isActive === false;

    return matchesSearch && matchesRole && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-base-100 p-5 rounded-2xl border border-base-300 shadow-sm">
        <div>
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <span>User Management</span>
            <span className="badge badge-primary badge-sm font-semibold">
              {users.length} Users
            </span>
          </h2>
          <p className="text-xs text-base-content/70 mt-1">
            Monitor registered platform members, inspect permission roles, and suspend or reactivate access.
          </p>
        </div>
        <button
          onClick={fetchUsers}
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
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <input
            type="text"
            placeholder="Search by name, email, phone, city..."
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

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Role Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-base-content/70">Role:</span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="select select-sm select-bordered text-xs"
            >
              <option value="all">All Roles</option>
              <option value="user">User</option>
              <option value="organizer">Organizer</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-base-content/70">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="select select-sm select-bordered text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="suspended">Suspended Only</option>
            </select>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="card bg-base-100 border border-base-300 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <span className="loading loading-spinner loading-md text-primary"></span>
            <p className="text-xs text-base-content/60 mt-2">Loading users...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-base-200 flex items-center justify-center mx-auto text-base-content/40">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            </div>
            <h3 className="font-semibold text-sm">No users matched</h3>
            <p className="text-xs text-base-content/60 max-w-sm mx-auto">
              No user accounts found matching your selected filters or search parameters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-zebra table-sm w-full">
              <thead>
                <tr className="bg-base-200/60 text-xs">
                  <th>User Details</th>
                  <th>Role</th>
                  <th>City / Region</th>
                  <th>Account Status</th>
                  <th>Joined Date</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const isCurrentAdmin = currentUser && currentUser._id === u._id;
                  const isActive = u.isActive !== false;

                  return (
                    <tr key={u._id} className="hover">
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden border border-base-300">
                            {u.avatar ? (
                              <img src={u.avatar} alt={u.name} className="w-full h-full object-cover" />
                            ) : (
                              u.name?.charAt(0).toUpperCase() || 'U'
                            )}
                          </div>
                          <div>
                            <div className="font-bold text-sm flex items-center gap-1.5">
                              <span>{u.name}</span>
                              {isCurrentAdmin && (
                                <span className="badge badge-xs badge-neutral font-normal text-[10px]">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-base-content/60">{u.email}</div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span
                          className={`badge badge-xs font-semibold uppercase text-[10px] ${
                            u.role === 'admin'
                              ? 'badge-error text-white'
                              : u.role === 'organizer'
                              ? 'badge-secondary'
                              : 'badge-outline'
                          }`}
                        >
                          {u.role || 'user'}
                        </span>
                      </td>

                      <td className="text-xs text-base-content/70">
                        {u.city || '—'}
                      </td>

                      <td>
                        {isActive ? (
                          <span className="badge badge-success text-white badge-xs gap-1 font-medium">
                            Active
                          </span>
                        ) : (
                          <span className="badge badge-error text-white badge-xs gap-1 font-medium">
                            Suspended
                          </span>
                        )}
                      </td>

                      <td className="text-xs text-base-content/70">
                        {u.createdAt
                          ? new Date(u.createdAt).toLocaleDateString(undefined, {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })
                          : '—'}
                      </td>

                      <td className="text-right">
                        {isCurrentAdmin ? (
                          <span className="text-[11px] text-base-content/50 italic px-2">
                            Self (Protected)
                          </span>
                        ) : (
                          <button
                            onClick={() => handleToggleUserStatus(u)}
                            disabled={togglingUserId === u._id}
                            className={`btn btn-xs font-medium ${
                              isActive
                                ? 'btn-outline btn-error hover:btn-error'
                                : 'btn-outline btn-success hover:btn-success'
                            }`}
                            title={
                              isActive
                                ? 'Suspend user access (sets isActive: false via PATCH /api/admin/users/:id/status)'
                                : 'Reactivate user access (sets isActive: true via PATCH /api/admin/users/:id/status)'
                            }
                          >
                            {togglingUserId === u._id ? (
                              <span className="loading loading-spinner loading-xs"></span>
                            ) : isActive ? (
                              'Suspend'
                            ) : (
                              'Reactivate'
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

