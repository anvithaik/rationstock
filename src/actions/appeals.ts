"use server";

import type { ActionResult } from "@/lib/action-result";
import { requireRole } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import {
  appealReplySchema,
  appealSchema,
  type AppealInput,
  type AppealReplyInput,
} from "@/lib/validations/appeal";

/**
 * Shop appeals. Two locks again: the role check here, and the database
 * functions submit_shop_appeal() / close_shop_appeal(), which check the
 * shop status and the caller themselves (the table has no write policies).
 */

/** Suspended owner: "Request a review". */
export async function submitAppeal(input: AppealInput): Promise<ActionResult> {
  const t = await getT();
  const parsed = appealSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: t.maybe(
        parsed.error.issues[0]?.message ?? "owner.act.checkMessage",
      ),
    };
  }

  await requireRole(["shop_admin"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_shop_appeal", {
    p_message: parsed.data.message,
  });

  if (!error) return { ok: true };
  switch (error.code) {
    case "23505": // shop_appeals_one_open_idx
      return {
        ok: false,
        message: t("owner.act.appealOpen"),
      };
    case "42501":
      return {
        ok: false,
        message: t("owner.act.appealOnlySuspended"),
      };
    case "22023":
      return { ok: false, message: t("owner.act.appealLength") };
    default:
      return { ok: false, message: t("common.couldNotSend") };
  }
}

/** Super Admin: reply and close. The shop stays suspended. */
export async function closeAppeal(
  input: AppealReplyInput,
): Promise<ActionResult> {
  const parsed = appealReplySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Please write a reply.",
    };
  }

  await requireRole(["super_admin"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("close_shop_appeal", {
    p_appeal_id: parsed.data.appealId,
    p_reply: parsed.data.reply,
  });

  if (!error) return { ok: true };
  switch (error.code) {
    case "P0002":
      return {
        ok: false,
        message: "This request was already closed. Refresh the page.",
      };
    case "42501":
      return { ok: false, message: "You are not allowed to do this." };
    case "22023":
      return { ok: false, message: "Please write a reply." };
    default:
      return { ok: false, message: "Something went wrong. Please try again." };
  }
}
