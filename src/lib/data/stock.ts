import "server-only";

import { formatInTimeZone } from "date-fns-tz";

import { APP_TIME_ZONE, type CardType } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { withSpecialNote, type StockStatus } from "@/lib/validations/stock";

export type StockItem = {
  id: string;
  name_en: string;
  name_ml: string;
  default_unit: string;
  sort_order: number;
};

export type StockCell = {
  id: string;
  item_id: string;
  card_type: CardType;
  quantity: number | null;
  unit: string | null;
  status: StockStatus;
  expected_date: string | null;
  updated_at: string;
};

/**
 * Active items (in display order) + this shop's stock rows.
 * Items added later by the admin may have no row yet (decision 3B); the grid
 * shows them as "not set" and "Save all" creates their rows.
 */
export async function getShopStock(
  shopId: string,
): Promise<{ items: StockItem[]; cells: StockCell[] }> {
  const supabase = await createClient();
  const [{ data: items }, { data: cells }, { data: shop }] = await Promise.all([
    supabase
      .from("items")
      .select("id, name_en, name_ml, default_unit, sort_order, is_special")
      .eq("is_active", true)
      .order("sort_order")
      .order("name_en"),
    supabase
      .from("stock")
      .select(
        "id, item_id, card_type, quantity, unit, status, expected_date, updated_at",
      )
      .eq("shop_id", shopId),
    supabase
      .from("shops")
      .select("special_distribution_note")
      .eq("id", shopId)
      .maybeSingle(),
  ]);
  // "Special distribution" shows this month's note in its name
  // ("Special distribution · Onam kit"), everywhere the name is shown.
  const note = shop?.special_distribution_note ?? null;
  return {
    items: (items ?? []).map(({ is_special, ...item }) =>
      is_special
        ? {
            ...item,
            name_en: withSpecialNote(item.name_en, note),
            name_ml: withSpecialNote(item.name_ml, note),
          }
        : item,
    ),
    cells: cells ?? [],
  };
}

/** The shop's "Special distribution" note, and whether that item exists. */
export async function getSpecialNote(shopId: string) {
  const supabase = await createClient();
  const [{ data: special }, { data: shop }] = await Promise.all([
    supabase
      .from("items")
      .select("id")
      .eq("is_special", true)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle(),
    supabase
      .from("shops")
      .select("special_distribution_note")
      .eq("id", shopId)
      .maybeSingle(),
  ]);
  return {
    hasSpecialItem: special !== null,
    note: shop?.special_distribution_note ?? "",
  };
}

/**
 * Upcoming special days (today and later, India date), nearest first:
 * holidays (kind 'holiday') AND special working days (kind 'working').
 */
export async function getUpcomingHolidays(shopId: string, limit = 60) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shop_holidays")
    .select("id, date, reason, kind, opening_time, closing_time")
    .eq("shop_id", shopId)
    .gte("date", todayIST())
    .order("date")
    .limit(limit);
  return data ?? [];
}

/**
 * The current time, for server components that show "X hours ago".
 * (Kept out of component bodies: React wants components to be pure.)
 */
export function currentTime(): Date {
  return new Date();
}

/** Today's date in India, e.g. "2026-12-10". */
export function todayIST(): string {
  return formatInTimeZone(currentTime(), APP_TIME_ZONE, "yyyy-MM-dd");
}
