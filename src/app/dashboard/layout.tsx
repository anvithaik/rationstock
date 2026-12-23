import {
  DashboardBottomNav,
  DashboardSidebar,
} from "@/components/dashboard/dashboard-nav";
import { AppHeader } from "@/components/shared/app-header";
import { getT } from "@/lib/i18n/server";

/**
 * Shop owner dashboard: sidebar on desktop, bottom navigation on mobile.
 * proxy.ts lets only a shop_admin with an APPROVED shop in; every page and
 * action re-checks with requireMyApprovedShop().
 */
export default async function Layout({ children }: LayoutProps<"/dashboard">) {
  const t = await getT();
  return (
    <>
      <AppHeader section={t("owner.nav.section")} language />
      <div className="flex w-full flex-1">
        <DashboardSidebar />
        {/* pb-24: room for the bottom navigation bar on mobile */}
        <div className="min-w-0 flex-1 pb-24 md:pb-0">{children}</div>
      </div>
      <DashboardBottomNav />
    </>
  );
}
