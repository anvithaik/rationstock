"use client";

import { closeStockReport, setReviewHidden } from "@/actions/reports";
import { ReasonDialog } from "@/components/admin/reason-dialog";
import { ConfirmActionButton } from "@/components/shared/confirm-action-button";

/** Wrong-stock report: Resolve / Dismiss, each with a note (spec 7.4). */
export function CloseReportButtons({
  reportId,
  shopName,
}: {
  reportId: string;
  shopName: string;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <ReasonDialog
        triggerLabel="Resolve"
        triggerVariant="default"
        fieldLabel="Note"
        title={`Resolve report · ${shopName}`}
        description="The stock information was wrong and has been fixed (or the shop was told). Write what was done."
        confirmLabel="Mark resolved"
        successMessage="Report resolved."
        action={(note) =>
          closeStockReport({ reportId, status: "resolved", note })
        }
      />
      <ReasonDialog
        triggerLabel="Dismiss"
        triggerVariant="outline"
        fieldLabel="Note"
        title={`Dismiss report · ${shopName}`}
        description="The report was not correct, or nothing needs to change. Write why."
        confirmLabel="Dismiss report"
        successMessage="Report dismissed."
        action={(note) =>
          closeStockReport({ reportId, status: "dismissed", note })
        }
      />
    </div>
  );
}

/** Review moderation: Hide (abusive) or Show again. */
export function ReviewVisibilityButton({
  reviewId,
  hidden,
}: {
  reviewId: string;
  hidden: boolean;
}) {
  return hidden ? (
    <ConfirmActionButton
      triggerLabel="Show again"
      triggerVariant="outline"
      title="Show this review again?"
      description="Customers and the shop owner will see it again."
      confirmLabel="Show review"
      successMessage="Review is visible again."
      action={() => setReviewHidden({ reviewId, hidden: false })}
    />
  ) : (
    <ConfirmActionButton
      triggerLabel="Hide"
      triggerVariant="destructive"
      title="Hide this review?"
      description="Customers and the shop owner will no longer see it. The writer still sees their own review. You can show it again later."
      confirmLabel="Hide review"
      successMessage="Review hidden."
      action={() => setReviewHidden({ reviewId, hidden: true })}
    />
  );
}
