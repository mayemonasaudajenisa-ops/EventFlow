import { Link } from 'react-router-dom';

export default function CompareFloatingBar({ selectedPackages, onRemove, onClear }) {
  if (!selectedPackages || selectedPackages.length === 0) return null;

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
    <aside
      aria-label="Package Comparison Dock"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-11/12 max-w-4xl bg-base-100/95 backdrop-blur-md border-2 border-primary/40 shadow-2xl rounded-2xl p-3 sm:p-4 transition-all duration-300"
    >
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Left: Summary & Selected Thumbnails */}
        <div className="flex items-center gap-3 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          <div className="shrink-0">
            <span className="badge badge-primary font-bold text-xs gap-1">
              ⚖ Compare {selectedPackages.length}/3
            </span>
            <span className="block text-[10px] text-base-content/60 font-medium mt-0.5">
              {selectedPackages.length === 1 ? 'Add at least 1 more' : 'Ready to compare'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {selectedPackages.map((pkg) => (
              <div
                key={pkg._id}
                className="flex items-center gap-2 bg-base-200/80 pl-1.5 pr-2 py-1 rounded-xl border border-base-300 text-xs shrink-0 max-w-[200px]"
              >
                <img
                  src={pkg.photos?.[0] || 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=100&q=80'}
                  alt={pkg.name}
                  className="w-7 h-7 rounded-lg object-cover shrink-0"
                />
                <div className="truncate text-left leading-tight">
                  <div className="font-bold text-[11px] truncate text-base-content">{pkg.name}</div>
                  <div className="text-[10px] text-primary font-bold">{formatPrice(pkg.price)}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(pkg._id)}
                  className="btn btn-ghost btn-circle btn-xs text-base-content/50 hover:text-error shrink-0"
                  title="Remove from comparison"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={onClear}
            className="btn btn-ghost btn-xs text-xs text-base-content/60 hover:text-error"
          >
            Clear All
          </button>

          <Link
            to="/compare"
            className={`btn btn-sm btn-primary text-xs font-bold gap-1 shadow-md ${
              selectedPackages.length < 2 ? 'btn-disabled opacity-50' : ''
            }`}
          >
            Compare Side-by-Side ({selectedPackages.length}) &rarr;
          </Link>
        </div>
      </div>
    </aside>
  );
}
