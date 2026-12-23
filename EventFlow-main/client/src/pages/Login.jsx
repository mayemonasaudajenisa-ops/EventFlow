import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRoleRedirectPath } from '../utils/auth';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, login, loginWithToken, isAuthenticated } = useAuth();

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const oauthError = searchParams.get('error');
  const [apiError, setApiError] = useState(() => {
    if (oauthError === 'account_deactivated') {
      return 'Your account has been deactivated. Please contact support.';
    }
    if (oauthError) {
      return 'Google sign-in was cancelled or failed. Please try again.';
    }
    return '';
  });
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(() => Boolean(searchParams.get('token')));
  const [showPassword, setShowPassword] = useState(false);

  // Handle OAuth callback token (?token=...)
  useEffect(() => {
    const tokenParam = searchParams.get('token');
    if (!tokenParam) return;

    let isMounted = true;

    loginWithToken(tokenParam)
      .then((loggedInUser) => {
        if (!isMounted) return;
        setSearchParams({}, { replace: true });
        const destination = getRoleRedirectPath(loggedInUser?.role);
        navigate(destination, { replace: true });
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('OAuth token login failed:', err);
        setApiError('Failed to complete Google authentication. Please try again.');
        setSearchParams({}, { replace: true });
      })
      .finally(() => {
        if (isMounted) {
          setIsSubmitting(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [searchParams, loginWithToken, navigate, setSearchParams]);

  // Redirect if already authenticated: admin -> /admin, organizer -> /organizer, user -> /dashboard
  useEffect(() => {
    if (isAuthenticated && user && !searchParams.get('token')) {
      const destination = getRoleRedirectPath(user.role);
      navigate(destination, { replace: true });
    }
  }, [isAuthenticated, user, navigate, searchParams]);

  const handleGoogleLogin = () => {
    const apiBaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    window.location.href = `${apiBaseUrl}/auth/google`;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (apiError) {
      setApiError('');
    }
  };

  const validate = () => {
    const errors = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!formData.email.trim()) {
      errors.email = 'Email address is required';
    } else if (!emailRegex.test(formData.email.trim())) {
      errors.email = 'Please enter a valid email address';
    }

    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      errors.password = 'Password must be at least 6 characters';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await login({
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
      });

      // Role-based redirection: admin -> /admin, organizer -> /organizer, user -> /dashboard
      const destination = getRoleRedirectPath(res.user?.role);
      navigate(destination, { replace: true });
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.message ||
        'Unable to log in. Please check your credentials and try again.';
      setApiError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex justify-center items-center py-6 px-4 sm:px-6 lg:px-8">
      <div className="card w-full max-w-md bg-base-100 shadow-xl border border-base-300">
        <div className="card-body p-6 sm:p-8">
          {/* Header */}
          <div className="text-center mb-6">
            <h2 className="text-3xl font-extrabold tracking-tight text-base-content">
              Welcome Back
            </h2>
            <p className="text-sm text-base-content/70 mt-1">
              Sign in to manage your events, tickets, and account
            </p>
          </div>

          {/* API Error Alert */}
          {apiError && (
            <div role="alert" className="alert alert-error text-sm py-3 px-4 mb-4 shadow-sm">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5 shrink-0 stroke-current"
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
              <span>{apiError}</span>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Email Field */}
            <div className="form-control">
              <label className="label pb-1" htmlFor="email">
                <span className="label-text font-medium">Email Address</span>
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                className={`input input-bordered w-full ${
                  formErrors.email ? 'input-error' : ''
                }`}
                disabled={isSubmitting}
              />
              {formErrors.email && (
                <span className="text-error text-xs mt-1 font-medium">
                  {formErrors.email}
                </span>
              )}
            </div>

            {/* Password Field */}
            <div className="form-control">
              <label className="label pb-1" htmlFor="password">
                <span className="label-text font-medium">Password</span>
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleChange}
                  className={`input input-bordered w-full pr-10 ${
                    formErrors.password ? 'input-error' : ''
                  }`}
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-base-content/60 hover:text-base-content"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-5 w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"
                      />
                    </svg>
                  ) : (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-5 w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                      />
                    </svg>
                  )}
                </button>
              </div>
              {formErrors.password && (
                <span className="text-error text-xs mt-1 font-medium">
                  {formErrors.password}
                </span>
              )}
            </div>

            {/* Submit Button */}
            <div className="form-control pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn btn-primary w-full text-base font-semibold shadow-md"
              >
                {isSubmitting ? (
                  <>
                    <span className="loading loading-spinner loading-sm"></span>
                    Signing In...
                  </>
                ) : (
                  'Sign In'
                )}
              </button>
            </div>
          </form>

          {/* Social Login Divider */}
          <div className="divider my-4 text-xs text-base-content/50">OR</div>

          {/* Continue with Google Button */}
          <div className="form-control">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isSubmitting}
              className="btn btn-outline border-base-300 hover:border-base-content/20 hover:bg-base-200 text-base-content w-full flex items-center justify-center gap-3 font-medium transition-all shadow-sm"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>
          </div>

          {/* Footer Navigation */}
          <div className="text-center text-sm mt-4">
            <span className="text-base-content/70">Don&apos;t have an account? </span>
            <Link to="/signup" className="link link-primary font-semibold">
              Create an account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

