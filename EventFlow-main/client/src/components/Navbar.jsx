import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import { getRoleRedirectPath } from '../utils/auth';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { totalUnread } = useChat();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setIsMobileMenuOpen(false);
    navigate('/login');
  };

  const dashboardPath = user ? getRoleRedirectPath(user.role) : '/dashboard';

  const getDashboardLabel = (role) => {
    switch (role) {
      case 'admin':
        return 'Admin Console';
      case 'organizer':
        return 'Organizer Studio';
      case 'user':
      default:
        return 'My Dashboard';
    }
  };

  const isActive = (path) => location.pathname === path;

  return (
    <header className="navbar bg-base-200 border-b border-base-300 px-4 sm:px-8 sticky top-0 z-50 shadow-xs">
      {/* Navbar Start: Brand Logo & Mobile Toggle */}
      <div className="navbar-start flex items-center gap-2">
        {/* Mobile Hamburger Button */}
        <button
          type="button"
          onClick={() => setIsMobileMenuOpen((prev) => !prev)}
          className="btn btn-ghost btn-circle btn-sm md:hidden"
          aria-label="Toggle mobile menu"
          aria-expanded={isMobileMenuOpen}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            {isMobileMenuOpen ? (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M6 18L18 6M6 6l12 12"
              />
            ) : (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M4 6h16M4 12h16M4 18h16"
              />
            )}
          </svg>
        </button>

        {/* Brand Logo */}
        <Link
          to="/"
          className="btn btn-ghost text-xl font-extrabold tracking-tight flex items-center gap-2 px-1"
          onClick={() => setIsMobileMenuOpen(false)}
        >
          <span className="w-8 h-8 rounded-lg bg-primary text-primary-content flex items-center justify-center font-black text-lg shadow-sm">
            E
          </span>
          <span>EventFlow</span>
        </Link>
      </div>

      {/* Navbar Center: Desktop Navigation Links */}
      <div className="navbar-center hidden md:flex">
        <ul className="menu menu-horizontal px-1 gap-1 font-medium text-sm">
          <li>
            <Link
              to="/"
              className={isActive('/') ? 'active font-semibold' : ''}
            >
              Home
            </Link>
          </li>
          <li>
            <Link
              to="/discover"
              className={isActive('/discover') || isActive('/search') ? 'active font-semibold text-primary' : 'font-semibold'}
            >
              Explore Packages
            </Link>
          </li>
          <li>
            <Link
              to="/map"
              className={isActive('/map') || isActive('/nearby-organizers') ? 'active font-semibold text-primary' : 'font-semibold'}
            >
              🗺️ Nearby Organizers
            </Link>
          </li>
          <li>
            <Link
              to="/venues"
              className={isActive('/venues') ? 'active font-semibold text-primary' : 'font-semibold'}
            >
              Venues
            </Link>
          </li>
          <li>
            <Link
              to="/about"
              className={isActive('/about') ? 'active font-semibold' : ''}
            >
              About
            </Link>
          </li>
          {isAuthenticated && (
            <li>
              <Link
                to={dashboardPath}
                className={isActive(dashboardPath) ? 'active font-semibold text-primary' : 'text-primary'}
              >
                {getDashboardLabel(user?.role)}
              </Link>
            </li>
          )}
          {isAuthenticated && user?.role === 'user' && (
            <>
              <li>
                <Link
                  to="/event-request"
                  className={isActive('/event-request') ? 'active font-semibold' : ''}
                >
                  Post Event Request
                </Link>
              </li>
              <li>
                <Link
                  to="/booking-quotes"
                  className={location.pathname.startsWith('/booking-quotes') ? 'active font-semibold' : ''}
                >
                  Quotes &amp; Bookings
                </Link>
              </li>
              <li>
                <Link
                  to="/organizer/apply"
                  className={isActive('/organizer/apply') ? 'active font-semibold text-secondary' : 'text-secondary font-medium'}
                >
                  Become an Organizer
                </Link>
              </li>
            </>
          )}
          {isAuthenticated && user?.role === 'organizer' && (
            <li>
              <Link
                to="/organizer/bookings"
                className={isActive('/organizer/bookings') ? 'active font-semibold text-secondary' : 'text-secondary font-medium'}
              >
                Requests &amp; Bookings
              </Link>
            </li>
          )}
          {isAuthenticated && (
            <li>
              <details>
                <summary className="font-medium">
                  Planning
                  {totalUnread > 0 && (
                    <span className="badge badge-error badge-xs text-white ml-1">{totalUnread}</span>
                  )}
                </summary>
                <ul className="p-2 bg-base-100 rounded-box z-50 shadow-lg w-48">
                  <li><Link to="/planner" className={isActive('/planner') ? 'active font-semibold' : ''}>📋 Event Planner</Link></li>
                  <li>
                    <Link to="/chat" className={`flex items-center justify-between ${isActive('/chat') ? 'active font-semibold' : ''}`}>
                      <span>💬 Chat</span>
                      {totalUnread > 0 && (
                        <span className="badge badge-error badge-xs text-white">{totalUnread}</span>
                      )}
                    </Link>
                  </li>
                  <li><Link to="/ai-planner" className={isActive('/ai-planner') ? 'active font-semibold' : ''}>🤖 AI Budget Planner</Link></li>
                  <li><Link to="/guests" className={isActive('/guests') ? 'active font-semibold' : ''}>📧 Guest List</Link></li>
                </ul>
              </details>
            </li>
          )}
        </ul>
      </div>

      {/* Navbar End: Desktop Authentication Controls */}
      <div className="navbar-end hidden md:flex items-center gap-3">
        {isAuthenticated && user ? (
          <div className="flex items-center gap-3">
            {/* User Info Pill */}
            <Link
              to="/profile"
              className="flex items-center gap-2 bg-base-100 hover:bg-base-300/60 border border-base-300 py-1 px-3 rounded-full shadow-xs transition"
              title="Edit Profile"
            >
              <div className="w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs uppercase overflow-hidden">
                {user.avatar ? (
                  <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  user.name ? user.name.charAt(0) : 'U'
                )}
              </div>
              <span className="text-sm font-medium text-base-content max-w-[140px] truncate">
                {user.name || user.email}
              </span>
              <span className="badge badge-sm badge-outline capitalize text-[10px]">
                {user.role}
              </span>
            </Link>

            {/* Profile Link */}
            <Link
              to="/profile"
              className={`btn btn-sm btn-ghost font-medium ${isActive('/profile') ? 'btn-active' : ''}`}
            >
              Profile
            </Link>

            {/* Dashboard Link */}
            <Link
              to={dashboardPath}
              className={`btn btn-sm btn-ghost font-medium ${isActive(dashboardPath) ? 'btn-active' : ''}`}
            >
              Dashboard
            </Link>

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="btn btn-sm btn-outline btn-error font-medium"
            >
              Logout
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link to="/login" className="btn btn-sm btn-ghost font-medium">
              Log In
            </Link>
            <Link to="/signup" className="btn btn-sm btn-primary font-medium shadow-sm">
              Sign Up
            </Link>
          </div>
        )}
      </div>

      {/* Mobile Drawer / Dropdown Menu (Full Width on Mobile) */}
      {isMobileMenuOpen && (
        <div className="md:hidden absolute top-full left-0 w-full bg-base-200/95 backdrop-blur-md border-b border-base-300 shadow-xl py-4 px-6 flex flex-col gap-3 animate-in fade-in duration-200">
          <ul className="menu menu-vertical p-0 gap-1 text-base font-medium">
            <li>
              <Link
                to="/"
                onClick={() => setIsMobileMenuOpen(false)}
                className={isActive('/') ? 'active' : ''}
              >
                Home
              </Link>
            </li>
            <li>
              <Link
                to="/discover"
                onClick={() => setIsMobileMenuOpen(false)}
                className={isActive('/discover') || isActive('/search') ? 'active font-bold text-primary' : 'font-semibold'}
              >
                Explore Packages
              </Link>
            </li>
            <li>
              <Link
                to="/map"
                onClick={() => setIsMobileMenuOpen(false)}
                className={isActive('/map') || isActive('/nearby-organizers') ? 'active font-bold text-primary' : 'font-semibold'}
              >
                🗺️ Nearby Organizers
              </Link>
            </li>
            <li>
              <Link
                to="/venues"
                onClick={() => setIsMobileMenuOpen(false)}
                className={isActive('/venues') ? 'active font-bold text-primary' : 'font-semibold'}
              >
                Venues
              </Link>
            </li>
            <li>
              <Link
                to="/about"
                onClick={() => setIsMobileMenuOpen(false)}
                className={isActive('/about') ? 'active' : ''}
              >
                About
              </Link>
            </li>

            {isAuthenticated && user && (
              <>
                <li>
                  <Link
                    to={dashboardPath}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`font-semibold ${isActive(dashboardPath) ? 'active' : 'text-primary'}`}
                  >
                    {getDashboardLabel(user.role)}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/profile"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={isActive('/profile') ? 'active' : ''}
                  >
                    My Profile
                  </Link>
                </li>
                {user.role === 'user' && (
                  <>
                    <li>
                      <Link
                        to="/event-request"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={isActive('/event-request') ? 'active' : ''}
                      >
                        Post Event Request
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/booking-quotes"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={location.pathname.startsWith('/booking-quotes') ? 'active' : ''}
                      >
                        Quotes &amp; Bookings
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/organizer/apply"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={isActive('/organizer/apply') ? 'active font-semibold text-secondary' : 'text-secondary'}
                      >
                        Become an Organizer
                      </Link>
                    </li>
                  </>
                )}
                {user.role === 'organizer' && (
                  <li>
                    <Link
                      to="/organizer/bookings"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={isActive('/organizer/bookings') ? 'active font-semibold text-secondary' : 'text-secondary'}
                    >
                      Requests &amp; Bookings
                    </Link>
                  </li>
                )}
              </>
            )}
          </ul>

          <div className="divider my-1"></div>

          {/* Mobile Auth Actions */}
          {isAuthenticated && user ? (
            <div className="flex flex-col gap-3 pt-1">
              <div className="flex items-center justify-between bg-base-100 p-3 rounded-xl border border-base-300">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-sm uppercase">
                    {user.name ? user.name.charAt(0) : 'U'}
                  </div>
                  <div>
                    <p className="text-sm font-bold leading-tight">{user.name}</p>
                    <p className="text-xs text-base-content/60">{user.email}</p>
                  </div>
                </div>
                <span className="badge badge-sm badge-primary capitalize">{user.role}</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <Link
                  to={dashboardPath}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="btn btn-sm btn-primary"
                >
                  Dashboard
                </Link>
                <Link
                  to="/profile"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="btn btn-sm btn-outline"
                >
                  Profile
                </Link>
                <button
                  onClick={handleLogout}
                  className="btn btn-sm btn-outline btn-error"
                >
                  Logout
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2 pt-1">
              <Link
                to="/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="btn btn-outline w-full btn-sm"
              >
                Log In
              </Link>
              <Link
                to="/signup"
                onClick={() => setIsMobileMenuOpen(false)}
                className="btn btn-primary w-full btn-sm"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}

