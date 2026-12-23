import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRoleRedirectPath } from '../utils/auth';

export default function Signup() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, register, isAuthenticated } = useAuth();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'user',
    phone: '',
    city: '',
  });

  const [formErrors, setFormErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      const destination = location.state?.from?.pathname || getRoleRedirectPath(user.role);
      navigate(destination, { replace: true });
    }
  }, [isAuthenticated, user, navigate, location.state]);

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

    if (!formData.name.trim()) {
      errors.name = 'Full name is required';
    } else if (formData.name.trim().length < 2) {
      errors.name = 'Name must be at least 2 characters';
    }

    if (!formData.email.trim()) {
      errors.email = 'Email address is required';
    } else if (!emailRegex.test(formData.email.trim())) {
      errors.email = 'Please enter a valid email address';
    }

    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      errors.password = 'Password must be at least 6 characters long';
    }

    if (!formData.confirmPassword) {
      errors.confirmPassword = 'Please confirm your password';
    } else if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    if (!['user', 'organizer', 'admin'].includes(formData.role)) {
      errors.role = 'Please select a valid role';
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
      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        role: formData.role,
        phone: formData.phone.trim() || undefined,
        city: formData.city.trim() || undefined,
      };

      const res = await register(payload);

      // Automatic redirection based on role: admin -> /admin, organizer -> /organizer, user -> /dashboard
      const destination = getRoleRedirectPath(res.user?.role);
      navigate(destination, { replace: true });
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.message ||
        'Registration failed. Please check your details and try again.';
      setApiError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex justify-center items-center py-6 px-4 sm:px-6 lg:px-8">
      <div className="card w-full max-w-lg bg-base-100 shadow-xl border border-base-300">
        <div className="card-body p-6 sm:p-8">
          {/* Header */}
          <div className="text-center mb-6">
            <h2 className="text-3xl font-extrabold tracking-tight text-base-content">
              Create an Account
            </h2>
            <p className="text-sm text-base-content/70 mt-1">
              Join EventFlow to discover or organize memorable events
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

          {/* Signup Form */}
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Full Name */}
            <div className="form-control">
              <label className="label pb-1" htmlFor="name">
                <span className="label-text font-medium">Full Name *</span>
              </label>
              <input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Jane Doe"
                value={formData.name}
                onChange={handleChange}
                className={`input input-bordered w-full ${
                  formErrors.name ? 'input-error' : ''
                }`}
                disabled={isSubmitting}
              />
              {formErrors.name && (
                <span className="text-error text-xs mt-1 font-medium">
                  {formErrors.name}
                </span>
              )}
            </div>

            {/* Email Address */}
            <div className="form-control">
              <label className="label pb-1" htmlFor="email">
                <span className="label-text font-medium">Email Address *</span>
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

            {/* Role Selection */}
            <div className="form-control">
              <label className="label pb-1" htmlFor="role">
                <span className="label-text font-medium">I want to join as: *</span>
              </label>
              <select
                id="role"
                name="role"
                value={formData.role}
                onChange={handleChange}
                className="select select-bordered w-full"
                disabled={isSubmitting}
              >
                <option value="user">Attendee / General User (Browse &amp; Attend Events)</option>
                <option value="organizer">Event Organizer (Create &amp; Manage Events)</option>
              </select>
              <span className="text-xs text-base-content/60 mt-1">
                Your role dictates which dashboard you are redirected to.
              </span>
            </div>

            {/* Password & Confirm Password Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Password */}
              <div className="form-control">
                <label className="label pb-1" htmlFor="password">
                  <span className="label-text font-medium">Password *</span>
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Min 6 characters"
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
                        className="h-4 w-4"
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
                        className="h-4 w-4"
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

              {/* Confirm Password */}
              <div className="form-control">
                <label className="label pb-1" htmlFor="confirmPassword">
                  <span className="label-text font-medium">Confirm Password *</span>
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Repeat password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className={`input input-bordered w-full ${
                    formErrors.confirmPassword ? 'input-error' : ''
                  }`}
                  disabled={isSubmitting}
                />
                {formErrors.confirmPassword && (
                  <span className="text-error text-xs mt-1 font-medium">
                    {formErrors.confirmPassword}
                  </span>
                )}
              </div>
            </div>

            {/* Optional Fields: City & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="form-control">
                <label className="label pb-1" htmlFor="city">
                  <span className="label-text text-xs text-base-content/80">City (Optional)</span>
                </label>
                <input
                  id="city"
                  name="city"
                  type="text"
                  placeholder="e.g. New York"
                  value={formData.city}
                  onChange={handleChange}
                  className="input input-bordered input-sm w-full"
                  disabled={isSubmitting}
                />
              </div>

              <div className="form-control">
                <label className="label pb-1" htmlFor="phone">
                  <span className="label-text text-xs text-base-content/80">Phone (Optional)</span>
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  placeholder="e.g. +1 555-0192"
                  value={formData.phone}
                  onChange={handleChange}
                  className="input input-bordered input-sm w-full"
                  disabled={isSubmitting}
                />
              </div>
            </div>

            {/* Submit Button */}
            <div className="form-control pt-4">
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn btn-primary w-full text-base font-semibold shadow-md"
              >
                {isSubmitting ? (
                  <>
                    <span className="loading loading-spinner loading-sm"></span>
                    Creating Account...
                  </>
                ) : (
                  'Sign Up'
                )}
              </button>
            </div>
          </form>

          {/* Footer Navigation */}
          <div className="divider my-4 text-xs text-base-content/50">OR</div>
          <div className="text-center text-sm">
            <span className="text-base-content/70">Already have an account? </span>
            <Link to="/login" className="link link-primary font-semibold">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

