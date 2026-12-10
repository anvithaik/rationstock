import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Used ONLY by src/proxy.ts, which runs before every page request.
 *
 * Login tokens (JWTs) expire after about an hour. getClaims() checks the token
 * and, if it has expired, uses the refresh token to get a new one. The new
 * cookies must be written to BOTH the request (so the page being rendered sees
 * them) and the response (so the browser stores them) — that is what setAll
 * below does.
 */
export async function updateSession(request: NextRequest) {
  const env = getSupabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          // e.g. Cache-Control: private — a response carrying login cookies
          // must never be cached and served to another user.
          for (const [key, value] of Object.entries(headers ?? {})) {
            response.headers.set(key, value);
          }
        },
      },
    },
  );

  // Don't put any code between createServerClient and getClaims():
  // getClaims() is what verifies + refreshes the session.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub ?? null;

  return { supabase, userId, response };
}

/**
 * Redirect while keeping any refreshed login cookies / headers that
 * updateSession() put on `from`. Without this the browser would lose the new
 * token and the user would be logged out.
 */
export function redirectWithSession(
  request: NextRequest,
  from: NextResponse,
  pathname: string,
): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";

  const redirect = NextResponse.redirect(url);
  for (const cookie of from.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  const cacheControl = from.headers.get("Cache-Control");
  if (cacheControl) redirect.headers.set("Cache-Control", cacheControl);
  return redirect;
}
