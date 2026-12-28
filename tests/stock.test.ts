import { describe, expect, it } from "vitest";

import {
  holidaySchema,
  parseQuantity,
  roundQuantity,
  stockRowSchema,
  stockSaveSchema,
  tidyQuantityText,
} from "@/lib/validations/stock";

const ITEM_ID = "3f2b8a2e-6c1d-4f5e-9a7b-1c2d3e4f5a6b";

const row = {
  itemId: ITEM_ID,
  cardType: "AAY" as const,
  quantity: 120.5,
  unit: "kg" as const,
  status: "available" as const,
  expectedDate: null,
};

describe("tidyQuantityText", () => {
  it("drops the leading 0 when the owner types after it", () => {
    expect(tidyQuantityText("090")).toBe("90");
    expect(tidyQuantityText("0090")).toBe("90");
    expect(tidyQuantityText("05.5")).toBe("5.5");
  });

  it("keeps 0, decimals and empty boxes as they are", () => {
    expect(tidyQuantityText("0")).toBe("0");
    expect(tidyQuantityText("0.5")).toBe("0.5");
    expect(tidyQuantityText("100")).toBe("100");
    expect(tidyQuantityText("")).toBe("");
  });
});

describe("parseQuantity", () => {
  it("empty box means 'not set'", () => {
    expect(parseQuantity("")).toBeNull();
    expect(parseQuantity("   ")).toBeNull();
  });

  it("reads whole and decimal numbers", () => {
    expect(parseQuantity("0")).toBe(0);
    expect(parseQuantity("25")).toBe(25);
    expect(parseQuantity(" 12.75 ")).toBe(12.75);
  });

  it("rejects text and negative numbers", () => {
    expect(parseQuantity("abc")).toBe("invalid");
    expect(parseQuantity("-1")).toBe("invalid");
    expect(parseQuantity("1,000")).toBe("invalid");
  });
});

describe("roundQuantity", () => {
  it("keeps two decimals like numeric(10,2)", () => {
    expect(roundQuantity(1.005 + 0.001)).toBe(1.01);
    expect(roundQuantity(3.333)).toBe(3.33);
    expect(roundQuantity(null)).toBeNull();
  });
});

describe("stockRowSchema", () => {
  it("accepts a normal row", () => {
    expect(stockRowSchema.safeParse(row).success).toBe(true);
  });

  it("accepts 'not set' quantity", () => {
    expect(stockRowSchema.safeParse({ ...row, quantity: null }).success).toBe(
      true,
    );
  });

  it("'Expected' needs a date", () => {
    const missing = stockRowSchema.safeParse({ ...row, status: "expected" });
    expect(missing.success).toBe(false);
    expect(missing.error?.issues[0]?.path).toEqual(["expectedDate"]);

    const withDate = stockRowSchema.safeParse({
      ...row,
      status: "expected",
      expectedDate: "2026-12-15",
    });
    expect(withDate.success).toBe(true);
  });

  it("rejects negative or huge quantities, unknown units and card types", () => {
    expect(stockRowSchema.safeParse({ ...row, quantity: -1 }).success).toBe(
      false,
    );
    expect(
      stockRowSchema.safeParse({ ...row, quantity: 100_000_000 }).success,
    ).toBe(false);
    expect(stockRowSchema.safeParse({ ...row, unit: "gram" }).success).toBe(
      false,
    );
    expect(stockRowSchema.safeParse({ ...row, cardType: "BPL" }).success).toBe(
      false,
    );
    expect(stockRowSchema.safeParse({ ...row, itemId: "1" }).success).toBe(
      false,
    );
  });
});

describe("stockSaveSchema", () => {
  it("needs at least one row and at most 500", () => {
    expect(stockSaveSchema.safeParse({ rows: [] }).success).toBe(false);
    expect(stockSaveSchema.safeParse({ rows: [row] }).success).toBe(true);
    expect(
      stockSaveSchema.safeParse({
        rows: Array.from({ length: 501 }, () => row),
      }).success,
    ).toBe(false);
  });
});

describe("holidaySchema", () => {
  it("needs a date; the reason is optional", () => {
    expect(
      holidaySchema.safeParse({ date: "2026-12-25", reason: "" }).success,
    ).toBe(true);
    expect(holidaySchema.safeParse({ date: "", reason: "Onam" }).success).toBe(
      false,
    );
  });

  it("limits the reason to 200 characters", () => {
    expect(
      holidaySchema.safeParse({ date: "2026-12-25", reason: "x".repeat(201) })
        .success,
    ).toBe(false);
  });
});
