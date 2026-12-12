/// <reference lib="webworker" />
/**
 * RationStock service worker (source). `npm run build` bundles this into
 * public/sw.js with `serwist build` (see serwist.config.mjs).
 *
 * A service worker is a small script the browser keeps alive in the
 * background, even when our tab is closed. That is what lets a phone show a
 * notification when the app is not open.
 *
 * Phase 8: push notifications only (the "push" and "notificationclick"
 * events below). Phase 9 adds offline caching to this same file.
 *
 * Next.js ignores this file as a route: only page/layout/route files in
 * src/app become URLs.
 */
import { Serwist, type PrecacheEntry, type SerwistGlobalConfig } from "serwist";

import { parsePushPayload, safeInAppPath } from "../lib/push/payload";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    // `serwist build` replaces this with the precache list (empty in Phase 8).
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // A new sw.js takes over right away instead of waiting for every tab to close.
  skipWaiting: true,
  clientsClaim: true,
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
