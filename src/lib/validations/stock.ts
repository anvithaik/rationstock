import { z } from "zod";

import { CARD_TYPES, ITEM_UNITS } from "@/lib/constants";
import type { TKey } from "@/lib/i18n/translate";
import { TIME_REGEX } from "@/lib/validations/common";
import type { Database } from "@/types/database";

export type StockStatus = Database["public"]["Enums"]["stock_status"];

export const STOCK_STATUSES = [
  "available",
  "low",
  "out_of_stock",
  "expected",
] as const satisfies readonly StockStatus[];

/** i18n keys (Phase 11): show with t(STOCK_STATUS_LABELS[status]). */
export const STOCK_STATUS_LABELS: Record<StockStatus, TKey> = {
  available: "stock.available",
  low: "stock.low",
  out_of_stock: "stock.out",
  expected: "stock.expected",
};

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** One cell of the stock grid: item x card type. */
export const stockRowSchema = z
  .object({
    itemId: z.uuid(),
    cardType: z.enum(CARD_TYPES),
    // numeric(10,2) in the database: up to 99,999,999.99, two decimals.
    quantity: z
      .number({ error: "owner.valid.number" })
      .min(0, { error: "owner.valid.negative" })
      .max(99_999_999, { error: "owner.valid.tooLarge" })
      .nullable(),
    unit: z.enum(ITEM_UNITS),
    status: z.enum(STOCK_STATUSES),
    expectedDate: z.string().regex(DATE_REGEX).nullable(),
  })
  .refine((row) => row.status !== "expected" || row.expectedDate !== null, {
    error: "owner.valid.expectedDate",
    path: ["expectedDate"],
  });

export type StockRowInput = z.input<typeof stockRowSchema>;

/** "Save all": every cell of the grid in one batch (Phase 5 Q1). */
export const stockSaveSchema = z.object({
  rows: z.array(stockRowSchema).min(1).max(500),
});

/** Rounds to 2 decimals, like numeric(10,2). */
export function roundQuantity(value: number | null): number | null {
  return value === null ? null : Math.round(value * 100) / 100;
}

/**
 * Cleans what the owner types in a quantity box: drops leading zeros, so
 * typing 90 into a box that shows "0" gives "90", not "090".
 * "0", "0.5" and "" stay as they are.
 */
export function tidyQuantityText(text: string): string {
  return text.replace(/^(\s*)0+(?=\d)/, "$1");
}

/** Text in the quantity box -> number | null ("" = not set). */
export function parseQuantity(text: string): number | null | "invalid" {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) && value >= 0 ? value : "invalid";
}

// --------------------------------------------------------------- holidays

export const holidaySchema = z.object({
  date: z.string().regex(DATE_REGEX, { error: "owner.valid.date" }),
  reason: z.string().trim().max(200, { error: "owner.valid.max200" }),
});
export type HolidayInput = z.input<typeof holidaySchema>;

// ------------------------------------------------- special working days
/**
 * A weekly off day (e.g. Sunday) that the government made a working day.
 * The owner may give that day its own opening/closing time (decision).
 */
export const workingDaySchema = z
  .object({
    date: z.string().regex(DATE_REGEX, { error: "owner.valid.date" }),
    openingTime: z
      .string()
      .regex(TIME_REGEX, { error: "owner.valid.openingTime" }),
    closingTime: z
      .string()
      .regex(TIME_REGEX, { error: "owner.valid.closingTime" }),
    reason: z.string().trim().max(200, { error: "owner.valid.max200" }),
  })
  .refine((v) => v.closingTime > v.openingTime, {
    error: "owner.valid.closeAfterOpen",
    path: ["closingTime"],
  });
export type WorkingDayInput = z.input<typeof workingDaySchema>;

/** 0 = Sunday … 6 = Saturday, for a "yyyy-MM-dd" date (no time zone issues). */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)).getUTCDay();
}

/** "Special distribution" note: what it is this month ("Onam kit"). */
export const SPECIAL_NOTE_MAX = 60;
export const specialNoteSchema = z
  .string()
  .trim()
  .max(
    SPECIAL_NOTE_MAX,
    `Keep it short: at most ${SPECIAL_NOTE_MAX} characters.`,
  );

/** "Special distribution" + this month's note -> "Special distribution · Onam kit". */
export function withSpecialNote(name: string, note: string | null): string {
  const text = note?.trim();
  return text ? `${name} · ${text}` : name;
}
