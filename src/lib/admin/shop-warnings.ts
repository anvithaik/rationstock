/**
 * Warning badges on the approvals page (Phase 4 decision: 3 checks).
 * The database already blocks an EXACT duplicate ARD number; these catch
 * the near-misses a human should look at before approving.
 * Pure function -> unit tested in tests/admin.test.ts.
 */

export type ShopForCheck = {
  id: string;
  shop_name: string;
  ard_number: string;
  mobile: string;
};

export type ShopWarning = {
  kind: "similar-ard" | "no-digits" | "same-mobile";
  message: string;
};

/** "ard-12 / b" -> "ARD12B": ignore case, spaces, "-" and "/". */
export function normalizeArd(ard: string): string {
  return ard.toUpperCase().replace(/[\s\-/]/g, "");
}

export function shopWarnings(
  shop: ShopForCheck,
  allShops: readonly ShopForCheck[],
): ShopWarning[] {
  const warnings: ShopWarning[] = [];
  const others = allShops.filter((other) => other.id !== shop.id);

  const normalized = normalizeArd(shop.ard_number);
  for (const other of others) {
    if (normalizeArd(other.ard_number) === normalized) {
      warnings.push({
        kind: "similar-ard",
        message: `ARD looks the same as "${other.ard_number}" (${other.shop_name})`,
      });
    }
  }

  if (!/[0-9]/.test(shop.ard_number)) {
    warnings.push({
      kind: "no-digits",
      message: "ARD number has no digits",
    });
  }

  for (const other of others) {
    if (other.mobile === shop.mobile) {
      warnings.push({
        kind: "same-mobile",
        message: `Same mobile number as ${other.shop_name} (ARD ${other.ard_number})`,
      });
    }
  }

  return warnings;
}
