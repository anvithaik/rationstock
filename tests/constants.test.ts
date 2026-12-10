import { describe, expect, it } from "vitest";

import {
  CARD_TYPES,
  CARD_TYPE_INFO,
  KERALA_DISTRICTS,
  cardTypeLabel,
} from "@/lib/constants";

describe("constants", () => {
  it("has the four Kerala card types in enum order", () => {
    expect(CARD_TYPES).toEqual(["AAY", "PHH", "NPS", "NPNS"]);
  });

  it("labels cards with code, common name and colour", () => {
    expect(cardTypeLabel("PHH")).toBe("PHH (BPL) — Pink card");
    expect(cardTypeLabel("AAY")).toContain("Yellow card");
  });

  it("has display info for every card type", () => {
    for (const code of CARD_TYPES) {
      expect(CARD_TYPE_INFO[code].code).toBe(code);
    }
  });

  it("lists Kerala's 14 districts without duplicates", () => {
    expect(KERALA_DISTRICTS).toHaveLength(14);
    expect(new Set(KERALA_DISTRICTS).size).toBe(14);
  });
});

describe("constants match the database", () => {
  // If someone changes the card_type enum in SQL and regenerates the types,
  // this test fails until src/lib/constants.ts is updated too.
  it("CARD_TYPES equals the card_type enum", async () => {
    const { Constants } = await import("@/types/database");
    expect([...CARD_TYPES]).toEqual([...Constants.public.Enums.card_type]);
  });
});
