import { cn } from "@/lib/utils";
import type { OpenStatusTone } from "@/lib/utils/open-status";

const TONE_CLASS: Record<OpenStatusTone, string> = {
  green: "bg-stock-available/15 text-stock-available",
  amber: "bg-stock-low/20 text-amber-800",
  red: "bg-stock-out/15 text-stock-out",
};

/** "Open now · closes 7:00 PM" in green / amber / red (from describeOpenStatus). */
export function OpenStatusBadge({
  status,
  size = "lg",
}: {
  status: { tone: OpenStatusTone; text: string };
  size?: "sm" | "lg";
}) {
  return (
    <span
      className={cn(
        "w-fit rounded-full font-semibold",
        size === "lg" ? "px-3 py-1 text-base" : "px-2 py-0.5 text-xs",
        TONE_CLASS[status.tone],
      )}
    >
      {status.text}
    </span>
  );
}
