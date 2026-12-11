"use server";

import type { ActionResult } from "@/lib/action-result";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { writeStockRows } from "@/lib/data/stock-write";
import type { StockRowInput } from "@/lib/validations/stock";

/**
 * "Save all" on /dashboard/stock — ONE batch for the whole grid.
 *
 * Every row is written, so every row's "updated" time becomes now
 * (Phase 5 Q1: saving = "I checked all of this just now").
 * Rows for items added later by the admin are created here (decision 3B).
 * The voice assistant saves through the same writeStockRows() (Phase 7).
 */
export async function saveStock(rows: StockRowInput[]): Promise<ActionResult> {
  // The shop id comes from the server, never from the browser.
  const shop = await requireMyApprovedShop();
  return writeStockRows(shop.id, rows, "manual");
}
