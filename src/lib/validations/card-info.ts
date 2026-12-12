import { z } from "zod";

import { CARD_TYPES } from "@/lib/constants";

/**
 * Card info = the shop board's "what each card gets this month, and the
 * rate". Same free-text style as the Super Admin's entitlements
 * ("30 kg", "Free", "₹4/kg"), without the notes column (boards have none).
 */
export const CARD_INFO_QUANTITY_MAX = 100;
export const CARD_INFO_PRICE_MAX = 50;

/** One card type's rows, saved together (one "Save" per card tab). */
export const cardInfoFormSchema = z.object({
  cardType: z.enum(CARD_TYPES),
  rows: z
    .array(
      z.object({
        itemId: z.uuid(),
        quantityText: z.string().trim().max(CARD_INFO_QUANTITY_MAX),
        priceText: z.string().trim().max(CARD_INFO_PRICE_MAX),
      }),
    )
    .max(100),
});
export type CardInfoFormInput = z.input<typeof cardInfoFormSchema>;
type CardInfoRow = z.output<typeof cardInfoFormSchema>["rows"][number];

/**
 * Splits a saved card tab into rows to keep and rows to delete.
 * A row with both boxes empty means "this card gets nothing of it here",
 * so it is not stored.
 */
export function splitCardInfoRows(rows: CardInfoRow[]): {
  toSave: {
    itemId: string;
    quantityText: string | null;
    priceText: string | null;
  }[];
  emptyItemIds: string[];
} {
  const toSave = [];
  const emptyItemIds = [];
  for (const row of rows) {
    if (row.quantityText === "" && row.priceText === "") {
      emptyItemIds.push(row.itemId);
    } else {
      toSave.push({
        itemId: row.itemId,
        quantityText: row.quantityText || null,
        priceText: row.priceText || null,
      });
    }
  }
  return { toSave, emptyItemIds };
}

/**
 * Which list a customer sees for their card (decision: "all or nothing"
 * per card). If the shop wrote anything for this card, ONLY the shop's
 * list; otherwise the Super Admin's default list.
 */
export function pickCardInfo<T>(
  shopRows: T[],
  defaultRows: T[],
): { rows: T[]; fromShop: boolean } {
  return shopRows.length > 0
    ? { rows: shopRows, fromShop: true }
    : { rows: defaultRows, fromShop: false };
}
