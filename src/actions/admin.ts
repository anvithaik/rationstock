"use server";

import type { ActionFailure, ActionResult } from "@/lib/action-result";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  entitlementsFormSchema,
  itemFormSchema,
  parseKeywords,
  shopIdSchema,
  shopReasonSchema,
  type EntitlementsFormInput,
  type ItemFormInput,
  type ShopReasonInput,
} from "@/lib/validations/admin";

/**
 * Super Admin actions (Phase 4).
 * Two locks on every action:
 *   1. requireRole(["super_admin"]) here, on the server;
 *   2. the database itself (approve_shop() etc. check is_super_admin(), and
 *      RLS lets only the Super Admin write items / entitlements).
 */

const INVALID: ActionFailure = {
  ok: false,
  message: "Please check the form and try again.",
};

/** Database error -> a message the admin understands. */
function failure(error: { code?: string; message?: string }): ActionFailure {
  switch (error.code) {
    case "P0002": // shop not found / not in the right status
      return {
        ok: false,
        message:
          "This shop's status has changed. Refresh the page and try again.",
      };
    case "42501":
      return { ok: false, message: "You are not allowed to do this." };
    case "22023":
      return { ok: false, message: "Please write a reason." };
    case "23505":
      return {
        ok: false,
        field: "nameEn",
        message: "An item with this English name already exists.",
      };
    default:
      return { ok: false, message: "Something went wrong. Please try again." };
  }
}

// ---------------------------------------------------------------- approvals

/** Approve: status -> approved, owner -> shop_admin, stock rows created. */
export async function approveShop(shopId: string): Promise<ActionResult> {
  const parsed = shopIdSchema.safeParse(shopId);
  if (!parsed.success) return INVALID;

  await requireRole(["super_admin"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_shop", {
    p_shop_id: parsed.data,
  });
  return error ? failure(error) : { ok: true };
}

export async function rejectShop(
  input: ShopReasonInput,
): Promise<ActionResult> {
  const parsed = shopReasonSchema.safeParse(input);
  if (!parsed.success) return INVALID;

  await requireRole(["super_admin"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_shop", {
    p_shop_id: parsed.data.shopId,
    p_reason: parsed.data.reason,
  });
  return error ? failure(error) : { ok: true };
}

// ------------------------------------------------------- suspend/reactivate

/** Hide an approved shop from customers. A reason is required (Phase 4). */
export async function suspendShop(
  input: ShopReasonInput,
): Promise<ActionResult> {
  const parsed = shopReasonSchema.safeParse(input);
  if (!parsed.success) return INVALID;

  await requireRole(["super_admin"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("suspend_shop", {
    p_shop_id: parsed.data.shopId,
    p_reason: parsed.data.reason,
  });
  return error ? failure(error) : { ok: true };
}

export async function reactivateShop(shopId: string): Promise<ActionResult> {
  const parsed = shopIdSchema.safeParse(shopId);
  if (!parsed.success) return INVALID;

  await requireRole(["super_admin"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("reactivate_shop", {
    p_shop_id: parsed.data,
  });
  return error ? failure(error) : { ok: true };
}

// -------------------------------------------------------------------- items

/**
 * Add or edit an item. Items are never deleted, only deactivated (Phase 4).
 * A new item is NOT added to existing shops' stock (decision 3B).
 */
export async function saveItem(input: ItemFormInput): Promise<ActionResult> {
  const parsed = itemFormSchema.safeParse(input);
  if (!parsed.success) return INVALID;

  await requireRole(["super_admin"]);
  const supabase = await createClient();

  const values = parsed.data;
  const row = {
    name_en: values.nameEn,
    name_ml: values.nameMl,
    default_unit: values.defaultUnit,
    keywords: parseKeywords(values.keywords),
    sort_order: values.sortOrder,
    is_active: values.isActive,
  };

  const { error } =
    values.id === ""
      ? await supabase.from("items").insert(row)
      : await supabase.from("items").update(row).eq("id", values.id);

  return error ? failure(error) : { ok: true };
}

/**
 * Saves one card type's entitlements. A row with all fields empty is
 * removed; the others are inserted or updated (one per card type + item).
 */
export async function saveEntitlements(
  input: EntitlementsFormInput,
): Promise<ActionResult> {
  const parsed = entitlementsFormSchema.safeParse(input);
  if (!parsed.success) return INVALID;

  await requireRole(["super_admin"]);
  const supabase = await createClient();
  const { cardType, rows } = parsed.data;

  const isEmpty = (row: (typeof rows)[number]) =>
    row.quantityText === "" && row.priceText === "" && row.notes === "";

  const toSave = rows
    .filter((row) => !isEmpty(row))
    .map((row) => ({
      card_type: cardType,
      item_id: row.itemId,
      quantity_text: row.quantityText || null,
      price_text: row.priceText || null,
      notes: row.notes || null,
    }));
  const toDelete = rows.filter(isEmpty).map((row) => row.itemId);

  if (toSave.length > 0) {
    const { error } = await supabase
      .from("entitlements")
      .upsert(toSave, { onConflict: "card_type,item_id" });
    if (error) return failure(error);
  }

  if (toDelete.length > 0) {
    const { error } = await supabase
      .from("entitlements")
      .delete()
      .eq("card_type", cardType)
      .in("item_id", toDelete);
    if (error) return failure(error);
  }

  return { ok: true };
}
