"use client";

import {
  BellIcon,
  BoxesIcon,
  CalendarOffIcon,
  IdCardIcon,
  ImageIcon,
  LayoutDashboardIcon,
  LifeBuoyIcon,
  MenuIcon,
  MessageSquareTextIcon,
  MicIcon,
  ReceiptTextIcon,
  StoreIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";

import { useT } from "@/components/i18n/language-provider";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { TKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: TKey; short: TKey; icon: LucideIcon };

/** Shop dashboard menu (spec 7.3 order; Feedback added in Phase 10). */
const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "owner.nav.overview",
    short: "owner.nav.overviewShort",
    icon: LayoutDashboardIcon,
  },
  {
    href: "/dashboard/stock",
    label: "owner.nav.stock",
    short: "owner.nav.stockShort",
    icon: BoxesIcon,
  },
  {
    href: "/dashboard/voice",
    label: "owner.nav.voice",
    short: "owner.nav.voiceShort",
    icon: MicIcon,
  },
  {
    href: "/dashboard/card-stock",
    label: "owner.nav.cardStock",
    short: "owner.nav.cardStockShort",
    icon: IdCardIcon,
  },
  {
    href: "/dashboard/card-info",
    label: "owner.nav.cardInfo",
    short: "owner.nav.cardInfoShort",
    icon: ReceiptTextIcon,
  },
  {
    href: "/dashboard/holidays",
    label: "owner.nav.holidays",
    short: "owner.nav.holidaysShort",
    icon: CalendarOffIcon,
  },
  {
    href: "/dashboard/notifications",
    label: "owner.nav.notifications",
    short: "owner.nav.notificationsShort",
    icon: BellIcon,
  },
  {
    href: "/dashboard/banners",
    label: "owner.nav.banners",
    short: "owner.nav.bannersShort",
    icon: ImageIcon,
  },
  {
    href: "/dashboard/feedback",
    label: "owner.nav.feedback",
    short: "owner.nav.feedbackShort",
    icon: MessageSquareTextIcon,
  },
  {
    href: "/dashboard/help",
    label: "owner.nav.help",
    short: "owner.nav.helpShort",
    icon: LifeBuoyIcon,
  },
  {
    href: "/dashboard/profile",
    label: "owner.nav.profile",
    short: "owner.nav.profileShort",
    icon: StoreIcon,
  },
];

/** On mobile, the first four sit in the bottom bar; the rest go in "More". */
const BOTTOM_ITEMS = NAV_ITEMS.slice(0, 4);
const MORE_ITEMS = NAV_ITEMS.slice(4);

function isActive(pathname: string | null, href: string): boolean {
  if (pathname === null) return false;
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** usePathname() is request data on dynamic pages, so it streams in. */
function WithPathname({
  children,
}: {
  children: (pathname: string | null) => React.ReactNode;
}) {
  return (
    <Suspense fallback={children(null)}>
      <PathnameReader>{children}</PathnameReader>
    </Suspense>
  );
}

function PathnameReader({
  children,
}: {
  children: (pathname: string | null) => React.ReactNode;
}) {
  return children(usePathname());
}

function SideLinks({
  items,
  onNavigate,
}: {
  items: NavItem[];
  onNavigate?: () => void;
}) {
  const t = useT();
  return (
    <WithPathname>
      {(pathname) => (
        <nav
          aria-label={t("owner.nav.menu")}
          className="flex flex-col gap-1 p-2"
        >
          {items.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-full px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "bg-primary text-primary-foreground shadow-[0_8px_18px_-10px_rgb(213_0_50/0.7)]"
                    : "text-foreground/80 hover:bg-accent",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {t(label)}
              </Link>
            );
          })}
        </nav>
      )}
    </WithPathname>
  );
}

/** Desktop: white glass sidebar (airy redesign, 2026-12-23). */
export function DashboardSidebar() {
  return (
    <aside className="hidden w-64 shrink-0 p-3 md:block">
      <div className="sticky top-20 rounded-3xl border bg-white/70 shadow-[0_10px_30px_-24px_rgb(61_16_24/0.35)] backdrop-blur-xl">
        <SideLinks items={NAV_ITEMS} />
      </div>
    </aside>
  );
}

/** Mobile: bottom bar with big tap targets + a "More" drawer. */
export function DashboardBottomNav() {
  const t = useT();
  const [moreOpen, setMoreOpen] = useState(false);
  const tab =
    "relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[10px] font-semibold transition-all duration-300 outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  const on =
    "flex-[1.5] flex-row gap-1.5 bg-primary text-xs text-primary-foreground shadow-[0_8px_18px_-10px_rgb(213_0_50/0.8)]";

  return (
    <nav
      aria-label={t("owner.nav.menu")}
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 rounded-full border bg-card/90 p-1.5 shadow-[0_14px_34px_-14px_rgb(61_16_24/0.45)] backdrop-blur-xl md:hidden"
    >
      <WithPathname>
        {(pathname) => (
          <div className="flex gap-1">
            {BOTTOM_ITEMS.map(({ href, short, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(tab, active ? on : "text-muted-foreground")}
                >
                  <Icon className="size-5" aria-hidden />
                  {t(short)}
                </Link>
              );
            })}
            <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
              <SheetTrigger
                className={cn(
                  tab,
                  moreActive(pathname) ? on : "text-muted-foreground",
                )}
              >
                <MenuIcon className="size-5" aria-hidden />
                {t("owner.nav.more")}
              </SheetTrigger>
              <SheetContent side="bottom">
                <SheetHeader>
                  <SheetTitle>{t("owner.nav.more")}</SheetTitle>
                </SheetHeader>
                <SideLinks
                  items={MORE_ITEMS}
                  onNavigate={() => setMoreOpen(false)}
                />
              </SheetContent>
            </Sheet>
          </div>
        )}
      </WithPathname>
    </nav>
  );
}

function moreActive(pathname: string | null): boolean {
  return MORE_ITEMS.some((item) => isActive(pathname, item.href));
}
