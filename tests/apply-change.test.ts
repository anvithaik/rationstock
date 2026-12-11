import { describe, expect, it } from "vitest";

import { applyChange } from "@/lib/voice/apply-change";

const current = (quantity: number | null, unit: string | null = "kg") => ({
  quantity,
  unit,
  status: "available" as const,
});

describe("applyChange: the math against the current stock", () => {
  it("set: the said number is the stock; no number keeps the old one", () => {
    expect(
      applyChange(
        { mode: "set", quantity: 300, unit: "kg", status: "available" },
        current(200),
      ),
    ).toEqual({ ok: true, quantity: 300, status: "available", math: null });
    expect(
      applyChange(
        { mode: "set", quantity: null, unit: "kg", status: "low" },
        current(200),
      ),
    ).toMatchObject({ ok: true, quantity: 200, status: "low" });
  });

  it("add: 200 + 50 = 250, and shows the math", () => {
    expect(
      applyChange(
        { mode: "add", quantity: 50, unit: "kg", status: "available" },
        current(200),
      ),
    ).toEqual({
      ok: true,
      quantity: 250,
      status: "available",
      math: { from: 200, sign: "+", amount: 50 },
    });
  });

  it("add to out-of-stock or never-set stock starts from 0", () => {
    expect(
      applyChange(
        { mode: "add", quantity: 40, unit: "kg", status: "available" },
        { quantity: 0, unit: "kg", status: "out_of_stock" },
      ),
    ).toMatchObject({ ok: true, quantity: 40, status: "available" });
    expect(
      applyChange(
        { mode: "add", quantity: 40, unit: "kg", status: "available" },
        null,
      ),
    ).toMatchObject({ ok: true, quantity: 40 });
  });

  it("subtract: 200 − 20 = 180; down to 0 = out of stock", () => {
    expect(
      applyChange(
        { mode: "subtract", quantity: 20, unit: "kg", status: "available" },
        current(200),
      ),
    ).toMatchObject({ ok: true, quantity: 180, math: { sign: "−" } });
    expect(
      applyChange(
        { mode: "subtract", quantity: 200, unit: "kg", status: "available" },
        current(200),
      ),
    ).toMatchObject({ ok: true, quantity: 0, status: "out_of_stock" });
  });

  it("below 0 is an error the owner must fix (decision)", () => {
    const result = applyChange(
      { mode: "subtract", quantity: 50, unit: "kg", status: "available" },
      current(30),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Only 30 kg");
  });

  it("subtract from stock that was never set is an error", () => {
    expect(
      applyChange(
        { mode: "subtract", quantity: 5, unit: "kg", status: "available" },
        current(null, null),
      ).ok,
    ).toBe(false);
  });

  it("can't add packets to kilos", () => {
    expect(
      applyChange(
        { mode: "add", quantity: 5, unit: "packet", status: "available" },
        current(10, "kg"),
      ).ok,
    ).toBe(false);
  });

  it("keeps a 'low' that was said; rounds to 2 decimals", () => {
    expect(
      applyChange(
        { mode: "add", quantity: 0.1, unit: "kg", status: "low" },
        current(0.2),
      ),
    ).toMatchObject({ ok: true, quantity: 0.3, status: "low" });
  });
});
