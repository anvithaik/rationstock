"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { requireRole } from "@/lib/auth/session";
import { getT, saveLangCookie } from "@/lib/i18n/server";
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
 * Messages are in the visitor's language (getT, Phase 11); Zod messages
 * are keys, translated with t.maybe().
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
  const t = await getT();
  if (!z.uuid().safeParse(shopId).success) {
    return { ok: false, message: t("shops.invalid") };
  }
  const user = await requireRole(["user"]);
  if (!user.hasCardType) {
    return { ok: false, message: t("shops.cardFirst") };
  }

  const supabase = await createClient();
  // profiles_guard rejects any shop that is not approved.
  const { error } = await supabase
    .from("profiles")
    .update({ selected_shop_id: shopId, onboarded: true })
    .eq("id", user.id);
  if (error) {
    return { ok: false, message: t("shops.notSelectable") };
  }
  redirect("/home");
}

/** "Report wrong info" — one OPEN report per stock row per user (Phase 6 Q2). */
export async function reportStock(
  input: StockReportInput,
): Promise<ActionResult> {
  const t = await getT();
  const parsed = stockReportSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: t.maybe(parsed.error.issues[0]?.message ?? "common.checkForm"),
    };
  }
  const user = await requireRole(["user"]);
  const shopId = await mySelectedShop(user.id);
  if (!shopId) return { ok: false, message: t("shops.chooseFirst") };

  const supabase = await createClient();
  // The stock row must belong to MY shop.
  const { data: stock } = await supabase
    .from("stock")
    .select("id, shop_id")
    .eq("id", parsed.data.stockId)
    .maybeSingle();
  if (!stock || stock.shop_id !== shopId) {
    return { ok: false, message: t("report.notYourShop") };
  }

  const { count } = await supabase
    .from("stock_reports")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("stock_id", stock.id)
    .eq("status", "open");
  if ((count ?? 0) > 0) {
    return { ok: false, message: t("report.alreadyReported") };
  }

  const { error } = await supabase.from("stock_reports").insert({
    shop_id: shopId,
    stock_id: stock.id,
    user_id: user.id,
    reason: parsed.data.reason,
  });
  if (error) return { ok: false, message: t("common.couldNotSend") };
  return { ok: true };
}

/** "Rate this shop": create or update MY review of MY shop. */
export async function saveReview(input: ReviewInput): Promise<ActionResult> {
  const t = await getT();
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: t.maybe(parsed.error.issues[0]?.message ?? "common.checkForm"),
    };
  }
  const user = await requireRole(["user"]);
  const shopId = await mySelectedShop(user.id);
  if (!shopId) return { ok: false, message: t("shops.chooseFirst") };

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
  if (error) return { ok: false, message: t("common.couldNotSave") };
  return { ok: true };
}

/** Profile page: card type, district, place, phone, location, language. */
export async function updateCustomerProfile(
  input: CustomerOnboardingInput,
): Promise<ActionResult> {
  const t = await getT();
  const parsed = customerOnboardingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: t("common.checkForm") };
  }
  const user = await requireRole(["user"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update(toProfileUpdate(parsed.data))
    .eq("id", user.id);
  if (error) return { ok: false, message: t("common.couldNotSave") };
  // The app now speaks the language saved in the profile.
  await saveLangCookie(parsed.data.preferredLanguage);
  return { ok: true };
}

/** Profile page: the name shown in the app. */
export async function updateFullName(name: string): Promise<ActionResult> {
  const t = await getT();
  const parsed = fullNameSchema.safeParse(name);
  if (!parsed.success) {
    return {
      ok: false,
      message: t.maybe(parsed.error.issues[0]?.message ?? "validation.name"),
    };
  }
  const user = await requireRole(["user"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data })
    .eq("id", user.id);
  if (error) return { ok: false, message: t("common.couldNotSave") };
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
  const t = await getT();
  const parsed = complaintSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: t.maybe(parsed.error.issues[0]?.message ?? "common.checkForm"),
    };
  }
  const user = await requireRole(["user"]);
  const shopId = await mySelectedShop(user.id);
  if (!shopId) return { ok: false, message: t("shops.chooseFirst") };

  const supabase = await createClient();
  const { error } = await supabase.from("shop_complaints").insert({
    shop_id: shopId,
    user_id: user.id,
    message: parsed.data.message,
  });
  if (error?.hint === "complaint_limit") {
    return {
      ok: false,
      message: t("complaint.tooMany", { max: COMPLAINTS_PER_DAY }),
    };
  }
  if (error) return { ok: false, message: t("common.couldNotSend") };
  return { ok: true };
}
