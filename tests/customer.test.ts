import { describe, expect, it } from "vitest";

import { timingsText } from "@/lib/utils/open-status";
import {
  fullNameSchema,
  reviewSchema,
  stockReportSchema,
} from "@/lib/validations/customer";
import { sanitizeSearch } from "@/lib/validations/common";

const STOCK_ID = "3f2b8a2e-6c1d-4f5e-9a7b-1c2d3e4f5a6b";

describe("timingsText", () => {
  const shop = {
    opening_time: "08:00:00",
    closing_time: "19:00:00",
    lunch_break_start: "13:00:00",
    lunch_break_end: "14:00:00",
    weekly_off: [0],
  };

  it("shows hours, lunch and weekly off", () => {
    expect(timingsText(shop)).toBe(
      "8:00 AM – 7:00 PM · Lunch 1:00 PM – 2:00 PM · Weekly off: Sunday",
    );
  });

  it("leaves out what the shop doesn't have", () => {
    expect(
      timingsText({
        ...shop,
        lunch_break_start: null,
        lunch_break_end: null,
        weekly_off: [],
      }),
    ).toBe("8:00 AM – 7:00 PM");
  });

  it("lists several off days in week order", () => {
    expect(timingsText({ ...shop, weekly_off: [6, 0] })).toContain(
      "Weekly off: Sunday, Saturday",
    );
  });
});

describe("stockReportSchema", () => {
  it("needs a real stock id and a reason of 3–500 letters", () => {
    expect(
      stockReportSchema.safeParse({ stockId: STOCK_ID, reason: "Rice is over" })
        .success,
    ).toBe(true);
    expect(
      stockReportSchema.safeParse({ stockId: STOCK_ID, reason: "  ok " })
        .success,
    ).toBe(false);
    expect(
      stockReportSchema.safeParse({ stockId: "x", reason: "Rice is over" })
        .success,
    ).toBe(false);
    expect(
      stockReportSchema.safeParse({
        stockId: STOCK_ID,
        reason: "x".repeat(501),
      }).success,
    ).toBe(false);
  });
});

describe("reviewSchema", () => {
  it("accepts 1 to 5 whole stars, comment optional", () => {
    expect(reviewSchema.safeParse({ rating: 5, comment: "" }).success).toBe(
      true,
    );
    expect(reviewSchema.safeParse({ rating: 1, comment: "Good" }).success).toBe(
      true,
    );
  });

  it("rejects no stars, 6 stars and half stars", () => {
    expect(reviewSchema.safeParse({ rating: 0, comment: "" }).success).toBe(
      false,
    );
    expect(reviewSchema.safeParse({ rating: 6, comment: "" }).success).toBe(
      false,
    );
    expect(reviewSchema.safeParse({ rating: 3.5, comment: "" }).success).toBe(
      false,
    );
  });
});

describe("fullNameSchema", () => {
  it("trims and needs 2–80 letters", () => {
    expect(fullNameSchema.parse("  Anu  ")).toBe("Anu");
    expect(fullNameSchema.safeParse("A").success).toBe(false);
    expect(fullNameSchema.safeParse("x".repeat(81)).success).toBe(false);
  });
});

describe("sanitizeSearch (shop search)", () => {
  it("removes characters that would break the search filter", () => {
    expect(sanitizeSearch("ARD 1234, (Kochi)*")).toBe("ARD 1234 Kochi");
  });
});
