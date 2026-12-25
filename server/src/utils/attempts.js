const pause = 15 * 60 * 1000;
const limit = 10;
const failures = new Map();

// Kept in memory, because the app runs as one process. A restart clears it.
export function isBlocked(key) {
  const entry = failures.get(key);
  return Boolean(entry && entry.until > Date.now() && entry.count >= limit);
}

export function addFailure(key) {
  const now = Date.now();
  for (const [old, { until }] of failures) if (until <= now) failures.delete(old);
  const entry = failures.get(key) ?? { count: 0, until: now + pause };
  entry.count++;
  failures.set(key, entry);
}

export function clearFailures(key) {
  failures.delete(key);
}
