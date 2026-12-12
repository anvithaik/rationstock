/**
 * Auto-written notification texts, in English and Malayalam.
 *
 * Decision (Phase 8): an AUTO text goes to each person in THEIR language
 * (profiles.preferred_language). If the owner EDITS the text, that edited
 * text goes to everyone exactly as written.
 *
 * Pure functions (no database, no network): used by the server to build the
 * pushes AND by the dashboard to preview them; tested in tests/push.test.ts.
 */
import { CARD_TYPES, type CardType } from "@/lib/constants";
import { formatTime12h } from "@/lib/utils/time";

export type Lang = "en" | "ml";
export type MessageText = { title: string; body: string };
export type BilingualText = Record<Lang, MessageText>;

/** profiles.preferred_language → "en" | "ml" (anything unknown = English). */
export function langOf(value: string | null | undefined): Lang {
  return value === "ml" ? "ml" : "en";
}

const TITLE_MAX = 120;
const BODY_MAX = 1000;
const clip = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max - 1)}…`;
const finish = (title: string, body: string): MessageText => ({
  title: clip(title, TITLE_MAX),
  body: clip(body, BODY_MAX),
});

// ── Dates ("12 Dec (Sat)" / "ഡിസംബർ 12 (ശനി)") ─────────────────────────────
const MONTHS_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const MONTHS_ML = [
  "ജനുവരി",
  "ഫെബ്രുവരി",
  "മാർച്ച്",
  "ഏപ്രിൽ",
  "മേയ്",
  "ജൂൺ",
  "ജൂലൈ",
  "ഓഗസ്റ്റ്",
  "സെപ്റ്റംബർ",
  "ഒക്ടോബർ",
  "നവംബർ",
  "ഡിസംബർ",
];
const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_ML = ["ഞായർ", "തിങ്കൾ", "ചൊവ്വ", "ബുധൻ", "വ്യാഴം", "വെള്ളി", "ശനി"];

/** "2026-12-12" → "12 Dec (Sat)" or "ഡിസംബർ 12 (ശനി)". */
export function formatDayFor(date: string, lang: Lang): string {
  const [y, m, d] = date.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return lang === "ml"
    ? `${MONTHS_ML[m - 1]} ${d} (${WEEKDAYS_ML[weekday]})`
    : `${d} ${MONTHS_EN[m - 1]} (${WEEKDAYS_EN[weekday]})`;
}

/** ["Rice", "Wheat", "Sugar"] → "Rice, Wheat and Sugar" / "അരി, ഗോതമ്പ്, പഞ്ചസാര". */
function listNames(names: string[], lang: Lang): string {
  if (lang === "ml" || names.length < 2) return names.join(", ");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

// ── 1. Stock arrived (sent after a stock save, owner confirms) ─────────────
export type ArrivedItem = { nameEn: string; nameMl: string };

export function stockArrivalText(
  shopName: string,
  items: ArrivedItem[],
): BilingualText {
  const en = listNames(
    items.map((i) => i.nameEn),
    "en",
  );
  const ml = listNames(
    items.map((i) => i.nameMl),
    "ml",
  );
  return {
    en: finish(
      `Stock arrived at ${shopName}`,
      `${en} ${items.length === 1 ? "is" : "are"} now available. Visit during shop hours.`,
    ),
    ml: finish(
      `${shopName}-ൽ സ്റ്റോക്ക് എത്തി`,
      `${ml} ഇപ്പോൾ ലഭ്യമാണ്. കട തുറന്നിരിക്കുന്ന സമയത്ത് വാങ്ങാം.`,
    ),
  };
}

// ── 2. Holiday added (owner confirms) ───────────────────────────────────────
export function holidayText(
  shopName: string,
  date: string,
  reason: string | null,
): BilingualText {
  return {
    en: finish(
      `${shopName} closed on ${formatDayFor(date, "en")}`,
      reason
        ? `The shop will be closed: ${reason}.`
        : "The shop will be closed on this day.",
    ),
    ml: finish(
      `${shopName} ${formatDayFor(date, "ml")} അവധി`,
      reason ? `ഈ ദിവസം കട തുറക്കില്ല: ${reason}.` : "ഈ ദിവസം കട തുറക്കില്ല.",
    ),
  };
}

// ── 2b. Special working day added (a weekly off day the shop opens) ──────────
export function workingDayText(
  shopName: string,
  date: string,
  openingTime: string,
  closingTime: string,
  reason: string | null,
): BilingualText {
  const hours = `${formatTime12h(openingTime)} – ${formatTime12h(closingTime)}`;
  return {
    en: finish(
      `${shopName} open on ${formatDayFor(date, "en")}`,
      `Special working day${reason ? ` (${reason})` : ""}. Timings: ${hours}.`,
    ),
    ml: finish(
      `${shopName} ${formatDayFor(date, "ml")} തുറക്കും`,
      `പ്രത്യേക പ്രവൃത്തി ദിവസം${reason ? ` (${reason})` : ""}. സമയം: ${hours}.`,
    ),
  };
}

// ── 3. 7 PM cron: holiday tomorrow (to customers) ───────────────────────────
export function holidayTomorrowText(
  shopName: string,
  reason: string | null,
): BilingualText {
  return {
    en: finish(
      "Ration shop closed tomorrow",
      `${shopName} is closed tomorrow${reason ? ` (${reason})` : ""}. Plan your visit.`,
    ),
    ml: finish(
      "നാളെ റേഷൻ കട അവധി",
      `${shopName} നാളെ തുറക്കില്ല${reason ? ` (${reason})` : ""}. അതനുസരിച്ച് പോകാം.`,
    ),
  };
}

// ── 4. 7 PM cron: stock not updated for 24 h (to the owner) ─────────────────
export function staleStockText(shopName: string): BilingualText {
  return {
    en: finish(
      "Please update today's stock",
      `Customers see ${shopName}'s stock as outdated. Tap to update it.`,
    ),
    ml: finish(
      "ഇന്നത്തെ സ്റ്റോക്ക് അപ്ഡേറ്റ് ചെയ്യൂ",
      `${shopName}-ന്റെ സ്റ്റോക്ക് പഴയതാണെന്നാണ് ആളുകൾ കാണുന്നത്. അപ്ഡേറ്റ് ചെയ്യാൻ ഇവിടെ തൊടൂ.`,
    ),
  };
}

// ── Which items "newly arrived" in a stock save? ────────────────────────────
type StockStatus = "available" | "low" | "out_of_stock" | "expected";
export type StockSnapshot = {
  itemId: string;
  cardType: CardType;
  status: StockStatus;
  quantity: number | null;
};

/**
 * A row counts as ARRIVED when it is now in stock (available / low) AND
 * before it was not (no row, out of stock, expected) OR its quantity went up.
 * Saving the grid again without changes = nothing arrived = no prompt.
 */
export function findArrivals(
  before: StockSnapshot[],
  after: StockSnapshot[],
): { itemId: string; cardType: CardType }[] {
  const old = new Map(before.map((r) => [`${r.itemId}|${r.cardType}`, r]));
  return after
    .filter((now) => {
      if (now.status !== "available" && now.status !== "low") return false;
      const prev = old.get(`${now.itemId}|${now.cardType}`);
      if (!prev) return true;
      if (prev.status === "out_of_stock" || prev.status === "expected") {
        return true;
      }
      return (now.quantity ?? 0) > (prev.quantity ?? 0);
    })
    .map(({ itemId, cardType }) => ({ itemId, cardType }));
}

/**
 * Group arrivals so each customer gets only THEIR card's items:
 * card types with the same set of items share one message.
 * e.g. rice for all 4 cards + sugar for AAY only →
 *   [{cards: [AAY], items: [rice, sugar]}, {cards: [PHH, NPS, NPNS], items: [rice]}]
 * `itemOrder` keeps items in the shop's usual order.
 */
export function groupArrivals(
  arrivals: { itemId: string; cardType: CardType }[],
  itemOrder: string[],
): { cardTypes: CardType[]; itemIds: string[] }[] {
  const rank = new Map(itemOrder.map((id, i) => [id, i]));
  const itemsByCard = new Map<CardType, Set<string>>();
  for (const a of arrivals) {
    const set = itemsByCard.get(a.cardType) ?? new Set<string>();
    set.add(a.itemId);
    itemsByCard.set(a.cardType, set);
  }

  const groups = new Map<
    string,
    { cardTypes: CardType[]; itemIds: string[] }
  >();
  for (const card of CARD_TYPES) {
    const ids = itemsByCard.get(card);
    if (!ids) continue;
    const itemIds = [...ids].sort(
      (a, b) =>
        (rank.get(a) ?? 1e9) - (rank.get(b) ?? 1e9) || a.localeCompare(b),
    );
    const key = itemIds.join(",");
    const group = groups.get(key) ?? { cardTypes: [], itemIds };
    group.cardTypes.push(card);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** Stored in the announcements list: both languages, one under the other. */
export function bilingualRecord(text: BilingualText): MessageText {
  return finish(
    text.en.title,
    `${text.en.body}\n${text.ml.title}: ${text.ml.body}`,
  );
}
