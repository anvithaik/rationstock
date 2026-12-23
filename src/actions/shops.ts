"use server";

import type { ActionFailure, ActionResult } from "@/lib/action-result";
import { STORAGE_BUCKETS } from "@/lib/constants";
import { requireUser } from "@/lib/auth/session";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { isShopPhotoPath, storagePathFromPublicUrl } from "@/lib/utils/storage";
import {
  shopFormSchema,
  shopProfileSchema,
  shopSaveErrorMessage,
  toShopDetails,
  toShopProfileUpdate,
  type ShopFormInput,
} from "@/lib/validations/shop";

/**
 * Shop registration actions (Phase 3).
 * Every action: validate with the SAME Zod schema as the form, find the
 * logged-in user on the server, and write as that user (RLS + triggers apply).
 * The database guarantees the important rules even if this code had a bug:
 *   - a new shop is always "pending" (shops_guard trigger),
 *   - one shop per owner and a unique ARD number (UNIQUE constraints),
 *   - only a rejected shop can be resubmitted (resubmit_shop function).
 */

const invalidForm = (t: T): ActionFailure => ({
  ok: false,
  message: t("common.checkForm"),
});

/** New registration. Returns the new shop's id (needed for the photo upload). */
export async function registerShop(
  input: ShopFormInput,
): Promise<ActionResult<{ shopId: string }>> {
  const t = await getT();
  const parsed = shopFormSchema.safeParse(input);
  if (!parsed.success) return invalidForm(t);

  const user = await requireUser();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("shops")
    .insert({ ...toShopDetails(parsed.data), owner_id: user.id })
    .select("id")
    .single();

  if (error) return { ok: false, ...shopSaveErrorMessage(error, t) };
  return { ok: true, data: { shopId: data.id } };
}

/** "Edit and resubmit" after a rejection: save the changes, back to pending. */
export async function resubmitShop(
  input: ShopFormInput,
): Promise<ActionResult> {
  const t = await getT();
  const parsed = shopFormSchema.safeParse(input);
  if (!parsed.success) return invalidForm(t);

  const user = await requireUser();
  const supabase = await createClient();

  const { data: shop } = await supabase
    .from("shops")
    .select("id, status")
    .eq("owner_id", user.id)
    .maybeSingle();

  // Pending shops are read-only for the owner (Phase 3 Q4).
  if (!shop || shop.status !== "rejected") {
    return {
      ok: false,
      message: t("owner.act.onlyRejected"),
    };
  }

  const { error: updateError } = await supabase
    .from("shops")
    .update(toShopDetails(parsed.data))
    .eq("id", shop.id);
  if (updateError)
    return { ok: false, ...shopSaveErrorMessage(updateError, t) };

  const { error: resubmitError } = await supabase.rpc("resubmit_shop", {
    p_shop_id: shop.id,
  });
  if (resubmitError) {
    return { ok: false, message: t("owner.act.resubmitFailed") };
  }

  return { ok: true };
}

/**
 * Saves the photo the browser just uploaded to Storage.
 * Allowed for an approved shop (dashboard Profile, Phase 5), a rejected shop
 * (being fixed), or a pending shop that has no photo yet (the upload right
 * after registering). Replacing deletes the old file.
 */
export async function saveShopPhoto(path: string): Promise<ActionResult> {
  const t = await getT();
  const user = await requireUser();
  const supabase = await createClient();

  const { data: shop } = await supabase
    .from("shops")
    .select("id, status, photo_url")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!shop) return { ok: false, message: t("owner.act.shopNotFound") };

  const canChange =
    shop.status === "approved" ||
    shop.status === "rejected" ||
    (shop.status === "pending" && shop.photo_url === null);
  if (!canChange) {
    return { ok: false, message: t("owner.act.photoLocked") };
  }

  // Only accept a file inside this shop's own folder.
  if (!isShopPhotoPath(path, shop.id)) {
    return { ok: false, message: t("owner.act.invalidPhoto") };
  }

  const bucket = supabase.storage.from(STORAGE_BUCKETS.shopPhotos);
  const photoUrl = bucket.getPublicUrl(path).data.publicUrl;

  const { error } = await supabase
    .from("shops")
    .update({ photo_url: photoUrl })
    .eq("id", shop.id);
  if (error) return { ok: false, message: t("owner.act.photoSaveFailed") };

  // Best effort: remove the old photo so storage doesn't fill up.
  const oldPath = shop.photo_url
    ? storagePathFromPublicUrl(shop.photo_url, STORAGE_BUCKETS.shopPhotos)
    : null;
  if (oldPath && oldPath !== path) {
    await bucket.remove([oldPath]);
  }

  return { ok: true };
}

/**
 * Dashboard Profile (Phase 5): an approved owner edits the shop details.
 * The ARD number is NOT taken from the form (read-only after approval —
 * the shops_guard trigger blocks it too). No re-approval (Phase 5 Q4).
 */
export async function updateShopProfile(
  input: ShopFormInput,
): Promise<ActionResult> {
  const t = await getT();
  const parsed = shopProfileSchema.safeParse(input);
  if (!parsed.success) return invalidForm(t);

  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  const { error } = await supabase
    .from("shops")
    .update(toShopProfileUpdate(parsed.data))
    .eq("id", shop.id);

  if (error) return { ok: false, ...shopSaveErrorMessage(error, t) };
  return { ok: true };
}
