"use client";

import { useT } from "@/components/i18n/language-provider";
import { Badge } from "@/components/ui/badge";

/**
 * Status of a wrong-stock report (admin Reports + shop Feedback pages).
 * A client component so the owner sees it in their language (the admin
 * portal is always English).
 */
export function ReportStatusBadge({ status }: { status: string }) {
  const t = useT();
  if (status === "open")
    return <Badge variant="secondary">{t("owner.feedback.statusOpen")}</Badge>;
  if (status === "resolved")
    return <Badge>{t("owner.feedback.statusResolved")}</Badge>;
  return <Badge variant="outline">{t("owner.feedback.statusDismissed")}</Badge>;
}
