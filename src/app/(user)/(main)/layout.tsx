import { Suspense } from "react";

import {
  CustomerNav,
  CustomerTopNav,
} from "@/components/customer/customer-nav";
import {
  UnreadBadge,
  UnreadBadgeMirror,
} from "@/components/customer/unread-badge";
import { AppHeader } from "@/components/shared/app-header";
import { getUnreadInfo } from "@/lib/data/customer";
import { getT } from "@/lib/i18n/server";

/**
 * Home, Notifications, Help and Profile. Airy redesign (2026-12-23):
 *  - phones: white glass top bar + a floating pill bar at the bottom;
 *  - wide screens: the same top bar with the menu as pill tabs in it
 *    (it used to be a red sidebar).
 * (/shops/select sits outside this group: during onboarding there is no
 * home yet, so it has no menu.)
 */
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = await getT();
  return (
    <>
      <AppHeader
        section={t("brand.cardHolder")}
        language
        nav={<CustomerTopNav notificationsBadge={<UnreadBadgeMirror />} />}
      />
      {/* pb-28: room for the floating bottom bar on phones */}
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col pb-28 md:pb-6">
        {children}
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
