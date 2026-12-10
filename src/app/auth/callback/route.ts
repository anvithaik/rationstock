import { NextResponse, type NextRequest } from "next/server";

import { loadAuthContext } from "@/lib/auth/context";
import { homePathFor } from "@/lib/auth/routing";
import { createClient } from "@/lib/supabase/server";

/**
 * Google login comes back here:
 *   Google -> Supabase -> /auth/callback?code=...
 * The one-time `code` is exchanged for a session (login cookies). Then we send
 * the person to the right place for their role (spec section 6, step 4):
 *   not onboarded -> /onboarding, super_admin -> /admin,
 *   shop_admin -> /dashboard, user -> /home
 *   (+ owners waiting for approval -> /register-shop/status).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const loginWithError = (reason: string) =>
    NextResponse.redirect(new URL(`/login?error=${reason}`, origin));

  // The user pressed "Cancel" on Google, or Google/Supabase reported an error.
  if (searchParams.get("error")) return loginWithError("cancelled");

  const code = searchParams.get("code");
  if (!code) return loginWithError("missing_code");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return loginWithError("exchange_failed");

  const ctx = await loadAuthContext(supabase, data.user.id);
  if (!ctx) return loginWithError("no_profile");

  return NextResponse.redirect(new URL(homePathFor(ctx), origin));
}
