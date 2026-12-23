import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import OrganizerShell from '../components/organizer/OrganizerShell';
import {
  SETTING_META,
  formatTaka,
  resolveUploadUrl,
} from '../utils/packageHelpers';

function PackageCard({
  pkg,
  coverUrl,
  imageFailed,
  isToggling,
  onImageError,
  onToggleStatus,
  onRequestDelete,
}) {
  const settingKey = (pkg.setting || 'both').toLowerCase();
  const settingBadge = SETTING_META[settingKey] || SETTING_META.both;
  const categoryName = pkg.category?.name || 'Uncategorized';

  return (
    <article className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 overflow-hidden flex flex-col transition hover:shadow-[0_6px_20px_rgba(79,70,229,0.10)]">
      {/* Cover Photo */}
      <div className="relative h-48 bg-slate-100 overflow-hidden">
        {coverUrl && !imageFailed ? (
          <img
            src={coverUrl}
            alt={pkg.name}
            onError={() => onImageError(pkg._id)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 bg-gradient-to-br from-slate-100 to-slate-200/70">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mb-1.5 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-xs font-medium text-slate-400">No Cover Photo</span>
          </div>
        )}

        {/* Setting Badge */}
        <span
          className={`absolute top-3 right-3 inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border backdrop-blur-xs ${settingBadge.className}`}
        >
          {settingBadge.label}
        </span>
      </div>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-[#4F46E5]">
              {categoryName}
            </span>
          </div>

          <h2 className="text-lg font-bold text-slate-900 leading-snug line-clamp-2">
            {pkg.name}
          </h2>

          <div className="flex flex-wrap items-baseline justify-between gap-2 pt-1">
            <p className="text-xl font-extrabold text-[#4F46E5]">
              {formatTaka(pkg.price)}
            </p>
            <p className="text-xs font-medium text-slate-500 flex items-center gap-1">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-[#EC4899]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span>
                {pkg.capacity
                  ? `Up to ${Number(pkg.capacity).toLocaleString('en-US')} guests`
                  : 'Flexible capacity'}
              </span>
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="toggle toggle-sm checked:bg-[#4F46E5] checked:border-[#4F46E5] checked:text-white"
              checked={Boolean(pkg.isActive)}
              disabled={isToggling}
              onChange={() => onToggleStatus(pkg)}
              aria-label={`Toggle active status for ${pkg.name}`}
            />
            <span className="text-xs font-medium text-slate-600">
              {isToggling ? 'Updating...' : pkg.isActive ? 'Active' : 'Inactive'}
            </span>
          </label>

          <div className="flex items-center gap-2">
            <Link
              to={`/organizer/packages/${pkg._id}/edit`}
              className="btn btn-sm bg-white border border-slate-200 hover:border-[#4F46E5] hover:bg-indigo-50 text-slate-700 hover:text-[#4F46E5] rounded-lg font-medium"
            >
              Edit
            </Link>
            <button
              type="button"
              onClick={() => onRequestDelete(pkg)}
              className="btn btn-sm bg-white border border-pink-200 hover:bg-[#EC4899] hover:border-[#EC4899] text-[#EC4899] hover:text-white rounded-lg font-medium"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

const fetchPackagesAndCategories = async () => {
  const [packagesRes, categoriesRes] = await Promise.all([
    api.get('/packages/mine'),
    api.get('/categories'),
  ]);
  return {
    packages: packagesRes.data?.packages || [],
    categories: categoriesRes.data?.categories || [],
  };
};

export default function OrganizerPackages() {
  const [packages, setPackages] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [togglingIds, setTogglingIds] = useState({});
  const [failedImages, setFailedImages] = useState({});

  const [packageToDelete, setPackageToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadInitialData = useCallback(async () => {
    try {
      const data = await fetchPackagesAndCategories();
      setPackages(data.packages);
      setCategories(data.categories);
      setError('');
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Unable to load your service packages. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchPackagesAndCategories()
      .then((data) => {
        if (cancelled) return;
        setPackages(data.packages);
        setCategories(data.categories);
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err.response?.data?.message ||
            'Unable to load your service packages. Please try again.'
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleRetry = () => {
    setLoading(true);
    setError('');
    loadInitialData();
  };

  const filteredPackages = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return packages.filter((pkg) => {
      const matchesName = !query || (pkg.name || '').toLowerCase().includes(query);
      const pkgCategoryId = pkg.category?._id || pkg.category || '';
      const matchesCategory =
        !selectedCategory || String(pkgCategoryId) === String(selectedCategory);
      return matchesName && matchesCategory;
    });
  }, [packages, searchQuery, selectedCategory]);

  const handleToggleStatus = async (pkg) => {
    const packageId = pkg._id;
    setActionError('');
    setTogglingIds((prev) => ({ ...prev, [packageId]: true }));

    try {
      const res = await api.patch(`/packages/${packageId}/status`, {
        isActive: !pkg.isActive,
      });
      const updatedIsActive = res.data?.package?.isActive;

      // Preserve populated category object since PATCH /:id/status returns unpopulated category ID
      setPackages((prev) =>
        prev.map((item) =>
          item._id === packageId
            ? {
                ...item,
                isActive:
                  updatedIsActive !== undefined ? updatedIsActive : !item.isActive,
              }
            : item
        )
      );
    } catch (err) {
      setActionError(
        err.response?.data?.message || 'Failed to update package status.'
      );
    } finally {
      setTogglingIds((prev) => ({ ...prev, [packageId]: false }));
    }
  };

  const handleConfirmDelete = async () => {
    if (!packageToDelete) return;
    setDeleting(true);
    setActionError('');

    try {
      await api.delete(`/packages/${packageToDelete._id}`);
      setPackages((prev) =>
        prev.filter((item) => item._id !== packageToDelete._id)
      );
      setPackageToDelete(null);
    } catch (err) {
      setActionError(
        err.response?.data?.message || 'Failed to delete service package.'
      );
      setPackageToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleImageError = (packageId) => {
    setFailedImages((prev) => ({ ...prev, [packageId]: true }));
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('');
  };

  return (
    <OrganizerShell activeKey="packages">
      <div className="space-y-6">
        {/* Top Row: Title, Search, Category Filter, Add New Package */}
        <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5 sm:p-6">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                My Service Packages
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Create, organize, and manage your packages priced in Taka (৳).
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {/* Search Box */}
              <label className="input input-bordered bg-slate-50 border-slate-200 focus-within:border-[#4F46E5] focus-within:outline-none rounded-[12px] flex items-center gap-2 w-full sm:w-56">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search packages..."
                  aria-label="Search packages by name"
                  className="grow text-sm text-slate-800 placeholder:text-slate-400"
                />
              </label>

              {/* Category Dropdown */}
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label="Filter packages by category"
                className="select select-bordered bg-slate-50 border-slate-200 focus:border-[#4F46E5] focus:outline-none rounded-[12px] text-sm text-slate-700 w-full sm:w-48"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              {/* Add New Package Button */}
              <Link
                to="/organizer/packages/new"
                className="btn bg-[#4F46E5] hover:bg-[#4338CA] text-white border-none rounded-[12px] font-semibold px-5 shadow-sm whitespace-nowrap"
              >
                + Add New Package
              </Link>
            </div>
          </div>
        </div>

        {/* Action Error Alert (Toggle/Delete) */}
        {actionError && (
          <div role="alert" className="alert alert-error rounded-[12px] shadow-sm text-white">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-sm font-medium">{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError('')}
              className="btn btn-xs btn-ghost text-white"
              aria-label="Dismiss error"
            >
              ✕
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-16 flex flex-col items-center justify-center gap-3">
            <span className="loading loading-spinner loading-lg text-[#4F46E5]"></span>
            <p className="text-sm font-medium text-slate-500">
              Loading your service packages...
            </p>
          </div>
        ) : error ? (
          /* Initial Fetch Error State */
          <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-rose-200 p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-slate-900">
                Could not load packages
              </h2>
              <p className="text-sm text-slate-600">{error}</p>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              className="btn btn-sm bg-[#4F46E5] hover:bg-[#4338CA] text-white border-none rounded-[12px]"
            >
              Try Again
            </button>
          </div>
        ) : packages.length === 0 ? (
          /* Empty State when organizer has no packages yet */
          <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-12 sm:p-16 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-indigo-50 text-[#4F46E5] flex items-center justify-center mx-auto">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-slate-900">
                Create your first package
              </h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Showcase your event offerings with photos, capacity, and pricing in Taka (৳) so clients can book your services.
              </p>
            </div>
            <div>
              <Link
                to="/organizer/packages/new"
                className="btn bg-[#4F46E5] hover:bg-[#4338CA] text-white border-none rounded-[12px] font-semibold px-6"
              >
                + Add New Package
              </Link>
            </div>
          </div>
        ) : filteredPackages.length === 0 ? (
          /* Filtered Empty State */
          <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-pink-50 text-[#EC4899] flex items-center justify-center mx-auto">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-slate-900">
                No matching packages
              </h2>
              <p className="text-sm text-slate-500">
                Try adjusting your search keyword or category filter.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              className="btn btn-sm bg-white border border-slate-200 hover:border-[#4F46E5] text-slate-700 rounded-[12px]"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          /* Package Cards Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredPackages.map((pkg) => (
              <PackageCard
                key={pkg._id}
                pkg={pkg}
                coverUrl={resolveUploadUrl(pkg.images?.[0])}
                imageFailed={Boolean(failedImages[pkg._id])}
                isToggling={Boolean(togglingIds[pkg._id])}
                onImageError={handleImageError}
                onToggleStatus={handleToggleStatus}
                onRequestDelete={setPackageToDelete}
              />
            ))}
          </div>
        )}
      </div>

      {/* DaisyUI Delete Confirmation Modal */}
      {packageToDelete && (
        <div
          className="modal modal-open"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-package-modal-title"
        >
          <div className="modal-box bg-white rounded-[12px] shadow-xl border border-slate-100 max-w-md">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-pink-50 text-[#EC4899] flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>
              <div>
                <h3
                  id="delete-package-modal-title"
                  className="font-bold text-lg text-slate-900"
                >
                  Delete Service Package
                </h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Are you sure you want to delete{' '}
                  <span className="font-semibold text-slate-900">
                    &ldquo;{packageToDelete.name}&rdquo;
                  </span>
                  ? This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="modal-action mt-6">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPackageToDelete(null)}
                className="btn btn-sm bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-[12px]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="btn btn-sm bg-[#EC4899] hover:bg-pink-600 text-white border-none rounded-[12px] min-w-[110px]"
              >
                {deleting ? (
                  <span className="loading loading-spinner loading-xs"></span>
                ) : (
                  'Delete Package'
                )}
              </button>
            </div>
          </div>
          <div
            className="modal-backdrop bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => !deleting && setPackageToDelete(null)}
          />
        </div>
      )}
    </OrganizerShell>
  );
}
