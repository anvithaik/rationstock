import { z } from "zod";

import { CARD_TYPES, ITEM_UNITS } from "@/lib/constants";
import type { Database } from "@/types/database";

export type StockStatus = Database["public"]["Enums"]["stock_status"];

export const STOCK_STATUSES = [
  "available",
  "low",
  "out_of_stock",
  "expected",
] as const satisfies readonly StockStatus[];

export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  available: "Available",
  low: "Low",
  out_of_stock: "Out of stock",
  expected: "Expected",
};

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** One cell of the stock grid: item x card type. */
export const stockRowSchema = z
  .object({
    itemId: z.uuid(),
    cardType: z.enum(CARD_TYPES),
    // numeric(10,2) in the database: up to 99,999,999.99, two decimals.
    quantity: z
      .number({ error: "Enter a number" })
      .min(0, { error: "Can't be negative" })
      .max(99_999_999, { error: "Too large" })
      .nullable(),
    unit: z.enum(ITEM_UNITS),
    status: z.enum(STOCK_STATUSES),
    expectedDate: z.string().regex(DATE_REGEX).nullable(),
  })
  .refine((row) => row.status !== "expected" || row.expectedDate !== null, {
    error: "Choose the expected date",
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

/** Text in the quantity box -> number | null ("" = not set). */
export function parseQuantity(text: string): number | null | "invalid" {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) && value >= 0 ? value : "invalid";
}

// --------------------------------------------------------------- holidays

export const holidaySchema = z.object({
  date: z.string().regex(DATE_REGEX, { error: "Choose a date" }),
  reason: z.string().trim().max(200, { error: "Keep it under 200 characters" }),
});
export type HolidayInput = z.input<typeof holidaySchema>;
