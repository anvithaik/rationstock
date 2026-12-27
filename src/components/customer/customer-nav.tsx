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

import { useT } from "@/components/i18n/language-provider";
import type { TKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";

const ITEMS: { href: string; label: TKey; icon: LucideIcon }[] = [
  { href: "/home", label: "nav.home", icon: HomeIcon },
  { href: "/notifications", label: "nav.notifications", icon: BellIcon },
  { href: "/help", label: "nav.help", icon: LifeBuoyIcon },
  { href: "/profile", label: "nav.profile", icon: UserIcon },
];

function isActive(pathname: string | null, href: string): boolean {
  return (
    pathname !== null && (pathname === href || pathname.startsWith(`${href}/`))
  );
}

type BarProps = { pathname: string | null; badge: React.ReactNode };

/**
 * Card holder navigation. Airy redesign (2026-12-23):
 *  - phones: a floating white pill bar at the bottom (CustomerNav); the
 *    current page is a red pill with its name;
 *  - wide screens: pill tabs inside the top bar (CustomerTopNav).
 * usePathname() is request data, so it streams in (Suspense).
 * `notificationsBadge`: the unread number, made by the layout (a server
 * component reads the first count) and shown on the bell icon.
 */
export function CustomerNav({
  notificationsBadge,
}: {
  notificationsBadge?: React.ReactNode;
}) {
  const t = useT();
  return (
    <nav
      aria-label={t("nav.main")}
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 rounded-full border bg-card/90 p-1.5 shadow-[0_14px_34px_-14px_rgb(61_16_24/0.45)] backdrop-blur-xl md:hidden"
    >
      <Suspense fallback={<BottomLinks pathname={null} badge={null} />}>
        <WithPathname view={BottomLinks} badge={notificationsBadge} />
      </Suspense>
    </nav>
  );
}

export function CustomerTopNav({
  notificationsBadge,
}: {
  notificationsBadge?: React.ReactNode;
}) {
  const t = useT();
  return (
    <nav
      aria-label={t("nav.main")}
      className="flex items-center gap-1 rounded-full border border-white/80 bg-white/60 p-1"
    >
      <Suspense fallback={<TopLinks pathname={null} badge={null} />}>
        <WithPathname view={TopLinks} badge={notificationsBadge} />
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
  const t = useT();
  return (
    <div className="mx-auto flex max-w-3xl gap-1">
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-full px-2 text-xs font-semibold transition-all duration-300 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              active
                ? "flex-[1.6] bg-primary text-primary-foreground shadow-[0_8px_18px_-10px_rgb(213_0_50/0.8)]"
                : "flex-col gap-0.5 text-muted-foreground",
            )}
          >
            <span className="relative">
              <Icon className="size-5" aria-hidden />
              {href === "/notifications" && badge}
            </span>
            <span className={cn(!active && "text-[10px]")}>{t(label)}</span>
          </Link>
        );
      })}
    </div>
  );
}

function TopLinks({ pathname, badge }: BarProps) {
  const t = useT();
  return (
    <>
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              active
                ? "bg-primary text-primary-foreground shadow-[0_8px_18px_-10px_rgb(213_0_50/0.8)]"
                : "text-foreground/80 hover:bg-accent",
            )}
          >
            <span className="relative">
              <Icon className="size-4" aria-hidden />
              {href === "/notifications" && badge}
            </span>
            {t(label)}
          </Link>
        );
      })}
    </>
  );
}
