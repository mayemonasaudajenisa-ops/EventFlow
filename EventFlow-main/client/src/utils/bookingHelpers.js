/**
 * Shared formatting and status badge mappings for EventFlow Booking & Payment pages.
 */

export const formatBDT = (amount) =>
  `৳ ${Number(amount || 0).toLocaleString('en-IN')}`;

export const formatEventDate = (dateValue) => {
  if (!dateValue) return 'Date TBD';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return 'Date TBD';
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const BOOKING_STATUS_BADGE = {
  Pending: 'badge-warning text-warning-content',
  Confirmed: 'badge-success text-white',
  Completed: 'badge-info text-white',
  Cancelled: 'badge-error text-white',
};

export const QUOTE_STATUS_BADGE = {
  Pending: 'badge-warning text-warning-content',
  Accepted: 'badge-success text-white',
  Declined: 'badge-ghost text-base-content/50',
};

export const WEATHER_ADVISORY_STYLE = {
  safe: 'bg-emerald-50 border-emerald-200 text-emerald-900',
  warning: 'bg-amber-50 border-amber-200 text-amber-900',
  danger: 'bg-rose-50 border-rose-200 text-rose-900',
};

export const EVENT_TYPES = [
  'Wedding',
  'Gaye Holud & Mehendi',
  'Corporate Gala',
  'Birthday Party',
  'Concert & Festival',
  'Conference / Seminar',
];

export const COMMON_SERVICES = [
  'Stage & Floral Decor',
  'Full Sound & Lighting',
  'Catering Coordination',
  'Photography & Drone Crew',
  'Guest Management',
  'Security & Valet',
];
