"use client";

import { useT } from "@/components/i18n/language-provider";
import type { TKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";
import { formatDateIST } from "@/lib/utils/time";
import type { StockStatus } from "@/lib/validations/stock";

/**
 * Colours from the UI guidelines: green / amber / red / blue.
 * A client component so it can follow the language switch (Phase 11);
 * server pages can still use it.
 */
const STYLES: Record<StockStatus, { label: TKey; className: string }> = {
  available: {
    label: "stock.available",
    className: "bg-stock-available/15 text-stock-available",
  },
  low: { label: "stock.low", className: "bg-stock-low/20 text-amber-800" },
  out_of_stock: {
    label: "stock.out",
    className: "bg-stock-out/15 text-stock-out",
  },
  expected: {
    label: "stock.expected",
    className: "bg-stock-expected/15 text-stock-expected",
  },
};

export function StockStatusChip({
  status,
  expectedDate,
}: {
  status: StockStatus;
  expectedDate?: string | null;
}) {
  const t = useT();
  const style = STYLES[status];
  const label =
    status === "expected" && expectedDate
      ? t("stock.expectedOn", { date: formatDateIST(expectedDate) })
      : t(style.label);
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
        style.className,
      )}
    >
      {label}
    </span>
  );
}
