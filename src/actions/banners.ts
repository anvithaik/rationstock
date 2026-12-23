"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { STORAGE_BUCKETS } from "@/lib/constants";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { isBannerPath, storagePathFromPublicUrl } from "@/lib/utils/storage";
import {
  bannerDetailsSchema,
  bannerWindow,
  MAX_ACTIVE_BANNERS,
  type BannerDetailsInput,
} from "@/lib/validations/banner";

/**
 * Banners on /dashboard/banners.
 * Upload flow (same as the shop photo):
 *   1. the browser compresses the image and uploads it straight to Storage
 *      (RLS: only into this shop's own folder, only for an approved shop);
 *   2. this action checks the file name and saves the banner row.
 */

const limitMessage = (t: T) =>
  t("owner.act.bannerLimit", { max: MAX_ACTIVE_BANNERS });

function isLimitError(error: PostgrestError | null): boolean {
  return (
    error?.code === "P0001" &&
    (error.hint === "banner_limit" || error.message.includes("at most 5"))
  );
}

function toRow(details: z.infer<typeof bannerDetailsSchema>) {
  return {
    title: details.title || null,
    link_text: details.linkText || null,
    is_active: details.isActive,
    ...bannerWindow(details.startDate, details.endDate),
  };
}

async function removeImage(imageUrl: string | null) {
  if (!imageUrl) return;
  const path = storagePathFromPublicUrl(imageUrl, STORAGE_BUCKETS.banners);
  if (!path) return;
  const supabase = await createClient();
  await supabase.storage.from(STORAGE_BUCKETS.banners).remove([path]);
}

export async function createBanner(
  path: string,
  input: BannerDetailsInput,
): Promise<ActionResult> {
  const t = await getT();
  const parsed = bannerDetailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: t("common.checkForm") };

  const shop = await requireMyApprovedShop();
  if (!isBannerPath(path, shop.id)) {
    return { ok: false, message: t("owner.act.invalidImage") };
  }

  const supabase = await createClient();
  const imageUrl = supabase.storage
    .from(STORAGE_BUCKETS.banners)
    .getPublicUrl(path).data.publicUrl;

  const { error } = await supabase
    .from("banners")
    .insert({ shop_id: shop.id, image_url: imageUrl, ...toRow(parsed.data) });

  if (error) {
    // Don't leave an unused image in Storage.
    await removeImage(imageUrl);
    if (isLimitError(error)) return { ok: false, message: limitMessage(t) };
    return {
      ok: false,
      message: t("owner.act.bannerSaveFailed"),
    };
  }
  return { ok: true };
}

/** Edit details; `newPath` = a newly uploaded replacement image (optional). */
export async function updateBanner(
  id: string,
  input: BannerDetailsInput,
  newPath: string | null,
): Promise<ActionResult> {
  const t = await getT();
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, message: t("owner.act.invalidBanner") };
  }
  const parsed = bannerDetailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: t("common.checkForm") };

  const shop = await requireMyApprovedShop();
  if (newPath !== null && !isBannerPath(newPath, shop.id)) {
    return { ok: false, message: t("owner.act.invalidImage") };
  }

  const supabase = await createClient();
  const { data: old } = await supabase
    .from("banners")
    .select("image_url")
    .eq("id", id)
    .eq("shop_id", shop.id)
    .maybeSingle();
  if (!old) return { ok: false, message: t("owner.act.bannerNotFound") };

  const newUrl = newPath
    ? supabase.storage.from(STORAGE_BUCKETS.banners).getPublicUrl(newPath).data
        .publicUrl
    : null;

  const { error } = await supabase
    .from("banners")
    .update({ ...toRow(parsed.data), ...(newUrl && { image_url: newUrl }) })
    .eq("id", id)
    .eq("shop_id", shop.id);

  if (error) {
    await removeImage(newUrl);
    if (isLimitError(error)) return { ok: false, message: limitMessage(t) };
    return {
      ok: false,
      message: t("owner.act.bannerSaveFailed"),
    };
  }
  if (newUrl) await removeImage(old.image_url); // best effort
  return { ok: true };
}

/** The quick on/off switch in the list. */
export async function setBannerActive(
  id: string,
  isActive: boolean,
): Promise<ActionResult> {
  const t = await getT();
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, message: t("owner.act.invalidBanner") };
  }
  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("banners")
    .update({ is_active: isActive })
    .eq("id", id)
    .eq("shop_id", shop.id)
    .select("id");
  if (isLimitError(error)) return { ok: false, message: limitMessage(t) };
  if (error) return { ok: false, message: t("owner.act.couldNotChange") };
  if (!data?.length)
    return { ok: false, message: t("owner.act.bannerNotFound") };
  return { ok: true };
}

export async function deleteBanner(id: string): Promise<ActionResult> {
  const t = await getT();
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, message: t("owner.act.invalidBanner") };
  }
  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("banners")
    .delete()
    .eq("id", id)
    .eq("shop_id", shop.id)
    .select("image_url");
  if (error) return { ok: false, message: t("owner.act.couldNotDelete") };
  await removeImage(data?.[0]?.image_url ?? null);
  return { ok: true };
}
