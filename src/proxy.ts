import type { NextRequest } from "next/server";

import { loadAuthContext } from "@/lib/auth/context";
import { redirectFor, ruleFor } from "@/lib/auth/routing";
import { redirectWithSession, updateSession } from "@/lib/supabase/middleware";

/**
 * proxy.ts (called "middleware" before Next.js 16) runs BEFORE every page.
 * It is the gatekeeper:
 *   1. refreshes the login session (cookies),
 *   2. finds out who the user is (role, onboarding, shop status),
 *   3. redirects them if this page is not for them.
 *
 * This is for user experience. The real security is RLS in the database:
 * even if someone skipped this check, the database would refuse the data.
 */
export async function proxy(request: NextRequest) {
  const { supabase, userId, response } = await updateSession(request);
  const { pathname } = request.nextUrl;

  // Public pages need no database lookup.
  if (ruleFor(pathname) === "public") return response;

  const ctx = userId ? await loadAuthContext(supabase, userId) : null;
  const target = redirectFor(pathname, ctx);

  return target ? redirectWithSession(request, response, target) : response;
}

export const config = {
  matcher: [
    // Run on everything EXCEPT static files and images, which need no login.
    "/((?!_next/static|_next/image|favicon.ico|icons/|sw.js|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
