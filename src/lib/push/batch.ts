/**
 * Small helpers for sending many pushes. Pure (no network), so they are
 * unit-tested in tests/push.test.ts.
 */

/** Split a list into pieces of `size` (e.g. 200 user ids per DB query). */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

/**
 * Run `task` for every item, but at most `limit` at the same time.
 * Like a ration shop with 3 counters: 300 people, 3 served at once.
 * Sending 2,000 pushes one-by-one is slow; all at once can overload the
 * server. A small pool is the middle path.
 */
export async function runWithLimit<T>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      await task(item);
    }
  };
  const workers = Array.from(
    { length: Math.max(1, Math.min(limit, items.length)) },
    worker,
  );
  await Promise.all(workers);
}

/**
 * 404 / 410 from the push service = this browser subscription is dead
 * (app uninstalled, permission removed, browser data cleared). We delete
 * the row so we stop trying.
 */
export function isGoneSubscription(statusCode: number | undefined): boolean {
  return statusCode === 404 || statusCode === 410;
}
