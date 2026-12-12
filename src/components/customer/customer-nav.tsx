"use client";

import {
  BellIcon,
  HomeIcon,
  LifeBuoyIcon,
  UserIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { cn } from "@/lib/utils";

const ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/home", label: "Home", icon: HomeIcon },
  { href: "/notifications", label: "Notifications", icon: BellIcon },
  { href: "/help", label: "Help", icon: LifeBuoyIcon },
  { href: "/profile", label: "Profile", icon: UserIcon },
];

/**
 * Card holder navigation: a bottom bar on phones, a row of tabs on wider
 * screens. usePathname() is request data, so it streams in (Suspense).
 * `notificationsBadge`: the red unread number, made by the layout (a server
 * component reads the first count) and shown on the bell icon.
 */
export function CustomerNav({
  notificationsBadge,
}: {
  notificationsBadge?: React.ReactNode;
}) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:static md:border-t-0 md:border-b md:pb-0"
    >
      <Suspense fallback={<Links pathname={null} badge={null} />}>
        <LinksWithPathname badge={notificationsBadge} />
      </Suspense>
    </nav>
  );
}

function LinksWithPathname({ badge }: { badge: React.ReactNode }) {
  return <Links pathname={usePathname()} badge={badge} />;
}

function Links({
  pathname,
  badge,
}: {
  pathname: string | null;
  badge: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-3xl md:gap-2 md:px-4">
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active =
          pathname !== null &&
          (pathname === href || pathname.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              "md:min-h-11 md:flex-none md:flex-row md:gap-2 md:border-b-2 md:border-transparent md:px-3 md:text-sm",
              active
                ? "text-primary md:border-primary"
                : "text-muted-foreground",
            )}
          >
            <span className="relative">
              <Icon className="size-6 md:size-4" aria-hidden />
              {href === "/notifications" && badge}
            </span>
            {label}
          </Link>
        );
      })}
    </div>
  );
}
