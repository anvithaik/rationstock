import { z } from "zod";

import { KERALA_DISTRICTS } from "@/lib/constants";

/**
 * Small building blocks shared by several forms.
 * The same schemas run in the browser (instant feedback) AND in the server
 * action (the real check — the browser can be bypassed).
 */

/** 10-digit Indian mobile number starting with 6–9 (same rule as the DB). */
export const MOBILE_REGEX = /^[6-9][0-9]{9}$/;

/** "HH:MM" in 24-hour format, as produced by <input type="time">. */
export const TIME_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export const districtSchema = z.enum(KERALA_DISTRICTS, {
  error: "validation.chooseDistrict", // an i18n key (Phase 11)
});

/** An optional mobile number: empty, or a valid 10-digit number. */
export const optionalMobileSchema = z
  .string()
  .trim()
  .refine((v) => v === "" || MOBILE_REGEX.test(v), {
    error: "validation.mobile",
  });

/** Form inputs give "" for an empty optional field; the database wants null. */
export function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/**
 * Makes user search text safe for a PostgREST `or=(...)` filter, where
 * commas, brackets and wildcards have special meaning.
 */
export function sanitizeSearch(text: string): string {
  return text
    .replace(/[,()*%\\:"']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}
