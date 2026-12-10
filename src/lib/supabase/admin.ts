import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import { getSupabaseAdminEnv } from "@/lib/env.server";
import type { Database } from "@/types/database";

/**
 * ⚠️ SERVICE ROLE client — BYPASSES Row Level Security.
 *
 * Use it RARELY and only on the server, for jobs that act on behalf of the
 * system rather than one logged-in user, for example:
 *   - sending push notifications to all customers of a shop (Phase 8),
 *   - the daily cron job (Phase 8).
 * Always check the caller's permission yourself BEFORE using it.
 *
 * "server-only" makes the build fail if a client component imports this file,
 * so the service role key can never reach the browser.
 */
export function createAdminClient() {
  const env = getSupabaseAdminEnv();
  return createSupabaseClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    {
      // No user session: never store or refresh tokens for this client.
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
}
