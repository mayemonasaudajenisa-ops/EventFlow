import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import api from '../services/api';
import ReviewsSection from '../components/ReviewsSection';
import CompareFloatingBar from '../components/CompareFloatingBar';
import { resolveUploadUrl, SETTING_META } from '../utils/packageHelpers';

export default function Discover() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Search & Filter State (synced with URL params for shareable URLs)
  const [keyword, setKeyword] = useState(searchParams.get('q') || '');
  const [eventType, setEventType] = useState(searchParams.get('eventType') || 'all');
  const [city, setCity] = useState(searchParams.get('city') || 'all');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [date, setDate] = useState(searchParams.get('date') || '');
  const [minRating, setMinRating] = useState(searchParams.get('minRating') || '0');
  const [indoorOutdoor, setIndoorOutdoor] = useState(
    searchParams.get('setting') || searchParams.get('indoorOutdoor') || 'all'
  );
  const [sortBy, setSortBy] = useState(searchParams.get('sortBy') || 'newest');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);

  // Data state
  const [packages, setPackages] = useState([]);
  const [metadata, setMetadata] = useState({
    cities: [],
    eventTypes: [],
    minSystemPrice: 0,
    maxSystemPrice: 0,
  });
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [modalTab, setModalTab] = useState('overview'); // 'overview' | 'reviews'
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [failedImages, setFailedImages] = useState({});

  // Compare List State (max 3 packages, persisted in localStorage)
  const [compareList, setCompareList] = useState(() => {
    try {
      const saved = localStorage.getItem('eventflow_compare_packages');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('eventflow_compare_packages', JSON.stringify(compareList));
  }, [compareList]);

  const toggleCompare = (pkg) => {
    setCompareList((prev) => {
      const exists = prev.find((p) => p._id === pkg._id);
      if (exists) {
        return prev.filter((p) => p._id !== pkg._id);
      }
      if (prev.length >= 3) {
        alert('You can compare a maximum of 3 packages side by side.');
        return prev;
      }
      return [...prev, pkg];
    });
  };

  const removeFromCompare = (pkgId) => {
    setCompareList((prev) => prev.filter((p) => p._id !== pkgId));
  };

  const clearCompare = () => {
    setCompareList([]);
  };

  // Fetch packages matching current search & filters
  const fetchPackages = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const params = {};
      if (keyword.trim()) params.q = keyword.trim();
      if (eventType && eventType !== 'all') params.eventType = eventType;
      if (city && city !== 'all') params.city = city;
      if (minPrice !== '') params.minPrice = minPrice;
      if (maxPrice !== '') params.maxPrice = maxPrice;
      if (date) params.date = date;
      if (minRating && Number(minRating) > 0) params.minRating = minRating;
      if (indoorOutdoor && indoorOutdoor !== 'all') params.setting = indoorOutdoor;
      if (sortBy) params.sortBy = sortBy;
      params.page = page;
      params.limit = 9;

      const res = await api.get('/discover', { params });
      if (res.data?.success) {
        setPackages(res.data.packages || []);
        setPagination({
          total: res.data.total || 0,
          pages: res.data.pages || 1,
        });
        if (res.data.metadata) {
          setMetadata(res.data.metadata);
        }
      }
    } catch (err) {
      console.error('Failed to load packages:', err);
      setError(err.response?.data?.message || 'Failed to retrieve packages. Please ensure backend is running.');
    } finally {
      setLoading(false);
    }
  }, [keyword, eventType, city, minPrice, maxPrice, date, minRating, indoorOutdoor, sortBy, page]);

  useEffect(() => {
    fetchPackages();
  }, [fetchPackages]);

  // Sync state changes with URL query parameters
  useEffect(() => {
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('q', keyword.trim());
    if (eventType !== 'all') params.set('eventType', eventType);
    if (city !== 'all') params.set('city', city);
    if (minPrice !== '') params.set('minPrice', minPrice);
    if (maxPrice !== '') params.set('maxPrice', maxPrice);
    if (date) params.set('date', date);
    if (minRating !== '0') params.set('minRating', minRating);
    if (indoorOutdoor !== 'all') params.set('setting', indoorOutdoor);
    if (sortBy !== 'newest') params.set('sortBy', sortBy);
    if (page > 1) params.set('page', page.toString());

    setSearchParams(params, { replace: true });
  }, [keyword, eventType, city, minPrice, maxPrice, date, minRating, indoorOutdoor, sortBy, page, setSearchParams]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchPackages();
  };

  const handleResetFilters = () => {
    setKeyword('');
    setEventType('all');
    setCity('all');
    setMinPrice('');
    setMaxPrice('');
    setDate('');
    setMinRating('0');
    setIndoorOutdoor('all');
    setSortBy('newest');
    setPage(1);
  };

  const hasActiveFilters =
    keyword.trim() !== '' ||
    eventType !== 'all' ||
    city !== 'all' ||
    minPrice !== '' ||
    maxPrice !== '' ||
    date !== '' ||
    minRating !== '0' ||
    indoorOutdoor !== 'all';

  const formatPrice = (amount) => {
    return new Intl.NumberFormat('en-BD', {
      style: 'currency',
      currency: 'BDT',
      maximumFractionDigits: 0,
    })
      .format(amount)
      .replace('BDT', '৳');
  };

  return (
    <div className="space-y-6">
      {/* Hero Search Header */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary/90 via-primary to-secondary p-8 sm:p-12 text-primary-content shadow-lg">
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-md">
              <span>✨ Member 2 Discovery Module</span>
              <span>&bull;</span>
              <span>Lab 5 &amp; Lab 6 Specification</span>
            </div>
            <Link
              to="/map"
              className="inline-flex items-center gap-1.5 rounded-full bg-accent text-white px-3.5 py-1 text-xs font-bold shadow-md hover:brightness-110 transition"
            >
              🗺️ Open Nearby Organizers Map (Google Maps) &rarr;
            </Link>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight">
            Discover Event Packages &amp; Services
          </h1>
          <p className="text-primary-content/90 text-sm sm:text-base max-w-2xl leading-relaxed">
            Search and filter by event type, budget, location, date availability, and verified ratings across Bangladesh.
          </p>

          {/* Search Input Bar */}
          <form onSubmit={handleSearchSubmit} className="pt-2">
            <div className="flex flex-col sm:flex-row gap-2 bg-base-100 p-2 rounded-2xl shadow-xl text-base-content">
              <div className="flex-1 flex items-center px-3 gap-2">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5 text-base-content/50 shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Search weddings, conferences, birthdays, organizers, decor..."
                  className="w-full bg-transparent border-none focus:outline-none text-sm py-2"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
                {keyword && (
                  <button
                    type="button"
                    onClick={() => {
                      setKeyword('');
                      setPage(1);
                    }}
                    className="btn btn-ghost btn-circle btn-xs text-base-content/50"
                  >
                    ✕
                  </button>
                )}
              </div>
              <button type="submit" className="btn btn-primary sm:w-auto w-full rounded-xl">
                Search Packages
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Main Content Layout: Sidebar Filters + Results Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Mobile Filter Toggle */}
        <div className="lg:hidden flex items-center justify-between bg-base-200 p-4 rounded-xl border border-base-300">
          <div className="text-sm font-semibold">
            {pagination.total} {pagination.total === 1 ? 'Package' : 'Packages'} found
          </div>
          <button
            onClick={() => setIsMobileFiltersOpen(!isMobileFiltersOpen)}
            className="btn btn-sm btn-outline flex items-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
            {isMobileFiltersOpen ? 'Hide Filters' : 'Filter & Refine'}
          </button>
        </div>

        {/* Sidebar Filters */}
        <aside
          className={`lg:col-span-1 space-y-6 ${
            isMobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="card bg-base-100 border border-base-300 shadow-sm sticky top-24">
            <div className="card-body p-5 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-base-200">
                <h2 className="card-title text-base font-bold flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                  </svg>
                  Filters
                </h2>
                {hasActiveFilters && (
                  <button
                    onClick={handleResetFilters}
                    className="text-xs text-primary font-semibold hover:underline"
                  >
                    Reset All
                  </button>
                )}
              </div>

              {/* 1. Event Type Filter */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-base-content/70 flex items-center justify-between">
                  <span>Event Type</span>
                  {eventType !== 'all' && (
                    <span className="badge badge-xs badge-primary">{eventType}</span>
                  )}
                </label>
                <select
                  className="select select-bordered select-sm w-full"
                  value={eventType}
                  onChange={(e) => {
                    setEventType(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">All Event Types</option>
                  {metadata.eventTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Budget / Price Range Filter */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-base-content/70">
                  Budget (৳ BDT)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-base-content/60 block">Min (৳)</span>
                    <input
                      type="number"
                      placeholder="0"
                      className="input input-bordered input-sm w-full text-xs"
                      value={minPrice}
                      onChange={(e) => {
                        setMinPrice(e.target.value);
                        setPage(1);
                      }}
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-base-content/60 block">Max (৳)</span>
                    <input
                      type="number"
                      placeholder={metadata.maxSystemPrice ? String(metadata.maxSystemPrice) : 'Any'}
                      className="input input-bordered input-sm w-full text-xs"
                      value={maxPrice}
                      onChange={(e) => {
                        setMaxPrice(e.target.value);
                        setPage(1);
                      }}
                    />
                  </div>
                </div>

                {/* Quick Budget Preset Pills */}
                <div className="flex flex-wrap gap-1 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMinPrice('0');
                      setMaxPrice('40000');
                      setPage(1);
                    }}
                    className={`btn btn-xs ${minPrice === '0' && maxPrice === '40000' ? 'btn-primary' : 'btn-ghost border-base-300'} text-[11px]`}
                  >
                    &lt; ৳40k
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMinPrice('40000');
                      setMaxPrice('100000');
                      setPage(1);
                    }}
                    className={`btn btn-xs ${minPrice === '40000' && maxPrice === '100000' ? 'btn-primary' : 'btn-ghost border-base-300'} text-[11px]`}
                  >
                    ৳40k - ৳100k
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMinPrice('100000');
                      setMaxPrice('');
                      setPage(1);
                    }}
                    className={`btn btn-xs ${minPrice === '100000' && maxPrice === '' ? 'btn-primary' : 'btn-ghost border-base-300'} text-[11px]`}
                  >
                    ৳100k+
                  </button>
                </div>
              </div>

              {/* 3. Location / City Filter */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-base-content/70 flex items-center justify-between">
                  <span>Location / City</span>
                  {city !== 'all' && <span className="badge badge-xs badge-secondary">{city}</span>}
                </label>
                <select
                  className="select select-bordered select-sm w-full"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">All Cities (Bangladesh)</option>
                  {metadata.cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4. Date Availability Filter */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-base-content/70 flex items-center justify-between">
                  <span>Event Date Availability</span>
                  {date && <span className="badge badge-xs badge-accent text-white">Active</span>}
                </label>
                <input
                  type="date"
                  className="input input-bordered input-sm w-full text-xs"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setPage(1);
                  }}
                />
                <p className="text-[10px] text-base-content/60 leading-tight">
                  Filters out organizers with blocked or booked dates on this day.
                </p>
              </div>

              {/* 5. Rating Filter */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-base-content/70">
                  Minimum Rating
                </label>
                <div className="space-y-1">
                  {[
                    { label: 'All Ratings', value: '0' },
                    { label: '4.5 ★ & above', value: '4.5' },
                    { label: '4.0 ★ & above', value: '4.0' },
                    { label: '3.5 ★ & above', value: '3.5' },
                  ].map((option) => (
                    <label
                      key={option.value}
                      className="flex items-center gap-2 cursor-pointer text-xs p-1 rounded hover:bg-base-200"
                    >
                      <input
                        type="radio"
                        name="minRating"
                        className="radio radio-primary radio-xs"
                        checked={minRating === option.value}
                        onChange={() => {
                          setMinRating(option.value);
                          setPage(1);
                        }}
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* 6. Indoor / Outdoor / Both Setting Filter */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-base-content/70">
                  Venue Setting
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                  {['all', 'indoor', 'outdoor', 'both'].map((setting) => (
                    <button
                      key={setting}
                      type="button"
                      onClick={() => {
                        setIndoorOutdoor(setting);
                        setPage(1);
                      }}
                      className={`btn btn-xs capitalize ${
                        indoorOutdoor === setting ? 'btn-neutral' : 'btn-ghost border-base-300'
                      }`}
                    >
                      {setting}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Results Area */}
        <main className="lg:col-span-3 space-y-4">
          {/* Controls Bar: Count, Active Filter Pills, Sort */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-base-100 p-4 rounded-xl border border-base-300 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm">
                {pagination.total} {pagination.total === 1 ? 'Package' : 'Packages'} Available
              </span>
              {loading && <span className="loading loading-spinner loading-xs text-primary"></span>}
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <span className="text-xs text-base-content/60 hidden sm:inline">Sort by:</span>
              <select
                className="select select-bordered select-sm text-xs font-medium"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
              >
                <option value="newest">Newest First</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating-desc">Highest Rated</option>
                <option value="popular">Most Popular</option>
              </select>
            </div>
          </div>

          {/* Active Filter Chips */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-1.5 p-1">
              <span className="text-xs text-base-content/60 mr-1">Active filters:</span>
              {keyword.trim() && (
                <div className="badge badge-sm badge-outline gap-1 font-medium">
                  Search: &ldquo;{keyword}&rdquo;
                  <button onClick={() => { setKeyword(''); setPage(1); }} className="hover:text-error">✕</button>
                </div>
              )}
              {eventType !== 'all' && (
                <div className="badge badge-sm badge-primary badge-outline gap-1">
                  {eventType}
                  <button onClick={() => { setEventType('all'); setPage(1); }} className="hover:text-error">✕</button>
                </div>
              )}
              {city !== 'all' && (
                <div className="badge badge-sm badge-secondary badge-outline gap-1">
                  City: {city}
                  <button onClick={() => { setCity('all'); setPage(1); }} className="hover:text-error">✕</button>
                </div>
              )}
              {(minPrice !== '' || maxPrice !== '') && (
                <div className="badge badge-sm badge-outline gap-1">
                  Budget: {minPrice ? `৳${minPrice}` : '৳0'} - {maxPrice ? `৳${maxPrice}` : 'Any'}
                  <button onClick={() => { setMinPrice(''); setMaxPrice(''); setPage(1); }} className="hover:text-error">✕</button>
                </div>
              )}
              {date && (
                <div className="badge badge-sm badge-accent badge-outline gap-1">
                  Date: {date}
                  <button onClick={() => { setDate(''); setPage(1); }} className="hover:text-error">✕</button>
                </div>
              )}
              {minRating !== '0' && (
                <div className="badge badge-sm badge-warning badge-outline gap-1">
                  {minRating}+ ★
                  <button onClick={() => { setMinRating('0'); setPage(1); }} className="hover:text-error">✕</button>
                </div>
              )}
              {indoorOutdoor !== 'all' && (
                <div className="badge badge-sm badge-neutral badge-outline capitalize gap-1">
                  {indoorOutdoor}
                  <button onClick={() => { setIndoorOutdoor('all'); setPage(1); }} className="hover:text-error">✕</button>
                </div>
              )}
              <button
                onClick={handleResetFilters}
                className="text-xs text-error font-semibold hover:underline ml-2"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div className="alert alert-error text-xs shadow-sm">
              <svg xmlns="http://www.w3.org/2000/svg" className="stroke-current shrink-0 h-4 w-4" fill="none" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {/* Loading Skeleton */}
          {loading && packages.length === 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="card bg-base-100 border border-base-300 shadow-sm animate-pulse h-96">
                  <div className="h-44 bg-base-300 rounded-t-2xl"></div>
                  <div className="p-4 space-y-3">
                    <div className="h-4 bg-base-300 rounded w-1/3"></div>
                    <div className="h-5 bg-base-300 rounded w-4/5"></div>
                    <div className="h-3 bg-base-300 rounded w-full"></div>
                    <div className="h-8 bg-base-300 rounded mt-4"></div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Empty State */}
          {!loading && packages.length === 0 && (
            <div className="card bg-base-100 border border-base-300 p-12 text-center space-y-4 shadow-sm">
              <div className="w-16 h-16 rounded-full bg-base-200 flex items-center justify-center mx-auto text-base-content/40">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold">No packages match your search filters</h3>
                <p className="text-xs text-base-content/60 max-w-md mx-auto">
                  Try adjusting your budget range, picking a different event date or location, or resetting filters.
                </p>
              </div>
              <div>
                <button onClick={handleResetFilters} className="btn btn-primary btn-sm">
                  Reset All Filters
                </button>
              </div>
            </div>
          )}

          {/* Package Cards Grid */}
          {!loading && packages.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {packages.map((pkg) => {
                const coverUrl = resolveUploadUrl(
                  pkg.coverImage || pkg.images?.[0] || pkg.photos?.[0]
                );
                const imageFailed = Boolean(failedImages[pkg._id]);
                const categoryName = pkg.category?.name || pkg.eventType || 'Uncategorized';
                const settingKey = (pkg.setting || pkg.indoorOutdoor || 'both').toLowerCase();
                const settingLabel = SETTING_META[settingKey]?.label || settingKey;
                const organizerName =
                  pkg.organizer?.businessName || pkg.organizerName || 'Organizer';
                const cityName = pkg.organizer?.city || pkg.city || '';
                const ratingValue = Number(pkg.organizer?.averageRating ?? pkg.rating ?? 0);

                return (
                  <article
                    key={pkg._id}
                    className="card bg-base-100 border border-base-300 hover:border-primary/50 hover:shadow-md transition duration-200 overflow-hidden flex flex-col group"
                  >
                    {/* Cover Photo Container */}
                    <figure className="relative h-44 bg-base-200 overflow-hidden">
                      {coverUrl && !imageFailed ? (
                        <img
                          src={coverUrl}
                          alt={pkg.name}
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [pkg._id]: true }))
                          }
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-base-content/40 bg-base-200">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-9 w-9 mb-1"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="1.5"
                              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                            />
                          </svg>
                          <span className="text-xs font-medium">No Cover Photo</span>
                        </div>
                      )}
                      {/* Top Badges */}
                      <div className="absolute top-2 left-2 flex gap-1">
                        <span className="badge badge-sm badge-primary font-bold shadow-xs">
                          {categoryName}
                        </span>
                        {pkg.featured && (
                          <span className="badge badge-sm badge-accent text-white font-bold shadow-xs">
                            Featured
                          </span>
                        )}
                      </div>
                      <div className="absolute top-2 right-2">
                        <span className="badge badge-sm bg-black/60 text-white backdrop-blur-md border-none capitalize text-[10px]">
                          {settingLabel}
                        </span>
                      </div>
                    </figure>

                    {/* Card Body */}
                    <div className="card-body p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div className="space-y-2">
                        {/* Organizer & Location */}
                        <div className="flex items-center justify-between text-xs text-base-content/70 gap-2">
                          <span
                            className="font-semibold truncate max-w-[160px]"
                            title={organizerName}
                          >
                            {organizerName}
                          </span>
                          {cityName && (
                            <span className="flex items-center gap-1 font-medium text-primary shrink-0">
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="h-3.5 w-3.5"
                                viewBox="0 0 20 20"
                                fill="currentColor"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z"
                                  clipRule="evenodd"
                                />
                              </svg>
                              {cityName}
                            </span>
                          )}
                        </div>

                        {/* Title */}
                        <h3 className="font-bold text-base leading-snug text-base-content group-hover:text-primary transition line-clamp-1">
                          {pkg.name}
                        </h3>

                        {/* Description */}
                        <p className="text-xs text-base-content/70 line-clamp-2 leading-relaxed">
                          {pkg.description || 'No description provided.'}
                        </p>

                        {/* Capacity */}
                        <div className="flex items-center gap-1.5 text-xs text-base-content/70 font-medium">
                          <span>👥</span>
                          <span>
                            {pkg.capacity
                              ? `Up to ${Number(pkg.capacity).toLocaleString('en-US')} guests`
                              : 'Flexible capacity'}
                          </span>
                        </div>

                        {/* Inclusions Chips Preview */}
                        {pkg.inclusions && pkg.inclusions.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {pkg.inclusions.slice(0, 2).map((inc, i) => (
                              <span
                                key={i}
                                className="badge badge-xs badge-ghost text-[10px] truncate max-w-[130px]"
                              >
                                ✓ {inc}
                              </span>
                            ))}
                            {pkg.inclusions.length > 2 && (
                              <span className="badge badge-xs badge-ghost text-[10px] text-base-content/60">
                                +{pkg.inclusions.length - 2} more
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Bottom Pricing & Action */}
                      <div className="pt-3 border-t border-base-200 flex items-center justify-between mt-auto">
                        <div>
                          <div className="text-[10px] uppercase font-semibold text-base-content/50">
                            Package Price
                          </div>
                          <div className="text-base font-extrabold text-primary">
                            {formatPrice(pkg.price)}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap justify-end">
                          {/* Rating Star */}
                          <div className="flex items-center gap-1 bg-warning/10 text-warning px-1.5 py-0.5 rounded text-xs font-bold">
                            <span>★</span>
                            <span>{ratingValue > 0 ? ratingValue.toFixed(1) : 'New'}</span>
                          </div>

                          {/* Add to Compare */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleCompare(pkg);
                            }}
                            className={`btn btn-xs ${
                              compareList.find((p) => p._id === pkg._id)
                                ? 'btn-secondary'
                                : 'btn-ghost border border-base-300'
                            }`}
                            title={
                              compareList.find((p) => p._id === pkg._id)
                                ? 'Remove from compare'
                                : 'Add to compare (up to 3)'
                            }
                          >
                            {compareList.find((p) => p._id === pkg._id)
                              ? '✓ In Compare'
                              : '+ Compare'}
                          </button>

                          <button
                            onClick={() => {
                              setSelectedPackage(pkg);
                              setModalTab('overview');
                            }}
                            className="btn btn-sm btn-primary text-xs"
                          >
                            View Details
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination Controls */}
          {pagination.pages > 1 && (
            <div className="flex justify-center items-center gap-2 pt-6">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn btn-sm btn-outline"
              >
                &larr; Previous
              </button>
              <span className="text-xs font-medium px-2">
                Page {page} of {pagination.pages}
              </span>
              <button
                disabled={page >= pagination.pages}
                onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
                className="btn btn-sm btn-outline"
              >
                Next &rarr;
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Package Detail Modal */}
      {selectedPackage && (
        <dialog className="modal modal-open bg-black/60 backdrop-blur-xs z-50">
          <div className="modal-box max-w-2xl p-6 space-y-4">
            {/* Modal Header */}
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="badge badge-primary badge-sm font-semibold">
                    {selectedPackage.eventType}
                  </span>
                  <span className="badge badge-outline badge-sm capitalize">
                    {selectedPackage.indoorOutdoor} Venue
                  </span>
                  <span className="badge badge-warning badge-sm gap-1 font-bold">
                    ★ {selectedPackage.rating?.toFixed(1)} ({selectedPackage.reviewCount} reviews)
                  </span>
                </div>
                <h3 className="text-2xl font-extrabold">{selectedPackage.name}</h3>
                <p className="text-xs text-base-content/70 mt-0.5">
                  Organized by <strong className="text-base-content">{selectedPackage.organizerName}</strong> &bull; {selectedPackage.city}
                </p>
              </div>
              <button
                onClick={() => setSelectedPackage(null)}
                className="btn btn-sm btn-circle btn-ghost"
              >
                ✕
              </button>
            </div>

            {/* Tab Switcher: Overview / Reviews */}
            <div className="tabs tabs-boxed bg-base-200 p-1 rounded-xl">
              <button
                className={`tab flex-1 text-sm font-semibold transition ${modalTab === 'overview' ? 'tab-active' : ''}`}
                onClick={() => setModalTab('overview')}
              >
                📋 Overview
              </button>
              <button
                className={`tab flex-1 text-sm font-semibold transition ${modalTab === 'reviews' ? 'tab-active' : ''}`}
                onClick={() => setModalTab('reviews')}
              >
                ⭐ Reviews &amp; Ratings
              </button>
            </div>

            {/* Overview Tab */}
            {modalTab === 'overview' && (
              <div className="space-y-4">
                {/* Photo Banner */}
                <div className="h-56 rounded-xl overflow-hidden bg-base-200">
                  <img
                    src={selectedPackage.photos?.[0] || 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80'}
                    alt={selectedPackage.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Package Description */}
                <div className="space-y-1">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-base-content/70">
                    Package Overview
                  </h4>
                  <p className="text-sm text-base-content/80 leading-relaxed">
                    {selectedPackage.description}
                  </p>
                </div>

                {/* Quick Specs */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-base-200/50 p-3 rounded-xl border border-base-200 text-xs">
                  <div>
                    <span className="text-base-content/60 block">Price in Taka</span>
                    <span className="font-bold text-primary text-base">
                      {formatPrice(selectedPackage.price)}
                    </span>
                  </div>
                  <div>
                    <span className="text-base-content/60 block">Guest Capacity</span>
                    <span className="font-bold text-sm">Up to {selectedPackage.capacity || 100} guests</span>
                  </div>
                  <div>
                    <span className="text-base-content/60 block">Location</span>
                    <span className="font-bold text-sm">{selectedPackage.city}</span>
                  </div>
                </div>

                {/* Package Inclusions */}
                {selectedPackage.inclusions && selectedPackage.inclusions.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-base-content/70">
                      Included Services &amp; Deliverables
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {selectedPackage.inclusions.map((inclusion, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 bg-base-200/40 p-2 rounded-lg text-xs"
                        >
                          <span className="text-success font-bold">✓</span>
                          <span>{inclusion}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Add to Compare CTA in Overview */}
                <div className="flex items-center gap-3 p-3 bg-base-200/40 rounded-xl border border-base-200">
                  <div className="text-sm text-base-content/70 flex-1">
                    Compare this package with others side by side
                  </div>
                  <button
                    onClick={() => toggleCompare(selectedPackage)}
                    className={`btn btn-sm ${compareList.find(p => p._id === selectedPackage._id) ? 'btn-secondary' : 'btn-outline'}`}
                  >
                    {compareList.find(p => p._id === selectedPackage._id) ? '✓ In Compare List' : '+ Add to Compare'}
                  </button>
                </div>
              </div>
            )}

            {/* Reviews Tab */}
            {modalTab === 'reviews' && selectedPackage && (
              <ReviewsSection
                packageId={selectedPackage._id}
                packageName={selectedPackage.name}
                onReviewAdded={(stats) => {
                  // Update the package card rating live when a review is submitted
                  setPackages((prev) =>
                    prev.map((p) =>
                      p._id === selectedPackage._id
                        ? { ...p, rating: stats.averageRating, reviewCount: stats.totalReviews }
                        : p
                    )
                  );
                }}
              />
            )}

            {/* Modal Actions */}
            <div className="modal-action border-t border-base-200 pt-3 flex items-center justify-between">
              <div className="text-xs text-base-content/60">
                Contact organizer to book this package
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPackage(null)}
                  className="btn btn-sm btn-ghost"
                >
                  Close
                </button>
                <Link
                  to={`/login?redirect=/discover`}
                  className="btn btn-sm btn-primary"
                >
                  Book / Inquire Now
                </Link>
              </div>
            </div>
          </div>
          <form method="dialog" className="modal-backdrop">
            <button onClick={() => setSelectedPackage(null)}>close</button>
          </form>
        </dialog>
      )}

      {/* Compare Floating Bar — always visible when packages are selected */}
      <CompareFloatingBar
        selectedPackages={compareList}
        onRemove={removeFromCompare}
        onClear={clearCompare}
      />
    </div>
  );
}
