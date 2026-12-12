"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { STORAGE_BUCKETS } from "@/lib/constants";
import { requireMyApprovedShop } from "@/lib/data/shops";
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

const LIMIT_MESSAGE = `You already have ${MAX_ACTIVE_BANNERS} active banners. Switch one off or delete one first.`;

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
  const parsed = bannerDetailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please check the form." };

  const shop = await requireMyApprovedShop();
  if (!isBannerPath(path, shop.id)) {
    return { ok: false, message: "Invalid image." };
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
    if (isLimitError(error)) return { ok: false, message: LIMIT_MESSAGE };
    return {
      ok: false,
      message: "Could not save the banner. Please try again.",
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
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, message: "Invalid banner." };
  }
  const parsed = bannerDetailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please check the form." };

  const shop = await requireMyApprovedShop();
  if (newPath !== null && !isBannerPath(newPath, shop.id)) {
    return { ok: false, message: "Invalid image." };
  }

  const supabase = await createClient();
  const { data: old } = await supabase
    .from("banners")
    .select("image_url")
    .eq("id", id)
    .eq("shop_id", shop.id)
    .maybeSingle();
  if (!old) return { ok: false, message: "This banner was not found." };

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
    if (isLimitError(error)) return { ok: false, message: LIMIT_MESSAGE };
    return {
      ok: false,
      message: "Could not save the banner. Please try again.",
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
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, message: "Invalid banner." };
  }
  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("banners")
    .update({ is_active: isActive })
    .eq("id", id)
    .eq("shop_id", shop.id)
    .select("id");
  if (isLimitError(error)) return { ok: false, message: LIMIT_MESSAGE };
  if (error)
    return { ok: false, message: "Could not change it. Please try again." };
  if (!data?.length)
    return { ok: false, message: "This banner was not found." };
  return { ok: true };
}

export async function deleteBanner(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, message: "Invalid banner." };
  }
  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("banners")
    .delete()
    .eq("id", id)
    .eq("shop_id", shop.id)
    .select("image_url");
  if (error)
    return { ok: false, message: "Could not delete. Please try again." };
  await removeImage(data?.[0]?.image_url ?? null);
  return { ok: true };
}
