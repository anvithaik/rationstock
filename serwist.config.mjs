// Service worker build config (Serwist "configurator mode").
//
// Why this file exists: Next.js 16 builds with Turbopack, and Serwist's
// `withSerwist()` wrapper only works with webpack. So we build the service
// worker as a separate step after `next build`:
//
//   npm run build  →  next build  &&  serwist build serwist.config.mjs
//
// `serwist build` bundles src/app/sw.ts (with esbuild) into public/sw.js.
// public/sw.js is a build output, so it is git-ignored.
//
// Phase 9 — what is saved on the phone at install ("precache"):
//   - .next/static/**  the app's JS and CSS (file names contain a hash, so a
//                       new deploy simply brings new files). Fonts are not in
//                       Serwist's default list; sw.ts saves them on first use.
//   - public/**        the app icons
//   - /offline         the "no internet" page (see src/app/sw.ts)
// NOT the other pages: `precachePrerendered: false`, because Next.js 16
// pre-renders page SHELLS (home, dashboard…) that must never be served from
// cache as if they were the live page.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

import { serwist } from "@serwist/next/config";

/**
 * A new value for every build, so phones download the new /offline page
 * (it points at the new build's JS files). `next build` writes BUILD_ID.
 */
function buildRevision() {
  try {
    return readFileSync(".next/BUILD_ID", "utf8").trim();
  } catch {
    return randomUUID();
  }
}

export default serwist({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  precachePrerendered: false,
  additionalPrecacheEntries: [{ url: "/offline", revision: buildRevision() }],
});
