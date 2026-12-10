import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { loadAuthContext } from "@/lib/auth/context";
import {
  homePathFor,
  type AuthContext,
  type UserRole,
} from "@/lib/auth/routing";
import { createClient } from "@/lib/supabase/server";

/**
 * Data Access Layer for "who is logged in?" on the server.
 * Server Components, Server Actions and Route Handlers call these instead of
 * trusting anything the browser sends (spec security checklist).
 *
 * React's cache() makes repeated calls within ONE request reuse the result,
 * so a page and its components can all call getCurrentUser() cheaply.
 */

export type CurrentUser = AuthContext & {
  id: string;
  fullName: string | null;
  email: string | null;
  avatarUrl: string | null;
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();

  // getClaims() verifies the login token's signature — never trust an
  // unverified session read from cookies.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const [ctx, profileResult] = await Promise.all([
    loadAuthContext(supabase, userId),
    supabase
      .from("profiles")
      .select("full_name, email, avatar_url")
      .eq("id", userId)
      .maybeSingle(),
  ]);
  if (!ctx) return null;

  return {
    id: userId,
    ...ctx,
    fullName: profileResult.data?.full_name ?? null,
    email: profileResult.data?.email ?? null,
    avatarUrl: profileResult.data?.avatar_url ?? null,
  };
});

/** Logged in, or redirect to /login. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Logged in WITH one of these roles, or redirect to the user's own home. */
export async function requireRole(roles: UserRole[]): Promise<CurrentUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect(homePathFor(user));
  return user;
}
