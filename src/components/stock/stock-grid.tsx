"use client";

import { CopyIcon, Loader2Icon, PackageXIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { saveStock } from "@/actions/stock";
import { useAskToNotify } from "@/components/dashboard/notify-arrivals";
import { useT } from "@/components/i18n/language-provider";
import { NativeSelect } from "@/components/shared/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  cardColour,
  CARD_TYPE_INFO,
  CARD_TYPES,
  isItemUnit,
  ITEM_UNITS,
  type CardType,
  type ItemUnit,
} from "@/lib/constants";
import type { StockCell, StockItem } from "@/lib/data/stock";
import type { TKey } from "@/lib/i18n/translate";
import { OFFLINE_SAVE_MESSAGE, isOffline } from "@/lib/offline/network";
import { cn } from "@/lib/utils";
import {
  parseQuantity,
  tidyQuantityText,
  STOCK_STATUS_LABELS,
  STOCK_STATUSES,
  type StockRowInput,
  type StockStatus,
} from "@/lib/validations/stock";

/** What the owner is editing for one item x card type. */
type GridRow = {
  quantityText: string;
  unit: ItemUnit;
  status: StockStatus;
  expectedDate: string; // "" = not set
};
type GridState = Record<string, GridRow>; // key: `${itemId}:${cardType}`

const keyOf = (itemId: string, cardType: CardType) => `${itemId}:${cardType}`;

function initialState(items: StockItem[], cells: StockCell[]): GridState {
  const state: GridState = {};
  for (const item of items) {
    const defaultUnit = isItemUnit(item.default_unit)
      ? item.default_unit
      : "kg";
    for (const cardType of CARD_TYPES) {
      const cell = cells.find(
        (c) => c.item_id === item.id && c.card_type === cardType,
      );
      state[keyOf(item.id, cardType)] = {
        quantityText: cell?.quantity != null ? String(cell.quantity) : "",
        unit: cell && isItemUnit(cell.unit) ? cell.unit : defaultUnit,
        status: cell?.status ?? "out_of_stock",
        expectedDate: cell?.expected_date ?? "",
      };
    }
  }
  return state;
}

/**
 * Problems that block saving, per cell key (as i18n keys).
 * `today` = "yyyy-MM-dd" (IST).
 */
function findErrors(state: GridState, today: string): Record<string, TKey> {
  const errors: Record<string, TKey> = {};
  for (const [key, row] of Object.entries(state)) {
    const quantity = parseQuantity(row.quantityText);
    if (quantity === "invalid") {
      errors[key] = "owner.grid.errNumber";
    } else if (quantity !== null && quantity > 99_999_999) {
      errors[key] = "owner.grid.errLarge";
    } else if (row.status === "expected" && row.expectedDate === "") {
      errors[key] = "owner.grid.errDate";
    } else if (row.status === "expected" && row.expectedDate < today) {
      errors[key] = "owner.grid.errPast";
    }
  }
  return errors;
}

/**
 * The stock grid (item x card type) with one "Save all" button (Phase 5).
 * Mobile-first: one tab per card type, one card per item.
 */
export function StockGrid({
  items,
  cells,
  today,
}: {
  items: StockItem[];
  cells: StockCell[];
  /** Today in India time, "yyyy-MM-dd" (from the server). */
  today: string;
}) {
  const t = useT();
  const router = useRouter();
  const askToNotify = useAskToNotify();
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState<GridState>(() =>
    initialState(items, cells),
  );
  const [rows, setRows] = useState<GridState>(saved);
  const [showErrors, setShowErrors] = useState(false);

  const errors = useMemo(() => findErrors(rows, today), [rows, today]);
  const changed = useMemo(
    () =>
      Object.keys(rows).filter(
        (key) => JSON.stringify(rows[key]) !== JSON.stringify(saved[key]),
      ).length,
    [rows, saved],
  );

  function update(key: string, patch: Partial<GridRow>) {
    setRows((current) => {
      const row = current[key];
      return row ? { ...current, [key]: { ...row, ...patch } } : current;
    });
  }

  /**
   * Typing a quantity above 0 for an "Out of stock" item switches it to
   * "Available" (the owner can still pick Low / Expected afterwards).
   */
  function changeQuantity(key: string, quantityText: string) {
    setRows((current) => {
      const row = current[key];
      if (!row) return current;
      const quantity = parseQuantity(quantityText);
      const nowInStock =
        row.status === "out_of_stock" &&
        typeof quantity === "number" &&
        quantity > 0;
      return {
        ...current,
        [key]: {
          ...row,
          quantityText,
          ...(nowInStock && { status: "available" }),
        },
      };
    });
  }

  /** Bulk: this item is out of stock for every card type. */
  function markOutForAllCards(itemId: string) {
    setRows((current) => {
      const next = { ...current };
      for (const cardType of CARD_TYPES) {
        const key = keyOf(itemId, cardType);
        const row = next[key];
        if (row)
          next[key] = { ...row, status: "out_of_stock", quantityText: "0" };
      }
      return next;
    });
  }

  /** Bulk: copy every AAY row (quantity, unit, status, expected date) to PHH. */
  function copyAayToPhh() {
    setRows((current) => {
      const next = { ...current };
      for (const item of items) {
        const from = next[keyOf(item.id, "AAY")];
        const toKey = keyOf(item.id, "PHH");
        const to = next[toKey];
        if (from && to) {
          next[toKey] = { ...from };
        }
      }
      return next;
    });
    toast.info(t("owner.grid.copied"));
  }

  function saveAll() {
    if (Object.keys(errors).length > 0) {
      setShowErrors(true);
      toast.error(t("owner.grid.fixFirst"));
      return;
    }
    const payload: StockRowInput[] = [];
    for (const item of items) {
      for (const cardType of CARD_TYPES) {
        const row = rows[keyOf(item.id, cardType)];
        if (!row) continue;
        const quantity = parseQuantity(row.quantityText);
        payload.push({
          itemId: item.id,
          cardType,
          quantity: quantity === "invalid" ? null : quantity,
          unit: row.unit,
          status: row.status,
          expectedDate:
            row.status === "expected" && row.expectedDate
              ? row.expectedDate
              : null,
        });
      }
    }

    if (isOffline()) {
      toast.error(t(OFFLINE_SAVE_MESSAGE));
      return;
    }
    startTransition(async () => {
      const result = await saveStock(payload);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setSaved(rows);
      setShowErrors(false);
      toast.success(t("owner.grid.saved"));
      // Phase 8: new arrivals → "Tell customers?" (no arrivals → nothing).
      askToNotify(result.data.arrivals);
      router.refresh();
    });
  }

  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
        {t("owner.grid.noItems")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Tabs defaultValue={CARD_TYPES[0]}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            {CARD_TYPES.map((code) => (
              <TabsTrigger key={code} value={code} className="gap-2 px-3">
                <span
                  className={cn(
                    "size-3 rounded-full",
                    CARD_TYPE_INFO[code].badgeClass,
                  )}
                  aria-hidden
                />
                {code}
              </TabsTrigger>
            ))}
          </TabsList>
          <Button variant="outline" onClick={copyAayToPhh}>
            <CopyIcon aria-hidden />
            {t("owner.grid.copy")}
          </Button>
        </div>

        {CARD_TYPES.map((cardType) => (
          <TabsContent key={cardType} value={cardType} className="mt-3">
            <p className="mb-3 text-sm text-muted-foreground">
              {CARD_TYPE_INFO[cardType].name} · {cardColour(cardType, t.lang)}
            </p>
            <ul className="flex flex-col gap-3">
              {items.map((item) => {
                const key = keyOf(item.id, cardType);
                const row = rows[key];
                if (!row) return null;
                const errorKey = showErrors ? errors[key] : undefined;
                const error = errorKey ? t(errorKey) : undefined;
                const [first, second] =
                  t.lang === "ml"
                    ? [item.name_ml, item.name_en]
                    : [item.name_en, item.name_ml];
                const id = `stock-${item.id}-${cardType}`;
                return (
                  <li
                    key={key}
                    className={cn(
                      "flex flex-col gap-3 rounded-xl border bg-card p-3",
                      error && "border-destructive",
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="font-semibold">
                        {first}
                        <span className="ml-2 font-normal text-muted-foreground">
                          {second}
                        </span>
                      </p>
                      <Button
                        variant="ghost"
                        onClick={() => markOutForAllCards(item.id)}
                      >
                        <PackageXIcon aria-hidden />
                        {t("owner.grid.outAll")}
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_7rem_1fr]">
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor={`${id}-qty`}
                          className="text-sm font-medium"
                        >
                          {t("owner.grid.quantity")}
                        </label>
                        <Input
                          id={`${id}-qty`}
                          type="text"
                          inputMode="decimal"
                          placeholder="0"
                          value={row.quantityText}
                          aria-invalid={!!error}
                          onChange={(e) =>
                            changeQuantity(
                              key,
                              tidyQuantityText(e.target.value),
                            )
                          }
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor={`${id}-unit`}
                          className="text-sm font-medium"
                        >
                          {t("owner.grid.unit")}
                        </label>
                        <NativeSelect
                          id={`${id}-unit`}
                          value={row.unit}
                          onChange={(e) =>
                            update(key, {
                              unit: isItemUnit(e.target.value)
                                ? e.target.value
                                : row.unit,
                            })
                          }
                        >
                          {ITEM_UNITS.map((unit) => (
                            <option key={unit} value={unit}>
                              {t(`units.${unit}`)}
                            </option>
                          ))}
                        </NativeSelect>
                      </div>
                      <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
                        <label
                          htmlFor={`${id}-status`}
                          className="text-sm font-medium"
                        >
                          {t("owner.grid.status")}
                        </label>
                        <NativeSelect
                          id={`${id}-status`}
                          value={row.status}
                          onChange={(e) => {
                            const status = STOCK_STATUSES.find(
                              (s) => s === e.target.value,
                            );
                            if (status) update(key, { status });
                          }}
                        >
                          {STOCK_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {t(STOCK_STATUS_LABELS[status])}
                            </option>
                          ))}
                        </NativeSelect>
                      </div>
                    </div>

                    {row.status === "expected" && (
                      <div className="flex flex-col gap-1 sm:max-w-56">
                        <label
                          htmlFor={`${id}-date`}
                          className="text-sm font-medium"
                        >
                          {t("owner.grid.expectedOn")}
                        </label>
                        <Input
                          id={`${id}-date`}
                          type="date"
                          min={today}
                          value={row.expectedDate}
                          aria-invalid={!!error}
                          onChange={(e) =>
                            update(key, { expectedDate: e.target.value })
                          }
                        />
                      </div>
                    )}

                    {error && (
                      <p role="alert" className="text-sm text-destructive">
                        {error}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </TabsContent>
        ))}
      </Tabs>

      {/* Sits above the mobile bottom navigation. */}
      <div className="sticky bottom-16 z-10 flex items-center justify-between gap-3 rounded-xl border bg-background/95 p-3 shadow-lg backdrop-blur md:bottom-4">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {changed === 0
            ? t("owner.grid.noChanges")
            : t(
                changed === 1
                  ? "owner.grid.unsavedOne"
                  : "owner.grid.unsavedOther",
                { n: changed },
              )}
        </p>
        <Button size="lg" onClick={saveAll} disabled={pending}>
          {pending && <Loader2Icon className="animate-spin" aria-hidden />}
          {t("owner.grid.saveAll")}
        </Button>
      </div>
    </div>
  );
}
