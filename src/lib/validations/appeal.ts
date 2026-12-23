import { z } from "zod";

/**
 * Shop appeals: a suspended owner asks the Super Admin for a review.
 * The same limits are in the database (shop_appeals checks and functions).
 */

export const appealSchema = z.object({
  message: z
    .string()
    .trim()
    .min(10, { error: "owner.valid.min10" })
    .max(1000, { error: "validation.max1000" }),
});
export type AppealInput = z.input<typeof appealSchema>;

export const appealReplySchema = z.object({
  appealId: z.uuid(),
  reply: z
    .string()
    .trim()
    .min(3, { error: "Write a reply (at least 3 characters)" })
    .max(1000, { error: "Keep it under 1000 characters" }),
});
export type AppealReplyInput = z.input<typeof appealReplySchema>;
