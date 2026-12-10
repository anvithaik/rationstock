import { formatDistanceStrict } from "date-fns";

/**
 * How trustworthy is a stock row? (spec: freshness indicator)
 *   < 6 hours   -> "fresh"  (normal)
 *   6–24 hours  -> "aging"  (amber: "may have changed")
 *   > 24 hours  -> "stale"  (grey: "Outdated — confirm at shop")
 * Pure: `now` is passed in (tests/open-status.test.ts).
 */

export type Freshness = "fresh" | "aging" | "stale";

const HOUR = 60 * 60 * 1000;

export function freshnessOf(updatedAt: string, now: Date): Freshness {
  const age = now.getTime() - new Date(updatedAt).getTime();
  if (age < 6 * HOUR) return "fresh";
  if (age <= 24 * HOUR) return "aging";
  return "stale";
}

/** "Updated 3 hours ago" (never in the future, even if clocks differ). */
export function updatedAgo(updatedAt: string, now: Date): string {
  const then = new Date(updatedAt);
  const safeThen = then.getTime() > now.getTime() ? now : then;
  return `Updated ${formatDistanceStrict(safeThen, now, { addSuffix: true })}`;
}

/** True when the shop hasn't updated any stock for more than 24 hours. */
export function isStockStale(lastUpdate: string | null, now: Date): boolean {
  return lastUpdate === null || freshnessOf(lastUpdate, now) === "stale";
}
