/**
 * Small pure helpers for the Phase 10 reports and admin overview.
 * Pure (no database, `now` passed in) so tests/analytics.test.ts can check them.
 */

const HOUR = 60 * 60 * 1000;

/** Spec: a shop is "stale" for the admin report after 48 hours. */
export const STALE_SHOP_HOURS = 48;

/**
 * True when a shop has not updated any stock for more than `hours`
 * (or has never updated at all).
 */
export function isShopStale(
  lastUpdate: string | null,
  now: Date,
  hours: number = STALE_SHOP_HOURS,
): boolean {
  if (lastUpdate === null) return true;
  return now.getTime() - new Date(lastUpdate).getTime() > hours * HOUR;
}

/**
 * Voice parser success rate (decision): how many parses the owner confirmed
 * and saved, as a whole percentage. null when there is nothing to measure.
 */
export function successRate(confirmed: number, total: number): number | null {
  if (total <= 0) return null;
  const bounded = Math.min(Math.max(confirmed, 0), total);
  return Math.round((bounded / total) * 100);
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * "2026-12-14" (a week's Monday from admin_weekly_signups) → "14 Dec".
 * Read straight from the text, so the browser's time zone can't shift it.
 */
export function weekLabel(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const month = MONTHS[Number(match[2]) - 1];
  if (!month) return isoDate;
  return `${Number(match[3])} ${month}`;
}

/** Average of 1–5 star ratings, one decimal; null when there are none. */
export function averageRating(ratings: number[]): number | null {
  if (ratings.length === 0) return null;
  const sum = ratings.reduce((total, r) => total + r, 0);
  return Math.round((sum / ratings.length) * 10) / 10;
}
