/**
 * A public Storage URL looks like
 *   https://<ref>.supabase.co/storage/v1/object/public/<bucket>/<path>
 * This returns "<path>" (e.g. "<shop-id>/photo-123.webp"), or null if the URL
 * is not from that bucket.
 */
export function storagePathFromPublicUrl(
  url: string,
  bucket: string,
): string | null {
  const marker = `/storage/v1/object/public/${bucket}/`;
  const index = url.indexOf(marker);
  if (index === -1) return null;
  const path = url.slice(index + marker.length).split("?")[0] ?? "";
  return path === "" ? null : decodeURIComponent(path);
}

/** "<shop-id>/photo-<timestamp>.<webp|jpg>" — the only shop photo names we accept. */
export function isShopPhotoPath(path: string, shopId: string): boolean {
  const escapedId = shopId.replace(/[^0-9a-f-]/gi, "");
  return (
    escapedId === shopId &&
    new RegExp(`^${escapedId}/photo-[0-9]{10,16}\\.(webp|jpg)$`).test(path)
  );
}

/** A new, unique name for a shop photo (matches isShopPhotoPath). */
export function newShopPhotoPath(
  shopId: string,
  extension: "webp" | "jpg",
): string {
  return `${shopId}/photo-${Date.now()}.${extension}`;
}

/** "<shop-id>/banner-<timestamp>.<webp|jpg>" — the only banner names we accept. */
export function isBannerPath(path: string, shopId: string): boolean {
  const escapedId = shopId.replace(/[^0-9a-f-]/gi, "");
  return (
    escapedId === shopId &&
    new RegExp(`^${escapedId}/banner-[0-9]{10,16}\\.(webp|jpg)$`).test(path)
  );
}

/** A new, unique name for a banner image (matches isBannerPath). */
export function newBannerPath(
  shopId: string,
  extension: "webp" | "jpg",
): string {
  return `${shopId}/banner-${Date.now()}.${extension}`;
}
