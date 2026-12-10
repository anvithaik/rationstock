"use server";

import type { ActionResult } from "@/lib/action-result";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { createClient } from "@/lib/supabase/server";
import {
  roundQuantity,
  stockSaveSchema,
  type StockRowInput,
} from "@/lib/validations/stock";

/**
 * "Save all" on /dashboard/stock — ONE batch for the whole grid.
 *
 * Every row is written, so every row's "updated" time becomes now
 * (Phase 5 Q1: saving = "I checked all of this just now").
 * The database does the rest:
 *   - RLS: only the owner of an APPROVED shop may write its stock;
 *   - stock_before_write trigger: sets updated_at / updated_by, clears the
 *     expected date unless status = expected;
 *   - stock_log_history trigger: writes a history row ONLY for real changes.
 * Rows for items added later by the admin are created here (decision 3B).
 */
export async function saveStock(rows: StockRowInput[]): Promise<ActionResult> {
  const parsed = stockSaveSchema.safeParse({ rows });
  if (!parsed.success) {
    return { ok: false, message: "Some values are not valid. Please check." };
  }

  // The shop id comes from the server, never from the browser.
  const shop = await requireMyApprovedShop();
  const supabase = await createClient();

  const { error } = await supabase.from("stock").upsert(
    parsed.data.rows.map((row) => ({
      shop_id: shop.id,
      item_id: row.itemId,
      card_type: row.cardType,
      quantity: roundQuantity(row.quantity),
      unit: row.unit,
      status: row.status,
      expected_date: row.status === "expected" ? row.expectedDate : null,
      source: "manual",
    })),
    { onConflict: "shop_id,card_type,item_id" },
  );

  if (error) {
    return {
      ok: false,
      message: "Could not save the stock. Please try again.",
    };
  }
  return { ok: true };
}
