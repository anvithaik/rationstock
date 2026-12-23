import type { Language } from "./config";
import { en } from "./en";
import { ml } from "./ml";

/**
 * The t() helper (spec section 13): t("home.hello", { name: "Anu" }).
 * Pure — works on the server, in the browser and in tests.
 *
 * en.ts is the master list; ml.ts must have exactly the same keys
 * (TypeScript checks it). A missing Malayalam text falls back to English,
 * and an unknown key shows the key itself, so nothing is ever blank.
 */

/** Same shape as en, but any text (not just the English one). */
type Widen<T> = {
  [K in keyof T]: T[K] extends string ? string : Widen<T[K]>;
};
export type Dictionary = Widen<typeof en>;

/** Every valid key, e.g. "home.hello" | "nav.profile" | … */
type Leaves<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? `${Prefix}${K}`
    : Leaves<T[K], `${Prefix}${K}.`>;
}[keyof T & string];
export type TKey = Leaves<typeof en>;

export type TVars = Record<string, string | number>;

const DICTIONARIES: Record<Language, Dictionary> = { en, ml };

function lookup(dict: Dictionary, key: string): string | undefined {
  let node: unknown = dict;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : undefined;
}

/** "{count} items" + { count: 3 } → "3 items". Unknown {names} stay as they are. */
export function interpolate(text: string, vars?: TVars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

export type T = {
  (key: TKey, vars?: TVars): string;
  /**
   * For messages that MAY be keys — e.g. a Zod error or a server action
   * message: a known key is translated, anything else is shown as it is.
   */
  maybe: (text: string, vars?: TVars) => string;
  lang: Language;
};

export function createT(lang: Language): T {
  const dict = DICTIONARIES[lang];
  const t = ((key: TKey, vars?: TVars) =>
    interpolate(lookup(dict, key) ?? lookup(en, key) ?? key, vars)) as T;
  t.maybe = (text, vars) => {
    const found = lookup(dict, text) ?? lookup(en, text);
    return interpolate(found ?? text, vars);
  };
  t.lang = lang;
  return t;
}
