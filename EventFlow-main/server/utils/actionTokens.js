import crypto from 'crypto';
import ActionToken from '../models/ActionToken.js';

export const hashActionToken = (rawToken) =>
  crypto.createHash('sha256').update(String(rawToken)).digest('hex');

export const isValidRawTokenFormat = (rawToken) =>
  typeof rawToken === 'string' && /^[a-f0-9]{64}$/i.test(rawToken.trim());

export const normalizeActionStatus = (value) => {
  const v = String(value ?? '').trim().toLowerCase();
  if (v === 'accept' || v === 'yes' || v === 'accepted') return 'accept';
  if (v === 'reject' || v === 'no' || v === 'rejected' || v === 'decline' || v === 'declined') {
    return 'reject';
  }
  return null;
};

export const getActionBaseUrl = () => {
  const raw =
    process.env.PUBLIC_ACTION_URL ||
    process.env.SERVER_URL ||
    `http://localhost:${process.env.PORT || 5000}`;
  return String(raw).trim().replace(/\/$/, '');
};

export const getActionTokenTtlHours = () => {
  const hours = Number(process.env.ACTION_TOKEN_TTL_HOURS);
  return Number.isFinite(hours) && hours > 0 ? hours : 168; // default 7 days
};

/**
 * Generates a cryptographically random 256-bit single-use expiring token,
 * invalidates any prior unused tokens for the same guest/list,
 * and stores only its SHA-256 hash in MongoDB.
 */
export const createSingleUseActionToken = async ({ listId, guestId, planId }) => {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashActionToken(rawToken);
  const ttlHours = getActionTokenTtlHours();
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

  // Expire any older unused links for the same guest so only the latest invite stays active
  await ActionToken.updateMany(
    { listId, guestId, usedAt: null },
    { $set: { usedAt: new Date(), usedAction: null } }
  );

  await ActionToken.create({
    tokenHash,
    listId,
    guestId,
    planId,
    expiresAt,
  });

  const baseUrl = getActionBaseUrl();
  return {
    rawToken,
    expiresAt,
    acceptUrl: `${baseUrl}/action?token=${encodeURIComponent(rawToken)}&status=accept`,
    rejectUrl: `${baseUrl}/action?token=${encodeURIComponent(rawToken)}&status=reject`,
  };
};
