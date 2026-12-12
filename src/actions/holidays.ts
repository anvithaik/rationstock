"use server";

import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { todayIST } from "@/lib/data/stock";
import { createClient } from "@/lib/supabase/server";
import {
  holidayDateProblem,
  workingDayDateProblem,
} from "@/lib/utils/special-days";
import {
  holidaySchema,
  workingDaySchema,
  type HolidayInput,
  type WorkingDayInput,
} from "@/lib/validations/stock";

/**
 * Special days on /dashboard/holidays (table shop_holidays):
 *  - holiday     → the shop is closed that day;
 *  - working day → a weekly off day (e.g. Sunday) that the government made a
 *                  working day; the shop opens with its own times.
 * After adding one, the page asks "Tell customers?" (Phase 8) — so the add
 * actions return the new row's id.
 */

const TAKEN = "This date already has a holiday or a special working day.";

// ── Holidays ─────────────────────────────────────────────────────────────────

/** Common checks for add/edit. Returns an error message or null. */
const holidayProblem = (date: string, weeklyOff: number[]) =>
  holidayDateProblem(date, todayIST(), weeklyOff);

export async function addHoliday(
  input: HolidayInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = holidaySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please choose a date." };

  const shop = await requireMyApprovedShop();
  const problem = holidayProblem(parsed.data.date, shop.weekly_off);
  if (problem) return { ok: false, message: problem };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shop_holidays")
    .insert({
      shop_id: shop.id,
      date: parsed.data.date,
      reason: parsed.data.reason || null,
      kind: "holiday",
    })
    .select("id")
    .single();

  if (error?.code === "23505") return { ok: false, message: TAKEN };
  if (error || !data) {
    return { ok: false, message: "Could not save. Please try again." };
  }
  return { ok: true, data: { id: data.id } };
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

  const shop = await requireMyApprovedShop();
  const problem = holidayProblem(parsed.data.date, shop.weekly_off);
  if (problem) return { ok: false, message: problem };

  const supabase = await createClient();
  // RLS also checks ownership; the shop_id filter makes it explicit.
  // .select() tells us if a row was really changed (0 rows = not found).
  const { data, error } = await supabase
    .from("shop_holidays")
    .update({ date: parsed.data.date, reason: parsed.data.reason || null })
    .eq("id", id)
    .eq("shop_id", shop.id)
    .eq("kind", "holiday")
    .select("id");

  if (error?.code === "23505") return { ok: false, message: TAKEN };
  if (error) return { ok: false, message: "Could not save. Please try again." };
  if (!data || data.length === 0) {
    return { ok: false, message: "This holiday was not found." };
  }
  return { ok: true };
}

/** Deletes a holiday OR a special working day. */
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

// ── Special working days ─────────────────────────────────────────────────────

const workingDayProblem = (date: string, weeklyOff: number[]) =>
  workingDayDateProblem(date, todayIST(), weeklyOff);

const toRow = (v: z.infer<typeof workingDaySchema>) => ({
  date: v.date,
  reason: v.reason || null,
  opening_time: v.openingTime,
  closing_time: v.closingTime,
});

export async function addWorkingDay(
  input: WorkingDayInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = workingDaySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please check the form." };

  const shop = await requireMyApprovedShop();
  const problem = workingDayProblem(parsed.data.date, shop.weekly_off);
  if (problem) return { ok: false, message: problem };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shop_holidays")
    .insert({ shop_id: shop.id, kind: "working", ...toRow(parsed.data) })
    .select("id")
    .single();

  if (error?.code === "23505") return { ok: false, message: TAKEN };
  if (error || !data) {
    return { ok: false, message: "Could not save. Please try again." };
  }
  return { ok: true, data: { id: data.id } };
}

export async function updateWorkingDay(
  id: string,
  input: WorkingDayInput,
): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, message: "Invalid working day." };
  }
  const parsed = workingDaySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please check the form." };

  const shop = await requireMyApprovedShop();
  const problem = workingDayProblem(parsed.data.date, shop.weekly_off);
  if (problem) return { ok: false, message: problem };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shop_holidays")
    .update(toRow(parsed.data))
    .eq("id", id)
    .eq("shop_id", shop.id)
    .eq("kind", "working")
    .select("id");

  if (error?.code === "23505") return { ok: false, message: TAKEN };
  if (error) return { ok: false, message: "Could not save. Please try again." };
  if (!data || data.length === 0) {
    return { ok: false, message: "This working day was not found." };
  }
  return { ok: true };
}
