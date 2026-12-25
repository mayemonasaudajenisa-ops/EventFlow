import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import api from './services/api';
import { useAuth } from './context/AuthContext';
import { ChatProvider } from './context/ChatContext';
import { getRoleRedirectPath } from './utils/auth';

import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import OrganizerDashboard from './pages/OrganizerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import Profile from './pages/Profile';
import OAuthCallback from './pages/OAuthCallback';
import OrganizerApply from './pages/OrganizerApply';
import OrganizerPackages from './pages/OrganizerPackages';
import OrganizerPackageForm from './pages/OrganizerPackageForm';
import OrganizerCalendar from './pages/OrganizerCalendar';
import OrganizerAnalytics from './pages/OrganizerAnalytics';
import PackageDetails from './pages/PackageDetails';
import AdminApplications from './pages/AdminApplications';
import EventPlanner from './pages/EventPlanner';
import Chat from './pages/Chat';
import AIBudgetPlanner from './pages/AIBudgetPlanner';
import GuestList from './pages/GuestList';
import RsvpResponse from './pages/RsvpResponse';
import EventRequest from './pages/EventRequest';
import BookingQuotes from './pages/BookingQuotes';
import OrganizerBookings from './pages/OrganizerBookings';
import Discover from './pages/Discover';
import NearbyOrganizers from './pages/NearbyOrganizers';
import PackageCompare from './pages/PackageCompare';
import Venues from './pages/Venues';

function Home() {
  const [serverStatus, setServerStatus] = useState({ loading: true, data: null, error: null });
  const { user, token, isAuthenticated, loading: authLoading, logout } = useAuth();

  useEffect(() => {
    // Test backend connectivity via Axios
    api.get('/health')
      .then((res) => {
        setServerStatus({ loading: false, data: res.data, error: null });
      })
      .catch((err) => {
        setServerStatus({
          loading: false,
          data: null,
          error: err.response?.data?.message || err.message || 'Server unreachable (ensure backend is running)',
        });
      });
  }, []);

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="hero bg-base-200 rounded-2xl p-8 shadow-sm">
        <div className="hero-content text-center">
          <div className="max-w-xl">
            <div className="inline-block badge badge-primary badge-outline font-semibold mb-4">
              MERN Stack Architecture
            </div>
            <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight">
              EventFlow Workspace
            </h1>
            <p className="py-4 text-base-content/80 text-lg">
              Full-stack event discovery &amp; management platform with role-based routing (User, Organizer, Admin).
            </p>
            <div className="flex flex-wrap justify-center gap-3 mt-2">
              <Link to="/discover" className="btn btn-secondary font-bold shadow-sm">
                🔍 Explore Packages &amp; Services
              </Link>
              {isAuthenticated ? (
                <Link to={getRoleRedirectPath(user?.role)} className="btn btn-primary">
                  Go to {user?.role === 'admin' ? 'Admin Console' : user?.role === 'organizer' ? 'Organizer Studio' : 'Dashboard'}
                </Link>
              ) : (
                <>
                  <Link to="/signup" className="btn btn-primary">
                    Create Free Account
                  </Link>
                  <Link to="/login" className="btn btn-outline">
                    Sign In
                  </Link>
                </>
              )}
              <Link to="/about" className="btn btn-ghost">
                Architecture Spec
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Backend Health Check & Auth Status Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Backend Status */}
        <div className="card bg-base-100 border border-base-300 shadow-sm">
          <div className="card-body">
            <div className="flex items-center justify-between">
              <h2 className="card-title text-lg font-bold flex items-center gap-2">
                <span>Backend Status</span>
              </h2>
              {serverStatus.loading ? (
                <span className="badge badge-warning gap-1">Checking...</span>
              ) : serverStatus.data ? (
                <span className="badge badge-success text-white gap-1">Online</span>
              ) : (
                <span className="badge badge-error text-white gap-1">Offline</span>
              )}
            </div>

            <p className="text-xs text-base-content/70">
              Pinging <code className="font-mono bg-base-200 px-1 py-0.5 rounded">/api/health</code> via Axios:
            </p>

            <div className="mockup-code text-xs mt-2">
              {serverStatus.loading && <pre data-prefix=">"><code>Checking server response...</code></pre>}
              {serverStatus.data && (
                <pre data-prefix=">"><code>{JSON.stringify(serverStatus.data, null, 2)}</code></pre>
              )}
              {serverStatus.error && (
                <pre data-prefix="!" className="text-warning"><code>{serverStatus.error}</code></pre>
              )}
            </div>
          </div>
        </div>

        {/* Auth Context Status */}
        <div className="card bg-base-100 border border-base-300 shadow-sm">
          <div className="card-body">
            <div className="flex items-center justify-between">
              <h2 className="card-title text-lg font-bold flex items-center gap-2">
                <span>AuthContext Status</span>
              </h2>
              {authLoading ? (
                <span className="badge badge-warning gap-1">Initializing...</span>
              ) : isAuthenticated ? (
                <span className="badge badge-success text-white gap-1">Authenticated</span>
              ) : (
                <span className="badge badge-ghost gap-1">Logged Out</span>
              )}
            </div>

            <p className="text-xs text-base-content/70">
              Synced with <code className="font-mono bg-base-200 px-1 py-0.5 rounded">localStorage</code> &amp; Axios header:
            </p>

            <div className="mockup-code text-xs mt-2">
              <pre data-prefix=">"><code>User: {user ? `${user.name} (${user.role})` : 'null'}</code></pre>
              <pre data-prefix=">"><code>JWT: {token ? `${token.substring(0, 16)}...` : 'null'}</code></pre>
              <pre data-prefix=">"><code>Route: {isAuthenticated ? getRoleRedirectPath(user?.role) : '/login'}</code></pre>
            </div>

            {isAuthenticated ? (
              <div className="mt-2 flex justify-between items-center">
                <Link to={getRoleRedirectPath(user?.role)} className="btn btn-xs btn-primary">
                  Open Portal &rarr;
                </Link>
                <button onClick={logout} className="btn btn-xs btn-outline btn-error">
                  Logout
                </button>
              </div>
            ) : (
              <div className="mt-2 flex gap-2 justify-end">
                <Link to="/login" className="btn btn-xs btn-outline">
                  Log In
                </Link>
                <Link to="/signup" className="btn btn-xs btn-primary">
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Role Redirection Map */}
      <section className="card bg-base-100 border border-base-300 p-6 shadow-sm">
        <h3 className="text-lg font-bold mb-3">Role-Based Dashboard Routing</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl border border-base-200 bg-base-200/30">
            <span className="badge badge-primary text-xs mb-2">Role: user</span>
            <h4 className="font-semibold text-sm">Attendee Portal</h4>
            <p className="text-xs text-base-content/70 mt-1">
              Redirects to <code className="font-mono bg-base-200 px-1 py-0.5 rounded text-primary">/dashboard</code>.
            </p>
          </div>
          <div className="p-4 rounded-xl border border-base-200 bg-base-200/30">
            <span className="badge badge-secondary text-xs mb-2">Role: organizer</span>
            <h4 className="font-semibold text-sm">Organizer Studio</h4>
            <p className="text-xs text-base-content/70 mt-1">
              Redirects to <code className="font-mono bg-base-200 px-1 py-0.5 rounded text-secondary">/organizer</code>.
            </p>
          </div>
          <div className="p-4 rounded-xl border border-base-200 bg-base-200/30">
            <span className="badge badge-error text-white text-xs mb-2">Role: admin</span>
            <h4 className="font-semibold text-sm">Admin Console</h4>
            <p className="text-xs text-base-content/70 mt-1">
              Redirects to <code className="font-mono bg-base-200 px-1 py-0.5 rounded text-error">/admin</code>.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function About() {
  return (
    <div className="card bg-base-100 border border-base-300 shadow-sm p-6 space-y-4">
      <h2 className="text-2xl font-bold">Project Architecture</h2>
      <p className="text-base-content/80">
        This workspace is organized into a clean decoupled MERN structure:
      </p>
      <div className="mockup-code text-xs">
        <pre><code>{`EventFlow/
â”œâ”€â”€ client/              # Vite + React Frontend
â”‚   â”œâ”€â”€ src/
â”‚   â”‚   â”œâ”€â”€ components/  # Navbar, ProtectedRoute guards
â”‚   â”‚   â”œâ”€â”€ context/     # AuthContext (user, token, login, logout, register)
â”‚   â”‚   â”œâ”€â”€ pages/       # Login, Signup, Dashboard, Organizer, Admin
â”‚   â”‚   â”œâ”€â”€ services/    # Axios API client with automatic JWT interceptor
â”‚   â”‚   â”œâ”€â”€ utils/       # Role-based route helper (getRoleRedirectPath)
â”‚   â”‚   â”œâ”€â”€ App.jsx      # Router configuration & responsive layout
â”‚   â”‚   â””â”€â”€ index.css    # Tailwind CSS + DaisyUI
â”‚   â””â”€â”€ package.json
â””â”€â”€ server/              # Express + Node Backend
    â”œâ”€â”€ controllers/     # authController (register, login, getMe)
    â”œâ”€â”€ middleware/      # auth (protect, authorize)
    â”œâ”€â”€ models/          # User mongoose model (user, organizer, admin roles)
    â”œâ”€â”€ routes/          # Express route endpoints (/api/auth)
    â”œâ”€â”€ index.js         # Server entry point
    â””â”€â”€ package.json`}</code></pre>
      </div>
      <div>
        <Link to="/" className="btn btn-outline btn-sm">
          &larr; Back to Home
        </Link>
      </div>
    </div>
  );
}

function AppLayout() {
  const location = useLocation();
  const isFullBleedLightGrayPage =
    location.pathname.startsWith('/organizer/packages') ||
    location.pathname.startsWith('/organizer/calendar') ||
    location.pathname.startsWith('/packages/');

  return (
    <div className="min-h-screen bg-base-100 text-base-content flex flex-col">
      {/* Responsive Navbar */}
      <Navbar />

      {/* Main Content Area */}
      <main
        className={
          isFullBleedLightGrayPage
            ? 'flex-1 bg-[#F3F4F6] flex flex-col'
            : 'flex-1 container mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-8'
        }
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/discover" element={<Discover />} />
          <Route path="/search" element={<Discover />} />
          <Route path="/venues" element={<Venues />} />
          <Route path="/map" element={<NearbyOrganizers />} />
          <Route path="/nearby-organizers" element={<NearbyOrganizers />} />
          <Route path="/nearby" element={<NearbyOrganizers />} />
          <Route path="/compare" element={<PackageCompare />} />
        
          <Route path="/packages/:id" element={<PackageDetails />} />
          <Route path="/rsvp/:token" element={<RsvpResponse />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/register" element={<Signup />} />
          <Route path="/oauth/callback" element={<OAuthCallback />} />
          <Route path="/auth/callback" element={<OAuthCallback />} />

          {/* Member 3: Booking & Payment — Mantaka */}
          <Route
            path="/event-request"
            element={
              <ProtectedRoute allowedRoles={['user', 'admin']}>
                <EventRequest />
              </ProtectedRoute>
            }
          />
          <Route
            path="/booking-quotes"
            element={
              <ProtectedRoute allowedRoles={['user', 'admin']}>
                <BookingQuotes />
              </ProtectedRoute>
            }
          />
          <Route
            path="/booking-quotes/:requestId"
            element={
              <ProtectedRoute allowedRoles={['user', 'admin']}>
                <BookingQuotes />
              </ProtectedRoute>
            }
          />
          <Route
            path="/organizer/bookings"
            element={
              <ProtectedRoute allowedRoles={['organizer', 'admin']}>
                <OrganizerBookings />
              </ProtectedRoute>
            }
          />

          {/* Profile Route */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />

          {/* Organizer Application & Verification Status: only normal users can see this */}
          <Route
            path="/organizer/apply"
            element={
              <ProtectedRoute allowedRoles={['user']} redirectToRoleHome>
                <OrganizerApply />
              </ProtectedRoute>
            }
          />
          <Route
            path="/organizers/apply"
            element={
              <ProtectedRoute allowedRoles={['user']} redirectToRoleHome>
                <OrganizerApply />
              </ProtectedRoute>
            }
          />
          <Route
            path="/organizer/status"
            element={
              <ProtectedRoute allowedRoles={['user']} redirectToRoleHome>
                <OrganizerApply />
              </ProtectedRoute>
            }
          />

          {/* Role-specific protected dashboards */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['user', 'organizer', 'admin']}>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/organizer"
            element={
              <ProtectedRoute allowedRoles={['organizer', 'admin']}>
                <OrganizerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/organizer/packages"
            element={
              <ProtectedRoute allowedRoles={['organizer']}>
                <OrganizerPackages />
              </ProtectedRoute>
            }
          />
          <Route
            path="/organizer/packages/new"
            element={
              <ProtectedRoute allowedRoles={['organizer']}>
                <OrganizerPackageForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/organizer/packages/:id/edit"
            element={
              <ProtectedRoute allowedRoles={['organizer']}>
                <OrganizerPackageForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/organizer/calendar"
            element={
              <ProtectedRoute allowedRoles={['organizer']}>
                <OrganizerCalendar />
              </ProtectedRoute>
            }
          />
          <Route
            path="/organizer/analytics"
            element={
              <ProtectedRoute allowedRoles={['organizer']}>
                <OrganizerAnalytics />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/applications"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminApplications />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/organizers"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminApplications />
              </ProtectedRoute>
            }
          />
          {/* Jenisa's Planning & Communication Modules */}
          <Route
            path="/planner"
            element={
              <ProtectedRoute allowedRoles={['user', 'organizer', 'admin']}>
                <EventPlanner />
              </ProtectedRoute>
            }
          />
          <Route
            path="/chat"
            element={
              <ProtectedRoute allowedRoles={['user', 'organizer', 'admin']}>
                <Chat />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ai-planner"
            element={
              <ProtectedRoute allowedRoles={['user', 'organizer', 'admin']}>
                <AIBudgetPlanner />
              </ProtectedRoute>
            }
          />
          <Route
            path="/guests"
            element={
              <ProtectedRoute allowedRoles={['user', 'organizer', 'admin']}>
                <GuestList />
              </ProtectedRoute>
            }
          />
        </Routes>
      </main>

      {/* Footer */}
      <footer className="footer footer-center p-4 bg-base-200 border-t border-base-300 text-base-content/60 text-xs">
        <div>
          <p>EventFlow MERN Project &bull; Created with Vite, React, Express &amp; MongoDB</p>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ChatProvider>
        <AppLayout />
      </ChatProvider>
    </BrowserRouter>
  );
}
