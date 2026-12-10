import { AdminMobileNav, AdminSidebar } from "@/components/admin/admin-nav";
import { AppHeader } from "@/components/shared/app-header";

/**
 * Super Admin layout: header + sidebar (desktop) / drawer (mobile).
 * proxy.ts lets only a super_admin reach /admin; every page re-checks with
 * requireRole(["super_admin"]) before loading data.
 */
export default function Layout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <AppHeader section="Super Admin" menu={<AdminMobileNav />} />
      <div className="mx-auto flex w-full max-w-6xl flex-1">
        <AdminSidebar />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </>
  );
}
