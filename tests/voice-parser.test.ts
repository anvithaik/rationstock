import { describe, expect, it } from "vitest";

import {
  addDaysToDate,
  normalize,
  parseRules,
  resolveDay,
  shouldOfferAi,
  type VoiceItem,
} from "@/lib/voice/parse-rules";

/**
 * The seeded items with their keywords (supabase/migrations/*_seed_items.sql,
 * changed by *_board_items.sql: പുഴുക്കലരി / boiled rice = Rice, as on the
 * shop board; Matta is only matta / red rice).
 */
const ITEMS: VoiceItem[] = [
  {
    id: "rice",
    name_en: "Rice (Boiled rice)",
    name_ml: "അരി (പുഴുക്കലരി)",
    default_unit: "kg",
    keywords: [
      "rice",
      "ari",
      "arri",
      "boiled rice",
      "puzhukkalari",
      "puzhukkal ari",
      "അരി",
      "പുഴുക്കലരി",
      "പുഴുക്കൽ അരി",
    ],
  },
  {
    id: "raw",
    name_en: "Raw rice (Pachari)",
    name_ml: "പച്ചരി",
    default_unit: "kg",
    keywords: [
      "raw rice",
      "pachari",
      "pacharri",
      "pachchari",
      "pacha ari",
      "pacha rice",
      "പച്ചരി",
      "പച്ച അരി",
    ],
  },
  {
    id: "matta",
    name_en: "Matta rice",
    name_ml: "മട്ട അരി",
    default_unit: "kg",
    keywords: [
      "matta rice",
      "matta",
      "matta ari",
      "kuthari",
      "kuthu ari",
      "red rice",
      "കുത്തരി",
      "മട്ട",
      "മട്ട അരി",
    ],
  },
  {
    id: "wheat",
    name_en: "Wheat",
    name_ml: "ഗോതമ്പ്",
    default_unit: "kg",
    keywords: ["wheat", "gothambu", "gothamb", "godhambu", "ഗോതമ്പ്", "ഗോതമ്പു"],
  },
  {
    id: "atta",
    name_en: "Atta",
    name_ml: "ആട്ട",
    default_unit: "kg",
    keywords: ["atta", "aatta", "wheat flour", "ആട്ട", "ആട്ടപ്പൊടി", "ഗോതമ്പ് പൊടി"],
  },
  {
    id: "sugar",
    name_en: "Sugar",
    name_ml: "പഞ്ചസാര",
    default_unit: "kg",
    keywords: ["sugar", "panchasara", "panjasara", "പഞ്ചസാര"],
  },
  {
    id: "kerosene",
    name_en: "Kerosene",
    name_ml: "മണ്ണെണ്ണ",
    default_unit: "litre",
    keywords: ["kerosene", "kerosine", "mannenna", "manenna", "മണ്ണെണ്ണ"],
  },
];

const TODAY = "2026-12-10";
const parse = (
  text: string,
  defaultCard: "AAY" | "PHH" | "NPS" | "NPNS" = "AAY",
) => parseRules(text, { items: ITEMS, defaultCard, today: TODAY });

/** Compact form for easy reading: "AAY rice 500 kg available". */
const short = (text: string, defaultCard?: "AAY" | "PHH" | "NPS" | "NPNS") =>
  parse(text, defaultCard).updates.map(
    (u) =>
      `${u.card_type} ${u.item_id} ${u.quantity ?? "-"} ${u.unit} ${u.status}${u.expected_date ? ` ${u.expected_date}` : ""}`,
  );

describe("normalize", () => {
  it("lowercases, unifies Malayalam digits and splits number+unit", () => {
    expect(normalize("AAY Rice ൫൦൦KG")).toBe("aay rice 500 kg");
    expect(normalize("1,000 kg, sugar.")).toBe("1000 kg sugar");
    expect(normalize("2.5 litre")).toBe("2.5 litre");
  });

  it("treats old-style chillu letters like modern ones", () => {
    expect(normalize("തീര്‍ന്നു")).toBe("തീർന്നു");
  });
});

describe("parseRules — English", () => {
  it("1. spec example: two items on one card", () => {
    expect(short("AAY card rice 500 kilo wheat 200 kilo")).toEqual([
      "AAY rice 500 kg available",
      "AAY wheat 200 kg available",
    ]);
  });

  it("2. spec example: colour word + litre", () => {
    expect(short("blue card kerosene 50 litre")).toEqual([
      "NPS kerosene 50 litre available",
    ]);
  });

  it("3. no card said -> the card selected in the UI", () => {
    expect(short("sugar 40 kg", "PHH")).toEqual(["PHH sugar 40 kg available"]);
  });

  it("4. English number words", () => {
    expect(short("rice five hundred and fifty kilo")).toEqual([
      "AAY rice 550 kg available",
    ]);
    expect(short("wheat two thousand kg")).toEqual([
      "AAY wheat 2000 kg available",
    ]);
  });

  it("5. card changes in the middle", () => {
    expect(short("AAY rice 300 kg PHH rice 200 kg")).toEqual([
      "AAY rice 300 kg available",
      "PHH rice 200 kg available",
    ]);
  });

  it("6. out of stock sets quantity 0", () => {
    expect(short("sugar out of stock")).toEqual([
      "AAY sugar 0 kg out_of_stock",
    ]);
  });

  it("7. low", () => {
    expect(short("pink card wheat 20 kg low")).toEqual(["PHH wheat 20 kg low"]);
  });

  it("8. coming tomorrow -> expected with date", () => {
    expect(short("kerosene coming tomorrow")).toEqual([
      "AAY kerosene - litre expected 2026-12-11",
    ]);
  });

  it("9. 'coming' with no day leaves the date empty (Phase 7 Q2)", () => {
    expect(parse("sugar coming").updates[0]).toMatchObject({
      status: "expected",
      expected_date: null,
    });
  });

  it("10. the longest keyword wins: raw rice is not rice", () => {
    expect(short("raw rice 100 kg rice 50 kg")).toEqual([
      "AAY raw 100 kg available",
      "AAY rice 50 kg available",
    ]);
  });

  it("11. glued number and unit, packets", () => {
    expect(short("atta 30packets")).toEqual(["AAY atta 30 packet available"]);
  });

  it("12. quantity before the item", () => {
    expect(short("500 kilo rice 200 kilo wheat")).toEqual([
      "AAY rice 500 kg available",
      "AAY wheat 200 kg available",
    ]);
  });

  it("13. zero means out of stock (Phase 7 Q3)", () => {
    expect(short("NPNS sugar 0 kg")).toEqual(["NPNS sugar 0 kg out_of_stock"]);
  });

  it("14. one status word for two items", () => {
    expect(short("sugar and kerosene finished")).toEqual([
      "AAY sugar 0 kg out_of_stock",
      "AAY kerosene 0 litre out_of_stock",
    ]);
  });

  it("15. the same item twice: the last one wins", () => {
    expect(short("rice 100 kg sorry rice 150 kg")).toEqual([
      "AAY rice 150 kg available",
    ]);
  });
});

describe("parseRules — Malayalam", () => {
  it("16. spec example: അരി 300 കിലോ, പഞ്ചസാര തീർന്നു", () => {
    expect(short("PHH അരി 300 കിലോ, പഞ്ചസാര തീർന്നു")).toEqual([
      "PHH rice 300 kg available",
      "PHH sugar 0 kg out_of_stock",
    ]);
  });

  it("17. Malayalam card colour and suffixes (അരിയും)", () => {
    expect(short("മഞ്ഞ കാർഡ് അരിയും 250 കിലോ ഗോതമ്പ് 100 കിലോ")).toEqual([
      "AAY rice 250 kg available",
      "AAY wheat 100 kg available",
    ]);
  });

  it("18. Malayalam digits and ഇല്ല", () => {
    expect(short("നീല കാർഡ് മണ്ണെണ്ണ ഇല്ല, ആട്ട ൪൦ കിലോ")).toEqual([
      "NPS kerosene 0 litre out_of_stock",
      "NPS atta 40 kg available",
    ]);
  });

  it("19. കുറവ് = low, നാളെ വരും = expected tomorrow", () => {
    expect(short("പഞ്ചസാര കുറവാണ്, മണ്ണെണ്ണ നാളെ വരും")).toEqual([
      "AAY sugar - kg low",
      "AAY kerosene - litre expected 2026-12-11",
    ]);
  });

  it("20. മറ്റന്നാൾ = day after tomorrow", () => {
    expect(short("ഗോതമ്പ് മറ്റന്നാൾ വരും")).toEqual([
      "AAY wheat - kg expected 2026-12-12",
    ]);
  });

  it("21. ml-IN speech writes letters in Malayalam: എൻപിഎസ്, കെജി", () => {
    expect(short("എൻപിഎസ് അരി 75 കെജി")).toEqual(["NPS rice 75 kg available"]);
  });
});

describe("parseRules — Manglish and mixed", () => {
  it("22. Manglish words", () => {
    expect(short("vella card ari 120 kilo panchasara illa")).toEqual([
      "NPNS rice 120 kg available",
      "NPNS sugar 0 kg out_of_stock",
    ]);
  });

  it("23. mixed English + Malayalam", () => {
    expect(short("BPL card rice 400 kg, മണ്ണെണ്ണ 60 litre")).toEqual([
      "PHH rice 400 kg available",
      "PHH kerosene 60 litre available",
    ]);
  });

  it("24. kurachu / nale varum", () => {
    expect(short("gothambu kurachu, kerosene nale varum")).toEqual([
      "AAY wheat - kg low",
      "AAY kerosene - litre expected 2026-12-11",
    ]);
  });

  it("25. matta with Malayalam number + unit glued", () => {
    expect(short("matta ൨൦൦kg")).toEqual(["AAY matta 200 kg available"]);
  });
});

describe("parseRules — what it can't understand", () => {
  it("reports unknown words and offers AI", () => {
    const result = parse("rice 300 kg and seventeen bags of dal");
    expect(result.updates).toHaveLength(1);
    expect(result.unparsed).toEqual(["seventeen bags", "dal"]);
    expect(shouldOfferAi(result)).toBe(true);
  });

  it("an item with nothing said about it is not updated", () => {
    const result = parse("sugar");
    expect(result.updates).toEqual([]);
    expect(result.unparsed).toEqual(["sugar"]);
    expect(result.confidence).toBe(0);
  });

  it("fully understood text doesn't need AI", () => {
    const result = parse("AAY rice 300 kg");
    expect(result.unparsed).toEqual([]);
    expect(result.confidence).toBe(1);
    expect(shouldOfferAi(result)).toBe(false);
  });

  it("empty text", () => {
    expect(parse("   ")).toEqual({ updates: [], unparsed: [], confidence: 0 });
  });
});

describe("addDaysToDate", () => {
  it("crosses month and year ends", () => {
    expect(addDaysToDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysToDate("2026-02-28", 2)).toBe("2026-03-02");
  });
});

// ------------------------------------------------- natural Malayalam (v2)
// TODAY = 2026-12-10, a THURSDAY.

/** Like short(), with the mode: "AAY rice 300 kg available add". */
const withMode = (text: string) =>
  parse(text).updates.map(
    (u) =>
      `${u.card_type} ${u.item_id} ${u.quantity ?? "-"} ${u.unit} ${u.status} ${u.mode}${u.expected_date ? ` ${u.expected_date}` : ""}`,
  );

describe("parseRules: add / subtract / set", () => {
  it("26. വന്നു = add (the number is what arrived)", () => {
    expect(withMode("അരി 300 കിലോ വന്നു")).toEqual([
      "AAY rice 300 kg available add",
    ]);
    expect(withMode("ഗോതമ്പ് 50 കിലോ കൂടി വന്നിട്ടുണ്ട്")).toEqual([
      "AAY wheat 50 kg available add",
    ]);
    expect(withMode("sugar 40 kg arrived")).toEqual([
      "AAY sugar 40 kg available add",
    ]);
  });

  it("27. കൊടുത്തു / വിറ്റു = subtract", () => {
    expect(withMode("പഞ്ചസാര 20 കിലോ കൊടുത്തു")).toEqual([
      "AAY sugar 20 kg available subtract",
    ]);
    expect(withMode("ari 10 kilo vittu")).toEqual([
      "AAY rice 10 kg available subtract",
    ]);
  });

  it("28. ബാക്കി or no verb = set", () => {
    expect(withMode("ഗോതമ്പ് 50 കിലോ ബാക്കി")).toEqual([
      "AAY wheat 50 kg available set",
    ]);
    expect(withMode("അരി 300 കിലോ")).toEqual(["AAY rice 300 kg available set"]);
  });

  it("29. 'arrived' today is not 'expected'; no number = just in stock", () => {
    expect(withMode("ഇന്ന് 300 കിലോ അരി വന്നു")).toEqual([
      "AAY rice 300 kg available add",
    ]);
    expect(withMode("അരി വന്നു")).toEqual(["AAY rice - kg available set"]);
  });

  it("30. വന്നില്ല (did not come) is not 'arrived': left for AI", () => {
    const result = parse("അരി വന്നില്ല");
    expect(result.updates).toEqual([]);
    expect(result.unparsed).toEqual(["അരി വന്നില്ല"]);
    expect(shouldOfferAi(result)).toBe(true);
  });

  it("31. എത്തും = coming (expected), എത്തി = arrived (add)", () => {
    expect(withMode("മണ്ണെണ്ണ നാളെ എത്തും")).toEqual([
      "AAY kerosene - litre expected set 2026-12-11",
    ]);
    expect(withMode("മണ്ണെണ്ണ 40 ലിറ്റർ എത്തി")).toEqual([
      "AAY kerosene 40 litre available add",
    ]);
  });
});

describe("parseRules: Malayalam number words", () => {
  it("32. joined forms add up", () => {
    expect(short("അരി മുന്നൂറ്റി അമ്പത് കിലോ")).toEqual([
      "AAY rice 350 kg available",
    ]);
    expect(short("മണ്ണെണ്ണ രണ്ടായിരത്തി അഞ്ഞൂറ് ലിറ്റർ")).toEqual([
      "AAY kerosene 2500 litre available",
    ]);
    expect(short("ഗോതമ്പ് ഇരുപത്തി അഞ്ച് കിലോ")).toEqual([
      "AAY wheat 25 kg available",
    ]);
  });

  it("33. fractions and spelling variants", () => {
    expect(short("ആട്ട ഒന്നര കിലോ")).toEqual(["AAY atta 1.5 kg available"]);
    expect(short("പഞ്ചസാര അര കിലോ")).toEqual(["AAY sugar 0.5 kg available"]);
    expect(short("അരി മുന്നൂറു കിലോ")).toEqual(["AAY rice 300 kg available"]);
  });

  it("34. Manglish number words", () => {
    expect(short("ari munnooru kilo, gothambu ambathu kilo")).toEqual([
      "AAY rice 300 kg available",
      "AAY wheat 50 kg available",
    ]);
  });

  it("35. a smaller part first is two numbers, not one", () => {
    // "അഞ്ച് നൂറ്" is not 105: the parts must get smaller.
    expect(short("അരി അഞ്ച് കിലോ")).toEqual(["AAY rice 5 kg available"]);
  });
});

describe("parseRules: all cards", () => {
  it("36. എല്ലാ കാർഡിനും = one update per card type", () => {
    expect(short("എല്ലാ കാർഡിനും മണ്ണെണ്ണ തീർന്നു")).toEqual([
      "AAY kerosene 0 litre out_of_stock",
      "PHH kerosene 0 litre out_of_stock",
      "NPS kerosene 0 litre out_of_stock",
      "NPNS kerosene 0 litre out_of_stock",
    ]);
    expect(short("all cards sugar 10 kg")).toHaveLength(4);
  });

  it("37. a card word after 'all cards' takes over again", () => {
    expect(short("ella cardinum ari 5 kilo PHH sugar 2 kilo")).toEqual([
      "AAY rice 5 kg available",
      "PHH rice 5 kg available",
      "NPS rice 5 kg available",
      "NPNS rice 5 kg available",
      "PHH sugar 2 kg available",
    ]);
  });
});

describe("parseRules: days", () => {
  it("38. weekdays = the NEXT such day", () => {
    expect(short("ഗോതമ്പ് വെള്ളിയാഴ്ച വരും")).toEqual([
      "AAY wheat - kg expected 2026-12-11",
    ]);
    expect(short("അരി തിങ്കളാഴ്ച വരും")).toEqual([
      "AAY rice - kg expected 2026-12-14",
    ]);
    // Said on a Thursday: "Thursday" = next week's.
    expect(short("sugar coming thursday")).toEqual([
      "AAY sugar - kg expected 2026-12-17",
    ]);
  });

  it("39. വെള്ളി (Friday) vs വെള്ള (white card)", () => {
    expect(short("വെള്ള കാർഡ് അരി 10 കിലോ")).toEqual([
      "NPNS rice 10 kg available",
    ]);
  });

  it("40. അടുത്ത ആഴ്ച = +7 days", () => {
    expect(short("പഞ്ചസാര അടുത്ത ആഴ്ച വരും")).toEqual([
      "AAY sugar - kg expected 2026-12-17",
    ]);
  });

  it("41. '15-ാം തീയതി' is a date, not 15 kg", () => {
    expect(short("അരി 15-ാം തീയതി വരും")).toEqual([
      "AAY rice - kg expected 2026-12-15",
    ]);
    // The 5th has passed this month -> next month's 5th.
    expect(short("wheat coming 5th")).toEqual([
      "AAY wheat - kg expected 2027-01-05",
    ]);
  });
});

describe("resolveDay", () => {
  it("handles weekdays, month days and impossible dates", () => {
    expect(resolveDay("d:1", "2026-12-31")).toBe("2027-01-01");
    expect(resolveDay("wd:0", "2026-12-10")).toBe("2026-12-13"); // Sunday
    expect(resolveDay("dom:10", "2026-12-10")).toBe("2026-12-10"); // today
    expect(resolveDay("dom:31", "2027-02-10")).toBeNull(); // no 31 Feb
    expect(resolveDay("nonsense", "2026-12-10")).toBeNull();
  });
});

// ------------------------------------- real voice logs (2026-12-12 fixes)
// Sentences exactly as Chrome's ml-IN speech wrote them in voice_logs.

describe("parseRules: words glued by speech", () => {
  it("36. അരക്കിലോ = അര കിലോ (0.5 kg), and other glued amounts", () => {
    expect(short("പഞ്ചസാര അരക്കിലോ ബാക്കി")).toEqual([
      "AAY sugar 0.5 kg available",
    ]);
    expect(short("ആട്ട ഒന്നരക്കിലോ")).toEqual(["AAY atta 1.5 kg available"]);
    expect(short("ഗോതമ്പ് കാൽക്കിലോ")).toEqual(["AAY wheat 0.25 kg available"]);
    expect(short("അരി നൂറുകിലോ")).toEqual(["AAY rice 100 kg available"]);
    expect(short("മണ്ണെണ്ണ അരലിറ്റർ")).toEqual([
      "AAY kerosene 0.5 litre available",
    ]);
  });

  it("37. അരിനൂറ് = അരി നൂറ് (item + number glued)", () => {
    expect(short("അരിനൂറ്")).toEqual(["AAY rice 100 kg available"]);
    expect(short("അരിനൂറുകിലോ വന്നു")).toEqual(["AAY rice 100 kg available"]);
  });

  it("38. ordinary long words are not split", () => {
    expect(short("പുഴുക്കലരി 20 കിലോ")).toEqual(["AAY rice 20 kg available"]);
    expect(short("അരിയും 20 കിലോ")).toEqual(["AAY rice 20 kg available"]);
  });
});

describe("parseRules: each number stays in its own clause", () => {
  it("39. number first, then item first (wheat got sugar's 20 before)", () => {
    expect(
      withMode(
        "Phh 100 കിലോ അരി വന്നു പഞ്ചസാര 20 കിലോ വന്നു ഗോതമ്പ് 200 കിലോ വന്നു പച്ചരി തീർന്നു",
      ),
    ).toEqual([
      "PHH rice 100 kg available add",
      "PHH sugar 20 kg available add",
      "PHH wheat 200 kg available add",
      "PHH raw 0 kg out_of_stock set",
    ]);
  });

  it("40. a number after a verb goes to the next item", () => {
    expect(withMode("അരി വന്നു 20 കിലോ പഞ്ചസാര വന്നു")).toEqual([
      "AAY rice - kg available set",
      "AAY sugar 20 kg available add",
    ]);
  });

  it("41. item first everywhere still works", () => {
    expect(
      withMode("NPS പച്ചരി തീർന്നു പുഴുക്കലരി 200 കിലോ വന്നു ഗോതമ്പ് 20 കിലോ വന്നു"),
    ).toEqual([
      "NPS raw 0 kg out_of_stock set",
      "NPS rice 200 kg available add",
      "NPS wheat 20 kg available add",
    ]);
  });
});

describe("parseRules: card names in Malayalam letters", () => {
  it("42. പി എച്ച് എച്ച് / ബി പി എൽ = PHH", () => {
    expect(short("പി എച്ച് എച്ച് അരി 100 കിലോ")).toEqual([
      "PHH rice 100 kg available",
    ]);
    expect(short("ബി പി എൽ ഗോതമ്പ് 50 കിലോ")).toEqual([
      "PHH wheat 50 kg available",
    ]);
    // Exactly as speech wrote it in a real log.
    expect(short("പി എച്ച് h100 കിലോ അരി വന്നു")).toEqual([
      "PHH rice 100 kg available",
    ]);
  });
});

describe("parseRules: APL", () => {
  it("43. APL = NPS (blue), as the user decided", () => {
    // Exactly as speech wrote it in a real log (it went to AAY before).
    expect(
      short("APL  പച്ചരി തീർന്നു പുഴുക്കലരി 200 കിലോ വന്നു ഗോതമ്പ് 20 കിലോ വന്നു"),
    ).toEqual([
      "NPS raw 0 kg out_of_stock",
      "NPS rice 200 kg available",
      "NPS wheat 20 kg available",
    ]);
    expect(short("എ പി എൽ അരി 50 കിലോ")).toEqual(["NPS rice 50 kg available"]);
    expect(short("a p l sugar 10 kg")).toEqual(["NPS sugar 10 kg available"]);
  });
});

describe("parseRules: a number + തീർന്നു", () => {
  it("44. that much was used up: subtract it (user's decision)", () => {
    // Exactly as speech wrote it in a real log.
    expect(withMode("എ പി എൽ അരക്കിലോ അരി തീർന്നു")).toEqual([
      "NPS rice 0.5 kg available subtract",
    ]);
    expect(withMode("അരക്കിലോ തീർന്നു അരി")).toEqual([
      "AAY rice 0.5 kg available subtract",
    ]);
    expect(withMode("sugar 5 kg finished")).toEqual([
      "AAY sugar 5 kg available subtract",
    ]);
  });

  it("45. without a number it is still out of stock; ഇല്ല never subtracts", () => {
    expect(withMode("അരി തീർന്നു")).toEqual(["AAY rice 0 kg out_of_stock set"]);
    expect(withMode("അരി 20 കിലോ ഇല്ല")).toEqual([
      "AAY rice 0 kg out_of_stock set",
    ]);
  });
});

describe("parseRules: board item names", () => {
  it("46. പുഴുക്കലരി = rice (board: അരി (പുഴുക്കലരി)); മട്ട അരി = matta", () => {
    expect(short("പുഴുക്കലരി 100 കിലോ, മട്ട അരി 50 കിലോ")).toEqual([
      "AAY rice 100 kg available",
      "AAY matta 50 kg available",
    ]);
    expect(short("boiled rice 20 kg")).toEqual(["AAY rice 20 kg available"]);
  });
});
