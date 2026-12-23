import { LANGUAGES, type Language } from "@/lib/constants";

/**
 * Phase 11 i18n settings (spec section 13).
 * The chosen language lives in a cookie (so even the login page can be in
 * Malayalam) AND in profiles.preferred_language (so it follows the person
 * to a new phone). Decision of 2026-12-19.
 */
export const LANG_COOKIE = "rs-lang";
export const DEFAULT_LANG: Language = "en";
/** One year: the choice should outlive a browser restart. */
export const LANG_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const LANG_COOKIE_OPTIONS = {
  path: "/",
  maxAge: LANG_COOKIE_MAX_AGE,
  sameSite: "lax",
  // Not secret, and the browser reads it too (LanguageProvider).
  httpOnly: false,
} as const;

export function isLanguage(value: unknown): value is Language {
  return (
    typeof value === "string" &&
    (LANGUAGES as readonly string[]).includes(value)
  );
}

export type { Language };
