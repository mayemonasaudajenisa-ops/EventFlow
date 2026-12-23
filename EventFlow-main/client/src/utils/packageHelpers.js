import api from '../services/api';

/**
 * Derive the backend server origin from the shared Axios client baseURL
 * so static files under /uploads resolve correctly in dev and prod.
 */
export const getServerOrigin = () => {
  const baseUrl = api.defaults.baseURL || 'http://localhost:5000/api';
  return baseUrl.replace(/\/api\/?$/, '');
};

export const SERVER_ORIGIN = getServerOrigin();

/**
 * Resolve an uploaded image entry ({ url, filename } or string) to an absolute URL.
 */
export const resolveUploadUrl = (image) => {
  if (!image) return null;

  if (typeof image === 'string') {
    if (image.startsWith('http://') || image.startsWith('https://')) {
      return image;
    }
    const cleanPath = image.startsWith('/uploads')
      ? image
      : `/uploads/${image.replace(/^\/+/, '')}`;
    return `${SERVER_ORIGIN}${cleanPath}`;
  }

  if (image.url) {
    if (image.url.startsWith('http://') || image.url.startsWith('https://')) {
      return image.url;
    }
    const normalizedUrl = image.url.startsWith('/')
      ? image.url
      : `/uploads/${image.url}`;
    return `${SERVER_ORIGIN}${normalizedUrl}`;
  }

  if (image.filename) {
    return `${SERVER_ORIGIN}/uploads/${image.filename}`;
  }

  return null;
};

/**
 * Format numeric amount in Bangladeshi Taka (৳), e.g. ৳250,000.
 */
export const formatTaka = (amount) =>
  `৳${Number(amount || 0).toLocaleString('en-US')}`;

export const SETTING_META = {
  indoor: {
    label: 'Indoor',
    className: 'bg-indigo-50 text-[#4F46E5] border-indigo-200',
  },
  outdoor: {
    label: 'Outdoor',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  both: {
    label: 'Both',
    className: 'bg-pink-50 text-[#EC4899] border-pink-200',
  },
};

export const SETTING_OPTIONS = [
  { value: 'indoor', label: 'Indoor' },
  { value: 'outdoor', label: 'Outdoor' },
  { value: 'both', label: 'Both' },
];

