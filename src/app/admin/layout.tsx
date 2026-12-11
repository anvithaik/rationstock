import { Suspense } from "react";

import { AdminMobileNav, AdminSidebar } from "@/components/admin/admin-nav";
import { OpenAppealsBadge } from "@/components/admin/open-appeals-badge";
import { AppHeader } from "@/components/shared/app-header";

/**
 * Super Admin layout: header + sidebar (desktop) / drawer (mobile).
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
      />
      <div className="mx-auto flex w-full max-w-6xl flex-1">
        <AdminSidebar appealsBadge={appealsBadge} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </>
  );
}
