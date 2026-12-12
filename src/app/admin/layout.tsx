import { Suspense } from "react";

import { AdminMobileNav, AdminSidebarNav } from "@/components/admin/admin-nav";
import { OpenAppealsBadge } from "@/components/admin/open-appeals-badge";
import { AppHeader } from "@/components/shared/app-header";
import {
  DesktopOfflineBand,
  PortalSidebar,
} from "@/components/shared/portal-sidebar";

/**
 * Super Admin layout (redesign 2026-12-12): the red sidebar on wide
 * screens; on phones a red top bar with a ☰ button that opens the same
 * menu in a red drawer.
 * proxy.ts lets only a super_admin reach /admin; every page re-checks with
 * requireRole(["super_admin"]) before loading data.
 */
export default function Layout({ children }: LayoutProps<"/admin">) {
  // The count streams in; the menu shows at once without it.
  const appealsBadge = (
    <Suspense fallback={null}>
      <OpenAppealsBadge />
    </Suspense>
  );
  return (
    <>
      <AppHeader
        section="Super Admin"
        menu={<AdminMobileNav appealsBadge={appealsBadge} />}
        phoneOnly
      />
      <div className="flex flex-1">
        <PortalSidebar subtitle="Super Admin">
          <AdminSidebarNav appealsBadge={appealsBadge} />
        </PortalSidebar>
        <div className="flex min-w-0 flex-1 flex-col">
          <DesktopOfflineBand />
          <div className="w-full flex-1">{children}</div>
        </div>
      </div>
    </>
  );
}
