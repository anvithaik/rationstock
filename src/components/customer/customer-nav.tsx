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

import { sidebarLinkClass } from "@/components/shared/sidebar-link";
import { cn } from "@/lib/utils";

const ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/home", label: "Home", icon: HomeIcon },
  { href: "/notifications", label: "Notifications", icon: BellIcon },
  { href: "/help", label: "Help", icon: LifeBuoyIcon },
  { href: "/profile", label: "Profile", icon: UserIcon },
];

function isActive(pathname: string | null, href: string): boolean {
  return (
    pathname !== null && (pathname === href || pathname.startsWith(`${href}/`))
  );
}

type BarProps = { pathname: string | null; badge: React.ReactNode };

/**
 * Card holder navigation (redesign 2026-12-12):
 *  - phones: a bottom bar (CustomerNav);
 *  - wide screens: links in the red sidebar (CustomerSidebarNav).
 * usePathname() is request data, so it streams in (Suspense).
 * `notificationsBadge`: the unread number, made by the layout (a server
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
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(61_16_24/0.06)] backdrop-blur md:hidden"
    >
      <Suspense fallback={<BottomLinks pathname={null} badge={null} />}>
        <WithPathname view={BottomLinks} badge={notificationsBadge} />
      </Suspense>
    </nav>
  );
}

export function CustomerSidebarNav({
  notificationsBadge,
}: {
  notificationsBadge?: React.ReactNode;
}) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      <Suspense fallback={<SidebarLinks pathname={null} badge={null} />}>
        <WithPathname view={SidebarLinks} badge={notificationsBadge} />
      </Suspense>
    </nav>
  );
}

function WithPathname({
  view: View,
  badge,
}: {
  view: (props: BarProps) => React.ReactNode;
  badge: React.ReactNode;
}) {
  return <View pathname={usePathname()} badge={badge} />;
}

function BottomLinks({ pathname, badge }: BarProps) {
  return (
    <div className="mx-auto flex max-w-3xl">
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            {/* red line on top of the current tab */}
            {active && (
              <span
                className="absolute inset-x-6 top-0 h-1 rounded-b-full bg-primary"
                aria-hidden
              />
            )}
            <span
              className={cn(
                "relative flex h-8 w-12 items-center justify-center rounded-full",
                active && "bg-primary/10",
              )}
            >
              <Icon className="size-6" aria-hidden />
              {href === "/notifications" && badge}
            </span>
            {label}
          </Link>
        );
      })}
    </div>
  );
}

function SidebarLinks({ pathname, badge }: BarProps) {
  return (
    <>
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={sidebarLinkClass(active)}
          >
            <span className="relative">
              <Icon className="size-5" aria-hidden />
              {href === "/notifications" && badge}
            </span>
            {label}
          </Link>
        );
      })}
    </>
  );
}
