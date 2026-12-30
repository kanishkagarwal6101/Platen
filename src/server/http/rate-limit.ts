type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/** In-memory limit for public price checks. Process-local; enough for Phase 2. */
export function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) {
    return false;
  }
  current.count += 1;
  return true;
}
