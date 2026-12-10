import type { SupabaseClient } from "@supabase/supabase-js";

import type { AuthContext } from "@/lib/auth/routing";
import type { Database } from "@/types/database";

/**
 * Loads role + onboarding + owned-shop status for one user, straight from the
 * database (Phase 2 Q3: always fresh — e.g. right after the admin approves a
 * shop, the owner gets the dashboard without logging in again).
 *
 * Works with any Supabase client that is logged in as `userId`. RLS lets a
 * user read their own profile and their own shop, so no special rights needed.
 * Returns null if the profile row is missing.
 */
export async function loadAuthContext(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<AuthContext | null> {
  // The two queries don't depend on each other, so run them in parallel.
  const [profileResult, shopResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("role, onboarded, card_type")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("shops")
      .select("status")
      .eq("owner_id", userId)
      .maybeSingle(),
  ]);

  const profile = profileResult.data;
  if (!profile) return null;

  return {
    role: profile.role,
    onboarded: profile.onboarded,
    hasCardType: profile.card_type !== null,
    shopStatus: shopResult.data?.status ?? null,
  };
}
