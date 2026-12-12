import { describe, expect, it } from "vitest";

import { summarizeCardStock } from "@/lib/utils/stock-summary";

const ITEMS = new Set(["rice", "wheat", "sugar", "kerosene"]);

const cell = (
  item_id: string,
  status: "available" | "low" | "out_of_stock" | "expected",
  updated_at: string,
  card_type: "AAY" | "PHH" | "NPS" | "NPNS" = "PHH",
) => ({ item_id, status, updated_at, card_type });

describe("summarizeCardStock", () => {
  it("counts only MY card's rows", () => {
    const summary = summarizeCardStock(
      [
        cell("rice", "available", "2026-12-12T08:00:00Z"),
        cell("wheat", "low", "2026-12-12T09:30:00Z"),
        cell("sugar", "out_of_stock", "2026-12-12T07:00:00Z"),
        cell("kerosene", "expected", "2026-12-11T07:00:00Z"),
        cell("rice", "available", "2026-12-12T11:00:00Z", "AAY"),
      ],
      "PHH",
      ITEMS,
    );
    // Low still means "you can get it now".
    expect(summary).toEqual({
      available: 2,
      outOfStock: 1,
      lastUpdate: "2026-12-12T09:30:00Z",
    });
  });

  it("ignores items that were removed from the list", () => {
    const summary = summarizeCardStock(
      [cell("old-item", "available", "2026-12-12T12:00:00Z")],
      "PHH",
      ITEMS,
    );
    expect(summary).toEqual({ available: 0, outOfStock: 0, lastUpdate: null });
  });

  it("no stock yet → zeros and no update time (shown as 'No data yet')", () => {
    expect(summarizeCardStock([], "NPS", ITEMS)).toEqual({
      available: 0,
      outOfStock: 0,
      lastUpdate: null,
    });
  });

  it("compares times, not text (different time-zone formats)", () => {
    const summary = summarizeCardStock(
      [
        cell("rice", "available", "2026-12-12T10:00:00+05:30"), // 04:30 UTC
        cell("wheat", "available", "2026-12-12T05:00:00Z"),
      ],
      "PHH",
      ITEMS,
    );
    expect(summary.lastUpdate).toBe("2026-12-12T05:00:00Z");
  });
});
