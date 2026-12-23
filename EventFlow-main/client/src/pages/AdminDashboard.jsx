import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import AdminCategories from '../components/admin/AdminCategories';
import AdminUsers from '../components/admin/AdminUsers';
import AdminOrganizers from '../components/admin/AdminOrganizers';

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Tab state synced with URL search params: 'organizers' | 'categories' | 'users'
  const initialTab = searchParams.get('tab') || 'categories';
  const [activeTab, setActiveTab] = useState(
    ['organizers', 'categories', 'users'].includes(initialTab) ? initialTab : 'categories'
  );

  // Platform overview stats
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalOrganizers: 0,
    pendingOrganizers: 0,
    totalCategories: 0,
    activeCategories: 0,
  });
  const [statsLoading, setStatsLoading] = useState(true);

  // Venue directory scrape state
  const [scrapingVenues, setScrapingVenues] = useState(false);
  const [scrapeResult, setScrapeResult] = useState(null);
  const [scrapeError, setScrapeError] = useState('');

  const handleRefreshVenues = async () => {
    setScrapingVenues(true);
    setScrapeError('');
    setScrapeResult(null);

    try {
      const res = await api.post('/venues/scrape');
      if (res.data?.success) {
        setScrapeResult({
          found: res.data.found ?? 0,
          added: res.data.added ?? 0,
          updated: res.data.updated ?? 0,
        });
      } else {
        setScrapeError(res.data?.message || 'Failed to refresh venues.');
      }
    } catch (err) {
      setScrapeError(
        err.response?.data?.message ||
          err.message ||
          'Failed to refresh venues.'
      );
    } finally {
      setScrapingVenues(false);
    }
  };

  const fetchStats = async () => {
    try {
      setStatsLoading(true);
      const res = await api.get('/admin/stats');
      if (res.data.stats) {
        setStats(res.data.stats);
      }
    } catch (err) {
      console.error('Fetch admin stats error:', err);
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  // Update tab in URL when changed
  const handleSelectTab = (tabKey) => {
    setActiveTab(tabKey);
    setSearchParams({ tab: tabKey });
  };

  // Keep state synced if URL parameter changes (e.g. back/forward navigation)
  useEffect(() => {
    const currentTab = searchParams.get('tab');
    if (currentTab && ['organizers', 'categories', 'users'].includes(currentTab)) {
      setActiveTab(currentTab);
    }
  }, [searchParams]);

  // Sidebar navigation items
  const navItems = [
    {
      key: 'categories',
      label: 'Categories',
      badge: stats.totalCategories,
      badgeColor: 'badge-primary',
      description: 'Add, rename, deactivate',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
        </svg>
      ),
    },
    {
      key: 'users',
      label: 'Users',
      badge: stats.totalUsers,
      badgeColor: 'badge-neutral',
      description: 'List & suspend accounts',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ),
    },
    {
      key: 'organizers',
      label: 'Organizers',
      badge: stats.pendingOrganizers > 0 ? `${stats.pendingOrganizers} Pending` : stats.totalOrganizers,
      badgeColor: stats.pendingOrganizers > 0 ? 'badge-warning text-white' : 'badge-secondary',
      description: 'Review & verification',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Admin Header Banner */}
      <div className="card bg-base-200 border border-base-300 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="badge badge-error text-white font-bold text-xs uppercase tracking-wider">
                Admin Console
              </span>
              <span className="badge badge-outline text-xs">Superuser Governance</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              EventFlow Administration
            </h1>
            <p className="text-xs sm:text-sm text-base-content/70 mt-1">
              Logged in as <strong className="text-base-content">{user?.name}</strong> ({user?.email}). Manage categories, govern users, and approve organizer verification.
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-center">
            <button onClick={fetchStats} className="btn btn-outline btn-xs sm:btn-sm gap-1">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Refresh Stats</span>
            </button>
            <button onClick={logout} className="btn btn-outline btn-error btn-xs sm:btn-sm">
              Sign Out
            </button>
          </div>
        </div>

        {/* Quick Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-base-300/70">
          <div className="bg-base-100/80 p-3 rounded-xl border border-base-300/60">
            <span className="text-[10px] uppercase font-bold text-base-content/60 tracking-wider">
              Total Categories
            </span>
            <div className="text-xl font-extrabold text-primary mt-0.5">
              {statsLoading ? '...' : stats.totalCategories}
              <span className="text-xs font-normal text-base-content/60 ml-1.5">
                ({stats.activeCategories} active)
              </span>
            </div>
          </div>

          <div className="bg-base-100/80 p-3 rounded-xl border border-base-300/60">
            <span className="text-[10px] uppercase font-bold text-base-content/60 tracking-wider">
              Total Users
            </span>
            <div className="text-xl font-extrabold text-secondary mt-0.5">
              {statsLoading ? '...' : stats.totalUsers}
            </div>
          </div>

          <div className="bg-base-100/80 p-3 rounded-xl border border-base-300/60">
            <span className="text-[10px] uppercase font-bold text-base-content/60 tracking-wider">
              Total Organizers
            </span>
            <div className="text-xl font-extrabold text-accent mt-0.5">
              {statsLoading ? '...' : stats.totalOrganizers}
            </div>
          </div>

          <Link
            to="/admin/applications"
            className="bg-base-100/80 p-3 rounded-xl border border-base-300/60 hover:border-warning/60 hover:bg-warning/5 transition cursor-pointer block"
            title="Click to review pending organizer applications"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-base-content/60 tracking-wider">
                Pending Approvals
              </span>
              <span className="text-[10px] text-warning font-bold">Review &rarr;</span>
            </div>
            <div className="text-xl font-extrabold text-warning mt-0.5">
              {statsLoading ? '...' : stats.pendingOrganizers}
            </div>
          </Link>
        </div>
      </div>

      {/* Venue Directory Management Card (Admin Only) */}
      {user?.role === 'admin' && (
        <div className="card bg-base-100 border border-base-300 shadow-sm p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold tracking-tight">Venue Directory</h2>
              <p className="text-xs sm:text-sm text-base-content/70 mt-0.5">
                Refresh wedding and event venues from Dialdao and view the public directory.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRefreshVenues}
                disabled={scrapingVenues}
                className="btn btn-primary btn-sm gap-2"
              >
                {scrapingVenues && (
                  <span className="loading loading-spinner loading-xs"></span>
                )}
                <span>{scrapingVenues ? 'Refreshing...' : 'Refresh Venues'}</span>
              </button>
              <Link to="/venues" className="btn btn-outline btn-sm">
                View Venue Directory
              </Link>
            </div>
          </div>

          {scrapeResult && (
            <div
              role="status"
              className="alert alert-success mt-4 text-sm py-2.5 px-4 rounded-xl"
            >
              <span>
                Venue refresh complete — Found: <strong>{scrapeResult.found}</strong>, Added:{' '}
                <strong>{scrapeResult.added}</strong>, Updated:{' '}
                <strong>{scrapeResult.updated}</strong>
              </span>
            </div>
          )}

          {scrapeError && (
            <div
              role="alert"
              className="alert alert-error mt-4 text-sm py-2.5 px-4 rounded-xl"
            >
              <span>{scrapeError}</span>
            </div>
          )}
        </div>
      )}

      {/* Mobile / Tablet Horizontal Navigation Tabs */}
      <div className="md:hidden flex overflow-x-auto gap-2 bg-base-100 p-2 rounded-xl border border-base-300 shadow-xs">
        {navItems.map((item) => {
          const isActive = activeTab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => handleSelectTab(item.key)}
              className={`btn btn-sm flex-1 whitespace-nowrap gap-2 ${
                isActive ? 'btn-primary' : 'btn-ghost'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span className={`badge badge-xs ${item.badgeColor}`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Responsive Grid Layout: Sidebar (Desktop) + Content */}
      <div className="flex flex-col md:flex-row gap-6 items-start">
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden md:block w-64 shrink-0 bg-base-100 rounded-2xl border border-base-300 p-4 shadow-sm space-y-4 sticky top-20">
          <div>
            <span className="text-[11px] font-bold text-base-content/50 uppercase tracking-wider px-3">
              Admin Navigation
            </span>
            <ul className="menu menu-vertical p-0 gap-1.5 mt-2">
              {navItems.map((item) => {
                const isActive = activeTab === item.key;
                return (
                  <li key={item.key}>
                    <button
                      onClick={() => handleSelectTab(item.key)}
                      className={`flex items-center justify-between p-3 rounded-xl transition ${
                        isActive
                          ? 'active bg-primary text-primary-content font-bold shadow-xs'
                          : 'hover:bg-base-200'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={isActive ? 'text-primary-content' : 'text-primary'}>
                          {item.icon}
                        </span>
                        <div className="text-left">
                          <p className="text-sm leading-tight">{item.label}</p>
                          <p className={`text-[10px] leading-tight ${isActive ? 'text-primary-content/80' : 'text-base-content/60'}`}>
                            {item.description}
                          </p>
                        </div>
                      </div>
                      {item.badge !== undefined && (
                        <span
                          className={`badge badge-xs font-semibold ${
                            isActive ? 'badge-neutral text-neutral-content' : item.badgeColor
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="divider my-2"></div>

          {/* Quick Shortcuts */}
          <div className="space-y-2 px-1">
            <span className="text-[11px] font-bold text-base-content/50 uppercase tracking-wider">
              Quick Portals
            </span>
            <div className="flex flex-col gap-1 text-xs">
              <Link
                to="/admin/applications"
                className="btn btn-ghost btn-xs justify-start font-semibold text-warning hover:bg-base-200"
              >
                &rarr; Review Applications ({stats.pendingOrganizers})
              </Link>
              <Link
                to="/profile"
                className="btn btn-ghost btn-xs justify-start font-normal hover:bg-base-200"
              >
                &rarr; Edit Profile
              </Link>
              <Link
                to="/"
                className="btn btn-ghost btn-xs justify-start font-normal hover:bg-base-200"
              >
                &rarr; Public Home
              </Link>
            </div>
          </div>

          {/* Admin Identity Footer */}
          <div className="bg-base-200/60 p-3 rounded-xl border border-base-300/50 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-error/20 text-error flex items-center justify-center font-bold text-xs uppercase shrink-0">
              {user?.name?.charAt(0) || 'A'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold truncate">{user?.name}</p>
              <p className="text-[10px] text-base-content/60 truncate">{user?.email}</p>
            </div>
          </div>
        </aside>

        {/* Content Area */}
        <main className="flex-1 min-w-0 w-full">
          {activeTab === 'categories' && (
            <AdminCategories onStatsChange={fetchStats} />
          )}

          {activeTab === 'users' && (
            <AdminUsers onStatsChange={fetchStats} />
          )}

          {activeTab === 'organizers' && (
            <AdminOrganizers onStatsChange={fetchStats} />
          )}
        </main>
      </div>
    </div>
  );
}
