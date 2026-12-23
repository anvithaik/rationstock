"use client";

import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";

import { isLanguage, LANG_COOKIE, type Language } from "@/lib/i18n/config";
import { createT, type T } from "@/lib/i18n/translate";

/**
 * Gives client components the language and t(): `const t = useT();`.
 *
 * The server tells us the language it rendered with (`lang`). In the
 * browser the cookie wins when it differs — this matters for the offline
 * page, which the service worker saved once and may have been saved in the
 * other language.
 */
const LanguageContext = createContext<Language>("en");

const listeners = new Set<() => void>();

/** Called after the cookie changes, so every useT() re-renders at once. */
export function notifyLanguageChange() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function cookieLanguage(): Language | null {
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${LANG_COOKIE}=([^;]*)`),
  );
  const value = match?.[1];
  return isLanguage(value) ? value : null;
}

export function LanguageProvider({
  lang,
  fixed = false,
  children,
}: {
  lang: Language;
  /** Ignore the cookie — the Super Admin portal is always English. */
  fixed?: boolean;
  children: React.ReactNode;
}) {
  const fromCookie = useSyncExternalStore(
    subscribe,
    () => cookieLanguage() ?? lang,
    () => lang,
  );
  const current = fixed ? lang : fromCookie;
  return (
    <LanguageContext.Provider value={current}>
      {/* lang="ml" lets screen readers and the font pick Malayalam. */}
      <div lang={current} className="contents">
        {children}
      </div>
    </LanguageContext.Provider>
  );
}

export function useLang(): Language {
  return useContext(LanguageContext);
}

export function useT(): T {
  const lang = useLang();
  return useMemo(() => createT(lang), [lang]);
}
