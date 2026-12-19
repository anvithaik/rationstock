import Link from "next/link";
import { Suspense } from "react";

import { AdminPage } from "@/components/admin/admin-page";
import { ReviewVisibilityButton } from "@/components/admin/report-actions";
import { StarRating } from "@/components/shared/star-rating";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { cn, firstParam } from "@/lib/utils";
import { formatDateTimeIST } from "@/lib/utils/time";
import {
  parseReviewFilter,
  REVIEW_FILTERS,
  type ReviewFilter,
} from "@/lib/validations/report";

export default function Page({ searchParams }: PageProps<"/admin/reviews">) {
  return (
    <AdminPage
      title="Reviews"
      description="What customers wrote about their shops. Hide abusive reviews."
    >
      <Suspense fallback={<ListSkeleton />}>
        <Reviews searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

const FILTER_LABELS: Record<ReviewFilter, string> = {
  all: "All",
  visible: "Visible",
  hidden: "Hidden",
};

/**
 * Newest 100 per view, by when the review was written (hiding one also
 * changes updated_at, so that column would reshuffle the list).
 */
const LIMIT = 100;

async function Reviews({
  searchParams,
}: {
  searchParams: PageProps<"/admin/reviews">["searchParams"];
}) {
  await requireRole(["super_admin"]);
  const params = await searchParams;
  const show = parseReviewFilter(firstParam(params.show));

  const supabase = await createClient();
  let query = supabase
    .from("reviews")
    .select(
      "id, rating, comment, is_hidden, created_at, shop:shops(id, shop_name, place, district), writer:profiles!reviews_user_id_fkey(full_name)",
    )
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (show === "visible") query = query.eq("is_hidden", false);
  if (show === "hidden") query = query.eq("is_hidden", true);
  const { data } = await query;
  const reviews = data ?? [];

  return (
    <div className="flex flex-col gap-4">
      {/* Filter as links: the choice lives in the URL (?show=hidden). */}
      <nav aria-label="Filter reviews" className="flex flex-wrap gap-2">
        {REVIEW_FILTERS.map((filter) => (
          <Link
            key={filter}
            href={
              filter === "all"
                ? "/admin/reviews"
                : `/admin/reviews?show=${filter}`
            }
            aria-current={filter === show ? "page" : undefined}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              filter === show
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card hover:bg-muted",
            )}
          >
            {FILTER_LABELS[filter]}
          </Link>
        ))}
      </nav>

      {reviews.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
          {show === "hidden" ? "No hidden reviews." : "No reviews yet."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {reviews.map((review) => (
            <li
              key={review.id}
              className={cn(
                "flex flex-col gap-2 rounded-xl border bg-card p-4",
                review.is_hidden && "border-dashed bg-muted/40",
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-col gap-0.5">
                  {review.shop ? (
                    <Link
                      href={`/admin/shops/${review.shop.id}`}
                      className="font-semibold underline-offset-4 hover:underline"
                    >
                      {review.shop.shop_name}
                    </Link>
                  ) : (
                    <span className="font-semibold">Deleted shop</span>
                  )}
                  {review.shop && (
                    <span className="text-sm text-muted-foreground">
                      {review.shop.place}, {review.shop.district}
                    </span>
                  )}
                </div>
                {review.is_hidden && <Badge variant="outline">Hidden</Badge>}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <StarRating rating={review.rating} />
                <span>
                  {review.writer?.full_name ?? "A customer"} ·{" "}
                  {formatDateTimeIST(review.created_at)}
                </span>
              </div>

              {review.comment ? (
                <p className="break-words whitespace-pre-line">
                  {review.comment}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  No comment, stars only.
                </p>
              )}

              <div>
                <ReviewVisibilityButton
                  reviewId={review.id}
                  hidden={review.is_hidden}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-9 w-64 rounded-full" />
      <Skeleton className="h-36 w-full rounded-xl" />
      <Skeleton className="h-36 w-full rounded-xl" />
    </div>
  );
}
