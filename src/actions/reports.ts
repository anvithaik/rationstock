"use server";

import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { requireRole } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import {
  closeReportSchema,
  reviewVisibilitySchema,
  type CloseReportInput,
  type ReviewVisibilityInput,
} from "@/lib/validations/report";

/**
 * Phase 10 actions. Two locks, as everywhere: the role check here, and the
 * database (RLS policies, the reviews_guard trigger, and the
 * resolve_my_shop_report() function, which checks the owner itself).
 */

/** Super Admin: resolve or dismiss a wrong-stock report, with a note. */
export async function closeStockReport(
  input: CloseReportInput,
): Promise<ActionResult> {
  const parsed = closeReportSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Please write a note.",
    };
  }

  await requireRole(["super_admin"]);
  const supabase = await createClient();
  // Only an OPEN report changes (two admins can't close it twice);
  // resolved_at is stamped by the stock_reports_set_resolved_at trigger.
  const { data, error } = await supabase
    .from("stock_reports")
    .update({ status: parsed.data.status, admin_note: parsed.data.note })
    .eq("id", parsed.data.reportId)
    .eq("status", "open")
    .select("id");

  if (error) {
    return { ok: false, message: "Something went wrong. Please try again." };
  }
  if (!data || data.length === 0) {
    return {
      ok: false,
      message: "This report was already closed. Refresh the page.",
    };
  }
  return { ok: true };
}

/** Shop owner: mark a report about their own shop as resolved. */
export async function resolveMyShopReport(
  reportId: string,
): Promise<ActionResult> {
  const t = await getT();
  if (!z.uuid().safeParse(reportId).success) {
    return { ok: false, message: t("owner.act.reportNotFound") };
  }

  await requireRole(["shop_admin"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("resolve_my_shop_report", {
    p_report_id: reportId,
  });

  if (!error) return { ok: true };
  if (error.code === "P0002") {
    return {
      ok: false,
      message: t("owner.act.reportClosed"),
    };
  }
  return { ok: false, message: t("common.couldNotSave") };
}

/** Super Admin: hide an abusive review, or show it again. */
export async function setReviewHidden(
  input: ReviewVisibilityInput,
): Promise<ActionResult> {
  const parsed = reviewVisibilitySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Review not found." };

  await requireRole(["super_admin"]);
  const supabase = await createClient();
  // reviews_guard lets the Super Admin change ONLY is_hidden on other
  // people's reviews.
  const { data, error } = await supabase
    .from("reviews")
    .update({ is_hidden: parsed.data.hidden })
    .eq("id", parsed.data.reviewId)
    .select("id");

  if (error) {
    return { ok: false, message: "Something went wrong. Please try again." };
  }
  if (!data || data.length === 0) {
    return { ok: false, message: "Review not found. Refresh the page." };
  }
  return { ok: true };
}
