import { Suspense } from "react";

import {
  CustomerNav,
  CustomerSidebarNav,
} from "@/components/customer/customer-nav";
import {
  UnreadBadge,
  UnreadBadgeMirror,
} from "@/components/customer/unread-badge";
import { AppHeader } from "@/components/shared/app-header";
import {
  DesktopOfflineBand,
  PortalSidebar,
} from "@/components/shared/portal-sidebar";
import { getUnreadInfo } from "@/lib/data/customer";

/**
 * Home, Notifications, Help and Profile (redesign 2026-12-12):
 *  - phones: red top bar + bottom navigation bar;
 *  - wide screens: the red sidebar (logo, menu, Install, Logout).
 * (/shops/select sits outside this group: during onboarding there is no
 * home yet, so it has no menu.)
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader section="Card holder" phoneOnly />
      <div className="flex flex-1">
        <PortalSidebar subtitle="Card holder">
          <CustomerSidebarNav notificationsBadge={<UnreadBadgeMirror />} />
        </PortalSidebar>
        <div className="flex min-w-0 flex-1 flex-col">
          <DesktopOfflineBand />
          {/* pb-24: room for the bottom bar on phones */}
          <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col pb-24 md:pb-6">
            {children}
          </div>
        </div>
      </div>
      <CustomerNav
        notificationsBadge={
          // The count needs the login (request data) → streamed in.
          <Suspense fallback={null}>
            <NotificationsBadge />
          </Suspense>
        }
      />
    </>
  );
}

/** Reads the first unread count on the server; UnreadBadge keeps it live. */
async function NotificationsBadge() {
  const info = await getUnreadInfo();
  if (!info) return null;
  return (
    <UnreadBadge
      shopId={info.shopId}
      cardType={info.cardType}
      initialSeenAt={info.seenAt}
      initialCount={info.count}
    />
  );
}
