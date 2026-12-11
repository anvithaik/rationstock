import path from "node:path";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components (Next.js 16 default): pages are dynamic by default, and
  // anything that reads cookies/session must be wrapped in <Suspense>.
  cacheComponents: true,
  partialPrefetching: true,
  // DEV ONLY: testing on a phone through a VS Code dev tunnel.
  // The tunnel sends Server Action requests with `origin: localhost:3000` but
  // `x-forwarded-host: <tunnel>.devtunnels.ms`. Next.js sees the mismatch and
  // blocks the action (CSRF protection), so logout / forms fail on the phone.
  // Allowing "localhost:3000" here, only in development, lets them through.
  // In production (Vercel) this list stays empty, so the full check applies.
  ...(process.env.NODE_ENV === "development" && {
    experimental: {
      serverActions: { allowedOrigins: ["localhost:3000"] },
    },
  }),
  turbopack: {
    // Pin the project root so Turbopack doesn't pick up a stray lockfile in a
    // parent folder (e.g. the user's home directory).
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
