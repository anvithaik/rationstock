import { Suspense } from "react";

import { CustomerNav } from "@/components/customer/customer-nav";
import { UnreadBadge } from "@/components/customer/unread-badge";
import { getUnreadInfo } from "@/lib/data/customer";

/**
 * Home, Notifications, Help and Profile share the navigation bar.
 * (/shops/select sits outside this group: during onboarding there is no
 * home yet, so it has no bar.)
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CustomerNav
        notificationsBadge={
          // The count needs the login (request data) → streamed in.
          <Suspense fallback={null}>
            <NotificationsBadge />
          </Suspense>
        }
      />
      {/* pb-24: room for the bottom bar on phones */}
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col pb-24 md:pb-6">
        {children}
      </div>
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
