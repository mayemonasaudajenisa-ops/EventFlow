import { useState, useEffect, useMemo, useRef } from 'react';
import api from '../services/api';
import {
  WEEKDAY_HEADERS,
  addMonths,
  getLocalToday,
  getMonthHeading,
  formatLongDate,
  normalizeDateStr,
  buildSixRowGrid,
} from '../utils/calendarHelpers';

export default function AvailabilityCalendar({ organizerId }) {
  const today = getLocalToday();

  const [currentMonth, setCurrentMonth] = useState(today.monthKey);
  const [daysData, setDaysData] = useState([]);
  const [loading, setLoading] = useState(Boolean(organizerId));
  const [error, setError] = useState('');
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [selectedDate, setSelectedDate] = useState(null);
  const [checkingDate, setCheckingDate] = useState(false);
  const [checkResult, setCheckResult] = useState(null);
  const [checkError, setCheckError] = useState('');
  const checkRequestIdRef = useRef(0);

  useEffect(() => {
    if (!organizerId) return;

    let cancelled = false;

    api
      .get(`/calendar/organizer/${organizerId}`, {
        params: { month: currentMonth },
      })
      .then((res) => {
        if (cancelled) return;
        setDaysData(Array.isArray(res.data?.days) ? res.data.days : []);
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err.response?.data?.message ||
            'Unable to load availability calendar right now.'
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
  }, [organizerId, currentMonth, refreshNonce]);

  const statusByDate = useMemo(() => {
    const map = new Map();
    for (const entry of daysData) {
      const dateStr = normalizeDateStr(entry.date);
      if (dateStr) {
        map.set(dateStr, entry.status || 'available');
      }
    }
    return map;
  }, [daysData]);

  const { cells } = useMemo(
    () => buildSixRowGrid(currentMonth, today.dateStr),
    [currentMonth, today.dateStr]
  );

  const handleMonthChange = (nextMonthKey) => {
    if (nextMonthKey === currentMonth) return;
    checkRequestIdRef.current += 1;
    setLoading(true);
    setError('');
    setSelectedDate(null);
    setCheckResult(null);
    setCheckError('');
    setCheckingDate(false);
    setCurrentMonth(nextMonthKey);
  };

  const handleRetry = () => {
    if (!organizerId) return;
    setLoading(true);
    setError('');
    setRefreshNonce((n) => n + 1);
  };

  const handleSelectAvailableDate = async (dateStr) => {
    if (!organizerId) return;

    const requestId = ++checkRequestIdRef.current;
    setSelectedDate(dateStr);
    setCheckingDate(true);
    setCheckResult(null);
    setCheckError('');

    try {
      const res = await api.get(`/calendar/organizer/${organizerId}/check`, {
        params: { date: dateStr },
      });
      if (checkRequestIdRef.current !== requestId) return;
      setCheckResult({
        date: res.data?.date || dateStr,
        isAvailable: Boolean(res.data?.isAvailable),
        status: res.data?.status,
        message: res.data?.message || '',
      });
    } catch (err) {
      if (checkRequestIdRef.current !== requestId) return;
      setCheckError(
        err.response?.data?.message ||
          'Unable to verify availability for this date.'
      );
    } finally {
      if (checkRequestIdRef.current === requestId) {
        setCheckingDate(false);
      }
    }
  };

  if (!organizerId) {
    return (
      <p className="text-sm text-slate-500">
        Organizer availability is currently unavailable for this package.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {/* Month Navigation Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <button
          type="button"
          onClick={() => handleMonthChange(addMonths(currentMonth, -1))}
          aria-label="Previous month"
          className="btn btn-sm bg-white border border-slate-200 hover:border-[#4F46E5] hover:bg-indigo-50 text-slate-700 hover:text-[#4F46E5] rounded-[10px] px-2.5"
        >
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
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>

        <h3 className="text-base sm:text-lg font-bold text-slate-900">
          {getMonthHeading(currentMonth)}
        </h3>

        <button
          type="button"
          onClick={() => handleMonthChange(addMonths(currentMonth, 1))}
          aria-label="Next month"
          className="btn btn-sm bg-white border border-slate-200 hover:border-[#4F46E5] hover:bg-indigo-50 text-slate-700 hover:text-[#4F46E5] rounded-[10px] px-2.5"
        >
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
              d="M9 5l7 7-7 7"
            />
          </svg>
        </button>
      </div>

      {/* Calendar Content */}
      {loading ? (
        <div className="py-14 flex flex-col items-center justify-center gap-2.5">
          <span className="loading loading-spinner loading-md text-[#4F46E5]"></span>
          <p className="text-xs sm:text-sm font-medium text-slate-500">
            Loading availability for {getMonthHeading(currentMonth)}...
          </p>
        </div>
      ) : error ? (
        <div className="rounded-[12px] border border-rose-200 bg-rose-50/50 p-6 text-center space-y-3">
          <p className="text-sm text-rose-700 font-medium">{error}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="btn btn-sm bg-[#4F46E5] hover:bg-[#4338CA] text-white border-none rounded-[10px]"
          >
            Try Again
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAY_HEADERS.map((dayName) => (
              <div
                key={dayName}
                className="text-center text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 py-1"
              >
                {dayName}
              </div>
            ))}
          </div>

          {/* 6-Row Monthly Grid */}
          <div
            className="grid grid-cols-7 gap-1.5"
            role="grid"
            aria-label={`Availability calendar for ${getMonthHeading(currentMonth)}`}
          >
            {cells.map((cell) => {
              if (!cell.isCurrentMonth) {
                return (
                  <div
                    key={cell.dateStr}
                    aria-hidden="true"
                    className="h-10 sm:h-12 rounded-[10px] border border-slate-100 bg-slate-50/50 flex items-center justify-center text-xs text-slate-300 select-none"
                  >
                    {cell.dayNumber}
                  </div>
                );
              }

              const status = statusByDate.get(cell.dateStr) || 'available';
              const isPast = cell.isPast;
              const isUnavailable = status === 'booked' || status === 'blocked';
              const isSelected = selectedDate === cell.dateStr;

              if (isPast) {
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    disabled
                    aria-label={`${cell.dateStr}, Past date`}
                    className="h-10 sm:h-12 rounded-[10px] border border-slate-100 bg-slate-50 text-slate-400 opacity-45 cursor-not-allowed flex items-center justify-center text-xs sm:text-sm font-medium"
                  >
                    {cell.dayNumber}
                  </button>
                );
              }

              if (isUnavailable) {
                return (
                  <div
                    key={cell.dateStr}
                    title="Booked"
                    className="relative group"
                  >
                    <button
                      type="button"
                      disabled
                      aria-label={`${cell.dateStr}, Booked`}
                      className={`w-full h-10 sm:h-12 rounded-[10px] border border-slate-200 bg-slate-200/80 text-slate-500 cursor-not-allowed flex items-center justify-center text-xs sm:text-sm font-semibold ${
                        cell.isToday ? 'ring-1 ring-[#4F46E5] ring-offset-1' : ''
                      }`}
                    >
                      {cell.dayNumber}
                    </button>
                    <span
                      role="tooltip"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-1/2 -translate-x-1/2 z-20 px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-medium whitespace-nowrap shadow-sm"
                    >
                      Booked
                    </span>
                  </div>
                );
              }

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => handleSelectAvailableDate(cell.dateStr)}
                  aria-label={`${cell.dateStr}, Available`}
                  aria-pressed={isSelected}
                  className={`h-10 sm:h-12 rounded-[10px] border text-xs sm:text-sm font-semibold flex items-center justify-center transition cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-100 border-[#4F46E5] text-emerald-950 ring-2 ring-[#4F46E5] ring-offset-1 shadow-xs'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100 hover:border-emerald-300'
                  } ${
                    cell.isToday && !isSelected
                      ? 'ring-1 ring-[#4F46E5] ring-offset-1'
                      : ''
                  }`}
                >
                  {cell.dayNumber}
                </button>
              );
            })}
          </div>

          {/* Small Legend Below Calendar */}
          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full bg-emerald-500 border border-emerald-600 inline-block"
                aria-hidden="true"
              />
              <span>Available</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full bg-slate-400 border border-slate-500 inline-block"
                aria-hidden="true"
              />
              <span>Booked</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full bg-slate-200 border border-slate-300 opacity-60 inline-block"
                aria-hidden="true"
              />
              <span>Past</span>
            </span>
          </div>
        </div>
      )}

      {/* Selected Date Availability Check Result */}
      {selectedDate && (
        <div className="pt-1">
          {checkingDate ? (
            <div className="rounded-[12px] border border-indigo-100 bg-indigo-50/40 p-4 flex items-center gap-3">
              <span className="loading loading-spinner loading-sm text-[#4F46E5]"></span>
              <span className="text-sm font-medium text-slate-600">
                Checking availability for {formatLongDate(selectedDate)}...
              </span>
            </div>
          ) : checkError ? (
            <div
              role="alert"
              className="rounded-[12px] border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 font-medium"
            >
              {checkError}
            </div>
          ) : checkResult ? (
            checkResult.isAvailable ? (
              <div className="rounded-[12px] border border-indigo-200 bg-indigo-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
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
                        strokeWidth="2.5"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  </span>
                  <p className="text-sm font-semibold text-slate-900">
                    {formatLongDate(checkResult.date)} is available
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {}}
                  className="btn btn-sm bg-[#4F46E5] hover:bg-[#4338CA] text-white border-none rounded-[12px] font-semibold px-4 shrink-0"
                >
                  Request Quote for this date
                </button>
              </div>
            ) : (
              <div className="rounded-[12px] border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 font-medium">
                {checkResult.message ||
                  `${formatLongDate(checkResult.date)} is not available.`}
              </div>
            )
          ) : null}
        </div>
      )}
    </div>
  );
}

