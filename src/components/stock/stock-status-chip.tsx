import type { Database } from "@/types/database";
import { cn } from "@/lib/utils";
import { formatDateIST } from "@/lib/utils/time";

export type StockStatus = Database["public"]["Enums"]["stock_status"];

/** Colours from the UI guidelines: green / amber / red / blue. */
const STYLES: Record<StockStatus, { label: string; className: string }> = {
  available: {
    label: "Available",
    className: "bg-stock-available/15 text-stock-available",
  },
  low: { label: "Low", className: "bg-stock-low/20 text-amber-800" },
  out_of_stock: {
    label: "Out of stock",
    className: "bg-stock-out/15 text-stock-out",
  },
  expected: {
    label: "Expected",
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
  const style = STYLES[status];
  const label =
    status === "expected" && expectedDate
      ? `Expected on ${formatDateIST(expectedDate)}`
      : style.label;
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
