import { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import OrganizerShell from '../components/organizer/OrganizerShell';
import {
  WEEKDAY_HEADERS,
  padTwo,
  addMonths,
  getLocalToday,
  getMonthHeading,
  normalizeDateStr,
  buildSixRowGrid,
} from '../utils/calendarHelpers';

const STATUS_BADGE_CLASSES = {
  available: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  booked: 'bg-rose-100 text-rose-800 border-rose-200',
  blocked: 'bg-slate-200 text-slate-800 border-slate-300',
};

const STATUS_LABELS = {
  available: 'Available',
  booked: 'Booked',
  blocked: 'Blocked',
};

function BookingDetailsItem({ booking, index, total }) {
  const bookingId = booking.bookingId || booking._id || booking.id;
  const eventTitle = booking.eventTitle || booking.title || booking.eventName;
  const eventType = booking.eventType;
  const clientName =
    typeof booking.client === 'object' && booking.client !== null
      ? booking.client.name || booking.client.email
      : typeof booking.user === 'object' && booking.user !== null
      ? booking.user.name || booking.user.email
      : booking.clientName || (typeof booking.client === 'string' ? booking.client : null);
  const clientEmail =
    (typeof booking.client === 'object' && booking.client?.email) ||
    (typeof booking.user === 'object' && booking.user?.email) ||
    booking.clientEmail ||
    null;
  const venue =
    typeof booking.venue === 'object' && booking.venue !== null
      ? booking.venue.address
      : booking.venue || booking.location || null;
  const guestCount = booking.guestCount ?? booking.guests ?? null;
  const totalAmount = booking.totalAmount ?? booking.amount ?? null;
  const notes = booking.notes || booking.message || booking.specialRequirements || null;

  const hasDetailFields = Boolean(
    bookingId ||
      booking.status ||
      eventTitle ||
      eventType ||
      clientName ||
      venue ||
      guestCount !== null ||
      totalAmount !== null ||
      notes
  );

  return (
    <div className="rounded-[12px] border border-rose-200 bg-rose-50/60 p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-rose-700">
          {total > 1 ? `Booking #${index + 1}` : 'Booking Details'}
        </span>
        {booking.status && (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
            {booking.status}
          </span>
        )}
      </div>

      {hasDetailFields ? (
        <dl className="space-y-2 text-sm">
          {eventTitle && (
            <div>
              <dt className="text-xs font-medium text-slate-500">Event</dt>
              <dd className="font-semibold text-slate-900">{eventTitle}</dd>
            </div>
          )}
          {eventType && (
            <div>
              <dt className="text-xs font-medium text-slate-500">Event Type</dt>
              <dd className="font-medium text-slate-800">{eventType}</dd>
            </div>
          )}
          {clientName && (
            <div>
              <dt className="text-xs font-medium text-slate-500">Client</dt>
              <dd className="font-medium text-slate-800">
                {clientName}
                {clientEmail && clientEmail !== clientName ? ` (${clientEmail})` : ''}
              </dd>
            </div>
          )}
          {venue && (
            <div>
              <dt className="text-xs font-medium text-slate-500">Venue</dt>
              <dd className="font-medium text-slate-800">{venue}</dd>
            </div>
          )}
          {guestCount !== null && guestCount !== undefined && (
            <div>
              <dt className="text-xs font-medium text-slate-500">Guests</dt>
              <dd className="font-medium text-slate-800">{guestCount}</dd>
            </div>
          )}
          {totalAmount !== null && totalAmount !== undefined && (
            <div>
              <dt className="text-xs font-medium text-slate-500">Total Amount</dt>
              <dd className="font-semibold text-slate-900">
                ৳{Number(totalAmount).toLocaleString('en-US')}
              </dd>
            </div>
          )}
          {bookingId && (
            <div>
              <dt className="text-xs font-medium text-slate-500">Booking ID</dt>
              <dd className="font-mono text-xs text-slate-700 break-all">{String(bookingId)}</dd>
            </div>
          )}
          {notes && (
            <div>
              <dt className="text-xs font-medium text-slate-500">Notes</dt>
              <dd className="text-slate-700 text-xs leading-relaxed">{notes}</dd>
            </div>
          )}
        </dl>
      ) : (
        <p className="text-sm text-slate-600">
          This date is marked as booked, and no additional booking details were returned.
        </p>
      )}
    </div>
  );
}

function DateActionPanel({
  selectedDate,
  status,
  blockedInfo,
  bookingsForDate,
  blockReason,
  onChangeReason,
  onBlockDate,
  onUnblockDate,
  submitting,
  actionError,
  onClose,
}) {
  return (
    <div className="space-y-4">
      {/* Panel Header */}
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Selected Date
          </p>
          <div className="flex items-center gap-2.5 mt-1 flex-wrap">
            <h2 className="text-lg font-extrabold text-slate-900 font-mono">
              {selectedDate}
            </h2>
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_BADGE_CLASSES[status]}`}
            >
              {STATUS_LABELS[status]}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close date panel"
          className="btn btn-xs btn-ghost btn-circle text-slate-500 hover:bg-slate-100"
        >
          ✕
        </button>
      </div>

      {/* Action Error */}
      {actionError && (
        <div
          role="alert"
          className="rounded-[12px] border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
        >
          {actionError}
        </div>
      )}

      {/* Available -> Block form */}
      {status === 'available' && (
        <form onSubmit={onBlockDate} className="space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            This date is currently open for client bookings. You can block it to mark yourself unavailable.
          </p>

          <div className="space-y-1.5">
            <label
              htmlFor="block-date-reason"
              className="block text-xs font-semibold text-slate-700"
            >
              Reason <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="block-date-reason"
              rows={3}
              value={blockReason}
              onChange={(e) => onChangeReason(e.target.value)}
              disabled={submitting}
              placeholder="e.g., Out of town, personal commitment..."
              className="textarea textarea-bordered w-full bg-slate-50 border-slate-200 focus:border-[#4F46E5] focus:outline-none rounded-[12px] text-sm text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="btn flex-1 bg-[#4F46E5] hover:bg-[#4338CA] text-white border-none rounded-[12px] font-semibold"
            >
              {submitting ? (
                <>
                  <span className="loading loading-spinner loading-xs"></span>
                  <span>Blocking...</span>
                </>
              ) : (
                'Block this date'
              )}
            </button>
          </div>
        </form>
      )}

      {/* Blocked -> Reason + Unblock button */}
      {status === 'blocked' && (
        <div className="space-y-4">
          <div className="rounded-[12px] border border-slate-200 bg-slate-50 p-4 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Block Reason
            </p>
            <p className="text-sm font-medium text-slate-800">
              {blockedInfo?.reason || 'Unavailable'}
            </p>
          </div>

          <button
            type="button"
            onClick={onUnblockDate}
            disabled={submitting}
            className="btn w-full bg-[#EC4899] hover:bg-pink-600 text-white border-none rounded-[12px] font-semibold"
          >
            {submitting ? (
              <>
                <span className="loading loading-spinner loading-xs"></span>
                <span>Unblocking...</span>
              </>
            ) : (
              'Unblock'
            )}
          </button>
        </div>
      )}

      {/* Booked -> Booking details */}
      {status === 'booked' && (
        <div className="space-y-3">
          {bookingsForDate.length > 0 ? (
            bookingsForDate.map((booking, idx) => (
              <BookingDetailsItem
                key={booking.bookingId || booking._id || idx}
                booking={booking}
                index={idx}
                total={bookingsForDate.length}
              />
            ))
          ) : (
            <p className="text-sm text-slate-600">
              This date is booked.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function OrganizerCalendar() {
  const today = getLocalToday();

  const [currentMonth, setCurrentMonth] = useState(today.monthKey);
  const [calendarData, setCalendarData] = useState({
    blockedDates: [],
    bookedDates: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [selectedDate, setSelectedDate] = useState(null);
  const [blockReason, setBlockReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    let cancelled = false;

    api
      .get('/calendar/me', { params: { month: currentMonth } })
      .then((res) => {
        if (cancelled) return;
        setCalendarData({
          blockedDates: res.data?.blockedDates || [],
          bookedDates: res.data?.bookedDates || [],
        });
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err.response?.data?.message ||
            'Unable to load your availability calendar. Please try again.'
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
  }, [currentMonth, refreshNonce]);

  const blockedByDate = useMemo(() => {
    const map = new Map();
    for (const item of calendarData.blockedDates) {
      const dateStr = normalizeDateStr(item.date);
      if (dateStr) {
        map.set(dateStr, {
          date: dateStr,
          reason: item.reason || 'Unavailable',
        });
      }
    }
    return map;
  }, [calendarData.blockedDates]);

  const bookedByDate = useMemo(() => {
    const map = new Map();
    for (const item of calendarData.bookedDates) {
      const dateStr = normalizeDateStr(item.date);
      if (!dateStr) continue;
      const list = map.get(dateStr) || [];
      list.push(item);
      map.set(dateStr, list);
    }
    return map;
  }, [calendarData.bookedDates]);

  const { cells, daysInMonth } = useMemo(
    () => buildSixRowGrid(currentMonth, today.dateStr),
    [currentMonth, today.dateStr]
  );

  const summary = useMemo(() => {
    let booked = 0;
    let blocked = 0;
    let available = 0;

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${currentMonth}-${padTwo(day)}`;
      if (bookedByDate.has(dateStr)) {
        booked += 1;
      } else if (blockedByDate.has(dateStr)) {
        blocked += 1;
      } else {
        available += 1;
      }
    }

    return { booked, blocked, available };
  }, [currentMonth, daysInMonth, bookedByDate, blockedByDate]);

  const getDateStatus = (dateStr) => {
    if (bookedByDate.has(dateStr)) return 'booked';
    if (blockedByDate.has(dateStr)) return 'blocked';
    return 'available';
  };

  const navigateMonth = (nextMonthKey) => {
    if (nextMonthKey === currentMonth) return;
    setLoading(true);
    setError('');
    setSelectedDate(null);
    setBlockReason('');
    setActionError('');
    setStatusMessage('');
    setCurrentMonth(nextMonthKey);
  };

  const handlePrevMonth = () => {
    navigateMonth(addMonths(currentMonth, -1));
  };

  const handleNextMonth = () => {
    navigateMonth(addMonths(currentMonth, 1));
  };

  const handleToday = () => {
    const freshToday = getLocalToday();
    if (freshToday.monthKey !== currentMonth) {
      navigateMonth(freshToday.monthKey);
    }
  };

  const handleRetry = () => {
    setLoading(true);
    setError('');
    setRefreshNonce((n) => n + 1);
  };

  const handleSelectDate = (cell) => {
    if (!cell.isCurrentMonth || cell.isPast) return;
    setSelectedDate(cell.dateStr);
    setBlockReason('');
    setActionError('');
    setStatusMessage('');
  };

  const handleClosePanel = () => {
    if (submitting) return;
    setSelectedDate(null);
    setBlockReason('');
    setActionError('');
  };

  const handleBlockDate = async (e) => {
    e.preventDefault();
    if (!selectedDate) return;

    setSubmitting(true);
    setActionError('');

    try {
      const payload = { date: selectedDate };
      if (blockReason.trim()) {
        payload.reason = blockReason.trim();
      }
      await api.post('/calendar/block', payload);
      setStatusMessage(`Blocked ${selectedDate}.`);
      setBlockReason('');
      setSelectedDate(null);
      setLoading(true);
      setRefreshNonce((n) => n + 1);
    } catch (err) {
      setActionError(
        err.response?.data?.message || 'Failed to block this date. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnblockDate = async () => {
    if (!selectedDate) return;

    setSubmitting(true);
    setActionError('');

    try {
      await api.delete(`/calendar/block/${selectedDate}`);
      setStatusMessage(`Unblocked ${selectedDate}.`);
      setSelectedDate(null);
      setLoading(true);
      setRefreshNonce((n) => n + 1);
    } catch (err) {
      setActionError(
        err.response?.data?.message || 'Failed to unblock this date. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const selectedStatus = selectedDate ? getDateStatus(selectedDate) : null;
  const selectedBlockedInfo = selectedDate ? blockedByDate.get(selectedDate) : null;
  const selectedBookings = selectedDate ? bookedByDate.get(selectedDate) || [] : [];

  return (
    <OrganizerShell activeKey="calendar">
      <div className="space-y-6">
        {/* Page Header Card */}
        <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5 sm:p-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            My Availability
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage your monthly schedule, block unavailable dates, and inspect booked events.
          </p>
        </div>

        {/* Status Toast */}
        {statusMessage && (
          <div
            role="status"
            className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-[12px] px-4 py-3 flex items-center justify-between gap-3 text-sm font-medium"
          >
            <span>{statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage('')}
              aria-label="Dismiss notification"
              className="btn btn-xs btn-ghost text-emerald-700"
            >
              ✕
            </button>
          </div>
        )}

        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Calendar Card */}
          <div className="flex-1 w-full min-w-0 bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-4 sm:p-6 space-y-4">
            {/* Controls & Legend */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              {/* Month Navigation + Today */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <div className="inline-flex items-center gap-1 sm:gap-2">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    aria-label="Previous month"
                    className="btn btn-sm bg-white border border-slate-200 hover:border-[#4F46E5] hover:bg-indigo-50 text-slate-700 hover:text-[#4F46E5] rounded-[10px] px-2.5"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>

                  <h2 className="min-w-[160px] sm:min-w-[185px] text-center text-base sm:text-lg font-bold text-slate-900">
                    {getMonthHeading(currentMonth)}
                  </h2>

                  <button
                    type="button"
                    onClick={handleNextMonth}
                    aria-label="Next month"
                    className="btn btn-sm bg-white border border-slate-200 hover:border-[#4F46E5] hover:bg-indigo-50 text-slate-700 hover:text-[#4F46E5] rounded-[10px] px-2.5"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleToday}
                  className="btn btn-sm bg-indigo-50 hover:bg-[#4F46E5] text-[#4F46E5] hover:text-white border border-indigo-200 hover:border-[#4F46E5] rounded-[10px] font-semibold"
                >
                  Today
                </button>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-medium text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-emerald-500 border border-emerald-600 inline-block" aria-hidden="true" />
                  <span>Available</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-rose-500 border border-rose-600 inline-block" aria-hidden="true" />
                  <span>Booked</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-slate-400 border border-slate-500 inline-block" aria-hidden="true" />
                  <span>Blocked</span>
                </span>
              </div>
            </div>

            {/* Summary Line */}
            {!loading && !error && (
              <p className="text-sm font-medium text-slate-600">
                <span className="font-semibold text-rose-700">{summary.booked} booked</span>
                {', '}
                <span className="font-semibold text-slate-700">{summary.blocked} blocked</span>
                {', '}
                <span className="font-semibold text-emerald-700">{summary.available} available</span>
                {' this month'}
              </p>
            )}

            {/* Loading / Error / Monthly Grid */}
            {loading ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3">
                <span className="loading loading-spinner loading-lg text-[#4F46E5]"></span>
                <p className="text-sm font-medium text-slate-500">
                  Loading availability for {getMonthHeading(currentMonth)}...
                </p>
              </div>
            ) : error ? (
              <div className="rounded-[12px] border border-rose-200 bg-rose-50/40 p-8 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-slate-900">
                    Could not load calendar
                  </h3>
                  <p className="text-sm text-slate-600">{error}</p>
                </div>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="btn btn-sm bg-[#4F46E5] hover:bg-[#4338CA] text-white border-none rounded-[10px]"
                >
                  Try Again
                </button>
              </div>
            ) : (
              <div>
                {/* Weekday Headers */}
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2">
                  {WEEKDAY_HEADERS.map((dayName) => (
                    <div
                      key={dayName}
                      className="text-center text-xs font-bold uppercase tracking-wider text-slate-500 py-1.5"
                    >
                      {dayName}
                    </div>
                  ))}
                </div>

                {/* 6-Row Monthly Grid (42 cells) */}
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2" role="grid" aria-label={`Calendar for ${getMonthHeading(currentMonth)}`}>
                  {cells.map((cell) => {
                    if (!cell.isCurrentMonth) {
                      return (
                        <div
                          key={cell.dateStr}
                          aria-hidden="true"
                          className="min-h-[62px] sm:min-h-[84px] md:min-h-[92px] rounded-[10px] border border-slate-100 bg-slate-50/50 p-1.5 sm:p-2 text-slate-300 select-none"
                        >
                          <span className="text-xs sm:text-sm font-medium">{cell.dayNumber}</span>
                        </div>
                      );
                    }

                    const status = getDateStatus(cell.dateStr);
                    const isSelected = selectedDate === cell.dateStr;
                    const isDisabled = cell.isPast;

                    let statusClasses = '';
                    let dotClass = '';
                    if (status === 'booked') {
                      statusClasses = isDisabled
                        ? 'bg-rose-50 border-rose-200 text-rose-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900 hover:bg-rose-100 hover:border-rose-300';
                      dotClass = 'bg-rose-500';
                    } else if (status === 'blocked') {
                      statusClasses = isDisabled
                        ? 'bg-slate-200/80 border-slate-300 text-slate-700'
                        : 'bg-slate-200/80 border-slate-300 text-slate-800 hover:bg-slate-200 hover:border-slate-400';
                      dotClass = 'bg-slate-500';
                    } else {
                      statusClasses = isDisabled
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-950 hover:bg-emerald-100 hover:border-emerald-300';
                      dotClass = 'bg-emerald-500';
                    }

                    const todayOutlineClass = cell.isToday
                      ? 'ring-2 ring-[#4F46E5] ring-offset-1'
                      : '';

                    const selectedClass = isSelected
                      ? 'ring-2 ring-slate-900 ring-offset-1 shadow-md'
                      : '';

                    const disabledClass = isDisabled
                      ? 'opacity-45 cursor-not-allowed'
                      : 'cursor-pointer';

                    const blockedReason =
                      status === 'blocked' ? blockedByDate.get(cell.dateStr)?.reason : '';

                    return (
                      <button
                        key={cell.dateStr}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => handleSelectDate(cell)}
                        aria-label={`${cell.dateStr}, ${STATUS_LABELS[status]}${cell.isToday ? ', Today' : ''}${isDisabled ? ', Past date' : ''}`}
                        aria-pressed={isSelected}
                        data-date={cell.dateStr}
                        data-status={status}
                        className={`min-h-[62px] sm:min-h-[84px] md:min-h-[92px] rounded-[10px] border p-1.5 sm:p-2 text-left flex flex-col justify-between transition ${statusClasses} ${todayOutlineClass} ${selectedClass} ${disabledClass}`}
                      >
                        <div className="flex items-center justify-between gap-1 w-full">
                          <span
                            className={`text-xs sm:text-sm font-bold ${
                              cell.isToday ? 'text-[#4F46E5]' : ''
                            }`}
                          >
                            {cell.dayNumber}
                          </span>
                          {cell.isToday && (
                            <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#4F46E5] text-white leading-none">
                              Today
                            </span>
                          )}
                        </div>

                        <div className="w-full space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`}
                              aria-hidden="true"
                            />
                            <span className="hidden sm:inline text-[11px] font-semibold truncate">
                              {STATUS_LABELS[status]}
                            </span>
                          </div>
                          {status === 'blocked' && blockedReason && (
                            <p className="hidden md:block text-[10px] text-slate-600 truncate">
                              {blockedReason}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Desktop Side Panel */}
          {selectedDate && selectedStatus && (
            <aside
              aria-label="Date details side panel"
              className="hidden lg:block w-80 xl:w-96 shrink-0 bg-white rounded-[12px] shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-100 p-5 sticky top-20"
            >
              <DateActionPanel
                selectedDate={selectedDate}
                status={selectedStatus}
                blockedInfo={selectedBlockedInfo}
                bookingsForDate={selectedBookings}
                blockReason={blockReason}
                onChangeReason={setBlockReason}
                onBlockDate={handleBlockDate}
                onUnblockDate={handleUnblockDate}
                submitting={submitting}
                actionError={actionError}
                onClose={handleClosePanel}
              />
            </aside>
          )}
        </div>
      </div>

      {/* Mobile Bottom Sheet */}
      {selectedDate && selectedStatus && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end" role="dialog" aria-modal="true" aria-label="Date details bottom sheet">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={handleClosePanel}
          />
          <div className="relative w-full bg-white rounded-t-2xl shadow-2xl border-t border-slate-200 p-5 pb-7 max-h-[85vh] overflow-y-auto z-10">
            <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-4" aria-hidden="true" />
            <DateActionPanel
              selectedDate={selectedDate}
              status={selectedStatus}
              blockedInfo={selectedBlockedInfo}
              bookingsForDate={selectedBookings}
              blockReason={blockReason}
              onChangeReason={setBlockReason}
              onBlockDate={handleBlockDate}
              onUnblockDate={handleUnblockDate}
              submitting={submitting}
              actionError={actionError}
              onClose={handleClosePanel}
            />
          </div>
        </div>
      )}
    </OrganizerShell>
  );
}

