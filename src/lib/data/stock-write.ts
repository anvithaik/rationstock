import "server-only";

import type { ActionResult } from "@/lib/action-result";
import { todayIST } from "@/lib/data/stock";
import { createClient } from "@/lib/supabase/server";
import {
  roundQuantity,
  stockSaveSchema,
  type StockRowInput,
} from "@/lib/validations/stock";

/**
 * Writes stock rows for ONE shop — used by the manual grid ("manual") and
 * the voice assistant ("voice"). The caller has already checked that the
 * logged-in user owns `shopId`. The database does the rest:
 *   - RLS: only the owner of an APPROVED shop may write its stock;
 *   - stock_before_write trigger: sets updated_at / updated_by, clears the
 *     expected date unless status = expected;
 *   - stock_log_history trigger: writes a history row ONLY for real changes.
 * An "expected" date must be today or later (India time). This is checked
 * here on the server too, because the browser checks can be skipped.
 */
export async function writeStockRows(
  shopId: string,
  rows: StockRowInput[],
  source: "manual" | "voice",
): Promise<ActionResult> {
  const parsed = stockSaveSchema.safeParse({ rows });
  if (!parsed.success) {
    return { ok: false, message: "Some values are not valid. Please check." };
  }

  const today = todayIST();
  const pastDate = parsed.data.rows.some(
    (row) =>
      row.status === "expected" &&
      row.expectedDate !== null &&
      row.expectedDate < today,
  );
  if (pastDate) {
    return {
      ok: false,
      message: "An expected date is in the past. Choose today or a later date.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("stock").upsert(
    parsed.data.rows.map((row) => ({
      shop_id: shopId,
      item_id: row.itemId,
      card_type: row.cardType,
      quantity: roundQuantity(row.quantity),
      unit: row.unit,
      status: row.status,
      expected_date: row.status === "expected" ? row.expectedDate : null,
      source,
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
