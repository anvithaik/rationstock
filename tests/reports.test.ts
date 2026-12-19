import { describe, expect, it } from "vitest";

import {
  averageRating,
  isShopStale,
  STALE_SHOP_HOURS,
  successRate,
  weekLabel,
} from "@/lib/utils/analytics";
import {
  closeReportSchema,
  parseReportStatusFilter,
  parseReviewFilter,
  reviewVisibilitySchema,
} from "@/lib/validations/report";

const ID = "3f1c2a4e-8b7d-4c6e-9a1b-2d3e4f5a6b7c";

describe("closeReportSchema (admin resolve / dismiss)", () => {
  it("accepts resolved and dismissed with a note", () => {
    for (const status of ["resolved", "dismissed"] as const) {
      const r = closeReportSchema.safeParse({
        reportId: ID,
        status,
        note: "  Checked with the shop  ",
      });
      expect(r.success).toBe(true);
      if (r.success) expect(r.data.note).toBe("Checked with the shop");
    }
  });

  it("rejects 'open' (an admin can't re-open through this)", () => {
    expect(
      closeReportSchema.safeParse({ reportId: ID, status: "open", note: "ok!" })
        .success,
    ).toBe(false);
  });

  it("needs a note of 3–500 characters", () => {
    const base = { reportId: ID, status: "resolved" as const };
    expect(closeReportSchema.safeParse({ ...base, note: "  " }).success).toBe(
      false,
    );
    expect(closeReportSchema.safeParse({ ...base, note: "ok" }).success).toBe(
      false,
    );
    expect(
      closeReportSchema.safeParse({ ...base, note: "x".repeat(501) }).success,
    ).toBe(false);
    expect(
      closeReportSchema.safeParse({ ...base, note: "x".repeat(500) }).success,
    ).toBe(true);
  });

  it("rejects a report id that is not a UUID", () => {
    expect(
      closeReportSchema.safeParse({
        reportId: "1; drop table",
        status: "resolved",
        note: "fine",
      }).success,
    ).toBe(false);
  });
});

describe("reviewVisibilitySchema", () => {
  it("accepts hide and show", () => {
    expect(
      reviewVisibilitySchema.safeParse({ reviewId: ID, hidden: true }).success,
    ).toBe(true);
    expect(
      reviewVisibilitySchema.safeParse({ reviewId: ID, hidden: false }).success,
    ).toBe(true);
  });

  it("rejects a non-boolean or a bad id", () => {
    expect(
      reviewVisibilitySchema.safeParse({ reviewId: ID, hidden: "yes" }).success,
    ).toBe(false);
    expect(
      reviewVisibilitySchema.safeParse({ reviewId: "abc", hidden: true })
        .success,
    ).toBe(false);
  });
});

describe("URL filters", () => {
  it("report status: known values pass, anything else → open", () => {
    expect(parseReportStatusFilter("resolved")).toBe("resolved");
    expect(parseReportStatusFilter("dismissed")).toBe("dismissed");
    expect(parseReportStatusFilter("all")).toBe("all");
    expect(parseReportStatusFilter("")).toBe("open");
    expect(parseReportStatusFilter("DROP")).toBe("open");
  });

  it("review filter: known values pass, anything else → all", () => {
    expect(parseReviewFilter("hidden")).toBe("hidden");
    expect(parseReviewFilter("visible")).toBe("visible");
    expect(parseReviewFilter("")).toBe("all");
    expect(parseReviewFilter("deleted")).toBe("all");
  });
});

describe("isShopStale (admin report: > 48 hours)", () => {
  const now = new Date("2026-12-19T12:00:00Z");
  const hoursAgo = (h: number) =>
    new Date(now.getTime() - h * 3_600_000).toISOString();

  it("uses 48 hours by default (spec 7.4)", () => {
    expect(STALE_SHOP_HOURS).toBe(48);
  });

  it("never updated = stale", () => {
    expect(isShopStale(null, now)).toBe(true);
  });

  it("47 h and exactly 48 h are fine, 49 h is stale", () => {
    expect(isShopStale(hoursAgo(47), now)).toBe(false);
    expect(isShopStale(hoursAgo(48), now)).toBe(false);
    expect(isShopStale(hoursAgo(49), now)).toBe(true);
  });

  it("a custom limit works", () => {
    expect(isShopStale(hoursAgo(25), now, 24)).toBe(true);
  });
});

describe("successRate (voice parser: confirmed ÷ total)", () => {
  it("rounds to a whole percentage", () => {
    expect(successRate(34, 40)).toBe(85);
    expect(successRate(1, 3)).toBe(33);
    expect(successRate(2, 3)).toBe(67);
  });

  it("is null when the parser was never used", () => {
    expect(successRate(0, 0)).toBeNull();
  });

  it("stays between 0 and 100 even with odd counts", () => {
    expect(successRate(5, 4)).toBe(100);
    expect(successRate(-1, 4)).toBe(0);
  });
});

describe("weekLabel", () => {
  it("formats a Monday date from the database", () => {
    expect(weekLabel("2026-12-14")).toBe("14 Dec");
    expect(weekLabel("2027-01-04")).toBe("4 Jan");
  });

  it("ignores a time part and never shifts the day", () => {
    expect(weekLabel("2026-09-28T00:00:00+00:00")).toBe("28 Sep");
  });

  it("returns odd input unchanged", () => {
    expect(weekLabel("soon")).toBe("soon");
    expect(weekLabel("2026-13-01")).toBe("2026-13-01");
  });
});

describe("averageRating", () => {
  it("one decimal place", () => {
    expect(averageRating([5, 4, 4])).toBe(4.3);
    expect(averageRating([1, 2])).toBe(1.5);
  });

  it("null with no reviews", () => {
    expect(averageRating([])).toBeNull();
  });
});
