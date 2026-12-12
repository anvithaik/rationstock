import { z } from "zod";

import { CARD_TYPES } from "@/lib/constants";
import {
  CARD_INFO_PRICE_MAX,
  CARD_INFO_QUANTITY_MAX,
} from "@/lib/validations/card-info";
import { stockRowSchema } from "@/lib/validations/stock";

/**
 * "Confirm & Save" on the board scan preview: the ticked stock rows (in the
 * same shape as the stock grid) and the ticked card-info changes.
 */
export const boardSaveSchema = z
  .object({
    stock: z.array(stockRowSchema).max(500),
    cardInfo: z
      .array(
        z.object({
          cardType: z.enum(CARD_TYPES),
          itemId: z.uuid(),
          quantityText: z.string().trim().max(CARD_INFO_QUANTITY_MAX),
          priceText: z.string().trim().max(CARD_INFO_PRICE_MAX),
        }),
      )
      .max(500),
    logId: z.uuid().nullable(),
  })
  .refine((v) => v.stock.length + v.cardInfo.length > 0, {
    error: "Tick at least one change to save.",
  });
export type BoardSaveInput = z.input<typeof boardSaveSchema>;
