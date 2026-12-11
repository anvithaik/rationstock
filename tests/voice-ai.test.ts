import { describe, expect, it } from "vitest";

import {
  buildSystemPrompt,
  cleanAiUpdates,
  responseJsonSchema,
} from "@/lib/voice/ai-result";
import { voiceParseRequestSchema } from "@/lib/validations/voice";
import type { VoiceItem } from "@/lib/voice/parse-rules";

const ITEMS: VoiceItem[] = [
  {
    id: "rice",
    name_en: "Rice",
    name_ml: "അരി",
    default_unit: "kg",
    keywords: ["rice", "ari"],
  },
  {
    id: "kerosene",
    name_en: "Kerosene",
    name_ml: "മണ്ണെണ്ണ",
    default_unit: "litre",
    keywords: ["kerosene"],
  },
];
const TODAY = "2026-12-10";

const good = {
  card_type: "AAY",
  item_id: "rice",
  quantity: 500,
  mode: "set",
  unit: "kg",
  status: "available",
  expected_date: null,
};

describe("cleanAiUpdates (never trust the AI)", () => {
  it("keeps valid updates", () => {
    expect(cleanAiUpdates({ updates: [good] }, ITEMS, TODAY)).toEqual([good]);
  });

  it("drops invented item ids and card types", () => {
    const result = cleanAiUpdates(
      {
        updates: [
          { ...good, item_id: "dal" },
          { ...good, card_type: "APL" },
          good,
        ],
      },
      ITEMS,
      TODAY,
    );
    expect(result).toEqual([good]);
  });

  it("drops wrong types and negative quantities", () => {
    expect(
      cleanAiUpdates(
        {
          updates: [
            { ...good, quantity: "500" },
            { ...good, quantity: -5 },
          ],
        },
        ITEMS,
        TODAY,
      ),
    ).toEqual([]);
  });

  it("returns nothing for a broken answer", () => {
    expect(cleanAiUpdates("hello", ITEMS, TODAY)).toEqual([]);
    expect(cleanAiUpdates({ items: [] }, ITEMS, TODAY)).toEqual([]);
    expect(cleanAiUpdates(null, ITEMS, TODAY)).toEqual([]);
  });

  it("fills the default unit and makes out-of-stock quantity 0", () => {
    expect(
      cleanAiUpdates(
        {
          updates: [
            {
              ...good,
              item_id: "kerosene",
              unit: null,
              quantity: 20,
              status: "out_of_stock",
            },
          ],
        },
        ITEMS,
        TODAY,
      ),
    ).toEqual([
      {
        ...good,
        item_id: "kerosene",
        unit: "litre",
        quantity: 0,
        status: "out_of_stock",
      },
    ]);
  });

  it("keeps only future expected dates, and only for 'expected'", () => {
    const [past] = cleanAiUpdates(
      {
        updates: [{ ...good, status: "expected", expected_date: "2026-12-01" }],
      },
      ITEMS,
      TODAY,
    );
    expect(past?.expected_date).toBeNull();
    const [future] = cleanAiUpdates(
      {
        updates: [{ ...good, status: "expected", expected_date: "2026-12-11" }],
      },
      ITEMS,
      TODAY,
    );
    expect(future?.expected_date).toBe("2026-12-11");
    const [notExpected] = cleanAiUpdates(
      { updates: [{ ...good, expected_date: "2026-12-11" }] },
      ITEMS,
      TODAY,
    );
    expect(notExpected?.expected_date).toBeNull();
  });
});

describe("cleanAiUpdates: add / subtract (natural Malayalam)", () => {
  it("keeps add and subtract with the CHANGE as the quantity", () => {
    const [add] = cleanAiUpdates(
      { updates: [{ ...good, quantity: 50, mode: "add" }] },
      ITEMS,
      TODAY,
    );
    expect(add).toMatchObject({ quantity: 50, mode: "add" });
    const [sub] = cleanAiUpdates(
      { updates: [{ ...good, quantity: 20, mode: "subtract" }] },
      ITEMS,
      TODAY,
    );
    expect(sub).toMatchObject({ quantity: 20, mode: "subtract" });
  });

  it("falls back to 'set' when mode is missing or makes no sense", () => {
    const { mode: _drop, ...noMode } = good;
    void _drop;
    expect(cleanAiUpdates({ updates: [noMode] }, ITEMS, TODAY)[0]?.mode).toBe(
      "set",
    );
    // "arrived" with no number, out of stock, expected: always set.
    for (const entry of [
      { ...good, mode: "add", quantity: null },
      { ...good, mode: "add", status: "out_of_stock" },
      { ...good, mode: "subtract", status: "expected", quantity: 10 },
    ]) {
      expect(cleanAiUpdates({ updates: [entry] }, ITEMS, TODAY)[0]?.mode).toBe(
        "set",
      );
    }
  });

  it("drops an unknown mode", () => {
    expect(
      cleanAiUpdates({ updates: [{ ...good, mode: "double" }] }, ITEMS, TODAY),
    ).toEqual([]);
  });
});

describe("prompt and schema", () => {
  it("teaches natural Malayalam: modes, numbers, examples, a calendar", () => {
    const prompt = buildSystemPrompt(ITEMS, "AAY", TODAY); // a Thursday
    expect(prompt).toContain("'add'");
    expect(prompt).toContain("മുന്നൂറ്റി അമ്പത് = 350");
    expect(prompt).toContain("എല്ലാ കാർഡിനും");
    expect(prompt).toContain("tomorrow: Friday 2026-12-11");
    expect(prompt).toContain("+7 days: Thursday 2026-12-17");
    expect(JSON.stringify(responseJsonSchema(ITEMS))).toContain(
      '"enum":["set","add","subtract"]',
    );
  });

  it("lists only our item ids", () => {
    const prompt = buildSystemPrompt(ITEMS, "PHH", TODAY);
    expect(prompt).toContain('id "rice"');
    expect(prompt).toContain('id "kerosene"');
    expect(prompt).toContain("use PHH");
    expect(prompt).toContain(`Today is ${TODAY}`);
    expect(JSON.stringify(responseJsonSchema(ITEMS))).toContain(
      '"enum":["rice","kerosene"]',
    );
  });
});

describe("voiceParseRequestSchema", () => {
  it("limits text to 500 characters", () => {
    const base = { language: "ml-IN", defaultCard: "AAY" };
    expect(
      voiceParseRequestSchema.safeParse({ ...base, text: "rice 5 kg" }).success,
    ).toBe(true);
    expect(
      voiceParseRequestSchema.safeParse({ ...base, text: "x".repeat(501) })
        .success,
    ).toBe(false);
    expect(
      voiceParseRequestSchema.safeParse({ ...base, text: "   " }).success,
    ).toBe(false);
    expect(
      voiceParseRequestSchema.safeParse({
        ...base,
        text: "rice",
        language: "hi-IN",
      }).success,
    ).toBe(false);
  });
});
