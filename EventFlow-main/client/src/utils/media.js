const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

export const toImageUrl = (url) => (url && url.startsWith('/uploads/') ? `${API_ORIGIN}${url}` : url);

export const defaultCover = (eventType = '') => {
  const t = String(eventType).toLowerCase();
  let name = 'other';
  if (/wedding|holud|mehendi|engagement|reception/.test(t)) {
    name = 'wedding';
  } else if (/birthday|anniversary|party/.test(t)) {
    name = 'birthday';
  } else if (/corporate|conference|gala|business/.test(t)) {
    name = 'corporate';
  }
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}covers/${name}.svg`;
};

export const coverSrc = (plan) => {
  if (plan?.coverImage) return toImageUrl(plan.coverImage);
  return defaultCover(plan?.eventType);
};
