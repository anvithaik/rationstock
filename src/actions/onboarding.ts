"use server";

import { redirect } from "next/navigation";

import type { ActionResult } from "@/lib/action-result";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  customerOnboardingSchema,
  toProfileUpdate,
  type CustomerOnboardingInput,
} from "@/lib/validations/customer";

/**
 * Saves the customer onboarding form, then continues to shop selection.
 * `onboarded` stays false until a shop is picked (Phase 6).
 */
export async function saveCustomerProfile(
  input: CustomerOnboardingInput,
): Promise<ActionResult> {
  // 1. Never trust the browser: validate again on the server.
  const parsed = customerOnboardingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Please check the form and try again." };
  }

  // 2. Only a card holder (role "user") fills this form.
  const user = await requireRole(["user"]);

  // 3. Save as the logged-in user — RLS only lets them update their own row,
  //    and the profiles_guard trigger blocks role changes.
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update(toProfileUpdate(parsed.data))
    .eq("id", user.id);

  if (error) {
    return { ok: false, message: "Could not save. Please try again." };
  }

  redirect("/shops/select");
}
