import { formatDistanceStrict } from "date-fns";

import type { Language } from "@/lib/constants";
import { createT } from "@/lib/i18n/translate";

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

const ML_UNITS: [limitSeconds: number, seconds: number, word: string][] = [
  [60, 1, "സെക്കൻഡ്"],
  [60 * 60, 60, "മിനിറ്റ്"],
  [24 * 60 * 60, 60 * 60, "മണിക്കൂർ"],
  [30 * 24 * 60 * 60, 24 * 60 * 60, "ദിവസം"],
  [365 * 24 * 60 * 60, 30 * 24 * 60 * 60, "മാസം"],
  [Infinity, 365 * 24 * 60 * 60, "വർഷം"],
];

/**
 * "3 hours ago" / "3 മണിക്കൂർ മുമ്പ്" (never in the future, even if clocks
 * differ). date-fns has no Malayalam, so Malayalam uses the same steps
 * as date-fns' formatDistanceStrict (rounded) with our own words.
 */
export function timeAgo(
  updatedAt: string,
  now: Date,
  lang: Language = "en",
): string {
  const then = new Date(updatedAt);
  const safeThen = then.getTime() > now.getTime() ? now : then;
  if (lang === "en") {
    return formatDistanceStrict(safeThen, now, { addSuffix: true });
  }
  const seconds = (now.getTime() - safeThen.getTime()) / 1000;
  // Like date-fns: the unit is picked from the exact age, then rounded.
  const [, size, word] =
    ML_UNITS.find(([limit]) => seconds < limit) ??
    ML_UNITS[ML_UNITS.length - 1]!;
  return `${Math.round(seconds / size)} ${word} മുമ്പ്`;
}

/** "Updated 3 hours ago" / "3 മണിക്കൂർ മുമ്പ് അപ്ഡേറ്റ് ചെയ്തു". */
export function updatedAgo(
  updatedAt: string,
  now: Date,
  lang: Language = "en",
): string {
  return createT(lang)("time.updated", { ago: timeAgo(updatedAt, now, lang) });
}

/** True when the shop hasn't updated any stock for more than 24 hours. */
export function isStockStale(lastUpdate: string | null, now: Date): boolean {
  return lastUpdate === null || freshnessOf(lastUpdate, now) === "stale";
}
