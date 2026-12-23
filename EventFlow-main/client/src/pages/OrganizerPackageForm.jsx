import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import OrganizerShell from '../components/organizer/OrganizerShell';
import {
  SETTING_OPTIONS,
  resolveUploadUrl,
} from '../utils/packageHelpers';

const MAX_IMAGES = 8;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const validatePackageFields = ({ name, category, price, capacity }) => {
  const errors = {};

  if (!name.trim()) {
    errors.name = 'Package name is required.';
  }
  if (!category) {
    errors.category = 'Please select a category.';
  }
  if (price === '' || price === null || Number.isNaN(Number(price)) || Number(price) < 0) {
    errors.price = 'Please enter a valid non-negative price in ৳.';
  }
  if (capacity !== '' && capacity !== null) {
    const parsedCapacity = Number(capacity);
    if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1) {
      errors.capacity = 'Maximum guests must be a whole number of at least 1.';
    }
  }

  return errors;
};

export default function OrganizerPackageForm() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [loadingPage, setLoadingPage] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Form fields
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [capacity, setCapacity] = useState('');
  const [setting, setSetting] = useState('both');
  const [inclusions, setInclusions] = useState([]);
  const [inclusionInput, setInclusionInput] = useState('');

  // Images
  const [existingImages, setExistingImages] = useState([]);
  const [newImages, setNewImages] = useState([]); // [{ id, file, previewUrl }]
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);
  const objectUrlsRef = useRef(new Set());

  // YouTube videos
  const [youtubeVideos, setYoutubeVideos] = useState([]);
  const [youtubeInput, setYoutubeInput] = useState('');
  const [fetchingPreview, setFetchingPreview] = useState(false);
  const [youtubeError, setYoutubeError] = useState('');

  // Validation & submission state
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const redirectTimerRef = useRef(null);

  // Revoke any created preview object URLs and redirect timer on unmount
  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  // Load categories and (in edit mode) existing package details
  useEffect(() => {
    let cancelled = false;

    const loadFormData = async () => {
      try {
        const requests = [api.get('/categories')];
        if (id) {
          requests.push(api.get(`/packages/${id}`));
        }

        const [catRes, pkgRes] = await Promise.all(requests);
        if (cancelled) return;

        setCategories(catRes.data?.categories || []);

        if (id && pkgRes) {
          const pkg = pkgRes.data?.package;
          if (!pkg) {
            setLoadError('Service package not found.');
            return;
          }
          setName(pkg.name || '');
          setCategory(pkg.category?._id || pkg.category || '');
          setDescription(pkg.description || '');
          setPrice(pkg.price !== undefined && pkg.price !== null ? String(pkg.price) : '');
          setCapacity(
            pkg.capacity !== undefined && pkg.capacity !== null ? String(pkg.capacity) : ''
          );
          setSetting(pkg.setting || 'both');
          setInclusions(Array.isArray(pkg.inclusions) ? pkg.inclusions : []);
          setExistingImages(Array.isArray(pkg.images) ? pkg.images : []);
          setYoutubeVideos(Array.isArray(pkg.youtubeVideos) ? pkg.youtubeVideos : []);
        }
        setLoadError('');
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err.response?.data?.message ||
            'Unable to load form details. Please try again.'
        );
      } finally {
        if (!cancelled) {
          setLoadingPage(false);
        }
      }
    };

    loadFormData();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const clearFieldError = (field) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  // Inclusions chip handlers
  const handleInclusionKeyDown = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();

    const trimmed = inclusionInput.trim();
    if (!trimmed) return;

    const alreadyExists = inclusions.some(
      (item) => item.toLowerCase() === trimmed.toLowerCase()
    );
    if (!alreadyExists) {
      setInclusions((prev) => [...prev, trimmed]);
    }
    setInclusionInput('');
  };

  const handleRemoveInclusion = (itemToRemove) => {
    setInclusions((prev) => prev.filter((item) => item !== itemToRemove));
  };

  // Image upload & preview handlers
  const processSelectedFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    clearFieldError('images');
    const totalCurrent = existingImages.length + newImages.length;
    const remainingSlots = MAX_IMAGES - totalCurrent;

    if (remainingSlots <= 0) {
      setFieldErrors((prev) => ({
        ...prev,
        images: `You can upload a maximum of ${MAX_IMAGES} images per package.`,
      }));
      return;
    }

    const accepted = [];
    let fileError = '';

    for (const file of incoming) {
      if (accepted.length >= remainingSlots) {
        fileError = `Maximum ${MAX_IMAGES} images allowed. Extra files were skipped.`;
        break;
      }
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        fileError = 'Only JPG, JPEG, PNG, and WebP images are supported.';
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        fileError = `Each image must be 5MB or smaller ("${file.name}" was skipped).`;
        continue;
      }

      const previewUrl = URL.createObjectURL(file);
      objectUrlsRef.current.add(previewUrl);
      accepted.push({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl,
      });
    }

    if (accepted.length > 0) {
      setNewImages((prev) => [...prev, ...accepted]);
    }
    if (fileError) {
      setFieldErrors((prev) => ({ ...prev, images: fileError }));
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    processSelectedFiles(e.dataTransfer.files);
  };

  const handleRemoveExistingImage = (filename) => {
    clearFieldError('images');
    setExistingImages((prev) => prev.filter((img) => img.filename !== filename));
  };

  const handleRemoveNewImage = (imageId) => {
    clearFieldError('images');
    setNewImages((prev) => {
      const target = prev.find((item) => item.id === imageId);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        objectUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((item) => item.id !== imageId);
    });
  };

  // YouTube preview handler
  const handleAddYouTubeVideo = async () => {
    const trimmedUrl = youtubeInput.trim();
    setYoutubeError('');

    if (!trimmedUrl) {
      setYoutubeError('Please paste a YouTube video link.');
      return;
    }

    setFetchingPreview(true);
    try {
      const res = await api.post('/packages/youtube-preview', { url: trimmedUrl });
      const video = res.data?.video;

      if (!video || !video.videoId) {
        setYoutubeError('Could not load video details for this link.');
        return;
      }

      const alreadyAdded = youtubeVideos.some((v) => v.videoId === video.videoId);
      if (alreadyAdded) {
        setYoutubeError('This YouTube video has already been added.');
        return;
      }

      setYoutubeVideos((prev) => [...prev, video]);
      setYoutubeInput('');
    } catch (err) {
      setYoutubeError(
        err.response?.data?.message ||
          'Invalid YouTube link or unable to fetch video preview.'
      );
    } finally {
      setFetchingPreview(false);
    }
  };

  const handleRemoveYouTubeVideo = (videoId) => {
    setYoutubeVideos((prev) => prev.filter((v) => v.videoId !== videoId));
  };

  // Form submit handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSuccessMessage('');

    const validationErrors = validatePackageFields({
      name,
      category,
      price,
      capacity,
    });

    if (existingImages.length + newImages.length > MAX_IMAGES) {
      validationErrors.images = `Maximum ${MAX_IMAGES} images allowed.`;
    }

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    setFieldErrors({});
    setSaving(true);

    try {
      const payload = new FormData();
      payload.append('name', name.trim());
      payload.append('category', category);
      payload.append('description', description.trim());
      payload.append('price', String(Number(price)));
      payload.append('capacity', capacity === '' ? '' : String(Number(capacity)));
      payload.append('setting', setting);
      payload.append('inclusions', JSON.stringify(inclusions));
      payload.append('youtubeVideos', JSON.stringify(youtubeVideos));

      if (isEditMode) {
        payload.append(
          'existingImages',
          JSON.stringify(existingImages.map((img) => img.filename))
        );
      }

      newImages.forEach((imgItem) => {
        payload.append('images', imgItem.file);
      });

      const config = {
        headers: { 'Content-Type': 'multipart/form-data' },
      };

      if (isEditMode) {
        await api.put(`/packages/${id}`, payload, config);
        setSuccessMessage('Package updated successfully! Redirecting to My Packages...');
      } else {
        await api.post('/packages', payload, config);
        setSuccessMessage('Package created successfully! Redirecting to My Packages...');
      }

      redirectTimerRef.current = setTimeout(() => {
        navigate('/organizer/packages');
      }, 900);
    } catch (err) {
      setSubmitError(
        err.response?.data?.message ||
          'Unable to save package. Please check your inputs and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const totalImagesCount = existingImages.length + newImages.length;

  return (
    <OrganizerShell activeKey="packages">
      <div className="space-y-6 pb-8">
        {/* Page Header */}
        <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5 sm:p-6">
          <Link
            to="/organizer/packages"
            className="text-xs font-semibold text-[#4F46E5] hover:underline inline-flex items-center gap-1 mb-2"
          >
            &larr; Back to My Packages
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {isEditMode ? 'Edit Package' : 'Add New Package'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isEditMode
              ? 'Update your service details, pricing in Taka (৳), inclusions, and media.'
              : 'Fill out the details below to publish a new service package in Taka (৳).'}
          </p>
        </div>

        {/* Loading State */}
        {loadingPage ? (
          <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-16 flex flex-col items-center justify-center gap-3">
            <span className="loading loading-spinner loading-lg text-[#4F46E5]"></span>
            <p className="text-sm font-medium text-slate-500">
              {isEditMode ? 'Loading package details...' : 'Loading package form...'}
            </p>
          </div>
        ) : loadError ? (
          <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-rose-200 p-8 text-center space-y-4">
            <p className="text-base font-bold text-slate-900">Unable to open package</p>
            <p className="text-sm text-rose-600">{loadError}</p>
            <Link
              to="/organizer/packages"
              className="btn btn-sm bg-[#4F46E5] hover:bg-[#4338CA] text-white border-none rounded-[12px]"
            >
              Return to My Packages
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            {/* Section 1: Basic Info */}
            <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5 sm:p-6 space-y-5">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-900">
                  1. Basic Info
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Give your package a clear title, event category, and overview.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Package Name */}
                <div className="form-control w-full">
                  <label htmlFor="pkg-name" className="label pt-0">
                    <span className="label-text text-sm font-semibold text-slate-700">
                      Package Name <span className="text-rose-500">*</span>
                    </span>
                  </label>
                  <input
                    id="pkg-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      clearFieldError('name');
                    }}
                    placeholder="e.g., Royal Wedding Complete Decor"
                    className={`input input-bordered w-full bg-slate-50 rounded-[12px] text-sm text-slate-900 focus:outline-none ${
                      fieldErrors.name
                        ? 'border-rose-500 focus:border-rose-500'
                        : 'border-slate-200 focus:border-[#4F46E5]'
                    }`}
                  />
                  {fieldErrors.name && (
                    <p className="text-xs text-rose-600 font-medium mt-1.5">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                {/* Category Dropdown */}
                <div className="form-control w-full">
                  <label htmlFor="pkg-category" className="label pt-0">
                    <span className="label-text text-sm font-semibold text-slate-700">
                      Category <span className="text-rose-500">*</span>
                    </span>
                  </label>
                  <select
                    id="pkg-category"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      clearFieldError('category');
                    }}
                    className={`select select-bordered w-full bg-slate-50 rounded-[12px] text-sm text-slate-900 focus:outline-none ${
                      fieldErrors.category
                        ? 'border-rose-500 focus:border-rose-500'
                        : 'border-slate-200 focus:border-[#4F46E5]'
                    }`}
                  >
                    <option value="">Select a category...</option>
                    {categories.map((cat) => (
                      <option key={cat._id} value={cat._id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.category && (
                    <p className="text-xs text-rose-600 font-medium mt-1.5">
                      {fieldErrors.category}
                    </p>
                  )}
                </div>
              </div>

              {/* Description */}
              <div className="form-control w-full">
                <label htmlFor="pkg-description" className="label pt-0">
                  <span className="label-text text-sm font-semibold text-slate-700">
                    Description
                  </span>
                </label>
                <textarea
                  id="pkg-description"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the theme, setup scope, team support, and experience included in this package..."
                  className="textarea textarea-bordered w-full bg-slate-50 border-slate-200 focus:border-[#4F46E5] focus:outline-none rounded-[12px] text-sm text-slate-900 leading-relaxed"
                />
              </div>
            </div>

            {/* Section 2: Pricing and Capacity */}
            <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5 sm:p-6 space-y-5">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-900">
                  2. Pricing and Capacity
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Set your package rate in Taka (৳), guest limit, and venue setting.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Price in Taka */}
                <div className="form-control w-full">
                  <label htmlFor="pkg-price" className="label pt-0">
                    <span className="label-text text-sm font-semibold text-slate-700">
                      Price (৳) <span className="text-rose-500">*</span>
                    </span>
                  </label>
                  <label
                    className={`input input-bordered bg-slate-50 rounded-[12px] flex items-center gap-2 focus-within:outline-none ${
                      fieldErrors.price
                        ? 'border-rose-500 focus-within:border-rose-500'
                        : 'border-slate-200 focus-within:border-[#4F46E5]'
                    }`}
                  >
                    <span className="font-bold text-[#4F46E5]">৳</span>
                    <input
                      id="pkg-price"
                      type="number"
                      min="0"
                      step="1"
                      value={price}
                      onChange={(e) => {
                        setPrice(e.target.value);
                        clearFieldError('price');
                      }}
                      placeholder="250000"
                      className="grow text-sm text-slate-900"
                    />
                  </label>
                  {fieldErrors.price && (
                    <p className="text-xs text-rose-600 font-medium mt-1.5">
                      {fieldErrors.price}
                    </p>
                  )}
                </div>

                {/* Maximum Guests */}
                <div className="form-control w-full">
                  <label htmlFor="pkg-capacity" className="label pt-0">
                    <span className="label-text text-sm font-semibold text-slate-700">
                      Maximum Guests
                    </span>
                  </label>
                  <input
                    id="pkg-capacity"
                    type="number"
                    min="1"
                    step="1"
                    value={capacity}
                    onChange={(e) => {
                      setCapacity(e.target.value);
                      clearFieldError('capacity');
                    }}
                    placeholder="e.g., 500"
                    className={`input input-bordered w-full bg-slate-50 rounded-[12px] text-sm text-slate-900 focus:outline-none ${
                      fieldErrors.capacity
                        ? 'border-rose-500 focus:border-rose-500'
                        : 'border-slate-200 focus:border-[#4F46E5]'
                    }`}
                  />
                  {fieldErrors.capacity && (
                    <p className="text-xs text-rose-600 font-medium mt-1.5">
                      {fieldErrors.capacity}
                    </p>
                  )}
                </div>
              </div>

              {/* Indoor / Outdoor / Both Selector (Three Selectable Buttons) */}
              <div className="space-y-2">
                <span className="text-sm font-semibold text-slate-700 block">
                  Venue Setting
                </span>
                <div className="grid grid-cols-3 gap-3 max-w-md" role="group" aria-label="Venue setting">
                  {SETTING_OPTIONS.map((option) => {
                    const selected = setting === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setSetting(option.value)}
                        aria-pressed={selected}
                        className={`btn rounded-[12px] font-semibold text-sm transition ${
                          selected
                            ? 'bg-[#4F46E5] hover:bg-[#4338CA] text-white border-[#4F46E5] shadow-sm'
                            : 'bg-slate-50 hover:bg-indigo-50 text-slate-700 border-slate-200 hover:border-[#4F46E5]'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Section 3: What's Included */}
            <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5 sm:p-6 space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-900">
                  3. What&apos;s Included
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Type an item (such as Decoration or Catering) and press Enter to add it as a chip.
                </p>
              </div>

              <div className="form-control w-full">
                <input
                  type="text"
                  value={inclusionInput}
                  onChange={(e) => setInclusionInput(e.target.value)}
                  onKeyDown={handleInclusionKeyDown}
                  placeholder="Type an item and press Enter (e.g., Stage Decoration)"
                  aria-label="Add an inclusion item and press Enter"
                  className="input input-bordered w-full bg-slate-50 border-slate-200 focus:border-[#4F46E5] focus:outline-none rounded-[12px] text-sm text-slate-900"
                />
              </div>

              {inclusions.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {inclusions.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-indigo-50 text-[#4F46E5] border border-indigo-200"
                    >
                      <span>{item}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveInclusion(item)}
                        aria-label={`Remove ${item}`}
                        className="w-4 h-4 rounded-full inline-flex items-center justify-center hover:bg-[#EC4899] hover:text-white text-[#4F46E5] transition"
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Section 4: Photos and Videos */}
            <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5 sm:p-6 space-y-6">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-900">
                  4. Photos and Videos
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upload up to 8 package photos and attach YouTube highlight videos.
                </p>
              </div>

              {/* Drag-and-drop Photo Upload */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-700">
                    Package Photos
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {totalImagesCount} / {MAX_IMAGES} images
                  </span>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`border-2 border-dashed rounded-[12px] p-6 sm:p-8 text-center cursor-pointer transition ${
                    isDragging
                      ? 'border-[#4F46E5] bg-indigo-50/70'
                      : 'border-slate-300 bg-slate-50/60 hover:border-[#4F46E5] hover:bg-indigo-50/30'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      processSelectedFiles(e.target.files);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <div className="w-12 h-12 rounded-full bg-indigo-50 text-[#4F46E5] flex items-center justify-center mx-auto mb-3">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                  </div>
                  <p className="text-sm font-semibold text-slate-800">
                    Drag and drop images here, or{' '}
                    <span className="text-[#4F46E5] underline">browse files</span>
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    JPG, PNG, or WebP &bull; Max 5MB per image &bull; Up to 8 photos
                  </p>
                </div>

                {fieldErrors.images && (
                  <p className="text-xs text-rose-600 font-medium">
                    {fieldErrors.images}
                  </p>
                )}

                {/* Thumbnail Previews (Existing + Newly Uploaded) */}
                {(existingImages.length > 0 || newImages.length > 0) && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    {existingImages.map((img) => (
                      <div
                        key={img.filename}
                        className="relative group rounded-[12px] overflow-hidden border border-slate-200 bg-slate-100 aspect-4/3"
                      >
                        <img
                          src={resolveUploadUrl(img)}
                          alt={img.filename}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveExistingImage(img.filename)}
                          aria-label={`Remove existing image ${img.filename}`}
                          className="absolute top-2 right-2 w-6 h-6 rounded-full bg-slate-900/75 hover:bg-[#EC4899] text-white text-xs font-bold flex items-center justify-center shadow-sm transition"
                        >
                          &times;
                        </button>
                      </div>
                    ))}

                    {newImages.map((item) => (
                      <div
                        key={item.id}
                        className="relative group rounded-[12px] overflow-hidden border border-indigo-200 bg-slate-100 aspect-4/3"
                      >
                        <img
                          src={item.previewUrl}
                          alt={item.file.name}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveNewImage(item.id)}
                          aria-label={`Remove selected image ${item.file.name}`}
                          className="absolute top-2 right-2 w-6 h-6 rounded-full bg-slate-900/75 hover:bg-[#EC4899] text-white text-xs font-bold flex items-center justify-center shadow-sm transition"
                        >
                          &times;
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* YouTube Links Input & Previews */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <label htmlFor="pkg-youtube" className="text-sm font-semibold text-slate-700 block">
                  YouTube Videos
                </label>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    id="pkg-youtube"
                    type="text"
                    value={youtubeInput}
                    onChange={(e) => {
                      setYoutubeInput(e.target.value);
                      if (youtubeError) setYoutubeError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddYouTubeVideo();
                      }
                    }}
                    placeholder="Paste a YouTube link (e.g., https://www.youtube.com/watch?v=...)"
                    className={`input input-bordered flex-1 bg-slate-50 rounded-[12px] text-sm text-slate-900 focus:outline-none ${
                      youtubeError
                        ? 'border-rose-500 focus:border-rose-500'
                        : 'border-slate-200 focus:border-[#4F46E5]'
                    }`}
                  />
                  <button
                    type="button"
                    disabled={fetchingPreview}
                    onClick={handleAddYouTubeVideo}
                    className="btn bg-[#EC4899] hover:bg-pink-600 text-white border-none rounded-[12px] font-semibold px-5 min-w-[92px]"
                  >
                    {fetchingPreview ? (
                      <span className="loading loading-spinner loading-xs"></span>
                    ) : (
                      'Add'
                    )}
                  </button>
                </div>

                {youtubeError && (
                  <p className="text-xs text-rose-600 font-medium">
                    {youtubeError}
                  </p>
                )}

                {youtubeVideos.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {youtubeVideos.map((video) => (
                      <div
                        key={video.videoId}
                        className="flex items-center gap-3 p-2.5 rounded-[12px] border border-slate-200 bg-slate-50/70"
                      >
                        <img
                          src={
                            video.thumbnail ||
                            `https://img.youtube.com/vi/${video.videoId}/hqdefault.jpg`
                          }
                          alt={video.title || 'YouTube preview'}
                          className="w-24 h-16 rounded-lg object-cover shrink-0 bg-slate-200"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-800 truncate">
                            {video.title || `Video (${video.videoId})`}
                          </p>
                          {video.duration && (
                            <span className="inline-block mt-1 px-2 py-0.5 rounded bg-slate-200/80 text-slate-700 text-[11px] font-medium">
                              {video.duration}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveYouTubeVideo(video.videoId)}
                          className="btn btn-xs bg-white border border-pink-200 text-[#EC4899] hover:bg-[#EC4899] hover:text-white hover:border-[#EC4899] rounded-lg"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Form-level Feedback Messages */}
            {submitError && (
              <div role="alert" className="alert alert-error rounded-[12px] text-white shadow-sm">
                <span className="text-sm font-medium">{submitError}</span>
              </div>
            )}

            {successMessage && (
              <div role="status" className="alert alert-success rounded-[12px] text-white shadow-sm">
                <span className="text-sm font-medium">{successMessage}</span>
              </div>
            )}

            {/* Sticky Bottom Bar */}
            <div className="sticky bottom-3 z-20 bg-white/95 backdrop-blur-xs rounded-[12px] shadow-[0_-2px_16px_rgba(15,23,42,0.08)] border border-slate-200 px-5 py-3.5 flex items-center justify-end gap-3">
              <Link
                to="/organizer/packages"
                className="btn bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-[12px] font-semibold"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving || Boolean(successMessage)}
                className="btn bg-[#4F46E5] hover:bg-[#4338CA] disabled:bg-indigo-300 text-white border-none rounded-[12px] font-semibold px-6 min-w-[145px]"
              >
                {saving ? (
                  <>
                    <span className="loading loading-spinner loading-xs"></span>
                    <span>Saving...</span>
                  </>
                ) : (
                  'Save Package'
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </OrganizerShell>
  );
}

