import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRoleRedirectPath } from '../utils/auth';

export default function OAuthCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { loginWithToken } = useAuth();

  const tokenParam = searchParams.get('token');
  const errorParam = searchParams.get('error');

  const [errorMessage, setErrorMessage] = useState(() => {
    if (errorParam === 'account_deactivated') {
      return 'Your account has been deactivated. Please contact support.';
    }
    if (errorParam) {
      return 'Google sign-in was cancelled or failed. Please try again.';
    }
    if (!tokenParam) {
      return 'No authentication token found in URL. Please try signing in again.';
    }
    return null;
  });

  useEffect(() => {
    // If an error is already present or no token is provided, do not process
    if (errorParam || !tokenParam) {
      return;
    }

    let isMounted = true;

    loginWithToken(tokenParam)
      .then((loggedInUser) => {
        if (!isMounted) return;
        const destination = getRoleRedirectPath(loggedInUser?.role);
        navigate(destination, { replace: true });
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('OAuth token verification failed:', err);
        setErrorMessage(
          err.response?.data?.message || 'Authentication failed. Please try signing in again.'
        );
      });

    return () => {
      isMounted = false;
    };
  }, [tokenParam, errorParam, loginWithToken, navigate]);

  return (
    <div className="flex justify-center items-center py-16 px-4">
      <div className="card w-full max-w-md bg-base-100 shadow-xl border border-base-300">
        <div className="card-body p-8 text-center space-y-4">
          {errorMessage ? (
            <>
              <div className="text-error flex justify-center">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-14 w-14 stroke-current"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-base-content">Authentication Failed</h2>
              <p className="text-sm text-base-content/70">{errorMessage}</p>
              <div className="pt-2">
                <Link to="/login" className="btn btn-primary w-full">
                  Return to Sign In
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="flex justify-center">
                <span className="loading loading-spinner loading-lg text-primary"></span>
              </div>
              <h2 className="text-2xl font-bold text-base-content">Completing Google Sign-In</h2>
              <p className="text-sm text-base-content/70">
                Verifying your credentials and redirecting to your dashboard...
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

