import { describe, expect, it } from "vitest";

import {
  cardInfoFormSchema,
  pickCardInfo,
  splitCardInfoRows,
} from "@/lib/validations/card-info";

const RICE = "572bb819-0000-4000-8000-000000000001";
const WHEAT = "e696f2a8-0000-4000-8000-000000000002";
const SUGAR = "30f2b074-0000-4000-8000-000000000003";

describe("cardInfoFormSchema", () => {
  it("accepts a card tab and trims the boxes", () => {
    const parsed = cardInfoFormSchema.parse({
      cardType: "AAY",
      rows: [{ itemId: RICE, quantityText: "  30 kg ", priceText: " Free" }],
    });
    expect(parsed.rows[0]).toEqual({
      itemId: RICE,
      quantityText: "30 kg",
      priceText: "Free",
    });
  });

  it("rejects an unknown card type", () => {
    expect(
      cardInfoFormSchema.safeParse({ cardType: "APL", rows: [] }).success,
    ).toBe(false);
  });

  it("rejects text that is too long", () => {
    const result = cardInfoFormSchema.safeParse({
      cardType: "PHH",
      rows: [{ itemId: RICE, quantityText: "x".repeat(101), priceText: "" }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an item id that is not a uuid", () => {
    const result = cardInfoFormSchema.safeParse({
      cardType: "PHH",
      rows: [{ itemId: "rice", quantityText: "4 kg", priceText: "" }],
    });
    expect(result.success).toBe(false);
  });
});

describe("splitCardInfoRows", () => {
  it("keeps filled rows and deletes rows with both boxes empty", () => {
    const { toSave, emptyItemIds } = splitCardInfoRows([
      { itemId: RICE, quantityText: "30 kg", priceText: "Free" },
      { itemId: WHEAT, quantityText: "", priceText: "" },
      { itemId: SUGAR, quantityText: "", priceText: "₹27" },
    ]);
    expect(toSave).toEqual([
      { itemId: RICE, quantityText: "30 kg", priceText: "Free" },
      { itemId: SUGAR, quantityText: null, priceText: "₹27" },
    ]);
    expect(emptyItemIds).toEqual([WHEAT]);
  });

  it("an all-empty tab saves nothing (back to the default list)", () => {
    const { toSave, emptyItemIds } = splitCardInfoRows([
      { itemId: RICE, quantityText: "", priceText: "" },
      { itemId: WHEAT, quantityText: "", priceText: "" },
    ]);
    expect(toSave).toEqual([]);
    expect(emptyItemIds).toEqual([RICE, WHEAT]);
  });
});

describe("pickCardInfo (all or nothing per card)", () => {
  const defaults = [{ item: "rice", quantity: "5 kg" }];

  it("uses only the shop's list when it has one", () => {
    const shop = [{ item: "wheat", quantity: "2 kg" }];
    expect(pickCardInfo(shop, defaults)).toEqual({
      rows: shop,
      fromShop: true,
    });
  });

  it("falls back to the default list when the shop has none", () => {
    expect(pickCardInfo([], defaults)).toEqual({
      rows: defaults,
      fromShop: false,
    });
  });
});
