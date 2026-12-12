/// <reference lib="webworker" />
/**
 * RationStock service worker (source). `npm run build` bundles this into
 * public/sw.js with `serwist build` (see serwist.config.mjs).
 *
 * A service worker is a small script the browser keeps alive in the
 * background, even when our tab is closed. That is what lets a phone show a
 * notification when the app is not open.
 *
 * Phase 8: push notifications (the "push" and "notificationclick" events).
 * Phase 9: offline support (precache + the /offline fallback, below).
 *
 * Next.js ignores this file as a route: only page/layout/route files in
 * src/app become URLs.
 */
import {
  CacheFirst,
  ExpirationPlugin,
  NetworkOnly,
  Serwist,
  type PrecacheEntry,
  type SerwistGlobalConfig,
} from "serwist";

import { parsePushPayload, safeInAppPath } from "../lib/push/payload";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    // `serwist build` replaces this with the precache list: the app's JS/CSS
    // (.next/static), the icons (public/) and the /offline page.
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

/**
 * Phase 9 — offline. The rule is simple on purpose:
 *  - App files (JS, CSS, icons) are saved on the phone at install
 *    ("precache"); fonts are saved the first time they are used.
 *  - Pages and data ALWAYS come from the network. We never show an old copy
 *    of a page as if it were live (stock changes every day, and pages are
 *    different for each logged-in person).
 *  - If a page can't load (no internet), the saved /offline page is shown
 *    instead; it shows the last stock this phone saw.
 */
const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // A new sw.js takes over right away instead of waiting for every tab to close.
  skipWaiting: true,
  clientsClaim: true,
  runtimeCaching: [
    {
      // Fonts (Noto Sans + Malayalam): kept the first time a page uses them,
      // so the /offline page still shows proper Malayalam letters. Their
      // file names contain a hash, so a saved copy is never out of date.
      matcher: ({ request, sameOrigin, url }) =>
        sameOrigin &&
        request.destination === "font" &&
        url.pathname.startsWith("/_next/static/media/"),
      handler: new CacheFirst({
        cacheName: "fonts",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 20,
            maxAgeSeconds: 365 * 24 * 60 * 60,
          }),
        ],
      }),
    },
    {
      // Opening a page: network only — fallbacks (below) step in on failure.
      matcher: ({ request, sameOrigin }) =>
        sameOrigin && request.mode === "navigate",
      handler: new NetworkOnly(),
    },
  ],
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },
});

// ── 1. A push arrived from our server → show it as a notification ─────────
self.addEventListener("push", (event) => {
  let raw: unknown = null;
  try {
    raw = event.data?.json() ?? null;
  } catch {
    raw = null; // not JSON → parsePushPayload falls back to a generic message
  }
  const payload = parsePushPayload(raw);

  // waitUntil keeps the worker alive until the notification is on screen.
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      tag: payload.tag,
      icon: "/icons/icon-192.png", // big picture next to the message
      badge: "/icons/badge-96.png", // small white "RS" in the Android status bar
      data: { url: payload.url },
    }),
  );
});

// ── 2. The user tapped the notification → open (or focus) the right page ──
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = safeInAppPath(
    (event.notification.data as { url?: unknown } | null)?.url,
  );
  const target = new URL(path, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      // Reuse an open RationStock tab if there is one.
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin) {
          await client.focus();
          if ("navigate" in client) await client.navigate(target);
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});

serwist.addEventListeners();
