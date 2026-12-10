import { z } from "zod";

import { CARD_TYPES, ITEM_UNITS } from "@/lib/constants";

/** Super Admin forms (Phase 4). Used by the dialogs AND the server actions. */

const reasonSchema = z
  .string()
  .trim()
  .min(3, { error: "Please write a reason (at least 3 characters)" })
  .max(500, { error: "Keep the reason under 500 characters" });

/** Reject a pending shop, or suspend an approved one: both need a reason. */
export const shopReasonSchema = z.object({
  shopId: z.uuid(),
  reason: reasonSchema,
});
export type ShopReasonInput = z.input<typeof shopReasonSchema>;

export const shopIdSchema = z.uuid();

/** "rice, ari, അരി" -> ["rice", "ari", "അരി"] (trimmed, no blanks or repeats). */
export function parseKeywords(text: string): string[] {
  const words = text
    .split(",")
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word.length > 0);
  return [...new Set(words)];
}

export const itemFormSchema = z.object({
  /** Empty = new item. */
  id: z.union([z.uuid(), z.literal("")]),
  nameEn: z.string().trim().min(2, { error: "Enter the English name" }).max(60),
  nameMl: z
    .string()
    .trim()
    .min(1, { error: "Enter the Malayalam name" })
    .max(60),
  defaultUnit: z.enum(ITEM_UNITS, { error: "Choose a unit" }),
  /** Comma-separated words the voice assistant listens for. */
  keywords: z
    .string()
    .max(1000)
    .refine((text) => parseKeywords(text).length <= 50, {
      error: "At most 50 keywords",
    }),
  sortOrder: z.coerce
    .number<string>({ error: "Enter a number" })
    .int({ error: "Use a whole number" })
    .min(0)
    .max(999),
  isActive: z.boolean(),
});
export type ItemFormInput = z.input<typeof itemFormSchema>;
export type ItemFormValues = z.output<typeof itemFormSchema>;

/** One card type's entitlements, saved together. */
export const entitlementsFormSchema = z.object({
  cardType: z.enum(CARD_TYPES),
  rows: z
    .array(
      z.object({
        itemId: z.uuid(),
        quantityText: z.string().trim().max(100),
        priceText: z.string().trim().max(50),
        notes: z.string().trim().max(200),
      }),
    )
    .max(100),
});
export type EntitlementsFormInput = z.input<typeof entitlementsFormSchema>;

/**
 * Makes user search text safe for a PostgREST `or=(...)` filter, where
 * commas, brackets and wildcards have special meaning.
 */
export function sanitizeSearch(text: string): string {
  return text
    .replace(/[,()*%\\:"']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}
