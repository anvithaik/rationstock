import {
  DashboardBottomNav,
  DashboardSidebar,
} from "@/components/dashboard/dashboard-nav";
import { AppHeader } from "@/components/shared/app-header";

/**
 * Shop owner dashboard: sidebar on desktop, bottom navigation on mobile.
 * proxy.ts lets only a shop_admin with an APPROVED shop in; every page and
 * action re-checks with requireMyApprovedShop().
 */
export default function Layout({ children }: LayoutProps<"/dashboard">) {
  return (
    <>
      <AppHeader section="Shop dashboard" />
      <div className="mx-auto flex w-full max-w-6xl flex-1">
        <DashboardSidebar />
        {/* pb-24: room for the bottom navigation bar on mobile */}
        <div className="min-w-0 flex-1 pb-24 md:pb-0">{children}</div>
      </div>
      <DashboardBottomNav />
    </>
  );
}
