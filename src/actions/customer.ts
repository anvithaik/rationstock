"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  customerOnboardingSchema,
  fullNameSchema,
  reviewSchema,
  stockReportSchema,
  toProfileUpdate,
  type CustomerOnboardingInput,
  type ReviewInput,
  type StockReportInput,
} from "@/lib/validations/customer";
import {
  COMPLAINTS_PER_DAY,
  complaintSchema,
  type ComplaintInput,
} from "@/lib/validations/help";

/**
 * Customer actions (Phase 6). Each one checks who is logged in on the server;
 * RLS and the profiles_guard / reviews_guard triggers check again in the DB.
 */

/** The logged-in customer's selected shop id (never taken from the browser). */
async function mySelectedShop(userId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("selected_shop_id")
    .eq("id", userId)
    .single();
  return data?.selected_shop_id ?? null;
}

/** "Set as my ration shop" -> save it, finish onboarding, go home. */
export async function selectShop(shopId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(shopId).success) {
    return { ok: false, message: "Invalid shop." };
  }
  const user = await requireRole(["user"]);
  if (!user.hasCardType) {
    return { ok: false, message: "Please fill in your card details first." };
  }

  const supabase = await createClient();
  // profiles_guard rejects any shop that is not approved.
  const { error } = await supabase
    .from("profiles")
    .update({ selected_shop_id: shopId, onboarded: true })
    .eq("id", user.id);
  if (error) {
    return { ok: false, message: "This shop can't be selected right now." };
  }
  redirect("/home");
}

/** "Report wrong info" — one OPEN report per stock row per user (Phase 6 Q2). */
export async function reportStock(
  input: StockReportInput,
): Promise<ActionResult> {
  const parsed = stockReportSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Please check the form.",
    };
  }
  const user = await requireRole(["user"]);
  const shopId = await mySelectedShop(user.id);
  if (!shopId) return { ok: false, message: "Choose your ration shop first." };

  const supabase = await createClient();
  // The stock row must belong to MY shop.
  const { data: stock } = await supabase
    .from("stock")
    .select("id, shop_id")
    .eq("id", parsed.data.stockId)
    .maybeSingle();
  if (!stock || stock.shop_id !== shopId) {
    return { ok: false, message: "This item is not from your shop." };
  }

  const { count } = await supabase
    .from("stock_reports")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("stock_id", stock.id)
    .eq("status", "open");
  if ((count ?? 0) > 0) {
    return { ok: false, message: "You have already reported this item." };
  }

  const { error } = await supabase.from("stock_reports").insert({
    shop_id: shopId,
    stock_id: stock.id,
    user_id: user.id,
    reason: parsed.data.reason,
  });
  if (error) return { ok: false, message: "Could not send. Please try again." };
  return { ok: true };
}

/** "Rate this shop": create or update MY review of MY shop. */
export async function saveReview(input: ReviewInput): Promise<ActionResult> {
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Please check the form.",
    };
  }
  const user = await requireRole(["user"]);
  const shopId = await mySelectedShop(user.id);
  if (!shopId) return { ok: false, message: "Choose your ration shop first." };

  const supabase = await createClient();
  // is_hidden is never sent: a hidden review stays hidden after an edit.
  const { error } = await supabase.from("reviews").upsert(
    {
      shop_id: shopId,
      user_id: user.id,
      rating: parsed.data.rating,
      comment: parsed.data.comment || null,
    },
    { onConflict: "shop_id,user_id" },
  );
  if (error) return { ok: false, message: "Could not save. Please try again." };
  return { ok: true };
}

/** Profile page: card type, district, place, phone, location, language. */
export async function updateCustomerProfile(
  input: CustomerOnboardingInput,
): Promise<ActionResult> {
  const parsed = customerOnboardingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Please check the form and try again." };
  }
  const user = await requireRole(["user"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update(toProfileUpdate(parsed.data))
    .eq("id", user.id);
  if (error) return { ok: false, message: "Could not save. Please try again." };
  return { ok: true };
}

/** Profile page: the name shown in the app. */
export async function updateFullName(name: string): Promise<ActionResult> {
  const parsed = fullNameSchema.safeParse(name);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Enter your name",
    };
  }
  const user = await requireRole(["user"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data })
    .eq("id", user.id);
  if (error) return { ok: false, message: "Could not save. Please try again." };
  return { ok: true };
}

/**
 * The app's complaint book: a complaint about MY selected shop. The owner
 * and the Super Admin can read it; nobody can change it. At most
 * COMPLAINTS_PER_DAY a day (checked here for a clear message, and again by
 * a DB trigger).
 */
export async function sendComplaint(
  input: ComplaintInput,
): Promise<ActionResult> {
  const parsed = complaintSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Please check the form.",
    };
  }
  const user = await requireRole(["user"]);
  const shopId = await mySelectedShop(user.id);
  if (!shopId) return { ok: false, message: "Choose your ration shop first." };

  const supabase = await createClient();
  const { error } = await supabase.from("shop_complaints").insert({
    shop_id: shopId,
    user_id: user.id,
    message: parsed.data.message,
  });
  if (error?.hint === "complaint_limit") {
    return {
      ok: false,
      message: `You can send at most ${COMPLAINTS_PER_DAY} complaints a day. Please try tomorrow, or call 1967.`,
    };
  }
  if (error) return { ok: false, message: "Could not send. Please try again." };
  return { ok: true };
}
