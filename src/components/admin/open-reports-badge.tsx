import { NavCount } from "@/components/admin/open-appeals-badge";
import { countOpenReports } from "@/lib/data/reports";

/**
 * Number of open wrong-stock reports, next to "Reports" in the admin menu
 * (Phase 10 decision). Works like OpenAppealsBadge.
 */
export async function OpenReportsBadge() {
  return <NavCount count={await countOpenReports()} />;
}
