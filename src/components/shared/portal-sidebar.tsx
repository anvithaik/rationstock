import Link from "next/link";

import { LanguageToggle } from "@/components/i18n/language-toggle";
import { BrandLogo, WheatSprig } from "@/components/shared/brand-logo";
import { InstallButton } from "@/components/shared/install-button";
import { LogoutButton } from "@/components/shared/logout-button";
import { OfflineBand } from "@/components/shared/offline-band";

/**
 * The red sidebar of the Customer and Super Admin portals on wide screens
 * (redesign 2026-12-12, from the user's reference design): logo at the
 * top, the menu (`children`), and Install + Logout at the bottom with a
 * soft paddy decoration. Phones use AppHeader + bottom bar / drawer instead.
 */
export function PortalSidebar({
  subtitle,
  language = false,
  children,
}: {
  subtitle: string;
  /** Show the മലയാളം/English switch (not in the English-only admin). */
  language?: boolean;
  children: React.ReactNode;
}) {
  return (
    <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col overflow-y-auto rounded-r-3xl bg-linear-to-b from-sidebar to-[#8f0021] text-sidebar-foreground shadow-lg md:flex">
      <Link
        href="/"
        className="m-3 rounded-xl px-2 py-3 outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/70"
      >
        <BrandLogo tone="onDark" subtitle={subtitle} />
      </Link>
      <div className="flex-1 px-3">{children}</div>
      <div className="relative flex flex-col gap-1 px-3 pt-24 pb-4">
        <WheatSprig className="pointer-events-none absolute bottom-20 left-3 h-28 text-secondary opacity-30" />
        <WheatSprig className="pointer-events-none absolute bottom-16 left-10 h-20 -rotate-12 text-secondary opacity-20" />
        {language && <LanguageToggle tone="onDark" wide />}
        <InstallButton tone="onDark" wide />
        <LogoutButton tone="onDark" wide />
      </div>
    </aside>
  );
}

/**
 * "You are offline" for wide screens, where the portal layouts hide the
 * top bar (the phone version lives inside AppHeader).
 */
export function DesktopOfflineBand() {
  return (
    <div className="sticky top-0 z-30 hidden md:block">
      <OfflineBand />
    </div>
  );
}
