import "server-only";

import type { CardType } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { splitCardInfoRows } from "@/lib/validations/card-info";

export type CardInfoItem = { id: string; nameEn: string; nameMl: string };
export type CardInfoEntry = {
  card_type: CardType;
  item_id: string;
  quantity_text: string | null;
  price_text: string | null;
};

/**
 * Everything the owner's "Card info" page needs:
 *   - active items in display order (the rows of every card tab);
 *   - the shop's own entries (what customers see, per card, if any);
 *   - the Super Admin's entries (the default list, used to pre-fill).
 */
export async function getCardInfoEditorData(shopId: string): Promise<{
  items: CardInfoItem[];
  shopEntries: CardInfoEntry[];
  defaultEntries: CardInfoEntry[];
}> {
  const supabase = await createClient();
  const [{ data: items }, { data: shopEntries }, { data: defaultEntries }] =
    await Promise.all([
      supabase
        .from("items")
        .select("id, name_en, name_ml")
        .eq("is_active", true)
        .order("sort_order")
        .order("name_en"),
      supabase
        .from("shop_entitlements")
        .select("card_type, item_id, quantity_text, price_text")
        .eq("shop_id", shopId),
      supabase
        .from("entitlements")
        .select("card_type, item_id, quantity_text, price_text"),
    ]);
  return {
    items: (items ?? []).map((item) => ({
      id: item.id,
      nameEn: item.name_en,
      nameMl: item.name_ml,
    })),
    shopEntries: shopEntries ?? [],
    defaultEntries: defaultEntries ?? [],
  };
}

/**
 * Writes ONE card's rows for a shop: filled rows are inserted or updated,
 * rows with both boxes empty are deleted. Used by the Card info page and
 * the board photo scan. RLS (owns_shop) checks the owner in the database.
 */
export async function writeCardInfo(
  shopId: string,
  cardType: CardType,
  rows: { itemId: string; quantityText: string; priceText: string }[],
): Promise<boolean> {
  const supabase = await createClient();
  const { toSave, emptyItemIds } = splitCardInfoRows(rows);

  if (toSave.length > 0) {
    const { error } = await supabase.from("shop_entitlements").upsert(
      toSave.map((row) => ({
        shop_id: shopId,
        card_type: cardType,
        item_id: row.itemId,
        quantity_text: row.quantityText,
        price_text: row.priceText,
      })),
      { onConflict: "shop_id,card_type,item_id" },
    );
    if (error) return false;
  }

  if (emptyItemIds.length > 0) {
    const { error } = await supabase
      .from("shop_entitlements")
      .delete()
      .eq("shop_id", shopId)
      .eq("card_type", cardType)
      .in("item_id", emptyItemIds);
    if (error) return false;
  }
  return true;
}
