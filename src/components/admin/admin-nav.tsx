"use client";

import {
  CheckSquareIcon,
  LayoutDashboardIcon,
  MenuIcon,
  MessageSquareWarningIcon,
  FlagIcon,
  PackageIcon,
  StarIcon,
  StoreIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";

import { BrandLogo } from "@/components/shared/brand-logo";
import { sidebarLinkClass } from "@/components/shared/sidebar-link";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

/** Menu order: spec 7.4 (Reports and Reviews added in Phase 10). */
const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboardIcon },
  { href: "/admin/approvals", label: "Shop approvals", icon: CheckSquareIcon },
  { href: "/admin/shops", label: "Shop list", icon: StoreIcon },
  { href: "/admin/appeals", label: "Appeals", icon: MessageSquareWarningIcon },
  { href: "/admin/reports", label: "Reports", icon: FlagIcon },
  { href: "/admin/reviews", label: "Reviews", icon: StarIcon },
  { href: "/admin/items", label: "Items & entitlements", icon: PackageIcon },
  { href: "/admin/users", label: "Users", icon: UsersIcon },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** The links; `pathname` null = not known yet (nothing highlighted). */
function NavLinksView({
  pathname,
  onNavigate,
  badges,
}: {
  pathname: string | null;
  onNavigate?: () => void;
  badges?: NavBadges;
}) {
  return (
    <nav aria-label="Super Admin" className="flex flex-col gap-1">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = pathname !== null && isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={sidebarLinkClass(active)}
          >
            <Icon className="size-5" aria-hidden />
            {label}
            {href === "/admin/appeals" && badges?.appeals}
            {href === "/admin/reports" && badges?.reports}
          </Link>
        );
      })}
    </nav>
  );
}

/** Open counts (server components) shown next to "Appeals" and "Reports". */
export type NavBadges = {
  appeals?: React.ReactNode;
  reports?: React.ReactNode;
};

type NavProps = {
  onNavigate?: () => void;
  badges?: NavBadges;
};

function ActiveNavLinks(props: NavProps) {
  const pathname = usePathname();
  return <NavLinksView pathname={pathname} {...props} />;
}

/**
 * On dynamic pages (e.g. /admin/shops/[id]) the URL is only known at request
 * time, so the highlighted link streams in inside <Suspense>; until then the
 * same links show without a highlight.
 */
function NavLinks(props: NavProps) {
  return (
    <Suspense fallback={<NavLinksView pathname={null} {...props} />}>
      <ActiveNavLinks {...props} />
    </Suspense>
  );
}

/** Wide screens: the menu inside the red PortalSidebar. */
export function AdminSidebarNav({ badges }: { badges?: NavBadges }) {
  return <NavLinks badges={badges} />;
}

/** Mobile: a ☰ button in the header that opens the same links in a drawer. */
export function AdminMobileNav({ badges }: { badges?: NavBadges }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/15 hover:text-white md:hidden"
            aria-label="Open menu"
          />
        }
      >
        <MenuIcon />
      </SheetTrigger>
      {/* The drawer is red like the desktop sidebar. */}
      <SheetContent
        side="left"
        className="border-none bg-linear-to-b from-sidebar to-[#8f0021] text-sidebar-foreground"
      >
        <SheetHeader>
          <SheetTitle className="text-white">
            <BrandLogo tone="onDark" subtitle="Super Admin" />
          </SheetTitle>
        </SheetHeader>
        <div className="px-3">
          <NavLinks onNavigate={() => setOpen(false)} badges={badges} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
