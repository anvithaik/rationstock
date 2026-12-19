import { StarIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** Read-only 1–5 stars, e.g. on review lists. Screen readers hear "4 of 5 stars". */
export function StarRating({
  rating,
  className,
}: {
  rating: number;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={`${rating} of 5 stars`}
      className={cn("inline-flex items-center gap-0.5", className)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon
          key={n}
          aria-hidden
          className={cn(
            "size-4",
            n <= rating
              ? "fill-amber-400 text-amber-500"
              : "text-muted-foreground/40",
          )}
        />
      ))}
    </span>
  );
}
