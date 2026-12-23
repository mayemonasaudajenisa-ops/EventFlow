import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

export default function PackageCompare() {
  const [comparedPackages, setComparedPackages] = useState(() => {
    try {
      const saved = localStorage.getItem('eventflow_compare_packages');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [availablePackages, setAvailablePackages] = useState([]);
  const [loading, setLoading] = useState(false);

  // Load all packages so user can easily add a 2nd or 3rd package from dropdown
  useEffect(() => {
    api.get('/discover?limit=50')
      .then((res) => {
        if (res.data?.success) {
          setAvailablePackages(res.data.packages || []);
        }
      })
      .catch((err) => console.error('Failed to load packages for comparison:', err));
  }, []);

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem('eventflow_compare_packages', JSON.stringify(comparedPackages));
  }, [comparedPackages]);

  const handleAddPackage = (pkg) => {
    if (comparedPackages.length >= 3) {
      alert('You can compare a maximum of 3 packages side by side.');
      return;
    }
    if (!comparedPackages.find((p) => p._id === pkg._id)) {
      setComparedPackages((prev) => [...prev, pkg]);
    }
  };

  const handleRemovePackage = (pkgId) => {
    setComparedPackages((prev) => prev.filter((p) => p._id !== pkgId));
  };

  const handleClearAll = () => {
    setComparedPackages([]);
  };

  const formatPrice = (amount) => {
    return new Intl.NumberFormat('en-BD', {
      style: 'currency',
      currency: 'BDT',
      maximumFractionDigits: 0,
    })
      .format(amount)
      .replace('BDT', '৳');
  };

  // Collect all unique inclusions across the compared packages
  const allInclusions = Array.from(
    new Set(
      comparedPackages.flatMap((pkg) => pkg.inclusions || [])
    )
  );

  // Find lowest price among compared
  const minPrice = comparedPackages.length > 0
    ? Math.min(...comparedPackages.map((p) => p.price))
    : 0;

  // Find highest rating
  const maxRating = comparedPackages.length > 0
    ? Math.max(...comparedPackages.map((p) => p.rating || 0))
    : 0;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary via-secondary to-accent p-6 sm:p-10 text-white shadow-lg">
        <div className="relative z-10 max-w-3xl space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-neutral text-xs font-bold uppercase tracking-wider">
              Member 2 (SHAHIB) &bull; Module 3
            </span>
            <span className="badge badge-outline text-xs">Side-by-Side Comparison</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            Package Comparison Matrix
          </h1>
          <p className="text-white/90 text-sm sm:text-base leading-relaxed">
            Compare 2 to 3 event service packages side by side across pricing, inclusions, guest capacity, venue settings, and verified ratings.
          </p>

          <div className="flex flex-wrap gap-2 pt-2">
            <Link to="/discover" className="btn btn-sm btn-ghost bg-white/20 hover:bg-white/30 text-white border-none">
              &larr; Back to Package Catalog
            </Link>
            {comparedPackages.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="btn btn-sm btn-outline text-white hover:bg-white/20 border-white/40"
              >
                Clear Selection
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Package Adder Bar (if fewer than 3 packages selected) */}
      {comparedPackages.length < 3 && availablePackages.length > 0 && (
        <div className="card bg-base-100 border border-base-300 p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-base-content/70">
            <strong className="text-base-content text-sm block sm:inline mr-2">
              Add a Package to Compare ({comparedPackages.length}/3 selected):
            </strong>
            Select another event package to see a direct feature breakdown.
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select
              className="select select-bordered select-sm text-xs w-full sm:w-64"
              onChange={(e) => {
                const found = availablePackages.find((p) => p._id === e.target.value);
                if (found) handleAddPackage(found);
                e.target.value = '';
              }}
              defaultValue=""
            >
              <option value="" disabled>
                + Choose package to add...
              </option>
              {availablePackages
                .filter((p) => !comparedPackages.some((cp) => cp._id === p._id))
                .map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({formatPrice(p.price)})
                  </option>
                ))}
            </select>
          </div>
        </div>
      )}

      {/* If less than 2 packages selected */}
      {comparedPackages.length < 2 && (
        <div className="card bg-base-100 border-2 border-dashed border-base-300 p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-base-200 flex items-center justify-center mx-auto text-3xl">
            ⚖
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold">Please Select at Least 2 Packages to Compare</h3>
            <p className="text-xs text-base-content/60 max-w-md mx-auto">
              You can pick packages from the dropdown above or browse the catalog and click &ldquo;Add to Compare&rdquo;.
            </p>
          </div>
          <div className="flex justify-center gap-3">
            <Link to="/discover" className="btn btn-primary btn-sm">
              Browse Event Catalog &rarr;
            </Link>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison Matrix Table */}
      {comparedPackages.length >= 2 && (
        <div className="card bg-base-100 border border-base-300 shadow-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table table-zebra w-full text-xs">
              {/* Header: Package Images & Titles */}
              <thead>
                <tr className="bg-base-200/60 border-b border-base-300">
                  <th className="w-1/4 min-w-[180px] p-4 text-xs font-bold uppercase text-base-content/60">
                    Feature &amp; Metric
                  </th>
                  {comparedPackages.map((pkg) => (
                    <th key={pkg._id} className="w-1/3 min-w-[240px] p-4 align-top">
                      <div className="space-y-3">
                        <div className="relative h-36 rounded-xl overflow-hidden bg-base-300">
                          <img
                            src={pkg.photos?.[0] || 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=400&q=80'}
                            alt={pkg.name}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemovePackage(pkg._id)}
                            className="btn btn-circle btn-xs btn-error text-white absolute top-2 right-2 shadow"
                            title="Remove"
                          >
                            ✕
                          </button>
                          <span className="badge badge-sm badge-primary font-bold absolute bottom-2 left-2 shadow">
                            {pkg.eventType}
                          </span>
                        </div>

                        <div>
                          <h3 className="font-extrabold text-sm text-base-content leading-snug line-clamp-2">
                            {pkg.name}
                          </h3>
                          <p className="text-[11px] text-base-content/70 mt-0.5">
                            By {pkg.organizerName} &bull; {pkg.city}
                          </p>
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {/* 1. Price Row */}
                <tr>
                  <td className="font-bold text-base-content/70 p-4">Package Price (৳)</td>
                  {comparedPackages.map((pkg) => {
                    const isLowest = pkg.price === minPrice;
                    return (
                      <td key={pkg._id} className="p-4 align-middle">
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-black text-primary">
                            {formatPrice(pkg.price)}
                          </span>
                          {isLowest && (
                            <span className="badge badge-xs badge-success text-white font-bold">
                              Best Value
                            </span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>

                {/* 2. Guest Capacity */}
                <tr>
                  <td className="font-bold text-base-content/70 p-4">Guest Capacity</td>
                  {comparedPackages.map((pkg) => (
                    <td key={pkg._id} className="p-4 align-middle font-semibold text-sm">
                      Up to {pkg.capacity || 100} guests
                    </td>
                  ))}
                </tr>

                {/* 3. Est. Cost Per Guest */}
                <tr>
                  <td className="font-bold text-base-content/70 p-4">Estimated Rate / Guest</td>
                  {comparedPackages.map((pkg) => {
                    const perGuest = Math.round(pkg.price / (pkg.capacity || 100));
                    return (
                      <td key={pkg._id} className="p-4 align-middle font-mono font-semibold">
                        {formatPrice(perGuest)} / guest
                      </td>
                    );
                  })}
                </tr>

                {/* 4. Venue Setting */}
                <tr>
                  <td className="font-bold text-base-content/70 p-4">Venue Setting</td>
                  {comparedPackages.map((pkg) => (
                    <td key={pkg._id} className="p-4 align-middle">
                      <span className="badge badge-outline capitalize font-bold text-xs">
                        {pkg.indoorOutdoor} Venue
                      </span>
                    </td>
                  ))}
                </tr>

                {/* 5. Location / Address */}
                <tr>
                  <td className="font-bold text-base-content/70 p-4">Location &amp; Area</td>
                  {comparedPackages.map((pkg) => (
                    <td key={pkg._id} className="p-4 align-middle text-xs">
                      <div className="font-bold text-base-content">{pkg.city}</div>
                      <div className="text-base-content/60 text-[11px] truncate max-w-[200px]">
                        {pkg.address || 'Central City Venue'}
                      </div>
                    </td>
                  ))}
                </tr>

                {/* 6. Rating & Reviews */}
                <tr>
                  <td className="font-bold text-base-content/70 p-4">Verified Rating</td>
                  {comparedPackages.map((pkg) => {
                    const isTopRated = pkg.rating === maxRating;
                    return (
                      <td key={pkg._id} className="p-4 align-middle">
                        <div className="flex items-center gap-1.5">
                          <span className="text-warning text-sm">★</span>
                          <span className="font-extrabold text-sm">{pkg.rating?.toFixed(1) || '4.8'}</span>
                          <span className="text-base-content/50 text-[11px]">
                            ({pkg.reviewCount || 12} reviews)
                          </span>
                          {isTopRated && (
                            <span className="badge badge-xs badge-warning text-[10px] font-bold">
                              Top Rated
                            </span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>

                {/* Section Header: Inclusions Matrix */}
                <tr className="bg-base-200 font-extrabold text-xs">
                  <td colSpan={comparedPackages.length + 1} className="py-2.5 px-4 uppercase tracking-wider text-primary">
                    📦 Deliverables &amp; Inclusions Matrix
                  </td>
                </tr>

                {/* Inclusions Rows */}
                {allInclusions.map((inclusion, idx) => (
                  <tr key={idx} className="hover:bg-base-200/50">
                    <td className="p-3 pl-4 font-medium text-base-content/80 text-xs">
                      {inclusion}
                    </td>
                    {comparedPackages.map((pkg) => {
                      const hasInclusion = (pkg.inclusions || []).some(
                        (inc) => inc.toLowerCase() === inclusion.toLowerCase()
                      );
                      return (
                        <td key={pkg._id} className="p-3 text-center align-middle">
                          {hasInclusion ? (
                            <span className="badge badge-sm badge-success text-white font-bold gap-1">
                              ✓ Included
                            </span>
                          ) : (
                            <span className="badge badge-sm badge-ghost text-base-content/40">
                              ✕ Not Included
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}

                {/* Action Row */}
                <tr className="bg-base-200/40">
                  <td className="p-4 font-bold text-base-content/60">Choose Package</td>
                  {comparedPackages.map((pkg) => (
                    <td key={pkg._id} className="p-4">
                      <Link
                        to={`/login?redirect=/discover`}
                        className="btn btn-sm btn-primary w-full shadow-sm text-xs"
                      >
                        Book {pkg.name.split(' ')[0]} &rarr;
                      </Link>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
