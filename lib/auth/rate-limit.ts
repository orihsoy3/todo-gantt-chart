type RateBucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, RateBucket>();

const WINDOW_MS = 15 * 60_000;
const MAX_ATTEMPTS = 20;

/**
 * Simple in-memory rate limit for the login endpoint.
 * Limits are per-instance (fine for MVP / single Vercel region traffic).
 */
export function isRateLimited(key: string): boolean {
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }

  current.count += 1;
  return current.count > MAX_ATTEMPTS;
}
