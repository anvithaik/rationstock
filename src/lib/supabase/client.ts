import { createBrowserClient } from "@supabase/ssr";

import { getSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Supabase client for CLIENT components (runs in the browser).
 * Uses only the public URL + anon/publishable key; what it may read or write
 * is decided by Row Level Security in the database, not by this code.
 * The session lives in cookies, so the server sees the same login.
 */
export function createClient() {
  const env = getSupabaseEnv();
  return createBrowserClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
