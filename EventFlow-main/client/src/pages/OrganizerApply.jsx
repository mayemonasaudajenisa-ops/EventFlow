import { useState, useEffect } from 'react';
import { useNavigate, Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRoleRedirectPath } from '../utils/auth';
import api from '../services/api';

export default function OrganizerApply() {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Hide the application page from admins and organizers (only normal users can see it)
  if (user && user.role !== 'user') {
    return <Navigate to={getRoleRedirectPath(user.role)} replace />;
  }

  // Multi-step form state: 1 = Business Info, 2 = Categories & Location, 3 = Review & Submit
  const [step, setStep] = useState(1);

  // Application data
  const [formData, setFormData] = useState({
    businessName: '',
    description: '',
    categories: [],
    city: user?.city || '',
    address: '',
    location: {
      lat: '',
      lng: '',
    },
  });

  // Terms agreement in step 3
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  // Form handling & loading states
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);

  // Categories list from API
  const [availableCategories, setAvailableCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);

  // Existing organizer profile state (if user has already applied)
  const [existingProfile, setExistingProfile] = useState(null);
  const [checkingExisting, setCheckingExisting] = useState(true);
  const [isRevising, setIsRevising] = useState(false);

  // GPS geolocation loading state
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsError, setGpsError] = useState(null);

  // 1. Fetch existing organizer profile and active categories on mount
  const checkExistingProfile = async () => {
    try {
      setCheckingExisting(true);
      const res = await api.get('/organizers/me');
      if (res.data.organizer) {
        setExistingProfile(res.data.organizer);

        // Pre-populate form data from existing profile in case user chooses to revise
        const org = res.data.organizer;
        setFormData({
          businessName: org.businessName || '',
          description: org.description || '',
          categories: org.categories ? org.categories.map((c) => c._id || c) : [],
          city: org.city || user?.city || '',
          address: org.address || '',
          location: {
            lat: org.location?.lat !== undefined ? String(org.location.lat) : '',
            lng: org.location?.lng !== undefined ? String(org.location.lng) : '',
          },
        });
      }
    } catch (err) {
      console.error('Error checking organizer profile:', err);
    } finally {
      setCheckingExisting(false);
    }
  };

  const fetchCategories = async () => {
    try {
      setLoadingCategories(true);
      const res = await api.get('/categories?isActive=true');
      const cats = res.data.categories || res.data || [];
      setAvailableCategories(cats);
    } catch (err) {
      console.error('Error fetching categories:', err);
    } finally {
      setLoadingCategories(false);
    }
  };

  useEffect(() => {
    checkExistingProfile();
    fetchCategories();
  }, []);

  // Form input change handlers
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    setFormError(null);
  };

  const handleLocationChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      location: {
        ...prev.location,
        [name]: value,
      },
    }));
    setFormError(null);
  };

  const handleCategoryToggle = (categoryId) => {
    setFormData((prev) => {
      const exists = prev.categories.includes(categoryId);
      const nextCategories = exists
        ? prev.categories.filter((id) => id !== categoryId)
        : [...prev.categories, categoryId];
      return {
        ...prev,
        categories: nextCategories,
      };
    });
    setFormError(null);
  };

  // Device GPS coordinate detection
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }

    setDetectingGps(true);
    setGpsError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFormData((prev) => ({
          ...prev,
          location: {
            lat: String(pos.coords.latitude.toFixed(6)),
            lng: String(pos.coords.longitude.toFixed(6)),
          },
        }));
        setDetectingGps(false);
      },
      (err) => {
        console.warn('GPS location error:', err);
        setGpsError('Unable to retrieve location. Please type coordinates or city manually.');
        setDetectingGps(false);
      },
      { timeout: 8000 }
    );
  };

  // Step navigation validations
  const handleNextToStep2 = (e) => {
    e.preventDefault();
    if (!formData.businessName.trim()) {
      setFormError('Please enter your business, brand, or organizer name.');
      return;
    }
    setFormError(null);
    setStep(2);
  };

  const handleNextToStep3 = (e) => {
    e.preventDefault();
    if (formData.categories.length === 0) {
      setFormError('Please select at least one event category for your profile.');
      return;
    }
    if (!formData.city.trim()) {
      setFormError('Please provide your primary operating city.');
      return;
    }
    setFormError(null);
    setStep(3);
  };

  // Step 3 final submit handler (calls POST /api/organizers/apply)
  const handleSubmitApplication = async (e) => {
    e.preventDefault();

    if (!agreedToTerms) {
      setFormError('Please confirm that the provided organizer information is accurate.');
      return;
    }

    try {
      setSubmitting(true);
      setFormError(null);

      const payload = {
        businessName: formData.businessName.trim(),
        description: formData.description.trim(),
        categories: formData.categories,
        city: formData.city.trim(),
        address: formData.address.trim(),
        location: {
          lat: formData.location.lat ? Number(formData.location.lat) : undefined,
          lng: formData.location.lng ? Number(formData.location.lng) : undefined,
        },
      };

      const res = await api.post('/organizers/apply', payload);

      setExistingProfile(res.data.organizer);
      setIsRevising(false);
      setStatusMessage('Application submitted successfully!');
    } catch (err) {
      console.error('Submit application error:', err);
      setFormError(
        err.response?.data?.message || 'Failed to submit organizer application. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Loading initial profile check
  if (checkingExisting) {
    return (
      <div className="card bg-base-100 border border-base-300 shadow-sm p-12 text-center">
        <span className="loading loading-spinner loading-lg text-primary"></span>
        <p className="text-sm text-base-content/70 mt-3 font-medium">
          Checking organizer registration status...
        </p>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW: WAITING FOR ADMIN APPROVAL / CURRENT STATUS VIEW
  // If user already applied and is not in revision mode
  // ---------------------------------------------------------------------------
  if (existingProfile && !isRevising) {
    const isPending = existingProfile.verificationStatus === 'pending';
    const isApproved = existingProfile.verificationStatus === 'approved';
    const isRejected = existingProfile.verificationStatus === 'rejected';

    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in duration-200">
        {/* Status Card */}
        <div className="card bg-base-100 border border-base-300 shadow-md overflow-hidden">
          {/* Top Status Header */}
          <div
            className={`p-6 sm:p-8 text-center text-white ${
              isApproved
                ? 'bg-gradient-to-r from-success to-emerald-600'
                : isRejected
                ? 'bg-gradient-to-r from-error to-rose-600'
                : 'bg-gradient-to-r from-warning to-amber-500'
            }`}
          >
            <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center mx-auto mb-3 shadow-inner">
              {isApproved && (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                </svg>
              )}
              {isPending && (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
              {isRejected && (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              )}
            </div>

            <span className="badge badge-sm uppercase tracking-wider font-extrabold bg-black/25 text-white border-none mb-1">
              Status: {existingProfile.verificationStatus || 'Pending'}
            </span>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {isApproved && 'Organizer Profile Approved!'}
              {isPending && 'Waiting for Admin Approval'}
              {isRejected && 'Application Requires Changes'}
            </h1>

            <p className="text-xs sm:text-sm text-white/90 max-w-lg mx-auto mt-2 leading-relaxed">
              {isApproved &&
                'Your organizer credentials have been verified by our platform administrators. You are ready to host and publish events!'}
              {isPending &&
                'Thank you for submitting your organizer application! Your request is currently under review by the EventFlow administration team.'}
              {isRejected &&
                'Your organizer application was reviewed and could not be approved with the current information. Please review the feedback below.'}
            </p>
          </div>

          <div className="card-body p-6 space-y-5">
            {/* Rejection notice if rejected */}
            {isRejected && existingProfile.rejectionReason && (
              <div className="alert alert-error bg-error/10 border-error/30 text-error p-4 rounded-xl text-xs space-y-1">
                <span className="font-bold flex items-center gap-1.5 text-sm">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  Admin Feedback
                </span>
                <p className="leading-relaxed pl-5 font-medium">{existingProfile.rejectionReason}</p>
              </div>
            )}

            {/* Application Summary Box */}
            <div className="bg-base-200/50 p-4 rounded-xl border border-base-300 space-y-3 text-xs">
              <h2 className="font-bold text-sm text-base-content border-b border-base-300/70 pb-2 flex items-center justify-between">
                <span>Submitted Application Details</span>
                <span className="text-[11px] font-normal text-base-content/60">
                  Applied: {existingProfile.createdAt ? new Date(existingProfile.createdAt).toLocaleDateString() : '—'}
                </span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-base-content/60 block text-[11px] uppercase tracking-wider font-semibold">
                    Business / Brand
                  </span>
                  <span className="font-bold text-sm text-base-content mt-0.5 block">
                    {existingProfile.businessName}
                  </span>
                </div>

                <div>
                  <span className="text-base-content/60 block text-[11px] uppercase tracking-wider font-semibold">
                    Location &amp; City
                  </span>
                  <span className="font-medium text-base-content mt-0.5 block">
                    {existingProfile.city}
                    {existingProfile.address ? ` • ${existingProfile.address}` : ''}
                  </span>
                </div>
              </div>

              {existingProfile.description && (
                <div>
                  <span className="text-base-content/60 block text-[11px] uppercase tracking-wider font-semibold">
                    Business Overview
                  </span>
                  <p className="text-base-content/80 mt-0.5 leading-relaxed bg-base-100 p-2.5 rounded-lg border border-base-300/60">
                    {existingProfile.description}
                  </p>
                </div>
              )}

              <div>
                <span className="text-base-content/60 block text-[11px] uppercase tracking-wider font-semibold mb-1">
                  Selected Event Categories
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {existingProfile.categories && existingProfile.categories.length > 0 ? (
                    existingProfile.categories.map((cat) => (
                      <span key={cat._id || cat} className="badge badge-primary badge-sm font-medium">
                        {cat.name || 'Category'}
                      </span>
                    ))
                  ) : (
                    <span className="text-base-content/50 italic">None specified</span>
                  )}
                </div>
              </div>

              {existingProfile.location?.lat !== undefined && existingProfile.location?.lng !== undefined && (
                <div className="pt-1">
                  <span className="text-base-content/60 block text-[11px] uppercase tracking-wider font-semibold">
                    Coordinates
                  </span>
                  <span className="font-mono text-base-content/70 text-[11px]">
                    Lat: {existingProfile.location.lat}, Lng: {existingProfile.location.lng}
                  </span>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={checkExistingProfile}
                className="btn btn-ghost btn-sm border border-base-300 w-full sm:w-auto flex items-center gap-1.5"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Check Live Status</span>
              </button>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                {isApproved && (
                  <Link to="/organizer" className="btn btn-success text-white btn-sm w-full sm:w-auto">
                    Enter Organizer Studio &rarr;
                  </Link>
                )}

                {isRejected && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsRevising(true);
                      setStep(1);
                    }}
                    className="btn btn-primary btn-sm w-full sm:w-auto"
                  >
                    Revise &amp; Re-Submit Application &rarr;
                  </button>
                )}

                <Link to="/dashboard" className="btn btn-outline btn-sm w-full sm:w-auto">
                  Back to Dashboard
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW: RESPONSIVE 3-STEP ORGANIZER REGISTRATION FORM
  // ---------------------------------------------------------------------------
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Title & Introduction */}
      <div className="text-center space-y-2">
        <div className="inline-block badge badge-secondary font-bold text-xs uppercase tracking-wider mb-1">
          Organizer Onboarding
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Apply to Become an Organizer
        </h1>
        <p className="text-sm text-base-content/70 max-w-md mx-auto">
          Complete the 3-step form to register your business and begin hosting events on EventFlow.
        </p>
      </div>

      {/* Responsive Progress Stepper */}
      <div className="card bg-base-100 border border-base-300 shadow-xs p-4 sm:p-6">
        <ul className="steps steps-horizontal w-full text-xs font-semibold">
          <li className={`step ${step >= 1 ? 'step-primary font-bold' : ''}`}>
            Business Info
          </li>
          <li className={`step ${step >= 2 ? 'step-primary font-bold' : ''}`}>
            Categories &amp; Location
          </li>
          <li className={`step ${step >= 3 ? 'step-primary font-bold' : ''}`}>
            Review &amp; Submit
          </li>
        </ul>
      </div>

      {/* Notifications / Errors */}
      {formError && (
        <div className="alert alert-error shadow-sm text-xs font-medium text-white flex items-center justify-between animate-in fade-in py-2.5 px-4">
          <span>{formError}</span>
          <button onClick={() => setFormError(null)} className="btn btn-ghost btn-xs text-white">✕</button>
        </div>
      )}

      {statusMessage && (
        <div className="alert alert-success shadow-sm text-xs font-medium text-white flex items-center justify-between animate-in fade-in py-2.5 px-4">
          <span>{statusMessage}</span>
          <button onClick={() => setStatusMessage(null)} className="btn btn-ghost btn-xs text-white">✕</button>
        </div>
      )}

      {/* Main Multi-Step Form Card */}
      <div className="card bg-base-100 border border-base-300 shadow-sm overflow-hidden">
        {/* ================================================================= */}
        {/* STEP 1: BUSINESS INFO */}
        {/* ================================================================= */}
        {step === 1 && (
          <form onSubmit={handleNextToStep2} className="card-body p-6 sm:p-8 space-y-5">
            <div className="border-b border-base-300 pb-3">
              <h2 className="text-lg font-bold">Step 1: Business Information</h2>
              <p className="text-xs text-base-content/60 mt-0.5">
                Tell us about your organization, production company, or independent brand.
              </p>
            </div>

            {/* Applicant Account Info (Read-only context) */}
            <div className="bg-base-200/50 p-3.5 rounded-xl border border-base-300/60 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs uppercase">
                  {user?.name?.charAt(0) || 'U'}
                </div>
                <div>
                  <p className="font-bold">{user?.name}</p>
                  <p className="text-base-content/60 text-[11px]">{user?.email}</p>
                </div>
              </div>
              <span className="badge badge-sm badge-outline">Account Holder</span>
            </div>

            {/* Business Name */}
            <div className="form-control space-y-1">
              <label className="label py-0">
                <span className="label-text font-bold text-xs">
                  Business / Organization Name <span className="text-error">*</span>
                </span>
              </label>
              <input
                type="text"
                name="businessName"
                required
                placeholder="e.g. Acme Festival Productions, TechSummit Hub"
                value={formData.businessName}
                onChange={handleInputChange}
                className="input input-bordered input-sm sm:input-md w-full"
                autoFocus
              />
              <span className="text-[11px] text-base-content/50 px-1">
                This public name will appear on all your event listings and ticket vouchers.
              </span>
            </div>

            {/* Description */}
            <div className="form-control space-y-1">
              <label className="label py-0">
                <span className="label-text font-bold text-xs">
                  Organization Bio / Description
                </span>
              </label>
              <textarea
                name="description"
                rows={4}
                placeholder="Describe your event history, mission statement, target audiences, and standard venues..."
                value={formData.description}
                onChange={handleInputChange}
                className="textarea textarea-bordered textarea-sm w-full leading-relaxed"
              />
              <span className="text-[11px] text-base-content/50 px-1">
                Briefly outline what kind of events attendees can expect from you.
              </span>
            </div>

            {/* Navigation buttons */}
            <div className="flex items-center justify-between pt-4 border-t border-base-300">
              <Link to="/dashboard" className="btn btn-ghost btn-sm">
                Cancel
              </Link>
              <button type="submit" className="btn btn-primary btn-sm flex items-center gap-1.5">
                <span>Next: Categories &amp; Location</span>
                <span>&rarr;</span>
              </button>
            </div>
          </form>
        )}

        {/* ================================================================= */}
        {/* STEP 2: CATEGORIES AND LOCATION */}
        {/* ================================================================= */}
        {step === 2 && (
          <form onSubmit={handleNextToStep3} className="card-body p-6 sm:p-8 space-y-6">
            <div className="border-b border-base-300 pb-3">
              <h2 className="text-lg font-bold">Step 2: Categories &amp; Location</h2>
              <p className="text-xs text-base-content/60 mt-0.5">
                Choose the event genres you produce and specify your primary operating headquarters.
              </p>
            </div>

            {/* Categories Multi-Select */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="label-text font-bold text-xs">
                  Select Event Categories <span className="text-error">*</span>
                </label>
                <span className="text-[11px] text-primary font-semibold">
                  {formData.categories.length} selected
                </span>
              </div>

              {loadingCategories ? (
                <div className="p-4 text-center">
                  <span className="loading loading-spinner loading-sm text-primary"></span>
                  <p className="text-xs text-base-content/60 mt-1">Loading available categories...</p>
                </div>
              ) : availableCategories.length === 0 ? (
                <div className="alert alert-warning text-xs p-3">
                  No active categories found. Please contact support or continue.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-base-200/40 border border-base-300 max-h-48 overflow-y-auto">
                  {availableCategories.map((cat) => {
                    const isSelected = formData.categories.includes(cat._id);
                    return (
                      <button
                        key={cat._id}
                        type="button"
                        onClick={() => handleCategoryToggle(cat._id)}
                        className={`btn btn-xs transition rounded-full ${
                          isSelected
                            ? 'btn-primary shadow-xs font-bold'
                            : 'btn-outline border-base-300 text-base-content/80 hover:bg-base-300'
                        }`}
                      >
                        {isSelected && <span className="mr-0.5 font-black">✓</span>}
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              )}
              <span className="text-[11px] text-base-content/50 px-1">
                Select one or more categories that match your events.
              </span>
            </div>

            {/* Location Section */}
            <div className="space-y-4 pt-2 border-t border-base-300/60">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-base-content">
                  Headquarters / Operating Location
                </h3>
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={detectingGps}
                  className="btn btn-ghost btn-xs border border-base-300 text-primary flex items-center gap-1"
                  title="Detect GPS coordinates"
                >
                  {detectingGps ? (
                    <span className="loading loading-spinner loading-xs"></span>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  )}
                  <span>Detect GPS</span>
                </button>
              </div>

              {gpsError && (
                <div className="alert alert-warning py-1.5 px-3 text-[11px]">
                  {gpsError}
                </div>
              )}

              {/* City & Address */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="form-control space-y-1">
                  <label className="label py-0">
                    <span className="label-text font-bold text-xs">
                      City <span className="text-error">*</span>
                    </span>
                  </label>
                  <input
                    type="text"
                    name="city"
                    required
                    placeholder="e.g. San Francisco, New York, Dhaka"
                    value={formData.city}
                    onChange={handleInputChange}
                    className="input input-bordered input-sm w-full"
                  />
                </div>

                <div className="form-control space-y-1">
                  <label className="label py-0">
                    <span className="label-text font-bold text-xs">Street Address / Venue Base</span>
                  </label>
                  <input
                    type="text"
                    name="address"
                    placeholder="e.g. 100 Market St, Suite 400"
                    value={formData.address}
                    onChange={handleInputChange}
                    className="input input-bordered input-sm w-full"
                  />
                </div>
              </div>

              {/* Coordinates (Latitude & Longitude) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="form-control space-y-1">
                  <label className="label py-0">
                    <span className="label-text font-medium text-xs">Latitude (Optional)</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    name="lat"
                    placeholder="e.g. 37.7749"
                    value={formData.location.lat}
                    onChange={handleLocationChange}
                    className="input input-bordered input-sm w-full font-mono text-xs"
                  />
                </div>

                <div className="form-control space-y-1">
                  <label className="label py-0">
                    <span className="label-text font-medium text-xs">Longitude (Optional)</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    name="lng"
                    placeholder="e.g. -122.4194"
                    value={formData.location.lng}
                    onChange={handleLocationChange}
                    className="input input-bordered input-sm w-full font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Navigation Buttons */}
            <div className="flex items-center justify-between pt-4 border-t border-base-300">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="btn btn-ghost btn-sm flex items-center gap-1"
              >
                <span>&larr;</span>
                <span>Back to Step 1</span>
              </button>

              <button type="submit" className="btn btn-primary btn-sm flex items-center gap-1.5">
                <span>Next: Review &amp; Submit</span>
                <span>&rarr;</span>
              </button>
            </div>
          </form>
        )}

        {/* ================================================================= */}
        {/* STEP 3: REVIEW AND SUBMIT */}
        {/* ================================================================= */}
        {step === 3 && (
          <form onSubmit={handleSubmitApplication} className="card-body p-6 sm:p-8 space-y-5">
            <div className="border-b border-base-300 pb-3">
              <h2 className="text-lg font-bold">Step 3: Review &amp; Submit Application</h2>
              <p className="text-xs text-base-content/60 mt-0.5">
                Verify all information before submitting your profile for administrative verification.
              </p>
            </div>

            {/* Summary Review Cards */}
            <div className="space-y-3">
              {/* Business Info Review */}
              <div className="bg-base-200/50 p-4 rounded-xl border border-base-300/70 space-y-2 text-xs">
                <div className="flex items-center justify-between border-b border-base-300/50 pb-1.5">
                  <span className="font-bold text-xs uppercase tracking-wider text-base-content/70">
                    Business Information
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="btn btn-ghost btn-xs text-primary font-bold"
                  >
                    Edit &rarr;
                  </button>
                </div>
                <div>
                  <span className="text-base-content/60 block text-[11px]">Business Name</span>
                  <span className="font-bold text-sm text-base-content">{formData.businessName}</span>
                </div>
                {formData.description ? (
                  <div>
                    <span className="text-base-content/60 block text-[11px]">Overview</span>
                    <p className="text-base-content/80 mt-0.5 leading-relaxed">{formData.description}</p>
                  </div>
                ) : (
                  <span className="text-base-content/50 italic text-[11px]">No bio provided</span>
                )}
              </div>

              {/* Categories & Location Review */}
              <div className="bg-base-200/50 p-4 rounded-xl border border-base-300/70 space-y-2 text-xs">
                <div className="flex items-center justify-between border-b border-base-300/50 pb-1.5">
                  <span className="font-bold text-xs uppercase tracking-wider text-base-content/70">
                    Categories &amp; Headquarters
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="btn btn-ghost btn-xs text-primary font-bold"
                  >
                    Edit &rarr;
                  </button>
                </div>

                <div>
                  <span className="text-base-content/60 block text-[11px] mb-1">
                    Event Categories ({formData.categories.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {formData.categories.map((catId) => {
                      const matched = availableCategories.find((c) => c._id === catId);
                      return (
                        <span key={catId} className="badge badge-primary badge-sm font-medium">
                          {matched ? matched.name : 'Category'}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div>
                    <span className="text-base-content/60 block text-[11px]">City</span>
                    <span className="font-semibold text-base-content">{formData.city}</span>
                  </div>
                  <div>
                    <span className="text-base-content/60 block text-[11px]">Address</span>
                    <span className="font-medium text-base-content">{formData.address || '—'}</span>
                  </div>
                </div>

                {(formData.location.lat || formData.location.lng) && (
                  <div>
                    <span className="text-base-content/60 block text-[11px]">Geographic Coordinates</span>
                    <span className="font-mono text-[11px] text-base-content/70">
                      Lat: {formData.location.lat || 'N/A'}, Lng: {formData.location.lng || 'N/A'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Terms & Certification Checkbox */}
            <div className="form-control bg-base-200/40 p-3.5 rounded-xl border border-base-300/60">
              <label className="cursor-pointer flex items-start gap-3">
                <input
                  type="checkbox"
                  required
                  checked={agreedToTerms}
                  onChange={(e) => {
                    setAgreedToTerms(e.target.checked);
                    setFormError(null);
                  }}
                  className="checkbox checkbox-primary checkbox-sm mt-0.5"
                />
                <span className="label-text text-xs text-base-content/80 leading-relaxed">
                  I certify that all details provided in this registration form are truthful and accurate. I understand that my organizer application will be reviewed by an administrator before hosting permissions are enabled.
                </span>
              </label>
            </div>

            {/* Submit Action Buttons */}
            <div className="flex items-center justify-between pt-4 border-t border-base-300">
              <button
                type="button"
                onClick={() => setStep(2)}
                disabled={submitting}
                className="btn btn-ghost btn-sm flex items-center gap-1"
              >
                <span>&larr;</span>
                <span>Back to Step 2</span>
              </button>

              <button
                type="submit"
                disabled={submitting || !agreedToTerms}
                className="btn btn-primary btn-sm flex items-center gap-1.5 shadow-sm"
              >
                {submitting ? (
                  <>
                    <span className="loading loading-spinner loading-xs"></span>
                    <span>Submitting Application...</span>
                  </>
                ) : (
                  <>
                    <span>Submit Organizer Application</span>
                    <span>✓</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

