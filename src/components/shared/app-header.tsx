import Link from "next/link";

import { LogoutButton } from "@/components/shared/logout-button";
import { APP_NAME } from "@/lib/constants";

/**
 * Top bar used by every logged-in layout: app name, section name, logout.
 * (The language toggle is added in Phase 11.)
 */
export function AppHeader({
  section,
  menu,
}: {
  section: string;
  /** Optional mobile menu button (admin / dashboard layouts). */
  menu?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-2">
        {menu}
        {/* "/" sends a logged-in user to their own home (proxy.ts). */}
        <Link href="/" className="text-lg font-bold text-primary">
          {APP_NAME}
        </Link>
        <span className="truncate text-sm text-muted-foreground">
          {section}
        </span>
        <div className="ml-auto">
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
