"use server";

import { formatInTimeZone } from "date-fns-tz";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { APP_TIME_ZONE } from "@/lib/constants";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { createClient } from "@/lib/supabase/server";
import { holidaySchema, type HolidayInput } from "@/lib/validations/stock";

/** Holidays on /dashboard/holidays. (Notifying customers comes in Phase 8.) */

export async function addHoliday(input: HolidayInput): Promise<ActionResult> {
  const parsed = holidaySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please choose a date." };

  const today = formatInTimeZone(new Date(), APP_TIME_ZONE, "yyyy-MM-dd");
  if (parsed.data.date < today) {
    return { ok: false, message: "Choose today or a future date." };
  }

  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  const { error } = await supabase.from("shop_holidays").insert({
    shop_id: shop.id,
    date: parsed.data.date,
    reason: parsed.data.reason || null,
  });

  if (error?.code === "23505") {
    return { ok: false, message: "This date is already a holiday." };
  }
  if (error) return { ok: false, message: "Could not save. Please try again." };
  return { ok: true };
}

/** "Edit" on a holiday: change its date and/or reason (same checks as add). */
export async function updateHoliday(
  id: string,
  input: HolidayInput,
): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, message: "Invalid holiday." };
  }
  const parsed = holidaySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please choose a date." };

  const today = formatInTimeZone(new Date(), APP_TIME_ZONE, "yyyy-MM-dd");
  if (parsed.data.date < today) {
    return { ok: false, message: "Choose today or a future date." };
  }

  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  // RLS also checks ownership; the shop_id filter makes it explicit.
  // .select() tells us if a row was really changed (0 rows = not found).
  const { data, error } = await supabase
    .from("shop_holidays")
    .update({ date: parsed.data.date, reason: parsed.data.reason || null })
    .eq("id", id)
    .eq("shop_id", shop.id)
    .select("id");

  if (error?.code === "23505") {
    return { ok: false, message: "This date is already a holiday." };
  }
  if (error) return { ok: false, message: "Could not save. Please try again." };
  if (!data || data.length === 0) {
    return { ok: false, message: "This holiday was not found." };
  }
  return { ok: true };
}

export async function deleteHoliday(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, message: "Invalid holiday." };
  }
  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  // RLS also checks ownership; the shop_id filter makes it explicit.
  const { error } = await supabase
    .from("shop_holidays")
    .delete()
    .eq("id", id)
    .eq("shop_id", shop.id);
  if (error)
    return { ok: false, message: "Could not delete. Please try again." };
  return { ok: true };
}
