"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import type { CardType } from "@/lib/constants";
import { badgeText, countUnread } from "@/lib/notifications/unread";
import { createClient } from "@/lib/supabase/client";

/**
 * The red number on the customer's Notifications tab (decision):
 *  - first number: from the server (no flicker);
 *  - LIVE: Supabase Realtime tells us when the shop posts a new
 *    announcement → we count again (the count query also applies the
 *    card-type filter, so an AAY-only notice doesn't count for PHH);
 *  - opening /notifications = "read": mark_notifications_seen() saves the
 *    time in the database (so the phone AND the laptop go back to 0).
 */
export function UnreadBadge({
  shopId,
  cardType,
  initialSeenAt,
  initialCount,
}: {
  shopId: string;
  cardType: CardType;
  initialSeenAt: string;
  initialCount: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [count, setCount] = useState(initialCount);
  const seenAt = useRef(initialSeenAt);
  const onPage = pathname?.startsWith("/notifications") ?? false;
  const onPageRef = useRef(onPage);

  // Every page change: on /notifications → mark read; elsewhere → recount
  // (picks up deletes and anything missed while offline).
  useEffect(() => {
    onPageRef.current = onPage;
    const supabase = createClient();
    let cancelled = false;
    void (async () => {
      if (onPage) {
        const { data } = await supabase.rpc("mark_notifications_seen");
        if (cancelled) return;
        if (data) seenAt.current = data;
        setCount(0);
      } else {
        const fresh = await countUnread(
          supabase,
          shopId,
          cardType,
          seenAt.current,
        );
        if (!cancelled) setCount(fresh);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [onPage, shopId, cardType]);

  // Live: a new announcement from this shop.
  useEffect(() => {
    const supabase = createClient();
    // Unique channel name: React Strict Mode runs effects twice in dev
    // (same reason as in live-stock.tsx).
    const channel = supabase
      .channel(`announcements-${shopId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "announcements",
          filter: `shop_id=eq.${shopId}`,
        },
        async () => {
          if (onPageRef.current) {
            // Reading the list right now: show it, keep the badge at 0.
            const { data } = await supabase.rpc("mark_notifications_seen");
            if (data) seenAt.current = data;
            router.refresh();
            return;
          }
          setCount(
            await countUnread(supabase, shopId, cardType, seenAt.current),
          );
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [shopId, cardType, router]);

  if (count <= 0) return null;
  return (
    <>
      <span
        aria-hidden
        className="absolute -top-1.5 -right-2.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] leading-none font-bold text-white ring-2 ring-background"
      >
        {badgeText(count)}
      </span>
      {/* Read by screen readers as part of the link: "Notifications, 3 new". */}
      <span className="sr-only">, {count} new</span>
    </>
  );
}
