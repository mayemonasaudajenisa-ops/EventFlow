import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';
import AvailabilityCalendar from '../components/AvailabilityCalendar';
import {
  SETTING_META,
  formatTaka,
  resolveUploadUrl,
} from '../utils/packageHelpers';

function PhotoGallery({ images, packageName }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState({});

  const resolvedImages = (Array.isArray(images) ? images : [])
    .map((img) => ({
      url: resolveUploadUrl(img),
      key: img?.filename || img?.url || String(img),
    }))
    .filter((item) => Boolean(item.url));

  const thumbnails = resolvedImages.slice(0, 4);
  const activeImage = resolvedImages[selectedIndex] || resolvedImages[0] || null;
  const isActiveBroken = activeImage ? Boolean(failedUrls[activeImage.key]) : true;

  const markBroken = (key) => {
    setFailedUrls((prev) => ({ ...prev, [key]: true }));
  };

  return (
    <section
      aria-label="Package photo gallery"
      className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-4 sm:p-5"
    >
      <div className="flex flex-col lg:flex-row gap-4">
        {/* Main Image */}
        <div className="flex-1 rounded-[12px] overflow-hidden bg-slate-100 aspect-16/10 lg:h-[420px]">
          {activeImage && !isActiveBroken ? (
            <img
              src={activeImage.url}
              alt={`${packageName} photo ${selectedIndex + 1}`}
              onError={() => markBroken(activeImage.key)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 bg-gradient-to-br from-slate-100 to-slate-200/70">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-14 w-14 mb-2 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="text-sm font-medium text-slate-400">
                No Photos Available
              </span>
            </div>
          )}
        </div>

        {/* Up to Four Small Thumbnails */}
        {thumbnails.length > 0 && (
          <div className="grid grid-cols-4 lg:grid-cols-1 lg:w-36 gap-3 shrink-0">
            {thumbnails.map((img, index) => {
              const isSelected = index === selectedIndex;
              const isBroken = Boolean(failedUrls[img.key]);

              return (
                <button
                  key={img.key}
                  type="button"
                  onClick={() => setSelectedIndex(index)}
                  aria-label={`View photo ${index + 1}`}
                  aria-pressed={isSelected}
                  className={`relative rounded-[12px] overflow-hidden aspect-4/3 lg:h-[96px] bg-slate-100 border-2 transition cursor-pointer ${
                    isSelected
                      ? 'border-[#4F46E5] ring-2 ring-[#4F46E5]/25'
                      : 'border-transparent hover:border-slate-300'
                  }`}
                >
                  {!isBroken ? (
                    <img
                      src={img.url}
                      alt={`${packageName} thumbnail ${index + 1}`}
                      onError={() => markBroken(img.key)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-300 bg-slate-100">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function PackageNotFoundView() {
  return (
    <div className="organizer-packages-theme flex-1 bg-[#F3F4F6] text-slate-800 flex items-center justify-center px-4 py-16">
      <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-10 max-w-md w-full text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-pink-50 text-[#EC4899] flex items-center justify-center mx-auto">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">Package not found</h1>
        <p className="text-sm text-slate-500 leading-relaxed">
          The service package you are looking for does not exist or is currently unavailable.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="btn bg-[#4F46E5] hover:bg-[#4338CA] text-white border-none rounded-[12px] font-semibold px-6"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function PackageDetails() {
  const { id } = useParams();
  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    api
      .get(`/packages/${id}`)
      .then((res) => {
        if (cancelled) return;
        const fetchedPackage = res.data?.package;
        // Hide missing or inactive packages from public visitors
        if (!fetchedPackage || fetchedPackage.isActive === false) {
          setNotFound(true);
          setPkg(null);
        } else {
          setPkg(fetchedPackage);
          setNotFound(false);
        }
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        const status = err.response?.status;
        if (status === 400 || status === 404) {
          setNotFound(true);
        } else {
          setError(
            err.response?.data?.message ||
              'Unable to load package details right now.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="organizer-packages-theme flex-1 bg-[#F3F4F6] text-slate-800 flex flex-col items-center justify-center px-4 py-20 gap-3">
        <span className="loading loading-spinner loading-lg text-[#4F46E5]"></span>
        <p className="text-sm font-medium text-slate-500">
          Loading package details...
        </p>
      </div>
    );
  }

  if (notFound) {
    return <PackageNotFoundView />;
  }

  if (error || !pkg) {
    return (
      <div className="organizer-packages-theme flex-1 bg-[#F3F4F6] text-slate-800 flex items-center justify-center px-4 py-16">
        <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-rose-200 p-8 max-w-md w-full text-center space-y-3">
          <h1 className="text-xl font-bold text-slate-900">Something went wrong</h1>
          <p className="text-sm text-rose-600">{error || 'Unable to display package.'}</p>
          <Link
            to="/"
            className="btn btn-sm bg-[#4F46E5] hover:bg-[#4338CA] text-white border-none rounded-[12px]"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const settingKey = (pkg.setting || 'both').toLowerCase();
  const settingBadge = SETTING_META[settingKey] || SETTING_META.both;
  const categoryName = pkg.category?.name || 'Uncategorized';
  const organizerId =
    pkg.organizer?._id || (typeof pkg.organizer === 'string' ? pkg.organizer : '');
  const organizerName = pkg.organizer?.businessName || 'Verified Organizer';
  const inclusions = Array.isArray(pkg.inclusions) ? pkg.inclusions : [];
  const youtubeVideos = Array.isArray(pkg.youtubeVideos) ? pkg.youtubeVideos : [];

  return (
    <div className="organizer-packages-theme flex-1 bg-[#F3F4F6] text-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
        {/* Top Photo Gallery */}
        <PhotoGallery key={pkg._id} images={pkg.images} packageName={pkg.name} />

        {/* Two-Column Layout on Desktop, Stacked on Mobile */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Title, Category, Organizer & Description */}
            <section className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-[#4F46E5]">
                  {categoryName}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  by{' '}
                  <span className="font-semibold text-slate-800">
                    {organizerName}
                  </span>
                  {pkg.organizer?.city ? ` • ${pkg.organizer.city}` : ''}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {pkg.name}
              </h1>

              <div className="pt-2 border-t border-slate-100">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-2">
                  About this package
                </h2>
                {pkg.description ? (
                  <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                    {pkg.description}
                  </p>
                ) : (
                  <p className="text-sm text-slate-400 italic">
                    No description provided for this package.
                  </p>
                )}
              </div>
            </section>

            {/* Check Availability */}
            <section
              aria-label="Check availability"
              className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-slate-900">
                Check availability
              </h2>
              <AvailabilityCalendar key={organizerId} organizerId={organizerId} />
            </section>

            {/* What's Included Checklist */}
            <section className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">
                What&apos;s included
              </h2>

              {inclusions.length > 0 ? (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {inclusions.map((item, idx) => (
                    <li
                      key={`${item}-${idx}`}
                      className="flex items-start gap-2.5 text-sm text-slate-700"
                    >
                      <span className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                        </svg>
                      </span>
                      <span className="leading-snug">{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-400 italic">
                  No specific inclusions listed.
                </p>
              )}
            </section>

            {/* Watch Their Work (YouTube Videos) */}
            <section className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  Watch their work
                </h2>
                {youtubeVideos.length > 0 && (
                  <span className="text-xs font-semibold text-[#EC4899] bg-pink-50 px-2.5 py-1 rounded-full">
                    {youtubeVideos.length} {youtubeVideos.length === 1 ? 'video' : 'videos'}
                  </span>
                )}
              </div>

              {youtubeVideos.length > 0 ? (
                <div className="grid grid-cols-1 gap-5">
                  {youtubeVideos.map((video) => (
                    <div
                      key={video.videoId}
                      className="rounded-[12px] overflow-hidden border border-slate-200 bg-slate-50"
                    >
                      <div className="aspect-video w-full bg-slate-900">
                        <iframe
                          src={`https://www.youtube.com/embed/${video.videoId}`}
                          title={video.title || `${pkg.name} showcase video`}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="w-full h-full border-0"
                        />
                      </div>
                      {(video.title || video.duration) && (
                        <div className="px-4 py-3 flex items-center justify-between gap-3 bg-white border-t border-slate-100">
                          <p className="text-sm font-semibold text-slate-800 truncate">
                            {video.title || 'Package Highlight Video'}
                          </p>
                          {video.duration && (
                            <span className="text-xs font-medium text-slate-500 shrink-0">
                              {video.duration}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-400 italic">
                  No showcase videos added for this package.
                </p>
              )}
            </section>
          </div>

          {/* Right Column: Sticky Booking Summary Card */}
          <aside className="lg:col-span-1 lg:sticky lg:top-20">
            <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 block">
                    Package Price
                  </span>
                  <p className="text-3xl font-extrabold text-[#4F46E5] mt-1">
                    {formatTaka(pkg.price)}
                  </p>
                </div>

                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${settingBadge.className}`}
                >
                  {settingBadge.label}
                </span>
              </div>

              <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600 bg-slate-50 border border-slate-100 rounded-[12px] px-4 py-3">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-[#EC4899] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span>
                  {pkg.capacity
                    ? `Up to ${Number(pkg.capacity).toLocaleString('en-US')} guests`
                    : 'Flexible guest capacity'}
                </span>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {}}
                  className="btn w-full bg-[#4F46E5] hover:bg-[#4338CA] text-white border-none rounded-[12px] font-semibold text-sm shadow-sm"
                >
                  Request Quote
                </button>
                <button
                  type="button"
                  onClick={() => {}}
                  className="btn w-full bg-white hover:bg-pink-50 text-[#EC4899] border border-[#EC4899]/40 hover:border-[#EC4899] rounded-[12px] font-semibold text-sm"
                >
                  Add to Compare
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

