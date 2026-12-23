import "server-only";

import { cookies } from "next/headers";

import {
  DEFAULT_LANG,
  isLanguage,
  LANG_COOKIE,
  LANG_COOKIE_OPTIONS,
  type Language,
} from "./config";
import { createT, type T } from "./translate";

/**
 * The visitor's language on the server (server components, server actions,
 * route handlers). Reading cookies is request data, so with Cache Components
 * the caller must be inside <Suspense> — the root layout's LanguageBoundary
 * wraps every page for this (decision "വഴി 1", 2026-12-19).
 */
export async function getLang(): Promise<Language> {
  const value = (await cookies()).get(LANG_COOKIE)?.value;
  return isLanguage(value) ? value : DEFAULT_LANG;
}

export async function getT(): Promise<T> {
  return createT(await getLang());
}

/** Remember the language in the cookie (server actions / route handlers only). */
export async function saveLangCookie(lang: Language): Promise<void> {
  (await cookies()).set(LANG_COOKIE, lang, LANG_COOKIE_OPTIONS);
}
