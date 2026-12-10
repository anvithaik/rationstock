import "server-only";

import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

import { getSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 * It reads the login session from the request cookies, so every query runs
 * AS the logged-in user and RLS applies. Create a new one per request.
 */
export async function createClient() {
  const env = getSupabaseEnv();
  const cookieStore = await cookies();

  // The Supabase client reads the clock (Date.now) to check whether the
  // login token has expired. With Partial Prefetching, cookies() can already
  // resolve during a prefetch render, where reading the time is not allowed.
  // io() stops the prefetch here, so everything after it (the user's own
  // data) runs only on the real request. On a real request, in Route
  // Handlers and in Server Actions it resolves immediately.
  await io();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Components may not set cookies. That's fine: proxy.ts
            // refreshes the session (and writes the cookies) on every request.
          }
        },
      },
    },
  );
}
