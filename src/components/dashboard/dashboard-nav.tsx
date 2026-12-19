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

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; short: string; icon: LucideIcon };

/** Shop dashboard menu (spec 7.3 order; Feedback added in Phase 10). */
const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Overview",
    short: "Home",
    icon: LayoutDashboardIcon,
  },
  {
    href: "/dashboard/stock",
    label: "Stock update",
    short: "Stock",
    icon: BoxesIcon,
  },
  {
    href: "/dashboard/voice",
    label: "Voice update",
    short: "Voice",
    icon: MicIcon,
  },
  {
    href: "/dashboard/card-stock",
    label: "Card-wise stock",
    short: "Cards",
    icon: IdCardIcon,
  },
  {
    href: "/dashboard/card-info",
    label: "Card info",
    short: "Card info",
    icon: ReceiptTextIcon,
  },
  {
    href: "/dashboard/holidays",
    label: "Holidays",
    short: "Holidays",
    icon: CalendarOffIcon,
  },
  {
    href: "/dashboard/notifications",
    label: "Notifications",
    short: "Notify",
    icon: BellIcon,
  },
  {
    href: "/dashboard/banners",
    label: "Banners",
    short: "Banners",
    icon: ImageIcon,
  },
  {
    href: "/dashboard/feedback",
    label: "Reports & reviews",
    short: "Feedback",
    icon: MessageSquareTextIcon,
  },
  {
    href: "/dashboard/help",
    label: "Complaints & help",
    short: "Help",
    icon: LifeBuoyIcon,
  },
  {
    href: "/dashboard/profile",
    label: "Shop profile",
    short: "Profile",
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
  return (
    <WithPathname>
      {(pathname) => (
        <nav aria-label="Shop dashboard" className="flex flex-col gap-1 p-2">
          {items.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
      )}
    </WithPathname>
  );
}

/** Desktop: sidebar. */
export function DashboardSidebar() {
  return (
    <aside className="hidden w-60 shrink-0 border-r md:block">
      <div className="sticky top-18">
        <SideLinks items={NAV_ITEMS} />
      </div>
    </aside>
  );
}

/** Mobile: bottom bar with big tap targets + a "More" drawer. */
export function DashboardBottomNav() {
  const [moreOpen, setMoreOpen] = useState(false);
  const tab =
    "relative flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

  return (
    <nav
      aria-label="Shop dashboard"
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(61_16_24/0.06)] backdrop-blur md:hidden"
    >
      <WithPathname>
        {(pathname) => (
          <div className="flex">
            {BOTTOM_ITEMS.map(({ href, short, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    tab,
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <TabIcon icon={Icon} active={active} />
                  {short}
                </Link>
              );
            })}
            <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
              <SheetTrigger
                className={cn(
                  tab,
                  moreActive(pathname)
                    ? "text-primary"
                    : "text-muted-foreground",
                )}
              >
                <TabIcon icon={MenuIcon} active={moreActive(pathname)} />
                More
              </SheetTrigger>
              <SheetContent side="bottom">
                <SheetHeader>
                  <SheetTitle>More</SheetTitle>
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

/** Bottom-bar icon: the current tab gets a red line on top and a soft pill. */
function TabIcon({
  icon: Icon,
  active,
}: {
  icon: LucideIcon;
  active: boolean;
}) {
  return (
    <>
      {active && (
        <span
          className="absolute inset-x-4 top-0 h-1 rounded-b-full bg-primary"
          aria-hidden
        />
      )}
      <span
        className={cn(
          "flex h-8 w-12 items-center justify-center rounded-full",
          active && "bg-primary/10",
        )}
      >
        <Icon className="size-6" aria-hidden />
      </span>
    </>
  );
}
