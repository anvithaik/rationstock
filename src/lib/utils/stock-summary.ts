import type { CardType } from "@/lib/constants";
import type { StockStatus } from "@/lib/validations/stock";

/**
 * The three numbers at the top of the customer's stock (redesign
 * 2026-12-12), counted from the REAL stock rows of their card — never
 * sample numbers. Pure, so it is unit tested (tests/stock-summary.test.ts).
 *
 *  - available: items you can get now ("Available" or "Low")
 *  - outOfStock: items marked "Out of stock"
 *  - lastUpdate: newest update time of your card's rows (null = none yet)
 */
export type StockSummary = {
  available: number;
  outOfStock: number;
  lastUpdate: string | null;
};

export function summarizeCardStock(
  cells: readonly {
    card_type: CardType;
    item_id: string;
    status: StockStatus;
    updated_at: string;
  }[],
  card: CardType,
  /** Only items that are still listed count (removed items are ignored). */
  itemIds: ReadonlySet<string>,
): StockSummary {
  let available = 0;
  let outOfStock = 0;
  let lastUpdate: string | null = null;
  for (const cell of cells) {
    if (cell.card_type !== card || !itemIds.has(cell.item_id)) continue;
    if (cell.status === "available" || cell.status === "low") available += 1;
    if (cell.status === "out_of_stock") outOfStock += 1;
    if (
      lastUpdate === null ||
      new Date(cell.updated_at).getTime() > new Date(lastUpdate).getTime()
    ) {
      lastUpdate = cell.updated_at;
    }
  }
  return { available, outOfStock, lastUpdate };
}
