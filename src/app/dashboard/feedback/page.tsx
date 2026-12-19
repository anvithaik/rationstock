import { FlagIcon, StarIcon } from "lucide-react";
import { Suspense } from "react";

import { resolveMyShopReport } from "@/actions/reports";
import { ConfirmActionButton } from "@/components/shared/confirm-action-button";
import { PageFrame } from "@/components/shared/page-frame";
import { ReportStatusBadge } from "@/components/shared/report-status-badge";
import { SectionTitle } from "@/components/shared/section-title";
import { StarRating } from "@/components/shared/star-rating";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { createClient } from "@/lib/supabase/server";
import { averageRating } from "@/lib/utils/analytics";
import { formatDateTimeIST } from "@/lib/utils/time";

/**
 * Shop owner feedback page (spec 7.3 item 8, Phase 10): wrong-stock reports
 * about THIS shop (mark resolved) and its reviews (read-only).
 * The owner never sees who wrote them: RLS lets an owner read only their
 * own profile, so names can't be loaded here.
 */
export default function Page() {
  return (
    <PageFrame
      title="Reports & reviews"
      description="What customers told you about your stock and your shop."
    >
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        }
      >
        <Feedback />
      </Suspense>
    </PageFrame>
  );
}

async function Feedback() {
  const shop = await requireMyApprovedShop();
  const supabase = await createClient();

  const REPORT =
    "id, reason, status, admin_note, created_at, resolved_at, stock(card_type, item:items(name_en, name_ml))";
  const [open, closed, reviews] = await Promise.all([
    supabase
      .from("stock_reports")
      .select(REPORT)
      .eq("shop_id", shop.id)
      .eq("status", "open")
      .order("created_at"), // oldest first: fix them in order
    supabase
      .from("stock_reports")
      .select(REPORT)
      .eq("shop_id", shop.id)
      .neq("status", "open")
      .order("resolved_at", { ascending: false })
      .limit(20),
    // RLS: an owner sees only reviews that are not hidden by the admin.
    supabase
      .from("reviews")
      .select("id, rating, comment, created_at")
      .eq("shop_id", shop.id)
      .eq("is_hidden", false)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const openList = open.data ?? [];
  const closedList = closed.data ?? [];
  const reviewList = reviews.data ?? [];
  const average = averageRating(reviewList.map((r) => r.rating));

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <SectionTitle icon={FlagIcon}>
          Wrong-stock reports ({openList.length} open)
        </SectionTitle>
        <p className="text-sm text-muted-foreground">
          A customer thinks the stock shown in the app is wrong. Check the item,
          update your stock if needed, then mark the report resolved.
        </p>
        {openList.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            No open reports.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {openList.map((report) => (
              <ReportCard key={report.id} report={report}>
                <ConfirmActionButton
                  triggerLabel="Mark resolved"
                  title="Mark this report resolved?"
                  description="Do this after you checked the item and corrected your stock. The RationStock admin can see it."
                  confirmLabel="Mark resolved"
                  successMessage="Report marked resolved."
                  action={resolveMyShopReport.bind(null, report.id)}
                />
              </ReportCard>
            ))}
          </ul>
        )}

        {closedList.length > 0 && (
          <details className="rounded-xl border bg-card p-4">
            <summary className="cursor-pointer font-medium select-none">
              Recently closed ({closedList.length})
            </summary>
            <ul className="mt-3 flex flex-col gap-3">
              {closedList.map((report) => (
                <ReportCard key={report.id} report={report} />
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle icon={StarIcon}>Reviews</SectionTitle>
        {average !== null && (
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-3xl font-bold tabular-nums">
              {average.toFixed(1)}
            </span>
            <StarRating rating={Math.round(average)} />
            <span className="text-sm text-muted-foreground">
              from {reviewList.length} review
              {reviewList.length === 1 ? "" : "s"}
            </span>
          </p>
        )}
        {reviewList.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            No reviews yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {reviewList.map((review) => (
              <li
                key={review.id}
                className="flex flex-col gap-2 rounded-xl border bg-card p-4"
              >
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <StarRating rating={review.rating} />
                  <span>{formatDateTimeIST(review.created_at)}</span>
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
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

type Report = {
  id: string;
  reason: string;
  status: string;
  admin_note: string | null;
  created_at: string;
  resolved_at: string | null;
  stock: {
    card_type: string;
    item: { name_en: string; name_ml: string } | null;
  } | null;
};

function ReportCard({
  report,
  children,
}: {
  report: Report;
  children?: React.ReactNode;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="font-semibold">
          {report.stock?.item
            ? `${report.stock.item.name_en} (${report.stock.item.name_ml}) · ${report.stock.card_type} card`
            : "Item no longer listed"}
        </span>
        <ReportStatusBadge status={report.status} />
      </div>
      <span className="text-sm text-muted-foreground">
        A customer · {formatDateTimeIST(report.created_at)}
      </span>
      <p className="break-words whitespace-pre-line">{report.reason}</p>
      {report.admin_note && (
        <div className="rounded-lg bg-muted p-3 text-sm">
          <p className="font-medium">RationStock admin</p>
          <p className="break-words whitespace-pre-line">{report.admin_note}</p>
        </div>
      )}
      {children}
    </li>
  );
}
