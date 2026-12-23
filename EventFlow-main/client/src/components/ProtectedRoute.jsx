import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRoleRedirectPath } from '../utils/auth';

/**
 * ProtectedRoute component
 * 1. Shows a loading spinner while authentication status is being resolved.
 * 2. Redirects logged-out (unauthenticated) users to /login, saving their intended location.
 * 3. Blocks logged-in users who do not have the required role(s), displaying a 403 Access Denied block.
 */
export default function ProtectedRoute({ children, allowedRoles, redirectToRoleHome = false }) {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  // 1. While auth state is initializing from token/API, show a loading indicator
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <span className="loading loading-spinner loading-lg text-primary"></span>
        <p className="text-sm text-base-content/70">Checking authentication...</p>
      </div>
    );
  }

  // 2. Redirect logged-out users to /login with current location preserved
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Normalize allowedRoles to an array if provided as a single string
  const normalizedAllowedRoles = allowedRoles
    ? Array.isArray(allowedRoles)
      ? allowedRoles
      : [allowedRoles]
    : null;

  // 3. Block or redirect users without the right role
  if (normalizedAllowedRoles && !normalizedAllowedRoles.includes(user.role)) {
    // If redirectToRoleHome is requested, silently redirect to their dashboard
    if (redirectToRoleHome) {
      return <Navigate to={getRoleRedirectPath(user.role)} replace />;
    }

    const userHomePath = getRoleRedirectPath(user.role);

    return (
      <div className="flex justify-center items-center py-12 px-4">
        <div className="card w-full max-w-lg bg-base-100 border border-error/30 shadow-lg text-center">
          <div className="card-body items-center py-8">
            <div className="w-16 h-16 rounded-full bg-error/10 flex items-center justify-center text-error mb-2">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-8 w-8"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>

            <h2 className="card-title text-2xl font-bold text-error">
              403 - Access Denied
            </h2>

            <p className="text-base-content/80 text-sm mt-2">
              You do not have permission to access this page.
            </p>

            <div className="mockup-code text-xs w-full my-4 text-left">
              <pre data-prefix="!"><code>Your current role: &quot;{user.role}&quot;</code></pre>
              <pre data-prefix="*"><code>Required role(s): [{normalizedAllowedRoles.map((r) => `"${r}"`).join(', ')}]</code></pre>
            </div>

            <div className="card-actions justify-center gap-3 mt-2">
              <Link to={userHomePath} className="btn btn-primary btn-sm">
                Go to My Dashboard
              </Link>
              <Link to="/" className="btn btn-outline btn-sm">
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // User is authenticated and possesses the required role
  return children;
}

