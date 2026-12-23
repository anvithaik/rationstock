"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { writeStockRows, type StockSaveResult } from "@/lib/data/stock-write";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { specialNoteSchema, type StockRowInput } from "@/lib/validations/stock";

/**
 * What the "Special distribution" item is this month ("Onam kit"), shown to
 * customers next to the item. Empty = no note.
 */
export async function saveSpecialNote(note: string): Promise<ActionResult> {
  const t = await getT();
  const parsed = specialNoteSchema.safeParse(note);
  if (!parsed.success) {
    return {
      ok: false,
      message: t.maybe(
        parsed.error.issues[0]?.message ?? "owner.act.checkText",
      ),
    };
  }
  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  const { error } = await supabase
    .from("shops")
    .update({ special_distribution_note: parsed.data || null })
    .eq("id", shop.id);
  if (error) return { ok: false, message: t("common.couldNotSave") };
  revalidatePath("/dashboard/stock");
  return { ok: true };
}

/**
 * "Save all" on /dashboard/stock — ONE batch for the whole grid.
 *
 * Every row is written, so every row's "updated" time becomes now
 * (Phase 5 Q1: saving = "I checked all of this just now").
 * Rows for items added later by the admin are created here (decision 3B).
 * The voice assistant saves through the same writeStockRows() (Phase 7).
 */
export async function saveStock(
  rows: StockRowInput[],
): Promise<StockSaveResult> {
  // The shop id comes from the server, never from the browser.
  const shop = await requireMyApprovedShop();
  return writeStockRows(shop.id, rows, "manual");
}
