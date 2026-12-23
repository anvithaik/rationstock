import type { ItemUnit } from "@/lib/constants";
import { createT, type T } from "@/lib/i18n/translate";
import type { StockStatus } from "@/lib/validations/stock";
import type { QuantityMode } from "@/lib/voice/parse-rules";

/**
 * "Add the new stock to what is already there" — the math for voice updates.
 * PURE (no React, no database), so it is unit tested (tests/apply-change.test.ts).
 *
 * The parser / AI only tell us WHAT was said ("50 kg, add"). This code reads
 * the CURRENT stock and works out the new total. We do the math in code, not
 * in the AI, because code never makes arithmetic mistakes.
 */

export type CurrentStock = {
  quantity: number | null;
  /** null = never set (then any unit is fine). */
  unit: string | null;
  status: StockStatus;
} | null;

export type SaidChange = {
  mode: QuantityMode;
  /** The number said: the change for add/subtract, the total for set. */
  quantity: number | null;
  unit: ItemUnit;
  status: StockStatus;
};

export type ChangeResult =
  | {
      ok: true;
      quantity: number | null;
      status: StockStatus;
      /** For the confirm screen: "200 + 50 = 250". null for "set". */
      math: { from: number; sign: "+" | "−"; amount: number } | null;
    }
  | { ok: false; error: string };

const round2 = (n: number) => Math.round(n * 100) / 100;
const EN = createT("en");

/** `t`: the language of the error message (Phase 11; English by default). */
export function applyChange(
  said: SaidChange,
  current: CurrentStock,
  t: T = EN,
): ChangeResult {
  const unitName = (unit: string) => t.maybe(`units.${unit}`);
  // SET: the said number IS the stock (a status-only update keeps the old number).
  if (said.mode === "set" || said.quantity === null) {
    return {
      ok: true,
      quantity: said.quantity ?? current?.quantity ?? null,
      status: said.status,
      math: null,
    };
  }

  const amount = said.quantity;
  const before = current?.quantity ?? null;

  // Can't add kilos to packets.
  if (before !== null && current?.unit && current.unit !== said.unit) {
    return {
      ok: false,
      error: t("owner.voice.unitMismatch", {
        unit: unitName(current.unit),
        said: unitName(said.unit),
      }),
    };
  }

  let after: number;
  if (said.mode === "add") {
    // Nothing set yet: what arrived is the whole stock.
    after = round2((before ?? 0) + amount);
  } else {
    if (before === null) {
      return {
        ok: false,
        error: t("owner.voice.notSetSubtract"),
      };
    }
    after = round2(before - amount);
    if (after < 0) {
      return {
        ok: false,
        error: t("owner.voice.belowZero", {
          before,
          unit: unitName(said.unit),
          amount,
        }),
      };
    }
  }

  // The status follows the NEW total (Phase 7 rule: more than 0 = available,
  // 0 = out of stock); a "low" that was said is kept.
  const status: StockStatus =
    after === 0 ? "out_of_stock" : said.status === "low" ? "low" : "available";

  return {
    ok: true,
    quantity: after,
    status,
    math: {
      from: before ?? 0,
      sign: said.mode === "add" ? "+" : "−",
      amount,
    },
  };
}
