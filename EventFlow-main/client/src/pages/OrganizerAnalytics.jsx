import { useState, useEffect, useCallback } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import api from '../services/api';
import OrganizerShell from '../components/organizer/OrganizerShell';
import { formatTaka } from '../utils/packageHelpers';

const toDateInputValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getQuickRange = (preset) => {
  const today = new Date();
  const to = toDateInputValue(today);
  const fromDate = new Date(today);

  if (preset === '30d') {
    fromDate.setDate(fromDate.getDate() - 30);
  } else if (preset === '6m') {
    fromDate.setMonth(fromDate.getMonth() - 6);
  } else if (preset === 'year') {
    fromDate.setMonth(0, 1);
  }

  return {
    from: toDateInputValue(fromDate),
    to,
  };
};

function EmptyChartState({ message = 'No bookings yet' }) {
  return (
    <div className="h-64 flex flex-col items-center justify-center text-center px-4 rounded-xl bg-slate-50/70 border border-dashed border-slate-200">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-10 w-10 text-slate-300 mb-2"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.5"
          d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
        />
      </svg>
      <p className="text-sm font-semibold text-slate-600">{message}</p>
      <p className="text-xs text-slate-400 mt-0.5">
        Data will appear here once activity is recorded in this date range.
      </p>
    </div>
  );
}

export default function OrganizerAnalytics() {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [activePreset, setActivePreset] = useState('');

  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = useCallback(async (from, to) => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (from) params.from = from;
      if (to) params.to = to;

      const res = await api.get('/analytics/me', { params });
      const payload = res.data?.data || null;
      setAnalytics(payload);

      if (!from && !to && payload?.dateRange) {
        setFromDate(payload.dateRange.from.slice(0, 10));
        setToDate(payload.dateRange.to.slice(0, 10));
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load analytics data. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics('', '');
  }, [fetchAnalytics]);

  const handleApplyFilter = (e) => {
    e.preventDefault();
    setActivePreset('');
    fetchAnalytics(fromDate, toDate);
  };

  const handleQuickPreset = (preset) => {
    const range = getQuickRange(preset);
    setFromDate(range.from);
    setToDate(range.to);
    setActivePreset(preset);
    fetchAnalytics(range.from, range.to);
  };

  const totalBookings = analytics?.totalBookings ?? 0;
  const completedBookings = analytics?.completedBookings ?? 0;
  const totalRevenue = analytics?.totalRevenue ?? 0;
  const averageRating = analytics?.averageRating ?? 0;
  const reviewCount = analytics?.reviewCount ?? 0;
  const bookingsByMonth = analytics?.bookingsByMonth ?? [];
  const topPackages = analytics?.topPackages ?? [];
  const packageViews = analytics?.packageViews ?? [];

  return (
    <OrganizerShell activeKey="analytics">
      <div className="space-y-6">
        {/* Page Header */}
        <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Analytics
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Track your bookings, completed revenue, ratings, and package performance.
              </p>
            </div>
          </div>

          {/* Date Range Filter & Quick Presets */}
          <form
            onSubmit={handleApplyFilter}
            className="mt-5 pt-5 border-t border-slate-100 flex flex-col lg:flex-row lg:items-end justify-between gap-4"
          >
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label
                  htmlFor="analytics-from"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  From
                </label>
                <input
                  id="analytics-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="input input-bordered input-sm bg-white border-slate-200 text-slate-800 rounded-lg focus:border-[#4F46E5]"
                />
              </div>

              <div>
                <label
                  htmlFor="analytics-to"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  To
                </label>
                <input
                  id="analytics-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="input input-bordered input-sm bg-white border-slate-200 text-slate-800 rounded-lg focus:border-[#4F46E5]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn btn-sm bg-[#4F46E5] hover:bg-indigo-700 text-white border-none rounded-lg px-4 font-semibold"
              >
                Apply
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleQuickPreset('30d')}
                disabled={loading}
                className={`btn btn-sm rounded-lg font-medium ${
                  activePreset === '30d'
                    ? 'bg-indigo-50 text-[#4F46E5] border-[#4F46E5]'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-indigo-50 hover:text-[#4F46E5]'
                }`}
              >
                Last 30 days
              </button>
              <button
                type="button"
                onClick={() => handleQuickPreset('6m')}
                disabled={loading}
                className={`btn btn-sm rounded-lg font-medium ${
                  activePreset === '6m'
                    ? 'bg-indigo-50 text-[#4F46E5] border-[#4F46E5]'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-indigo-50 hover:text-[#4F46E5]'
                }`}
              >
                Last 6 months
              </button>
              <button
                type="button"
                onClick={() => handleQuickPreset('year')}
                disabled={loading}
                className={`btn btn-sm rounded-lg font-medium ${
                  activePreset === 'year'
                    ? 'bg-indigo-50 text-[#4F46E5] border-[#4F46E5]'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-indigo-50 hover:text-[#4F46E5]'
                }`}
              >
                This year
              </button>
            </div>
          </form>
        </div>

        {/* Error State */}
        {error && (
          <div className="alert alert-error bg-pink-50 border border-pink-200 text-pink-900 rounded-[12px] shadow-sm">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5 shrink-0 text-[#EC4899]"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span className="text-sm font-medium">{error}</span>
            <button
              type="button"
              onClick={() => fetchAnalytics(fromDate, toDate)}
              className="btn btn-xs bg-[#EC4899] hover:bg-pink-600 text-white border-none"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="bg-white rounded-[12px] border border-slate-100 p-5 shadow-sm animate-pulse space-y-3"
                >
                  <div className="h-3 w-24 bg-slate-200 rounded" />
                  <div className="h-7 w-20 bg-slate-200 rounded" />
                  <div className="h-3 w-32 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
            <div className="bg-white rounded-[12px] border border-slate-100 p-10 flex flex-col items-center justify-center gap-3 shadow-sm">
              <span className="loading loading-spinner loading-lg text-[#4F46E5]" />
              <p className="text-sm font-medium text-slate-500">
                Loading analytics...
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Empty Bookings Notice */}
            {!error && totalBookings === 0 && (
              <div className="bg-white rounded-[12px] border border-slate-200 p-4 flex items-center gap-3 shadow-sm">
                <span className="badge bg-indigo-50 text-[#4F46E5] border-indigo-200 font-semibold">
                  Info
                </span>
                <p className="text-sm font-medium text-slate-600">
                  No bookings yet in the selected date range.
                </p>
              </div>
            )}

            {/* 4 Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Bookings
                </p>
                <p className="text-3xl font-extrabold text-slate-900 mt-2">
                  {totalBookings}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  All bookings in range
                </p>
              </div>

              <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Completed Bookings
                </p>
                <p className="text-3xl font-extrabold text-emerald-600 mt-2">
                  {completedBookings}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Successfully fulfilled events
                </p>
              </div>

              <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Revenue
                </p>
                <p className="text-3xl font-extrabold text-[#4F46E5] mt-2">
                  {formatTaka(totalRevenue)}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  From completed bookings
                </p>
              </div>

              <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Average Rating
                </p>
                <div className="flex items-baseline gap-2 mt-2">
                  <p className="text-3xl font-extrabold text-amber-500">
                    {averageRating > 0 ? averageRating.toFixed(1) : '0.0'}
                  </p>
                  <span className="text-sm font-semibold text-slate-400">
                    / 5
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Based on {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                </p>
              </div>
            </div>

            {/* Charts Grid: Bookings by Month & Revenue by Month */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {/* Bar Chart: Bookings by Month */}
              <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5">
                <div className="mb-4">
                  <h2 className="text-base font-bold text-slate-900">
                    Bookings by Month
                  </h2>
                  <p className="text-xs text-slate-500">
                    Monthly booking volume
                  </p>
                </div>

                {bookingsByMonth.length === 0 ? (
                  <EmptyChartState message="No bookings yet" />
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={bookingsByMonth}
                        margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis
                          dataKey="month"
                          tick={{ fontSize: 12, fill: '#64748B' }}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 12, fill: '#64748B' }}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '10px',
                            borderColor: '#E2E8F0',
                            fontSize: '12px',
                          }}
                        />
                        <Bar
                          dataKey="count"
                          name="Bookings"
                          fill="#4F46E5"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Line Chart: Revenue by Month */}
              <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5">
                <div className="mb-4">
                  <h2 className="text-base font-bold text-slate-900">
                    Revenue by Month
                  </h2>
                  <p className="text-xs text-slate-500">
                    Completed booking revenue in ৳
                  </p>
                </div>

                {bookingsByMonth.length === 0 ? (
                  <EmptyChartState message="No bookings yet" />
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={bookingsByMonth}
                        margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis
                          dataKey="month"
                          tick={{ fontSize: 12, fill: '#64748B' }}
                        />
                        <YAxis
                          tick={{ fontSize: 12, fill: '#64748B' }}
                          tickFormatter={(val) => `৳${Number(val).toLocaleString('en-US')}`}
                        />
                        <Tooltip
                          formatter={(value) => [formatTaka(value), 'Revenue']}
                          contentStyle={{
                            borderRadius: '10px',
                            borderColor: '#E2E8F0',
                            fontSize: '12px',
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="revenue"
                          name="Revenue"
                          stroke="#EC4899"
                          strokeWidth={2.5}
                          dot={{ r: 4, fill: '#EC4899' }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Grid: Top Packages & Package Views Table */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {/* Bar Chart: Top Packages by Bookings */}
              <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5">
                <div className="mb-4">
                  <h2 className="text-base font-bold text-slate-900">
                    Top Packages by Bookings
                  </h2>
                  <p className="text-xs text-slate-500">
                    Up to 5 most booked packages
                  </p>
                </div>

                {topPackages.length === 0 ? (
                  <EmptyChartState message="No bookings yet" />
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={topPackages}
                        margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 11, fill: '#64748B' }}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 12, fill: '#64748B' }}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '10px',
                            borderColor: '#E2E8F0',
                            fontSize: '12px',
                          }}
                        />
                        <Bar
                          dataKey="bookings"
                          name="Bookings"
                          fill="#4F46E5"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Table: Package Views */}
              <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5">
                <div className="mb-4">
                  <h2 className="text-base font-bold text-slate-900">
                    Package Views
                  </h2>
                  <p className="text-xs text-slate-500">
                    Total views across your service packages
                  </p>
                </div>

                {packageViews.length === 0 ? (
                  <EmptyChartState message="No packages yet" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="table table-sm w-full">
                      <thead>
                        <tr className="text-xs uppercase text-slate-500 border-b border-slate-100">
                          <th>Package Name</th>
                          <th className="text-right">Views</th>
                        </tr>
                      </thead>
                      <tbody>
                        {packageViews.map((pkg, idx) => (
                          <tr
                            key={`${pkg.name}-${idx}`}
                            className="border-b border-slate-50 hover:bg-slate-50/70"
                          >
                            <td className="font-medium text-slate-800">
                              {pkg.name}
                            </td>
                            <td className="text-right font-semibold text-[#4F46E5]">
                              {Number(pkg.views || 0).toLocaleString('en-US')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </OrganizerShell>
  );
}

