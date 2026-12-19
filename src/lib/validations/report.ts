import { z } from "zod";

/**
 * Phase 10: wrong-stock reports and review moderation.
 * The same limits are in the database (stock_reports.admin_note ≤ 500).
 */

/** Super Admin closes a report: "resolved" or "dismissed", with a note. */
export const closeReportSchema = z.object({
  reportId: z.uuid(),
  status: z.enum(["resolved", "dismissed"]),
  note: z
    .string()
    .trim()
    .min(3, { error: "Write a note (at least 3 characters)" })
    .max(500, { error: "Keep it under 500 characters" }),
});
export type CloseReportInput = z.input<typeof closeReportSchema>;

/** Super Admin hides or shows a review again. */
export const reviewVisibilitySchema = z.object({
  reviewId: z.uuid(),
  hidden: z.boolean(),
});
export type ReviewVisibilityInput = z.input<typeof reviewVisibilitySchema>;

/** Status filter on /admin/reports (?status=…). Default: open. */
export const REPORT_STATUS_FILTERS = [
  "open",
  "resolved",
  "dismissed",
  "all",
] as const;
export type ReportStatusFilter = (typeof REPORT_STATUS_FILTERS)[number];

export function parseReportStatusFilter(value: string): ReportStatusFilter {
  return (REPORT_STATUS_FILTERS as readonly string[]).includes(value)
    ? (value as ReportStatusFilter)
    : "open";
}

/** Filter on /admin/reviews (?show=…). Default: all. */
export const REVIEW_FILTERS = ["all", "visible", "hidden"] as const;
export type ReviewFilter = (typeof REVIEW_FILTERS)[number];

export function parseReviewFilter(value: string): ReviewFilter {
  return (REVIEW_FILTERS as readonly string[]).includes(value)
    ? (value as ReviewFilter)
    : "all";
}
