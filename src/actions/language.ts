"use server";

import type { ActionResult } from "@/lib/action-result";
import { isLanguage, type Language } from "@/lib/i18n/config";
import { saveLangCookie } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

/**
 * The language toggle (header, sidebar, landing and login pages).
 * Saves the choice in the cookie, and — when someone is logged in — in
 * profiles.preferred_language too (RLS: own row only), so push
 * notifications and a new phone use the same language.
 */
export async function setLanguage(lang: Language): Promise<ActionResult> {
  if (!isLanguage(lang)) return { ok: false, message: "Unknown language." };

  await saveLangCookie(lang);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    await supabase
      .from("profiles")
      .update({ preferred_language: lang })
      .eq("id", user.id);
  }
  return { ok: true };
}
