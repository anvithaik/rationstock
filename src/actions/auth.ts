"use server";

import type { ActionResult } from "@/lib/action-result";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Server Action: log out.
 * Clears the Supabase session (and its cookies) on the server. It does NOT
 * redirect: <LogoutButton /> then loads /login as a FULL page load, which
 * also wipes the previous person's pages from the browser's memory (shared
 * family phones). It used to redirect() here; after the confirm popup was
 * added (a button click + await, not a <form>), logout was reported as not
 * working on 2026-12-12, so navigation is now done by the browser itself.
 */
export async function signOut(): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    return { ok: false, message: (await getT())("logout.failed") };
  }
  return { ok: true };
}
