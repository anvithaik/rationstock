import { describe, expect, it } from "vitest";

import {
  normalizeArd,
  shopWarnings,
  type ShopForCheck,
} from "@/lib/admin/shop-warnings";
import { formatDateIST, formatDateTimeIST } from "@/lib/utils/time";
import {
  itemFormSchema,
  parseKeywords,
  sanitizeSearch,
  shopReasonSchema,
} from "@/lib/validations/admin";

const shopA: ShopForCheck = {
  id: "a",
  shop_name: "Shop A",
  ard_number: "ARD-1647/01",
  mobile: "9876543210",
};
const shopB: ShopForCheck = {
  id: "b",
  shop_name: "Shop B",
  ard_number: "ARD 164701",
  mobile: "9123456780",
};
const shopC: ShopForCheck = {
  id: "c",
  shop_name: "Shop C",
  ard_number: "5550001",
  mobile: "9876543210",
};

describe("ARD warning badges", () => {
  it("normalizes case, spaces, dashes and slashes", () => {
    expect(normalizeArd("ard-1647 / 01")).toBe("ARD164701");
  });

  it("flags a similar ARD number", () => {
    const warnings = shopWarnings(shopA, [shopA, shopB]);
    expect(warnings.map((w) => w.kind)).toEqual(["similar-ard"]);
    expect(warnings[0]?.message).toContain("Shop B");
  });

  it("flags an ARD number without digits", () => {
    const noDigits = { ...shopB, id: "d", ard_number: "ABCD" };
    expect(shopWarnings(noDigits, [noDigits]).map((w) => w.kind)).toEqual([
      "no-digits",
    ]);
  });

  it("flags the same mobile number as another shop", () => {
    const warnings = shopWarnings(shopC, [shopA, shopC]);
    expect(warnings.map((w) => w.kind)).toEqual(["same-mobile"]);
    expect(warnings[0]?.message).toContain("Shop A");
  });

  it("does not compare a shop with itself", () => {
    expect(shopWarnings(shopB, [shopB])).toEqual([]);
  });
});

describe("reject / suspend reason", () => {
  const shopId = "3f1c2a9e-1b2c-4d5e-8f90-123456789abc";

  it("requires at least 3 characters", () => {
    expect(shopReasonSchema.safeParse({ shopId, reason: " no " }).success).toBe(
      false,
    );
    expect(
      shopReasonSchema.safeParse({ shopId, reason: "Wrong ARD number" })
        .success,
    ).toBe(true);
  });

  it("requires a real shop id", () => {
    expect(
      shopReasonSchema.safeParse({ shopId: "1 or 1=1", reason: "Wrong ARD" })
        .success,
    ).toBe(false);
  });
});

describe("item form", () => {
  const valid = {
    id: "",
    nameEn: "Rice",
    nameMl: "അരി",
    defaultUnit: "kg",
    keywords: "rice, Ari, അരി, ari",
    sortOrder: "1",
    isActive: true,
  } as const;

  it("accepts a new item and turns the order into a number", () => {
    const result = itemFormSchema.safeParse(valid);
    expect(result.success).toBe(true);
    expect(result.data?.sortOrder).toBe(1);
  });

  it("rejects an unknown unit and a negative order", () => {
    expect(
      itemFormSchema.safeParse({ ...valid, defaultUnit: "gram" }).success,
    ).toBe(false);
    expect(
      itemFormSchema.safeParse({ ...valid, sortOrder: "-1" }).success,
    ).toBe(false);
  });

  it("splits keywords, trims, lowercases and removes repeats", () => {
    expect(parseKeywords(" rice, Ari,, അരി , ari ")).toEqual([
      "rice",
      "ari",
      "അരി",
    ]);
  });
});

describe("sanitizeSearch", () => {
  it("removes characters that would break the search filter", () => {
    expect(sanitizeSearch("abc,def)(*% 'x'")).toBe("abc def x");
  });
  it("keeps Malayalam and normal text", () => {
    expect(sanitizeSearch("  കാക്കനാട്  ")).toBe("കാക്കനാട്");
  });
});

describe("India time formatting", () => {
  it("shows UTC timestamps in Asia/Kolkata (UTC+5:30)", () => {
    expect(formatDateTimeIST("2026-12-10T10:15:00Z")).toBe(
      "10 Dec 2026, 3:45 PM",
    );
    expect(formatDateIST("2026-12-10T20:00:00Z")).toBe("11 Dec 2026");
  });
});
