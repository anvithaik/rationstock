import "server-only";

import type { ActionResult } from "@/lib/action-result";
import type { CardType } from "@/lib/constants";
import { todayIST } from "@/lib/data/stock";
import {
  findArrivals,
  groupArrivals,
  type ArrivedItem,
} from "@/lib/push/messages";
import { createClient } from "@/lib/supabase/server";
import {
  roundQuantity,
  stockSaveSchema,
  type StockRowInput,
} from "@/lib/validations/stock";

/**
 * Writes stock rows for ONE shop — used by the manual grid ("manual"), the
 * voice assistant ("voice") and the board photo scan ("photo"). The caller
 * has already checked that the logged-in user owns `shopId`. The database does the rest:
 *   - RLS: only the owner of an APPROVED shop may write its stock;
 *   - stock_before_write trigger: sets updated_at / updated_by, clears the
 *     expected date unless status = expected;
 *   - stock_log_history trigger: writes a history row ONLY for real changes.
 * An "expected" date must be today or later (India time). This is checked
 * here on the server too, because the browser checks can be skipped.
 *
 * Phase 8: it also returns which items NEWLY ARRIVED in this save (grouped
 * by card type), so the page can ask "Notify customers?". Empty = no prompt.
 */
export type ArrivalGroup = {
  cardTypes: CardType[];
  itemIds: string[];
  items: ArrivedItem[];
};
export type StockSaveResult = ActionResult<{ arrivals: ArrivalGroup[] }>;

export async function writeStockRows(
  shopId: string,
  rows: StockRowInput[],
  source: "manual" | "voice" | "photo",
): Promise<StockSaveResult> {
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

  // Stock BEFORE the save, to see what is new afterwards.
  const { data: before } = await supabase
    .from("stock")
    .select("item_id, card_type, status, quantity")
    .eq("shop_id", shopId);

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

  const arrivals = findArrivals(
    (before ?? []).map((r) => ({
      itemId: r.item_id,
      cardType: r.card_type,
      status: r.status,
      quantity: r.quantity,
    })),
    parsed.data.rows.map((r) => ({
      itemId: r.itemId,
      cardType: r.cardType,
      status: r.status,
      quantity: roundQuantity(r.quantity),
    })),
  );
  return { ok: true, data: { arrivals: await describeArrivals(arrivals) } };
}

/** Group arrivals by card type and add the item names (for the prompt). */
async function describeArrivals(
  arrivals: { itemId: string; cardType: CardType }[],
): Promise<ArrivalGroup[]> {
  if (arrivals.length === 0) return [];
  const supabase = await createClient();
  const { data: items } = await supabase
    .from("items")
    .select("id, name_en, name_ml")
    .in("id", [...new Set(arrivals.map((a) => a.itemId))])
    .order("sort_order")
    .order("name_en");
  const byId = new Map((items ?? []).map((i) => [i.id, i]));

  return groupArrivals(
    arrivals,
    (items ?? []).map((i) => i.id),
  ).map((group) => ({
    ...group,
    items: group.itemIds.flatMap((id) => {
      const item = byId.get(id);
      return item ? [{ nameEn: item.name_en, nameMl: item.name_ml }] : [];
    }),
  }));
}
