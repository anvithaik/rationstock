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
// Phase 8 only needs push notifications, so the precache list is kept EMPTY
// (globPatterns: [], precachePrerendered: false). Phase 9 (offline/PWA) turns
// precaching on here.
import { serwist } from "@serwist/next/config";

export default serwist({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  globPatterns: [],
  precachePrerendered: false,
});
