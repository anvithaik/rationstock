import { Badge } from "@/components/ui/badge";
import type { ShopStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

const STYLES: Record<ShopStatus, { label: string; className: string }> = {
  pending: { label: "Pending", className: "bg-amber-100 text-amber-900" },
  approved: { label: "Approved", className: "bg-green-100 text-green-900" },
  rejected: { label: "Rejected", className: "bg-red-100 text-red-900" },
  suspended: { label: "Suspended", className: "bg-zinc-200 text-zinc-900" },
};

export function ShopStatusBadge({ status }: { status: ShopStatus }) {
  const style = STYLES[status];
  return <Badge className={cn(style.className)}>{style.label}</Badge>;
}
