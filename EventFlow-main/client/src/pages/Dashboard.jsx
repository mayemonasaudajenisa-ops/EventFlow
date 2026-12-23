import { useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRoleRedirectPath } from '../utils/auth';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // If an admin or organizer opens /dashboard, redirect to their role-specific dashboard
  useEffect(() => {
    if (user && user.role !== 'user') {
      navigate(getRoleRedirectPath(user.role), { replace: true });
    }
  }, [user, navigate]);

  return (
    <div className="space-y-6">
      {/* Welcome Hero Banner */}
      <div className="card bg-base-200 border border-base-300 shadow-sm p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="badge badge-primary">Attendee Dashboard</span>
              <span className="badge badge-outline">{user?.role}</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight">
              Welcome back, {user?.name || 'Friend'}!
            </h1>
            <p className="text-base-content/70 mt-1">
              Explore upcoming events, manage your ticket reservations, and customize your profile.
            </p>
          </div>
          <button onClick={logout} className="btn btn-outline btn-error btn-sm self-start sm:self-center">
            Sign Out
          </button>
        </div>
      </div>

      {/* Account Info & Fast Links */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Profile Summary Card */}
        <div className="card bg-base-100 border border-base-300 shadow-sm md:col-span-1">
          <div className="card-body">
            <h2 className="card-title text-lg font-bold border-b border-base-300 pb-2">
              Profile Details
            </h2>
            <div className="space-y-3 text-sm mt-2">
              <div>
                <span className="text-base-content/60 block text-xs">Full Name</span>
                <span className="font-semibold">{user?.name}</span>
              </div>
              <div>
                <span className="text-base-content/60 block text-xs">Email Address</span>
                <span className="font-semibold">{user?.email}</span>
              </div>
              <div>
                <span className="text-base-content/60 block text-xs">Role</span>
                <span className="badge badge-sm badge-secondary capitalize">{user?.role}</span>
              </div>
              {user?.city && (
                <div>
                  <span className="text-base-content/60 block text-xs">Location</span>
                  <span>{user.city}</span>
                </div>
              )}
              {user?.phone && (
                <div>
                  <span className="text-base-content/60 block text-xs">Phone</span>
                  <span>{user.phone}</span>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-base-200 mt-2">
              <Link to="/profile" className="btn btn-outline btn-primary btn-xs w-full">
                Edit Profile &amp; Password &rarr;
              </Link>
            </div>
          </div>
        </div>

        {/* Quick Action Tiles */}
        <div className="card bg-base-100 border border-base-300 shadow-sm md:col-span-2">
          <div className="card-body">
            <h2 className="card-title text-lg font-bold border-b border-base-300 pb-2">
              Attendee Activities
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div className="p-4 rounded-xl border border-base-200 bg-base-200/40 hover:bg-base-200 transition">
                <h3 className="font-bold text-base text-primary">Discover Event Packages</h3>
                <p className="text-xs text-base-content/70 mt-1">
                  Find weddings, conferences, birthdays, and verified organizers matching your budget.
                </p>
                <Link to="/discover" className="btn btn-sm btn-primary mt-3">
                  Explore Catalog
                </Link>
              </div>

              <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 transition">
                <h3 className="font-bold text-base text-indigo-700">Post Event Request</h3>
                <p className="text-xs text-base-content/70 mt-1">
                  Share your event type, date, venue, guests, and budget to receive organizer quotes.
                </p>
                <Link to="/event-request" className="btn btn-sm btn-primary bg-indigo-600 border-0 text-white mt-3">
                  Create Request &rarr;
                </Link>
              </div>

              <div className="p-4 rounded-xl border border-base-200 bg-base-200/40 hover:bg-base-200 transition">
                <h3 className="font-bold text-base text-primary">Quotes &amp; Bookings</h3>
                <p className="text-xs text-base-content/70 mt-1">
                  Compare organizer quotes, accept offers, pay 30% advance, and track your bookings.
                </p>
                <Link to="/booking-quotes" className="btn btn-sm btn-primary mt-3">
                  Manage Bookings &rarr;
                </Link>
              </div>

              {user?.role === 'user' && (
                <div className="p-4 rounded-xl border border-secondary/30 bg-secondary/5 hover:bg-secondary/10 transition">
                  <h3 className="font-bold text-base text-secondary">Host on EventFlow</h3>
                  <p className="text-xs text-base-content/70 mt-1">
                    Become an approved event organizer to publish events, manage venues, and submit quotes.
                  </p>
                  <Link to="/organizer/apply" className="btn btn-sm btn-secondary mt-3">
                    Apply as Organizer &rarr;
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

