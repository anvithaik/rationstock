import { describe, expect, it } from "vitest";

import {
  changeSummary,
  classifyAnswer,
  savedSummary,
  type SpeakRow,
} from "@/lib/voice/speech-text";

const rice: SpeakRow = {
  cardType: "AAY",
  nameEn: "Rice",
  nameMl: "അരി",
  unit: "kg",
  status: "available",
  quantity: 250,
  oldQuantity: 200,
  expectedDate: null,
};

describe("changeSummary / savedSummary", () => {
  it("reads old -> new in Malayalam and asks", () => {
    expect(changeSummary([rice], "ml", false)).toBe(
      "മഞ്ഞ കാർഡ് അരി 200-ൽ നിന്ന് 250 കിലോ. സേവ് ചെയ്യട്ടെ?",
    );
  });

  it("English, out of stock and expected", () => {
    const text = changeSummary(
      [
        rice,
        { ...rice, nameEn: "Sugar", status: "out_of_stock", quantity: 0 },
        {
          ...rice,
          nameEn: "Wheat",
          status: "expected",
          quantity: null,
          expectedDate: "2026-12-15",
        },
      ],
      "en",
      false,
    );
    expect(text).toBe(
      "AAY rice from 200 to 250 kilo. AAY sugar out of stock. AAY wheat expected on 15 December. Shall I save?",
    );
  });

  it("doesn't ask when rows have errors", () => {
    expect(changeSummary([rice], "ml", true)).toContain("ശരിയാക്കിയ ശേഷം");
  });

  it("after saving: only the new values", () => {
    expect(savedSummary([rice], "ml")).toBe("സേവ് ചെയ്തു. മഞ്ഞ കാർഡ് അരി 250 കിലോ.");
  });
});

describe("classifyAnswer", () => {
  it("understands yes", () => {
    for (const said of ["ശരി", "ശരിയാണ്", "അതെ", "Yes", "ok save", "sheri"])
      expect(classifyAnswer(said)).toBe("yes");
  });
  it("understands no, and no wins", () => {
    for (const said of ["വേണ്ട", "no", "cancel", "save cheyyanda", "ശരി വേണ്ട"])
      expect(classifyAnswer(said)).toBe("no");
  });
  it("null when unclear", () => {
    expect(classifyAnswer("അരി എത്ര")).toBeNull();
  });
});
