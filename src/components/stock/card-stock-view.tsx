"use client";

import { useT } from "@/components/i18n/language-provider";
import { RollingText } from "@/components/shared/rolling-text";
import { StockStatusChip } from "@/components/stock/stock-status-chip";
import {
  CARD_TYPE_INFO,
  CARD_TYPES,
  type CardType,
  type Language,
} from "@/lib/constants";
import type { TKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";
import { freshnessOf, updatedAgo, type Freshness } from "@/lib/utils/freshness";
import type { StockStatus } from "@/lib/validations/stock";

/** The fields this view needs (the dashboard and the customer page share it). */
export type CardStockItem = { id: string; name_en: string; name_ml: string };
export type CardStockCell = {
  id: string;
  item_id: string;
  card_type: CardType;
  quantity: number | null;
  unit: string | null;
  status: StockStatus;
  expected_date: string | null;
  updated_at: string;
};

const FRESHNESS_TEXT: Record<Freshness, TKey | null> = {
  fresh: null,
  aging: "stock.aging",
  stale: "stock.stale",
};

/** Full class names (Tailwind only sees class names written out in full). */
const CARD_BORDER: Record<CardType, string> = {
  AAY: "border-2 border-ration-aay",
  PHH: "border-2 border-ration-phh",
  NPS: "border-2 border-ration-nps",
  NPNS: "border-2 border-foreground/30", // white card: a white border would vanish
};

/**
 * Stock grouped by card type: "what can a PHH card holder get today?".
 * Used on /dashboard/card-stock and on the customer home page
 * (pass `cardTypes` to show only some cards).
 * A client component (Phase 11) so its words follow the language switch.
 */
export function CardStockView({
  items,
  cells,
  now,
  cardTypes = CARD_TYPES,
  language,
  highlightCard = false,
  flashing,
  renderAction,
}: {
  items: CardStockItem[];
  cells: CardStockCell[];
  now: Date;
  cardTypes?: readonly CardType[];
  /** Which item name comes first. Default: the app's language. */
  language?: Language;
  /** Customer home: frame the section in the card's colour. */
  highlightCard?: boolean;
  /** Stock row ids that just changed live (briefly highlighted). */
  flashing?: ReadonlySet<string>;
  /** Extra control per row, e.g. "Report wrong info". */
  renderAction?: (cell: CardStockCell) => React.ReactNode;
}) {
  const t = useT();
  const nameLang = language ?? t.lang;
  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
        {t("stock.noItems")}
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
            className={cn(
              "flex flex-col gap-3 rounded-xl border bg-card p-4",
              highlightCard && CARD_BORDER[cardType],
            )}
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
              {info.commonName} ·{" "}
              {t.lang === "ml" ? info.colourMl : info.colourEn}
            </h2>
            <ul className="divide-y">
              {items.map((item) => {
                const cell = cells.find(
                  (c) => c.item_id === item.id && c.card_type === cardType,
                );
                const freshness = cell
                  ? freshnessOf(cell.updated_at, now)
                  : null;
                const [first, second] =
                  nameLang === "ml"
                    ? [item.name_ml, item.name_en]
                    : [item.name_en, item.name_ml];
                return (
                  <li
                    key={item.id}
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5 transition-colors duration-1000",
                      freshness === "stale" && "opacity-60",
                      cell && flashing?.has(cell.id) && "rs-flash",
                    )}
                  >
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {first}
                        <span className="ml-2 font-normal text-muted-foreground">
                          {second}
                        </span>
                      </span>
                      {cell && freshness ? (
                        <span
                          className={cn(
                            "text-xs text-muted-foreground",
                            freshness === "aging" && "text-amber-700",
                          )}
                        >
                          {updatedAgo(cell.updated_at, now, t.lang)}
                          {FRESHNESS_TEXT[freshness] &&
                            t(FRESHNESS_TEXT[freshness])}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {t("stock.notUpdated")}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {cell?.quantity != null &&
                        cell.status !== "out_of_stock" && (
                          <span className="text-sm font-semibold tabular-nums">
                            <RollingText text={String(cell.quantity)} />{" "}
                            {cell.unit && t.maybe(`units.${cell.unit}`)}
                          </span>
                        )}
                      {cell && (
                        <StockStatusChip
                          status={cell.status}
                          expectedDate={cell.expected_date}
                        />
                      )}
                      {cell && renderAction?.(cell)}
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
