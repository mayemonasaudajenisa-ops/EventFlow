import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';

function formatLastUpdated(dateValue) {
  if (!dateValue) return 'Not yet updated';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return 'Not yet updated';
  return parsed.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function Venues() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [area, setArea] = useState('');
  const [page, setPage] = useState(1);

  const [venues, setVenues] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [areas, setAreas] = useState([]);
  const [lastScrapedAt, setLastScrapedAt] = useState(null);
  const [metaLoaded, setMetaLoaded] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [failedImages, setFailedImages] = useState({});

  // Debounce search input and reset to page 1 when search changes
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== searchInput) {
          setPage(1);
        }
        return searchInput;
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch area options and last updated timestamp
  useEffect(() => {
    let active = true;
    api
      .get('/venues/meta')
      .then((res) => {
        if (!active) return;
        if (res.data?.success) {
          setAreas(Array.isArray(res.data.areas) ? res.data.areas : []);
          setLastScrapedAt(res.data.lastScrapedAt || null);
        }
      })
      .catch((err) => {
        console.error('Failed to load venue metadata:', err);
      })
      .finally(() => {
        if (active) setMetaLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  // Fetch venues whenever filters or page change
  const fetchVenues = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const res = await api.get('/venues', {
        params: {
          search: debouncedSearch.trim(),
          area,
          page,
          limit: 12,
        },
      });

      if (res.data?.success) {
        setVenues(Array.isArray(res.data.venues) ? res.data.venues : []);
        setTotalPages(Math.max(1, res.data.totalPages || 1));
        setTotal(res.data.total || 0);
      } else {
        setError(res.data?.message || 'Failed to load venues.');
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to load venues. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, area, page]);

  useEffect(() => {
    fetchVenues();
  }, [fetchVenues]);

  const handleAreaChange = (e) => {
    setArea(e.target.value);
    setPage(1);
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setArea('');
    setPage(1);
  };

  const handleImageError = (id) => {
    setFailedImages((prev) => ({ ...prev, [id]: true }));
  };

  const hasActiveFilters = Boolean(debouncedSearch.trim() || area);

  return (
    <div className="organizer-packages-theme space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-base-300 shadow-sm p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="badge badge-primary badge-outline font-semibold text-xs mb-2">
              Dhaka Directory
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">
              Venue Directory
            </h1>
            <p className="text-gray-600 mt-1 text-sm sm:text-base">
              Wedding and event venues in Dhaka
            </p>
          </div>
          {!loading && !error && (
            <div className="text-sm font-medium text-gray-500">
              {total} {total === 1 ? 'venue' : 'venues'} found
            </div>
          )}
        </div>

        {/* Filter Bar */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-7 relative">
            <label htmlFor="venue-search" className="sr-only">
              Search venues by name or address
            </label>
            <input
              id="venue-search"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by venue name or address..."
              className="input input-bordered w-full bg-white rounded-xl focus:outline-none focus:border-primary"
            />
          </div>

          <div className="sm:col-span-5">
            <label htmlFor="venue-area" className="sr-only">
              Filter by area
            </label>
            <select
              id="venue-area"
              value={area}
              onChange={handleAreaChange}
              className="select select-bordered w-full bg-white rounded-xl focus:outline-none focus:border-primary"
            >
              <option value="">All areas</option>
              {areas.map((areaOption) => (
                <option key={areaOption} value={areaOption}>
                  {areaOption}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Source & Last Updated Line */}
        <p className="mt-3 text-xs text-gray-500">
          Source: Dialdao. Last updated:{' '}
          {metaLoaded ? formatLastUpdated(lastScrapedAt) : 'Loading...'}
        </p>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="bg-white rounded-2xl border border-base-300 shadow-sm py-16 flex flex-col items-center justify-center gap-3">
          <span className="loading loading-spinner loading-lg text-primary"></span>
          <p className="text-sm font-medium text-gray-500">Loading venues...</p>
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div
          role="alert"
          className="alert alert-error rounded-2xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchVenues}
            className="btn btn-sm btn-outline bg-white text-error hover:bg-base-100"
          >
            Try again
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && venues.length === 0 && (
        <div className="bg-white rounded-2xl border border-base-300 shadow-sm py-16 px-6 text-center space-y-3">
          <p className="text-lg font-bold text-gray-800">No venues found</p>
          <p className="text-sm text-gray-500">
            {hasActiveFilters
              ? 'Try adjusting your search term or selecting a different area.'
              : 'There are currently no venues in the directory.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="btn btn-primary btn-sm rounded-xl mt-2"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* Venue Grid */}
      {!loading && !error && venues.length > 0 && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {venues.map((venue) => {
              const showImage = Boolean(venue.imageUrl) && !failedImages[venue._id];

              return (
                <article
                  key={venue._id}
                  className="bg-white rounded-2xl border border-base-300 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col"
                >
                  {/* Venue Image / Placeholder */}
                  <div className="h-48 w-full bg-base-200 relative overflow-hidden">
                    {showImage ? (
                      <img
                        src={venue.imageUrl}
                        alt={venue.name}
                        loading="lazy"
                        onError={() => handleImageError(venue._id)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-indigo-50 text-indigo-300 gap-2">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-12 w-12"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="1.5"
                            d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                          />
                        </svg>
                        <span className="text-xs font-medium text-indigo-400">
                          No image available
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Card Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      {venue.area && (
                        <span className="badge badge-primary badge-outline badge-sm font-semibold">
                          {venue.area}
                        </span>
                      )}
                      <h2 className="text-lg font-bold text-gray-900 leading-snug line-clamp-2">
                        {venue.name}
                      </h2>
                      <p className="text-sm text-gray-600 line-clamp-2">
                        {venue.address || 'Address not listed'}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-base-200">
                      <a
                        href={venue.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-primary btn-sm w-full rounded-xl font-semibold"
                      >
                        View source
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="bg-white rounded-2xl border border-base-300 shadow-sm px-5 py-4 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={page <= 1 || loading}
              className="btn btn-outline btn-sm rounded-xl"
            >
              Previous
            </button>

            <span className="text-sm font-semibold text-gray-700">
              Page {page} of {totalPages}
            </span>

            <button
              type="button"
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={page >= totalPages || loading}
              className="btn btn-outline btn-sm rounded-xl"
            >
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
}

