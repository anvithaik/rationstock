import { Badge } from "@/components/ui/badge";

/** Status of a wrong-stock report (admin Reports + shop Feedback pages). */
export function ReportStatusBadge({ status }: { status: string }) {
  if (status === "open") return <Badge variant="secondary">Open</Badge>;
  if (status === "resolved") return <Badge>Resolved</Badge>;
  return <Badge variant="outline">Dismissed</Badge>;
}
