import { CARD_TYPE_INFO, type CardType } from "@/lib/constants";
import type { StockStatus } from "@/lib/validations/stock";

/**
 * What the voice page SAYS aloud, and how it understands "yes" / "no".
 * PURE text functions (the speaking itself is in speak.ts), unit tested in
 * tests/speech-text.test.ts.
 *
 *   before saving: "മഞ്ഞ കാർഡ് അരി 200-ൽ നിന്ന് 250 കിലോ. സേവ് ചെയ്യട്ടെ?"
 *   after saving:  "സേവ് ചെയ്തു. മഞ്ഞ കാർഡ് അരി 250 കിലോ."
 */

export type SpokenLanguage = "ml" | "en";

export type SpeakRow = {
  cardType: CardType;
  nameEn: string;
  nameMl: string;
  unit: string;
  status: StockStatus;
  quantity: number | null;
  /** The stock before this change (null = not set). */
  oldQuantity: number | null;
  expectedDate: string | null;
};

const UNITS: Record<SpokenLanguage, Record<string, string>> = {
  ml: { kg: "കിലോ", litre: "ലിറ്റർ", packet: "പാക്കറ്റ്" },
  en: { kg: "kilo", litre: "litre", packet: "packet" },
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function spokenDate(date: string, lang: SpokenLanguage): string {
  const [, m = 1, d = 1] = date.split("-").map(Number);
  return lang === "ml" ? `${d}-ാം തീയതി` : `on ${d} ${MONTHS[m - 1]}`;
}

/** One row as a short spoken phrase. */
function rowPhrase(row: SpeakRow, lang: SpokenLanguage, withOld: boolean) {
  const ml = lang === "ml";
  const who = ml
    ? `${CARD_TYPE_INFO[row.cardType].colourMl} ${row.nameMl}`
    : `${row.cardType} ${row.nameEn.toLowerCase()}`;

  if (row.status === "out_of_stock")
    return ml ? `${who} തീർന്നു` : `${who} out of stock`;
  if (row.status === "expected") {
    const when = row.expectedDate
      ? ` ${spokenDate(row.expectedDate, lang)}`
      : "";
    return ml ? `${who}${when} വരും` : `${who} expected${when}`;
  }

  const unit = UNITS[lang][row.unit] ?? row.unit;
  let amount = "";
  if (row.quantity !== null) {
    const changed =
      withOld && row.oldQuantity !== null && row.oldQuantity !== row.quantity;
    amount = changed
      ? ml
        ? ` ${row.oldQuantity}-ൽ നിന്ന് ${row.quantity} ${unit}`
        : ` from ${row.oldQuantity} to ${row.quantity} ${unit}`
      : ` ${row.quantity} ${unit}`;
  } else {
    amount = ml ? " ഉണ്ട്" : " available";
  }
  const low = row.status === "low" ? (ml ? ", കുറവ്" : ", low") : "";
  return `${who}${amount}${low}`;
}

/** Read out BEFORE saving, ending with the question. */
export function changeSummary(
  rows: SpeakRow[],
  lang: SpokenLanguage,
  hasErrors: boolean,
): string {
  const lines = rows.map((row) => rowPhrase(row, lang, true));
  const ending = hasErrors
    ? lang === "ml"
      ? "ചുവന്ന വരികൾ ശരിയാക്കിയ ശേഷം സേവ് ചെയ്യാം."
      : "Please fix the rows in red before saving."
    : lang === "ml"
      ? "സേവ് ചെയ്യട്ടെ?"
      : "Shall I save?";
  return `${lines.join(". ")}. ${ending}`;
}

/** Read out AFTER saving (spec 8.5 read-back). */
export function savedSummary(rows: SpeakRow[], lang: SpokenLanguage): string {
  const lines = rows.map((row) => rowPhrase(row, lang, false));
  return `${lang === "ml" ? "സേവ് ചെയ്തു" : "Saved"}. ${lines.join(". ")}.`;
}

// ---------------------------------------------------------- yes / no

const NO_WORDS = [
  "no",
  "cancel",
  "stop",
  "wait",
  "venda",
  "vendaa",
  "cheyyanda",
  "alla",
  "വേണ്ട",
  "ചെയ്യണ്ട",
  "ചെയ്യേണ്ട",
  "അല്ല",
  "നോ",
  "ക്യാൻസൽ",
];
const YES_WORDS = [
  "yes",
  "ok",
  "okay",
  "save",
  "sure",
  "correct",
  "right",
  "sheri",
  "shari",
  "seri",
  "athe",
  "cheyyu",
  "ശരി",
  "അതെ",
  "ഓക്കേ",
  "ഓക്കെ",
  "സേവ്",
  "ചെയ്യൂ",
  "ചെയ്തോ",
  "യെസ്",
];

const MALAYALAM = /[ഀ-ൿ]/;

function hasWord(tokens: string[], words: string[]): boolean {
  return tokens.some((token) =>
    words.some((word) =>
      // Malayalam words take suffixes ("ശരിയാണ്"): match the start.
      MALAYALAM.test(word) ? token.startsWith(word) : token === word,
    ),
  );
}

/**
 * The owner's spoken answer to "Save?". "No" wins when both are heard
 * ("save cheyyanda" = don't save). null = not understood.
 */
export function classifyAnswer(text: string): "yes" | "no" | null {
  const tokens = text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[.,!?।]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (hasWord(tokens, NO_WORDS)) return "no";
  if (hasWord(tokens, YES_WORDS)) return "yes";
  return null;
}
