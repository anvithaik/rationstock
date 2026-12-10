import { StockStatusChip } from "@/components/stock/stock-status-chip";
import { CARD_TYPE_INFO, CARD_TYPES, type CardType } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { freshnessOf, updatedAgo, type Freshness } from "@/lib/utils/freshness";
import type { StockStatus } from "@/lib/validations/stock";

/** The fields this view needs (the dashboard and the customer page share it). */
export type CardStockItem = { id: string; name_en: string; name_ml: string };
export type CardStockCell = {
  item_id: string;
  card_type: CardType;
  quantity: number | null;
  unit: string | null;
  status: StockStatus;
  expected_date: string | null;
  updated_at: string;
};

const FRESHNESS_TEXT: Record<Freshness, string> = {
  fresh: "",
  aging: " · may have changed",
  stale: " · Outdated — confirm at shop",
};

/**
 * Stock grouped by card type: "what can a PHH card holder get today?".
 * Used on /dashboard/card-stock now and on the customer page in Phase 6
 * (pass `cardTypes` to show only the customer's card).
 */
export function CardStockView({
  items,
  cells,
  now,
  cardTypes = CARD_TYPES,
}: {
  items: CardStockItem[];
  cells: CardStockCell[];
  now: Date;
  cardTypes?: readonly CardType[];
}) {
  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
        No items yet.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {cardTypes.map((cardType) => {
        const info = CARD_TYPE_INFO[cardType];
        return (
          <section
            key={cardType}
            aria-labelledby={`card-${cardType}`}
            className="flex flex-col gap-3 rounded-xl border bg-card p-4"
          >
            <h2
              id={`card-${cardType}`}
              className="flex flex-wrap items-center gap-2 text-lg font-semibold"
            >
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-sm",
                  info.badgeClass,
                )}
              >
                {cardType}
              </span>
              {info.commonName} · {info.colourEn}
            </h2>
            <ul className="divide-y">
              {items.map((item) => {
                const cell = cells.find(
                  (c) => c.item_id === item.id && c.card_type === cardType,
                );
                const freshness = cell
                  ? freshnessOf(cell.updated_at, now)
                  : null;
                return (
                  <li
                    key={item.id}
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5",
                      freshness === "stale" && "opacity-60",
                    )}
                  >
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {item.name_en}
                        <span className="ml-2 font-normal text-muted-foreground">
                          {item.name_ml}
                        </span>
                      </span>
                      {cell && freshness ? (
                        <span
                          className={cn(
                            "text-xs text-muted-foreground",
                            freshness === "aging" && "text-amber-700",
                          )}
                        >
                          {updatedAgo(cell.updated_at, now)}
                          {FRESHNESS_TEXT[freshness]}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Not updated yet
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      {cell?.quantity != null &&
                        cell.status !== "out_of_stock" && (
                          <span className="text-sm font-semibold tabular-nums">
                            {cell.quantity} {cell.unit}
                          </span>
                        )}
                      {cell && (
                        <StockStatusChip
                          status={cell.status}
                          expectedDate={cell.expected_date}
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
