"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { createClient } from "@/lib/supabase/server";
import {
  helpContactsSchema,
  helpContactsToRow,
  type HelpContactsInput,
} from "@/lib/validations/help";

/** Saves the shop's complaint contacts and the complaint book switch. */
export async function saveHelpContacts(
  input: HelpContactsInput,
): Promise<ActionResult> {
  const parsed = helpContactsSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      message: issue?.message ?? "Please check the numbers.",
      field: issue?.path[0]?.toString(),
    };
  }
  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  const { error } = await supabase
    .from("shops")
    .update(helpContactsToRow(parsed.data))
    .eq("id", shop.id);
  if (error) return { ok: false, message: "Couldn't save. Please try again." };
  revalidatePath("/dashboard/help");
  return { ok: true };
}
