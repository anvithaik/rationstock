import { z } from "zod";

import { CARD_TYPES } from "@/lib/constants";
import type { TKey } from "@/lib/i18n/translate";

/**
 * Announcements (shop → its customers) and the "Notify customers?" prompts.
 * The same limits are in the database (announcements table checks).
 */

export const ANNOUNCEMENT_TYPES = [
  "general",
  "stock_arrival",
  "holiday",
  "deadline",
] as const;
export type AnnouncementType = (typeof ANNOUNCEMENT_TYPES)[number];

/** i18n keys (Phase 11): show with t(ANNOUNCEMENT_TYPE_LABELS[type]). */
export const ANNOUNCEMENT_TYPE_LABELS: Record<AnnouncementType, TKey> = {
  general: "announcements.notice",
  stock_arrival: "announcements.stockArrival",
  holiday: "announcements.holiday",
  deadline: "announcements.deadline",
};

const title = z
  .string()
  .trim()
  .min(1, { error: "owner.valid.title" })
  .max(120, { error: "owner.valid.titleMax" });
const body = z
  .string()
  .trim()
  .min(1, { error: "owner.valid.message" })
  .max(1000, { error: "validation.max1000" });

/** The "New announcement" form on /dashboard/notifications. */
export const announcementSchema = z.object({
  title,
  body,
  type: z.enum(ANNOUNCEMENT_TYPES),
  // Empty list = every card type.
  cardTypes: z.array(z.enum(CARD_TYPES)).max(4),
  sendPush: z.boolean(),
});
export type AnnouncementInput = z.input<typeof announcementSchema>;

/** Text the owner typed over the auto text (goes to everyone as written). */
export const customTextSchema = z.object({ title, body });
export type CustomText = z.infer<typeof customTextSchema>;

/** "Notify customers?" after a stock save. */
export const notifyStockSchema = z.object({
  groups: z
    .array(
      z.object({
        cardTypes: z.array(z.enum(CARD_TYPES)).min(1).max(4),
        itemIds: z.array(z.uuid()).min(1).max(50),
      }),
    )
    .min(1)
    .max(4),
  custom: customTextSchema.nullable(),
});
export type NotifyStockInput = z.input<typeof notifyStockSchema>;

/** "Tell customers?" after adding a holiday. */
export const notifyHolidaySchema = z.object({
  holidayId: z.uuid(),
  custom: customTextSchema.nullable(),
});
export type NotifyHolidayInput = z.input<typeof notifyHolidaySchema>;
