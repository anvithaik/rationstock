import path from "node:path";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components (Next.js 16 default): pages are dynamic by default, and
  // anything that reads cookies/session must be wrapped in <Suspense>.
  cacheComponents: true,
  partialPrefetching: true,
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
