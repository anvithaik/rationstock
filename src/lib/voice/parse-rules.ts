import {
  CARD_TYPES,
  isItemUnit,
  type CardType,
  type ItemUnit,
} from "@/lib/constants";
import type { StockStatus } from "@/lib/validations/stock";

/**
 * RULE-BASED voice parser (spec section 8, step 2) — pure TypeScript, no AI,
 * no network, so it is free, instant and unit tested (tests/voice-parser.test.ts).
 *
 *   "AAY അരി 300 കിലോ, പഞ്ചസാര തീർന്നു"
 *     -> AAY Rice 300 kg available, AAY Sugar out of stock
 *
 * How it works:
 *   1. normalize()  — lowercase, Malayalam digits -> 0-9, "500kg" -> "500 kg"
 *   2. tokenize + find "marks": card words, item keywords, numbers, units,
 *      status words, day words (the LONGEST phrase wins at each position)
 *   3. group marks into one segment per item mention; a card word applies to
 *      every item after it until another card word (default: the UI's card)
 *   4. each segment -> one update; whatever wasn't understood -> `unparsed`
 *
 * Natural Malayalam (added after Phase 7):
 *   - "mode": വന്നു / എത്തി / കൂടി = ADD to the current stock,
 *     കൊടുത്തു / വിറ്റു = SUBTRACT, ബാക്കി / no verb = SET. The parser only
 *     says WHICH; the math against the current stock is done later, in
 *     apply-change.ts.
 *   - Malayalam number words: മുന്നൂറ്റി അമ്പത് = 350, ഒന്നര = 1.5, അര = 0.5
 *   - "എല്ലാ കാർഡിനും" / "all cards" = the same update for all 4 cards
 *   - days: തിങ്കളാഴ്ച ... ഞായറാഴ്ച, അടുത്ത ആഴ്ച, "15-ാം തീയതി"
 */

export type VoiceItem = {
  id: string;
  name_en: string;
  name_ml: string;
  default_unit: string;
  keywords: string[];
};

/**
 * What the said quantity means:
 *   set      — "അരി 300 കിലോ" / "ബാക്കി 300": the stock IS 300 (default)
 *   add      — "300 കിലോ വന്നു / കൂടി": 300 MORE than now
 *   subtract — "20 കിലോ കൊടുത്തു": 20 LESS than now
 */
export const QUANTITY_MODES = ["set", "add", "subtract"] as const;
export type QuantityMode = (typeof QUANTITY_MODES)[number];

export type VoiceUpdate = {
  card_type: CardType;
  item_id: string;
  /** The number SAID (for add/subtract: the change, not the new total). */
  quantity: number | null;
  mode: QuantityMode;
  unit: ItemUnit;
  status: StockStatus;
  /** "2026-12-11", or null (Phase 7 Q2: "coming" without a day -> empty). */
  expected_date: string | null;
};

export type ParseResult = {
  updates: VoiceUpdate[];
  unparsed: string[];
  /** 0..1 — the share of words the parser understood. */
  confidence: number;
};

// ---------------------------------------------------------------- words

type Kind =
  "card" | "status" | "unit" | "day" | "mode" | "negation" | "filler" | "item";
type Phrase = { words: string[]; kind: Kind; value: string };

const CARD_WORDS: Record<CardType, string[]> = {
  AAY: [
    "aay",
    "a a y",
    "antyodaya",
    "anthyodaya",
    "anthiyodaya",
    "yellow",
    "manja",
    "മഞ്ഞ",
    "അന്ത്യോദയ",
    "എഎവൈ",
    "എ എ വൈ",
  ],
  PHH: [
    "phh",
    "p h h",
    "bpl",
    "b p l",
    "pink",
    "പിങ്ക്",
    "പിങ്ക",
    "പിഎച്ച്എച്ച്",
    "പി എച്ച് എച്ച്",
    // Heard in a real voice log: "പി എച്ച് h" (speech mixed the scripts).
    "പി എച്ച് h",
    "പി എച്ച്",
    "ബിപിഎൽ",
    "ബി പി എൽ",
  ],
  NPS: [
    "nps",
    "n p s",
    "blue",
    "neela",
    "നീല",
    "എൻപിഎസ്",
    "എൻ പി എസ്",
    "എൻ പി എസ",
    // "APL" covers both NPS and NPNS; the user chose NPS (blue, APL
    // subsidy) on 2026-12-12. The white card is "white" / "വെള്ള" / NPNS.
    "apl",
    "a p l",
    "എപിഎൽ",
    "എ പി എൽ",
  ],
  NPNS: [
    "npns",
    "n p n s",
    "white",
    "vella",
    "വെള്ള",
    "എൻപിഎൻഎസ്",
    "എൻ പി എൻ എസ്",
  ],
};

/** "എല്ലാ കാർഡിനും" = the same update for every card type. */
const ALL_CARDS = "ALL";
const ALL_CARD_WORDS = [
  "all cards",
  "all card",
  "every card",
  "all card types",
  "ella card",
  "ellaa card",
  "ella cardinum",
  "ellaa cardinum",
  "ellavarkkum",
  "എല്ലാ കാർഡ",
  "എല്ലാവർക്ക",
];

/** How the said quantity changes the stock (see QuantityMode). */
const MODE_WORDS: Record<QuantityMode, string[]> = {
  add: [
    "arrived",
    "came",
    "received",
    "got",
    "added",
    "more",
    "extra",
    "plus",
    "vannu",
    "vanu",
    "vannittundu",
    "ethi",
    "etthi",
    "kitti",
    "koodi",
    "kudi",
    "വന്ന", // വന്നു, വന്നിട്ടുണ്ട്
    "എത്തി", // എത്തി, എത്തിയിട്ടുണ്ട് (എത്തും = coming, see expected)
    "കിട്ടി",
    "കൂടി",
    "ലഭിച്ച",
  ],
  subtract: [
    "sold",
    "given",
    "gave",
    "distributed",
    "issued",
    "minus",
    "koduthu",
    "kodthu",
    "kodutthu",
    "vittu",
    "കൊടുത്ത",
    "വിറ്റ",
    "വിതരണം",
  ],
  set: [
    "left",
    "remaining",
    "balance",
    "baakki",
    "baki",
    "bakki",
    "ബാക്കി",
    "ശേഷിക്ക",
  ],
};

/**
 * "Did NOT come": never read as "arrived" (the longer phrase wins over
 * വന്ന / എത്തി) and left un-understood, so the owner gets the AI button.
 */
const NEGATION_WORDS = [
  "വന്നില്ല",
  "എത്തിയില്ല",
  "കിട്ടിയില്ല",
  "vannilla",
  "ethiyilla",
  "kittiyilla",
  "not come",
  "not arrived",
  "didn't come",
];

/**
 * "Finished / used up" words: with a number ("അരക്കിലോ തീർന്നു") they mean
 * that much was used, so the parser subtracts it (see parseRules).
 */
const FINISHED_WORDS = [
  "finished",
  "over",
  "theernnu",
  "theernu",
  "thirnnu",
  "teernnu",
  "kazhinju",
  "തീർന്ന",
  "കഴിഞ്ഞ",
];

const STATUS_WORDS: Record<StockStatus, string[]> = {
  out_of_stock: [
    "out of stock",
    "no stock",
    "not available",
    "finished",
    "over",
    "nil",
    "empty",
    "illa",
    "illaa",
    "theernnu",
    "theernu",
    "thirnnu",
    "teernnu",
    "kazhinju",
    "തീർന്ന",
    "ഇല്ല",
    "കഴിഞ്ഞ",
  ],
  low: [
    "low",
    "less",
    "very less",
    "kurachu",
    "kuravu",
    "kurav",
    "kuraccu",
    "limited",
    "കുറവ",
    "കുറച്ച",
  ],
  expected: [
    "coming",
    "will come",
    "expected",
    "arriving",
    "varum",
    "varunnu",
    "ethum",
    "വരും",
    "വരുന്ന",
    "എത്തും",
  ],
  available: ["available", "in stock", "undu", "und", "ഉണ്ട"],
};

const UNIT_WORDS: Record<ItemUnit, string[]> = {
  kg: [
    "kg",
    "kgs",
    "k g",
    "kilo",
    "kilos",
    "kilogram",
    "kilograms",
    "kilo gram",
    "kilo grams",
    "കിലോ",
    "കെജി",
    "കെ ജി",
  ],
  litre: ["litre", "litres", "liter", "liters", "ltr", "ltrs", "ലിറ്റ"],
  packet: ["packet", "packets", "pack", "packs", "pkt", "pkts", "പാക്കറ്റ"],
};

/**
 * Day words. Value "d:N" = N days from today; "wd:N" = the next weekday N
 * (0 = Sunday ... 6 = Saturday, like Date.getUTCDay). See resolveDay().
 */
const DAY_WORDS: Record<string, string[]> = {
  "d:0": ["today", "innu", "ഇന്ന്"],
  "d:1": ["tomorrow", "nale", "naale", "naley", "നാളെ"],
  "d:2": ["day after tomorrow", "mattannal", "mattannaal", "മറ്റന്നാൾ"],
  "d:7": ["next week", "adutha aazhcha", "adutha azhcha", "അടുത്ത ആഴ്ച"],
  "wd:1": ["monday", "thinkal", "thinkalazhcha", "തിങ്ക"],
  "wd:2": ["tuesday", "chovva", "chovvazhcha", "ചൊവ്വ"],
  "wd:3": ["wednesday", "budhan", "budhanazhcha", "ബുധന", "ബുധൻ"],
  "wd:4": ["thursday", "vyazham", "vyazhazhcha", "വ്യാഴ"],
  // "വെള്ളി" (Friday) starts like "വെള്ള" (white card): the longer word wins.
  "wd:5": ["friday", "velli", "velliyazhcha", "വെള്ളി"],
  "wd:6": ["saturday", "shani", "shaniyazhcha", "ശനി"],
  "wd:0": ["sunday", "nhayar", "njayar", "nhayarazhcha", "ഞായ"],
};

/** "15-ാം തീയതി", "15th", "15-ന്": a number + one of these = a date. */
const ORDINAL_WORDS = new Set([
  "ാം",
  "ആം",
  "th",
  "st",
  "nd",
  "rd",
  "ന്",
  "നു",
  "ന",
]);
const DATE_WORDS = new Set([
  "തീയതി",
  "തിയതി",
  "തീയ്യതി",
  "date",
  "tiyathi",
  "theeyathi",
  "thiyathi",
]);

/** Words that carry no stock meaning ("card", "and", ...). */
const FILLER_WORDS = [
  "card",
  "cards",
  "kaard",
  "കാർഡ",
  "for",
  "and",
  "also",
  "the",
  "is",
  "are",
  "of",
  "to",
  "in",
  "at",
  "now",
  "ippo",
  "ഇപ്പോൾ",
  "stock",
  "സ്റ്റോക്ക",
  "um",
  "ഉം",
  "pinne",
  "പിന്നെ",
  "ok",
  "okay",
  "then",
  "only",
];

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
const MULTIPLIERS: Record<string, number> = {
  hundred: 100,
  thousand: 1000,
  lakh: 100_000,
  lakhs: 100_000,
};

/**
 * Malayalam (and Manglish) number words. Spoken Malayalam numbers are built
 * by ADDING parts, biggest first: മുന്നൂറ്റി (300) + അമ്പത് (50) = 350,
 * രണ്ടായിരത്തി (2000) + അഞ്ഞൂറ് (500) = 2500. The "-ത്തി / -റ്റി" forms are
 * the joining forms of the same numbers.
 * Keys are stored without a final ് / ു (മുന്നൂറ് = മുന്നൂറു = മുന്നൂറ).
 */
const ML_NUMBER_LIST: [number, string[]][] = [
  [0.25, ["കാൽ"]],
  [0.5, ["അര", "ara"]],
  [0.75, ["മുക്കാൽ"]],
  [1, ["ഒന്ന്", "onnu"]],
  [1.5, ["ഒന്നര", "onnara"]],
  [2, ["രണ്ട്", "randu", "rendu"]],
  [2.5, ["രണ്ടര", "randara"]],
  [3, ["മൂന്ന്", "moonu", "moonnu", "munnu"]],
  [3.5, ["മൂന്നര", "moonnara"]],
  [4, ["നാല്", "naalu", "nalu"]],
  [4.5, ["നാലര", "naalara"]],
  [5, ["അഞ്ച്", "anju", "anchu"]],
  [5.5, ["അഞ്ചര", "anjara"]],
  [6, ["ആറ്", "aaru"]],
  [7, ["ഏഴ്", "ezhu"]],
  [8, ["എട്ട്", "ettu"]],
  [9, ["ഒമ്പത്", "ഒൻപത്", "ombathu", "onpathu"]],
  [10, ["പത്ത്", "pathu"]],
  [11, ["പതിനൊന്ന്", "pathinonnu"]],
  [12, ["പന്ത്രണ്ട്", "panthrandu"]],
  [13, ["പതിമൂന്ന്", "pathimoonnu"]],
  [14, ["പതിനാല്", "pathinaalu"]],
  [15, ["പതിനഞ്ച്", "pathinanju"]],
  [16, ["പതിനാറ്", "pathinaaru"]],
  [17, ["പതിനേഴ്", "pathinezhu"]],
  [18, ["പതിനെട്ട്", "pathinettu"]],
  [19, ["പത്തൊമ്പത്", "pathonpathu"]],
  [20, ["ഇരുപത്", "ഇരുപത്തി", "irupathu", "irupathi"]],
  [30, ["മുപ്പത്", "മുപ്പത്തി", "muppathu", "muppathi"]],
  [40, ["നാൽപത്", "നാല്പത്", "നാൽപത്തി", "naalpathu", "nalpathu"]],
  [50, ["അമ്പത്", "അൻപത്", "അമ്പത്തി", "ambathu", "anpathu", "ambathi"]],
  [60, ["അറുപത്", "അറുപത്തി", "arupathu"]],
  [70, ["എഴുപത്", "എഴുപത്തി", "ezhupathu"]],
  [80, ["എൺപത്", "എമ്പത്", "എൺപത്തി", "enpathu", "embathu"]],
  [90, ["തൊണ്ണൂറ്", "തൊണ്ണൂറ്റി", "thonnooru"]],
  [100, ["നൂറ്", "നൂറ്റി", "nooru", "nootti"]],
  [200, ["ഇരുനൂറ്", "ഇരുനൂറ്റി", "irunooru", "irunootti"]],
  [300, ["മുന്നൂറ്", "മുന്നൂറ്റി", "munnooru", "munnootti"]],
  [400, ["നാനൂറ്", "നാനൂറ്റി", "naanooru", "nanooru", "naanootti"]],
  [500, ["അഞ്ഞൂറ്", "അഞ്ഞൂറ്റി", "anjooru", "anjootti"]],
  [600, ["അറുനൂറ്", "അറുനൂറ്റി", "arunooru"]],
  [700, ["എഴുനൂറ്", "എഴുനൂറ്റി", "ezhunooru"]],
  [800, ["എണ്ണൂറ്", "എണ്ണൂറ്റി", "ennooru"]],
  [900, ["തൊള്ളായിരം", "തൊള്ളായിരത്തി", "thollayiram"]],
  [1000, ["ആയിരം", "ആയിരത്തി", "aayiram", "ayiram", "aayirathi"]],
  [2000, ["രണ്ടായിരം", "രണ്ടായിരത്തി", "randayiram"]],
  [3000, ["മൂവായിരം", "മൂവായിരത്തി", "moovayiram"]],
  [4000, ["നാലായിരം", "നാലായിരത്തി", "naalayiram"]],
  [5000, ["അയ്യായിരം", "അയ്യായിരത്തി", "ayyayiram"]],
  [10000, ["പതിനായിരം", "pathinayiram"]],
];

/** "മുന്നൂറ്" / "മുന്നൂറു" -> "മുന്നൂറ" (one key for all spellings). */
function numberKey(word: string): string {
  return word.replace(/[്ു]$/u, "");
}

const ML_NUMBERS = new Map<string, number>(
  ML_NUMBER_LIST.flatMap(([value, words]) =>
    words.map((w) => [numberKey(w), value] as [string, number]),
  ),
);

// ------------------------------------------------------------ normalize

const ML_DIGITS = "൦൧൨൩൪൫൬൭൮൯";
const MALAYALAM = /[ഀ-ൿ]/;

/** Lowercase, unify digits and Malayalam spellings, split "500kg". */
export function normalize(text: string): string {
  let t = text.normalize("NFC").toLowerCase();
  // Old-style chillu letters (consonant + virama + ZWJ) -> the modern letter,
  // so "തീര്‍ന്നു" and "തീർന്നു" look the same.
  t = t
    .replace(/ന്‍/g, "ൻ")
    .replace(/ണ്‍/g, "ൺ")
    .replace(/ര്‍/g, "ർ")
    .replace(/ല്‍/g, "ൽ")
    .replace(/ള്‍/g, "ൾ")
    .replace(/[‌‍]/g, "");
  t = t.replace(/[൦-൯]/g, (d) => String(ML_DIGITS.indexOf(d)));
  t = t.replace(/(\d),(\d{3})(?!\d)/g, "$1$2"); // 1,000 -> 1000
  t = t.replace(/(\d)([^\d\s.,])/gu, "$1 $2"); // 500kg -> 500 kg
  t = t.replace(/([^\d\s.,])(\d)/gu, "$1 $2"); // kg500 -> kg 500
  t = t.replace(/\.(?!\d)/g, " "); // full stops, but keep 2.5
  t = t.replace(/[,;:!?।|"'()\-–]/g, " ");
  return t.replace(/\s+/g, " ").trim();
}

// ------------------------------------------------- words glued by speech

/** "300", "2.5", "അര", "നൂറു": one number on its own. */
function isNumberToken(token: string): boolean {
  return /^\d+(\.\d+)?$/.test(token) || ML_NUMBERS.has(numberKey(token));
}

/** Malayalam unit words that speech may glue to a number: കിലോ, ലിറ്റ(ർ)… */
const ML_UNIT_STARTS = Object.values(UNIT_WORDS)
  .flat()
  .filter((w) => MALAYALAM.test(w) && !w.includes(" "));

/**
 * ml-IN speech often writes two spoken words as one, the way Malayalam is
 * written:
 *   "അര കിലോ"  -> "അരക്കിലോ"  (the ക doubles when words join)
 *   "നൂറ് കിലോ" -> "നൂറുകിലോ"
 *   "അരി നൂറ്"  -> "അരിനൂറ്"
 * Split them back, but ONLY when the pieces are a number + unit, or an item
 * + number; any other long word is left alone.
 */
function splitGlued(token: string, itemWords: string[]): string[] {
  if (!MALAYALAM.test(token)) return [token];

  // item + number: "അരിനൂറ്" -> "അരി" "നൂറ്" (and "അരിനൂറുകിലോ" -> 3 words)
  for (const word of itemWords) {
    if (token.length > word.length && token.startsWith(word)) {
      const rest = splitGlued(token.slice(word.length), []);
      if (isNumberToken(rest[0] ?? "")) return [word, ...rest];
    }
  }

  // number + unit: "അരക്കിലോ" -> "അര" "കിലോ", "നൂറുകിലോ" -> "നൂറു" "കിലോ"
  for (const unit of ML_UNIT_STARTS) {
    const at = token.indexOf(unit, 1);
    if (at < 0) continue;
    let number = token.slice(0, at);
    // The joining double letter: "അരക്" + "കിലോ" -> "അര".
    const joiner = `${unit[0]}്`;
    if (number.endsWith(joiner)) number = number.slice(0, -joiner.length);
    if (isNumberToken(number)) return [number, token.slice(at)];
  }
  return [token];
}

// -------------------------------------------------------------- matching

function buildPhrases(items: VoiceItem[]): Phrase[] {
  const phrases: Phrase[] = [];
  const add = (list: string[], kind: Kind, value: string) => {
    for (const text of list) {
      const words = normalize(text).split(" ").filter(Boolean);
      if (words.length > 0) phrases.push({ words, kind, value });
    }
  };
  for (const [card, words] of Object.entries(CARD_WORDS))
    add(words, "card", card);
  add(ALL_CARD_WORDS, "card", ALL_CARDS);
  for (const [mode, words] of Object.entries(MODE_WORDS))
    add(words, "mode", mode);
  add(NEGATION_WORDS, "negation", "");
  for (const [status, words] of Object.entries(STATUS_WORDS))
    add(words, "status", status);
  for (const [unit, words] of Object.entries(UNIT_WORDS))
    add(words, "unit", unit);
  for (const [days, words] of Object.entries(DAY_WORDS))
    add(words, "day", days);
  add(FILLER_WORDS, "filler", "");
  for (const item of items) add(item.keywords, "item", item.id);
  return phrases;
}

/**
 * Malayalam words get suffixes ("അരിയും" = rice + and), so a Malayalam
 * keyword matches the START of a word. English words must match exactly.
 */
function wordMatches(token: string, word: string): boolean {
  return MALAYALAM.test(word) ? token.startsWith(word) : token === word;
}

/** Is this token one of the FINISHED_WORDS (തീർന്നു, കഴിഞ്ഞു, finished…)? */
function saidFinished(token: string): boolean {
  return FINISHED_WORDS.some((w) => wordMatches(token, normalize(w)));
}

function phraseAt(tokens: string[], i: number, phrases: Phrase[]) {
  let best: Phrase | null = null;
  let bestLength = 0;
  for (const phrase of phrases) {
    const n = phrase.words.length;
    if (i + n > tokens.length) continue;
    let ok = true;
    for (let k = 0; k < n; k++) {
      if (!wordMatches(tokens[i + k] ?? "", phrase.words[k] ?? "")) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const length = phrase.words.join(" ").length;
    // Longest phrase wins ("raw rice" over "rice", "out of stock" over "stock").
    if (
      !best ||
      n > best.words.length ||
      (n === best.words.length && length > bestLength)
    ) {
      best = phrase;
      bestLength = length;
    }
  }
  return best;
}

/** "five hundred and fifty" -> { value: 550, length: 4 } */
function numberWordsAt(tokens: string[], i: number) {
  let total = 0;
  let current = 0;
  let used = 0;
  let seen = false;
  for (let k = i; k < tokens.length; k++) {
    const t = tokens[k] ?? "";
    if (t in NUMBER_WORDS) {
      current += NUMBER_WORDS[t] ?? 0;
    } else if (t in MULTIPLIERS && seen) {
      const m = MULTIPLIERS[t] ?? 1;
      if (m === 100) current = (current || 1) * 100;
      else {
        total += (current || 1) * m;
        current = 0;
      }
    } else if (t === "and" && seen && (tokens[k + 1] ?? "") in NUMBER_WORDS) {
      // "five hundred AND fifty"
    } else break;
    seen = true;
    used = k - i + 1;
  }
  return used > 0 ? { value: total + current, length: used } : null;
}

/**
 * "മുന്നൂറ്റി അമ്പത്" -> { value: 350, length: 2 }. Each part must be
 * smaller than the one before (that is how the parts add up).
 */
function malayalamNumberAt(tokens: string[], i: number) {
  let total = 0;
  let last = Infinity;
  let used = 0;
  for (let k = i; k < tokens.length; k++) {
    const value = ML_NUMBERS.get(numberKey(tokens[k] ?? ""));
    if (value === undefined || value >= last) break;
    total += value;
    last = value;
    used = k - i + 1;
  }
  return used > 0 ? { value: total, length: used } : null;
}

type Mark = {
  kind: Kind | "number" | "unknown";
  value: string;
  num: number;
  start: number;
  end: number; // exclusive
  used: boolean;
};

function findMarks(tokens: string[], phrases: Phrase[]): Mark[] {
  const marks: Mark[] = [];
  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i] ?? "";
    // "15-ാം തീയതി" / "15th" / "15 തീയതി": a day of the month, not a quantity.
    const next = tokens[i + 1] ?? "";
    if (
      /^\d{1,2}$/.test(token) &&
      Number(token) >= 1 &&
      Number(token) <= 31 &&
      (ORDINAL_WORDS.has(next) || DATE_WORDS.has(next))
    ) {
      const end =
        ORDINAL_WORDS.has(next) && DATE_WORDS.has(tokens[i + 2] ?? "")
          ? i + 3
          : i + 2;
      marks.push({
        kind: "day",
        value: `dom:${Number(token)}`,
        num: 0,
        start: i,
        end,
        used: false,
      });
      i = end;
      continue;
    }
    if (/^\d+(\.\d+)?$/.test(token)) {
      marks.push({
        kind: "number",
        value: token,
        num: Number(token),
        start: i,
        end: i + 1,
        used: false,
      });
      i += 1;
      continue;
    }
    const mlNumber = malayalamNumberAt(tokens, i);
    if (mlNumber) {
      marks.push({
        kind: "number",
        value: String(mlNumber.value),
        num: mlNumber.value,
        start: i,
        end: i + mlNumber.length,
        used: false,
      });
      i += mlNumber.length;
      continue;
    }
    const phrase = phraseAt(tokens, i, phrases);
    if (phrase) {
      const end = i + phrase.words.length;
      marks.push({
        kind: phrase.kind,
        value: phrase.value,
        num: 0,
        start: i,
        end,
        used: phrase.kind === "filler",
      });
      i = end;
      continue;
    }
    const words = numberWordsAt(tokens, i);
    if (words) {
      marks.push({
        kind: "number",
        value: String(words.value),
        num: words.value,
        start: i,
        end: i + words.length,
        used: false,
      });
      i += words.length;
      continue;
    }
    marks.push({
      kind: "unknown",
      value: token,
      num: 0,
      start: i,
      end: i + 1,
      used: false,
    });
    i += 1;
  }
  return marks;
}

// --------------------------------------------------------------- parsing

/** "2026-12-10" + 1 -> "2026-12-11" (pure, no time zones involved). */
export function addDaysToDate(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days));
  return utc.toISOString().slice(0, 10);
}

/**
 * A day mark -> a date, or null if there is no such date.
 *   "d:1"   tomorrow
 *   "wd:1"  the NEXT Monday (said on a Monday = a week later)
 *   "dom:15" the 15th: this month, or next month if the 15th has passed
 */
export function resolveDay(value: string, today: string): string | null {
  const [kind, numberText] = value.split(":");
  const n = Number(numberText);
  if (!Number.isInteger(n)) return null;
  const [y = 1970, m = 1, d = 1] = today.split("-").map(Number);

  if (kind === "d") return addDaysToDate(today, n);
  if (kind === "wd") {
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    return addDaysToDate(today, (n - weekday + 7) % 7 || 7);
  }
  if (kind === "dom") {
    const month = n >= d ? m - 1 : m; // 0-based; Date.UTC rolls 12 -> next year
    const date = new Date(Date.UTC(y, month, n));
    // "31st" in a 30-day month would roll over: no such date.
    return date.getUTCDate() === n ? date.toISOString().slice(0, 10) : null;
  }
  return null;
}

type Segment = {
  /** A card type, or "ALL" for "എല്ലാ കാർഡിനും". */
  card: CardType | typeof ALL_CARDS;
  item: Mark;
  /** Marks after the item (and, for "500 kg rice", the number before it). */
  trailing: Mark[];
  leading: Mark[];
};

export function parseRules(
  text: string,
  options: {
    items: VoiceItem[];
    /** Used until a card word is said (the card selected in the UI). */
    defaultCard: CardType;
    /** Today in India, "2026-12-10" — for "tomorrow". */
    today: string;
  },
): ParseResult {
  // One-word Malayalam item names (അരി, പഞ്ചസാര), longest first, so
  // "പച്ചരിനൂറ്" splits as പച്ചരി + നൂറ്.
  const itemWords = options.items
    .flatMap((i) => i.keywords.map(normalize))
    .filter((w) => MALAYALAM.test(w) && !w.includes(" "))
    .sort((a, b) => b.length - a.length);
  const tokens = normalize(text)
    .split(" ")
    .filter(Boolean)
    .flatMap((t) => splitGlued(t, itemWords));
  if (tokens.length === 0) return { updates: [], unparsed: [], confidence: 0 };

  const marks = findMarks(tokens, buildPhrases(options.items));

  // 1. Group marks into segments: one per item mention.
  const segments: Segment[] = [];
  let card: Segment["card"] = options.defaultCard;
  let current: Segment | null = null;
  let pending: Mark[] = []; // marks after a card word, before the next item
  for (const mark of marks) {
    if (mark.kind === "card") {
      card = mark.value as Segment["card"];
      mark.used = true;
      current = null;
      pending = [];
    } else if (mark.kind === "item") {
      current = { card, item: mark, trailing: [], leading: pending };
      segments.push(current);
      pending = [];
    } else if (mark.kind !== "filler") {
      if (current) current.trailing.push(mark);
      else pending.push(mark);
    }
  }

  // Which item does a number belong to?
  //  - A verb (വന്നു, തീർന്നു, കൊടുത്തു…) ENDS a clause: numbers before it
  //    stay with their item, numbers after it go to the next item.
  //      "100 കിലോ അരി വന്നു പഞ്ചസാര 20 കിലോ വന്നു" -> sugar 20 (not wheat)
  //      "അരി വന്നു 20 കിലോ പഞ്ചസാര വന്നു"         -> sugar 20
  //  - No verb: when the FIRST item has a number before it ("500 kilo rice
  //    200 kilo wheat"), numbers belong to the item AFTER them; otherwise
  //    ("rice 500 kilo"), to the item before them.
  // Status/day words always follow their item.
  const isAmount = (m: Mark) => m.kind === "number" || m.kind === "unit";
  const endsClause = (m: Mark) =>
    m.kind === "mode" || m.kind === "status" || m.kind === "negation";
  const numberFirst =
    segments[0]?.leading.some((m) => m.kind === "number") ?? false;
  for (let s = 0; s < segments.length; s++) {
    const seg = segments[s];
    const next = segments[s + 1];
    if (!seg || !next || next.card !== seg.card) continue;
    const verbAt = seg.trailing.findIndex(endsClause);
    const moving =
      verbAt >= 0
        ? seg.trailing.slice(verbAt + 1).filter(isAmount)
        : numberFirst
          ? seg.trailing.filter(isAmount)
          : [];
    if (moving.length === 0) continue;
    next.leading.push(...moving);
    seg.trailing = seg.trailing.filter((m) => !moving.includes(m));
  }

  // 2. Each segment -> an update (or nothing if it says nothing).
  type Draft = {
    seg: Segment;
    update: Omit<VoiceUpdate, "card_type" | "status" | "expected_date"> & {
      card_type: Segment["card"];
      status: StockStatus | null;
      expected_date: string | null;
    };
    hasStatusWord: boolean;
  };
  const drafts: Draft[] = [];
  for (const seg of segments) {
    const item = options.items.find((i) => i.id === seg.item.value);
    if (!item) continue;
    seg.item.used = true;

    // A number said BEFORE the item wins ("500 kilo rice"); else the one after.
    const quantityMarks = seg.leading.some((m) => m.kind === "number")
      ? seg.leading
      : [...seg.trailing, ...seg.leading];
    const numberMark = quantityMarks.find(
      (m) => m.kind === "number" && !m.used,
    );
    if (numberMark) numberMark.used = true;
    const unitMark = quantityMarks.find((m) => m.kind === "unit" && !m.used);
    if (unitMark) unitMark.used = true;

    const wordMarks = [...seg.trailing, ...seg.leading];
    const statusMarks = wordMarks.filter((m) => m.kind === "status");
    statusMarks.forEach((m) => (m.used = true));
    const dayMark = wordMarks.find((m) => m.kind === "day");
    if (dayMark) dayMark.used = true;
    const modeMarks = wordMarks.filter((m) => m.kind === "mode");
    modeMarks.forEach((m) => (m.used = true));

    const quantity = numberMark ? Math.round(numberMark.num * 100) / 100 : null;
    let mode: QuantityMode =
      (modeMarks.at(-1)?.value as QuantityMode | undefined) ?? "set";
    let status: StockStatus | null =
      (statusMarks.at(-1)?.value as StockStatus | undefined) ?? null;

    // "അരക്കിലോ അരി തീർന്നു" = that much got used up: take it away from the
    // stock, like കൊടുത്തു (user's decision, 2026-12-12). Without a number,
    // "അരി തീർന്നു" is still out of stock. Not for ഇല്ല ("not there").
    const lastStatus = statusMarks.at(-1);
    if (
      lastStatus &&
      status === "out_of_stock" &&
      saidFinished(tokens[lastStatus.start] ?? "") &&
      quantity !== null &&
      quantity > 0 &&
      modeMarks.length === 0
    ) {
      mode = "subtract";
      status = null;
    }

    if (mode !== "set") {
      // "ഇന്ന് 300 കിലോ വന്നു": stock that ARRIVED is not "expected".
      if (status === "expected") status = null;
      if (quantity === null) {
        // "അരി വന്നു" (no number): it is in stock, the amount stays as it is.
        // "കൊടുത്തു" with no number says nothing we can use.
        if (mode === "add") status ??= "available";
        mode = "set";
      } else {
        // The real status is decided after the math (apply-change.ts).
        status ??= "available";
      }
    } else {
      if (!status && dayMark) status = "expected";
      if (!status && quantity !== null)
        status = quantity > 0 ? "available" : "out_of_stock";
    }

    const defaultUnit: ItemUnit = isItemUnit(item.default_unit)
      ? item.default_unit
      : "kg";
    drafts.push({
      seg,
      hasStatusWord: statusMarks.length > 0 || !!dayMark,
      update: {
        card_type: seg.card,
        item_id: item.id,
        quantity,
        mode,
        unit: (unitMark?.value as ItemUnit | undefined) ?? defaultUnit,
        status,
        expected_date:
          status === "expected" && dayMark
            ? resolveDay(dayMark.value, options.today)
            : null,
      },
    });
  }

  // "sugar and kerosene illa": an item with nothing said takes the status of
  // the next item (same card) when that one has only a status word.
  for (let d = drafts.length - 2; d >= 0; d--) {
    const draft = drafts[d];
    const next = drafts[d + 1];
    if (!draft || !next) continue;
    if (
      draft.update.status === null &&
      draft.update.quantity === null &&
      next.hasStatusWord &&
      next.update.quantity === null &&
      next.update.card_type === draft.update.card_type
    ) {
      draft.update.status = next.update.status;
      draft.update.expected_date = next.update.expected_date;
    }
  }

  // 3. Final list; the same card + item said twice -> the last one wins.
  const byKey = new Map<string, VoiceUpdate>();
  const unparsed: string[] = [];
  for (const { seg, update } of drafts) {
    if (update.status === null) {
      seg.item.used = false; // nothing said about it -> report it
      continue;
    }
    const status = update.status;
    const outOfStock = status === "out_of_stock";
    // "എല്ലാ കാർഡിനും" -> one update per card type.
    const cards: CardType[] =
      update.card_type === ALL_CARDS ? [...CARD_TYPES] : [update.card_type];
    for (const cardType of cards) {
      byKey.set(`${cardType}:${update.item_id}`, {
        ...update,
        card_type: cardType,
        status,
        quantity: outOfStock ? 0 : update.quantity,
        mode: outOfStock ? "set" : update.mode,
      });
    }
  }

  // 4. Words we didn't use, grouped into phrases ("seventeen bags").
  let run: string[] = [];
  let covered = 0;
  for (const mark of marks) {
    const words = tokens.slice(mark.start, mark.end);
    if (mark.used) {
      covered += words.length;
      if (run.length) unparsed.push(run.join(" "));
      run = [];
    } else {
      run.push(...words);
    }
  }
  if (run.length) unparsed.push(run.join(" "));

  const updates = [...byKey.values()];
  return {
    updates,
    unparsed,
    confidence: updates.length
      ? Math.round((covered / tokens.length) * 100) / 100
      : 0,
  };
}

/** Show the "Try AI" button? (Phase 7 Q1: AI only when the owner asks.) */
export function shouldOfferAi(result: ParseResult): boolean {
  return result.updates.length === 0 || result.unparsed.length > 0;
}
