"use client";

import {
  CheckSquareIcon,
  LayoutDashboardIcon,
  MenuIcon,
  MessageSquareWarningIcon,
  PackageIcon,
  StoreIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/** Reports and Reviews are added in Phase 10. */
const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboardIcon },
  { href: "/admin/approvals", label: "Shop approvals", icon: CheckSquareIcon },
  { href: "/admin/shops", label: "Shop list", icon: StoreIcon },
  { href: "/admin/appeals", label: "Appeals", icon: MessageSquareWarningIcon },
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
  appealsBadge,
}: {
  pathname: string | null;
  onNavigate?: () => void;
  appealsBadge?: React.ReactNode;
}) {
  return (
    <nav aria-label="Super Admin" className="flex flex-col gap-1 p-2">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = pathname !== null && isActive(pathname, href);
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
            {href === "/admin/appeals" && appealsBadge}
          </Link>
        );
      })}
    </nav>
  );
}

type NavProps = {
  onNavigate?: () => void;
  /** Open-appeals count (a server component), shown next to "Appeals". */
  appealsBadge?: React.ReactNode;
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

/** Desktop: always-visible sidebar. */
export function AdminSidebar({
  appealsBadge,
}: {
  appealsBadge?: React.ReactNode;
}) {
  return (
    <aside className="hidden w-60 shrink-0 border-r md:block">
      <div className="sticky top-14">
        <NavLinks appealsBadge={appealsBadge} />
      </div>
    </aside>
  );
}

/** Mobile: a ☰ button in the header that opens the same links in a drawer. */
export function AdminMobileNav({
  appealsBadge,
}: {
  appealsBadge?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Open menu"
          />
        }
      >
        <MenuIcon />
      </SheetTrigger>
      <SheetContent side="left">
        <SheetHeader>
          <SheetTitle>Super Admin</SheetTitle>
        </SheetHeader>
        <NavLinks
          onNavigate={() => setOpen(false)}
          appealsBadge={appealsBadge}
        />
      </SheetContent>
    </Sheet>
  );
}
