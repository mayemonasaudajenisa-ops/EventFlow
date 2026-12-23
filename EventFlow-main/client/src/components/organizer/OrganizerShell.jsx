import { useState } from 'react';
import { Link } from 'react-router-dom';

const SIDEBAR_ITEMS = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    to: '/organizer',
    disabled: false,
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
  },
  {
    key: 'packages',
    label: 'My Packages',
    to: '/organizer/packages',
    disabled: false,
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
      </svg>
    ),
  },
  {
    key: 'calendar',
    label: 'Calendar',
    to: '/organizer/calendar',
    disabled: false,
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
  },
  {
    key: 'bookings',
    label: 'Bookings',
    disabled: true,
    badge: 'Soon',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
  },
  {
    key: 'chat',
    label: 'Chat',
    disabled: true,
    badge: 'Soon',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
      </svg>
    ),
  },
  {
    key: 'analytics',
    label: 'Analytics',
    to: '/organizer/analytics',
    disabled: false,
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
  },
];

function SidebarNavigation({ activeKey, onNavigate }) {
  return (
    <nav aria-label="Organizer sidebar navigation" className="space-y-1.5">
      {SIDEBAR_ITEMS.map((item) => {
        if (item.disabled) {
          return (
            <div
              key={item.key}
              aria-disabled="true"
              className="flex items-center justify-between px-3.5 py-2.5 rounded-[12px] text-slate-400 bg-slate-50/70 cursor-not-allowed select-none"
            >
              <span className="flex items-center gap-3 text-sm font-medium">
                {item.icon}
                <span>{item.label}</span>
              </span>
              <span className="badge badge-sm border-pink-200 bg-pink-50 text-[#EC4899] font-semibold text-[11px] px-2">
                {item.badge}
              </span>
            </div>
          );
        }

        const isActive = item.key === activeKey;

        return (
          <Link
            key={item.key}
            to={item.to}
            onClick={onNavigate}
            className={
              isActive
                ? 'flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-sm font-semibold bg-[#4F46E5] text-white shadow-sm transition'
                : 'flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-sm font-medium text-slate-700 hover:bg-indigo-50 hover:text-[#4F46E5] transition'
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Shared layout shell for Organizer Package pages:
 * Inter typography, light gray background, desktop sticky sidebar, and mobile collapsible menu.
 */
export default function OrganizerShell({ activeKey = 'packages', children }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="organizer-packages-theme flex-1 bg-[#F3F4F6] text-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {/* Mobile Sidebar Menu Header & Collapsible Drawer */}
        <div className="lg:hidden mb-4">
          <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-3 flex items-center justify-between">
            <span className="text-sm font-bold text-slate-800 px-1">
              Organizer Studio
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="btn btn-sm btn-ghost text-[#4F46E5] font-semibold gap-1.5"
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle organizer menu"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {mobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
              <span>Menu</span>
            </button>
          </div>

          {mobileMenuOpen && (
            <div className="mt-2 bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-3">
              <SidebarNavigation
                activeKey={activeKey}
                onNavigate={() => setMobileMenuOpen(false)}
              />
            </div>
          )}
        </div>

        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Desktop Left Sidebar */}
          <aside className="hidden lg:block w-64 shrink-0 bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-4 sticky top-20">
            <div className="px-3 pb-3 mb-3 border-b border-slate-100">
              <p className="text-xs font-bold uppercase tracking-wider text-[#4F46E5]">
                Organizer Studio
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage your services
              </p>
            </div>
            <SidebarNavigation activeKey={activeKey} />
          </aside>

          {/* Main Content Area */}
          <section className="flex-1 w-full min-w-0">{children}</section>
        </div>
      </div>
    </div>
  );
}

