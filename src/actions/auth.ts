"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

/**
 * Server Action: log out.
 * Clears the Supabase session (and its cookies) on the server, then goes to
 * the login page. Called from <LogoutButton /> in every layout.
 */
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
