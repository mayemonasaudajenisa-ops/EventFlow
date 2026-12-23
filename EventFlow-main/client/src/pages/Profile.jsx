import { useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

function ProfileContent({ user, updateUser }) {
  // Form 1: Profile details state (initialized from current user)
  const [profileData, setProfileData] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    city: user?.city || '',
    avatar: user?.avatar || '',
  });
  const [profileErrors, setProfileErrors] = useState({});
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError] = useState('');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  // Form 2: Password change state
  const [passwordData, setPasswordData] = useState({
    oldPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Handle Profile Details Change
  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfileData((prev) => ({ ...prev, [name]: value }));

    if (profileErrors[name]) {
      setProfileErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (profileSuccess) setProfileSuccess('');
    if (profileError) setProfileError('');
  };

  // Validate Profile Form
  const validateProfile = () => {
    const errors = {};
    if (!profileData.name.trim()) {
      errors.name = 'Full name is required';
    } else if (profileData.name.trim().length < 2) {
      errors.name = 'Name must be at least 2 characters';
    }

    setProfileErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Submit Profile Form
  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileSuccess('');
    setProfileError('');

    if (!validateProfile()) {
      return;
    }

    setIsUpdatingProfile(true);

    try {
      const payload = {
        name: profileData.name.trim(),
        phone: profileData.phone.trim(),
        city: profileData.city.trim(),
        avatar: profileData.avatar.trim(),
      };

      const res = await api.put('/users/profile', payload);

      // Update global context & local storage with fresh user
      updateUser(res.data.user);
      setProfileSuccess(res.data.message || 'Profile updated successfully!');
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.message ||
        'Failed to update profile. Please try again.';
      setProfileError(message);
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  // Handle Password Change
  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData((prev) => ({ ...prev, [name]: value }));

    if (passwordErrors[name]) {
      setPasswordErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (passwordSuccess) setPasswordSuccess('');
    if (passwordError) setPasswordError('');
  };

  // Validate Password Form
  const validatePassword = () => {
    const errors = {};

    if (!passwordData.oldPassword) {
      errors.oldPassword = 'Old password is required';
    }

    if (!passwordData.newPassword) {
      errors.newPassword = 'New password is required';
    } else if (passwordData.newPassword.length < 6) {
      errors.newPassword = 'New password must be at least 6 characters';
    }

    if (!passwordData.confirmNewPassword) {
      errors.confirmNewPassword = 'Confirm your new password';
    } else if (passwordData.newPassword !== passwordData.confirmNewPassword) {
      errors.confirmNewPassword = 'New passwords do not match';
    }

    if (
      passwordData.oldPassword &&
      passwordData.newPassword &&
      passwordData.oldPassword === passwordData.newPassword
    ) {
      errors.newPassword = 'New password must be different from old password';
    }

    setPasswordErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Submit Password Form
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordSuccess('');
    setPasswordError('');

    if (!validatePassword()) {
      return;
    }

    setIsUpdatingPassword(true);

    try {
      const res = await api.put('/users/password', {
        oldPassword: passwordData.oldPassword,
        newPassword: passwordData.newPassword,
      });

      setPasswordSuccess(res.data.message || 'Password changed successfully!');
      // Reset password fields upon success
      setPasswordData({
        oldPassword: '',
        newPassword: '',
        confirmNewPassword: '',
      });
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.message ||
        'Failed to update password. Please check your credentials.';
      setPasswordError(message);
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="card bg-base-200 border border-base-300 shadow-sm p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-primary/20 text-primary flex items-center justify-center font-black text-2xl uppercase border-2 border-primary/30 overflow-hidden shadow-inner shrink-0">
              {profileData.avatar ? (
                <img
                  src={profileData.avatar}
                  alt={user?.name || 'Avatar'}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              ) : (
                user?.name?.charAt(0) || 'U'
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="badge badge-primary text-xs font-semibold">User Settings</span>
                <span className="badge badge-outline text-xs capitalize">{user?.role}</span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight">Account Profile</h1>
              <p className="text-sm text-base-content/70">{user?.email}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Two Responsive Form Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form 1: Profile Information */}
        <div className="card bg-base-100 border border-base-300 shadow-sm">
          <div className="card-body p-6 sm:p-8">
            <h2 className="card-title text-xl font-bold flex items-center gap-2">
              <span>Personal Details</span>
            </h2>
            <p className="text-xs text-base-content/60 -mt-1 mb-3">
              Updates your personal information across EventFlow.
            </p>

            {/* Success Alert */}
            {profileSuccess && (
              <div role="alert" className="alert alert-success text-sm py-2 px-3 shadow-xs">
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
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <span>{profileSuccess}</span>
              </div>
            )}

            {/* Error Alert */}
            {profileError && (
              <div role="alert" className="alert alert-error text-sm py-2 px-3 shadow-xs">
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
                <span>{profileError}</span>
              </div>
            )}

            <form onSubmit={handleProfileSubmit} className="space-y-4 mt-2" noValidate>
              {/* Full Name */}
              <div className="form-control">
                <label className="label pb-1" htmlFor="name">
                  <span className="label-text font-medium text-xs">Full Name *</span>
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  placeholder="Your full name"
                  value={profileData.name}
                  onChange={handleProfileChange}
                  className={`input input-bordered w-full input-sm ${
                    profileErrors.name ? 'input-error' : ''
                  }`}
                  disabled={isUpdatingProfile}
                />
                {profileErrors.name && (
                  <span className="text-error text-xs mt-1">{profileErrors.name}</span>
                )}
              </div>

              {/* Email (Read-only) */}
              <div className="form-control">
                <label className="label pb-1" htmlFor="readonly-email">
                  <span className="label-text font-medium text-xs">Email Address</span>
                  <span className="badge badge-ghost text-[10px]">Read-only</span>
                </label>
                <input
                  id="readonly-email"
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="input input-bordered w-full input-sm bg-base-200 cursor-not-allowed opacity-80"
                />
              </div>

              {/* Phone & City Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="form-control">
                  <label className="label pb-1" htmlFor="phone">
                    <span className="label-text font-medium text-xs">Phone</span>
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    placeholder="e.g. +1 555-0199"
                    value={profileData.phone}
                    onChange={handleProfileChange}
                    className="input input-bordered w-full input-sm"
                    disabled={isUpdatingProfile}
                  />
                </div>

                <div className="form-control">
                  <label className="label pb-1" htmlFor="city">
                    <span className="label-text font-medium text-xs">City</span>
                  </label>
                  <input
                    id="city"
                    name="city"
                    type="text"
                    placeholder="e.g. Chicago"
                    value={profileData.city}
                    onChange={handleProfileChange}
                    className="input input-bordered w-full input-sm"
                    disabled={isUpdatingProfile}
                  />
                </div>
              </div>

              {/* Avatar URL */}
              <div className="form-control">
                <label className="label pb-1" htmlFor="avatar">
                  <span className="label-text font-medium text-xs">Avatar Image URL</span>
                </label>
                <input
                  id="avatar"
                  name="avatar"
                  type="url"
                  placeholder="https://example.com/avatar.jpg"
                  value={profileData.avatar}
                  onChange={handleProfileChange}
                  className="input input-bordered w-full input-sm"
                  disabled={isUpdatingProfile}
                />
              </div>

              {/* Save Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isUpdatingProfile}
                  className="btn btn-primary btn-sm w-full font-semibold shadow-xs"
                >
                  {isUpdatingProfile ? (
                    <>
                      <span className="loading loading-spinner loading-xs"></span>
                      Saving Changes...
                    </>
                  ) : (
                    'Save Profile Details'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Form 2: Change Password */}
        <div className="card bg-base-100 border border-base-300 shadow-sm">
          <div className="card-body p-6 sm:p-8">
            <h2 className="card-title text-xl font-bold flex items-center gap-2">
              <span>Security &amp; Password</span>
            </h2>
            <p className="text-xs text-base-content/60 -mt-1 mb-3">
              Requires verification of your current password before updating.
            </p>

            {/* Success Alert */}
            {passwordSuccess && (
              <div role="alert" className="alert alert-success text-sm py-2 px-3 shadow-xs">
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
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <span>{passwordSuccess}</span>
              </div>
            )}

            {/* Error Alert */}
            {passwordError && (
              <div role="alert" className="alert alert-error text-sm py-2 px-3 shadow-xs">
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
                <span>{passwordError}</span>
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-4 mt-2" noValidate>
              {/* Old Password */}
              <div className="form-control">
                <label className="label pb-1" htmlFor="oldPassword">
                  <span className="label-text font-medium text-xs">Current Password *</span>
                </label>
                <div className="relative">
                  <input
                    id="oldPassword"
                    name="oldPassword"
                    type={showOldPassword ? 'text' : 'password'}
                    placeholder="Enter current password"
                    value={passwordData.oldPassword}
                    onChange={handlePasswordChange}
                    className={`input input-bordered w-full input-sm pr-9 ${
                      passwordErrors.oldPassword ? 'input-error' : ''
                    }`}
                    disabled={isUpdatingPassword}
                  />
                  <button
                    type="button"
                    onClick={() => setShowOldPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-base-content/60 hover:text-base-content"
                    aria-label={showOldPassword ? 'Hide current password' : 'Show current password'}
                  >
                    {showOldPassword ? (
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
                {passwordErrors.oldPassword && (
                  <span className="text-error text-xs mt-1">
                    {passwordErrors.oldPassword}
                  </span>
                )}
              </div>

              {/* New Password */}
              <div className="form-control">
                <label className="label pb-1" htmlFor="newPassword">
                  <span className="label-text font-medium text-xs">New Password *</span>
                </label>
                <div className="relative">
                  <input
                    id="newPassword"
                    name="newPassword"
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder="Min 6 characters"
                    value={passwordData.newPassword}
                    onChange={handlePasswordChange}
                    className={`input input-bordered w-full input-sm pr-9 ${
                      passwordErrors.newPassword ? 'input-error' : ''
                    }`}
                    disabled={isUpdatingPassword}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-base-content/60 hover:text-base-content"
                    aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                  >
                    {showNewPassword ? (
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
                {passwordErrors.newPassword && (
                  <span className="text-error text-xs mt-1">
                    {passwordErrors.newPassword}
                  </span>
                )}
              </div>

              {/* Confirm New Password */}
              <div className="form-control">
                <label className="label pb-1" htmlFor="confirmNewPassword">
                  <span className="label-text font-medium text-xs">Confirm New Password *</span>
                </label>
                <input
                  id="confirmNewPassword"
                  name="confirmNewPassword"
                  type={showNewPassword ? 'text' : 'password'}
                  placeholder="Repeat new password"
                  value={passwordData.confirmNewPassword}
                  onChange={handlePasswordChange}
                  className={`input input-bordered w-full input-sm ${
                    passwordErrors.confirmNewPassword ? 'input-error' : ''
                  }`}
                  disabled={isUpdatingPassword}
                />
                {passwordErrors.confirmNewPassword && (
                  <span className="text-error text-xs mt-1">
                    {passwordErrors.confirmNewPassword}
                  </span>
                )}
              </div>

              {/* Submit Password Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isUpdatingPassword}
                  className="btn btn-outline btn-primary btn-sm w-full font-semibold shadow-xs"
                >
                  {isUpdatingPassword ? (
                    <>
                      <span className="loading loading-spinner loading-xs"></span>
                      Updating Password...
                    </>
                  ) : (
                    'Update Password'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Profile() {
  const { user, updateUser, loading } = useAuth();

  if (loading || !user) {
    return (
      <div className="flex justify-center items-center py-20">
        <span className="loading loading-spinner loading-lg text-primary"></span>
      </div>
    );
  }

  return <ProfileContent key={user._id || user.email} user={user} updateUser={updateUser} />;
}
