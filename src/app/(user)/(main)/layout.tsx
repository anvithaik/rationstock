import { CustomerNav } from "@/components/customer/customer-nav";

/**
 * Home, Notifications and Profile share the navigation bar.
 * (/shops/select sits outside this group: during onboarding there is no
 * home yet, so it has no bar.)
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CustomerNav />
      {/* pb-24: room for the bottom bar on phones */}
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col pb-24 md:pb-6">
        {children}
      </div>
    </>
  );
}
