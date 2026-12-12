"use client";

import { useEffect } from "react";

import { ruleFor } from "@/lib/auth/routing";

/**
 * Back button after logout (user's report, 2026-12-12).
 *
 * Browsers keep recently left pages in memory (the "back-forward cache").
 * Pressing Back shows that saved copy WITHOUT asking our server, so after
 * logout the old logged-in page appeared again. (The database still refused
 * its data — RLS — but a shared phone must not show the last person's page.)
 *
 * `pageshow` with `persisted = true` means "this page came from that
 * memory". For app pages (anything not public) we reload instead, so the
 * request goes through proxy.ts again: logged out -> /login (user's choice).
 */
export function BackCacheGuard() {
  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      if (ruleFor(window.location.pathname) === "public") return;
      window.location.reload();
    }
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);
  return null;
}
