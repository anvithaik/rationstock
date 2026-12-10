/**
 * Next.js calls `register()` once when the server starts.
 * We use it to validate environment variables at startup:
 *  - production (`next start`, Vercel): a missing variable stops the server
 *    with a clear message, so a broken deploy fails fast;
 *  - development: we only print a warning, so the app can still be built
 *    phase by phase before every key (Gemini, VAPID, ...) exists.
 */
export async function register() {
  // Only check in the Node.js server runtime, and not while `next build` runs.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  const { getServerEnv } = await import("@/lib/env.server");

  try {
    getServerEnv();
  } catch (error) {
    if (process.env.NODE_ENV === "production") throw error;
    console.warn(`\n[RationStock] ${(error as Error).message}\n`);
  }
}
