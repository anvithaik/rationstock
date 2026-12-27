import Link from "next/link";

import { LanguageToggle } from "@/components/i18n/language-toggle";
import { BrandLogo, WheatSprig } from "@/components/shared/brand-logo";
import { InstallButton } from "@/components/shared/install-button";
import { LogoutButton } from "@/components/shared/logout-button";
import { OfflineBand } from "@/components/shared/offline-band";

/**
 * The sidebar of the Super Admin portal on wide screens: logo at the top,
 * the menu (`children`), and Install + Logout at the bottom with a soft
 * paddy decoration. Airy redesign (2026-12-23): white glass instead of red.
 * Phones use AppHeader + a drawer instead.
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
    <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col overflow-y-auto rounded-r-3xl border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-[8px_0_30px_-24px_rgb(61_16_24/0.35)] backdrop-blur-xl md:flex">
      <Link
        href="/"
        className="m-3 rounded-xl px-2 py-3 outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/50"
      >
        <BrandLogo subtitle={subtitle} />
      </Link>
      <div className="flex-1 px-3">{children}</div>
      <div className="relative flex flex-col gap-1 px-3 pt-24 pb-4">
        <WheatSprig className="pointer-events-none absolute bottom-20 left-3 h-28 text-secondary opacity-30" />
        <WheatSprig className="pointer-events-none absolute bottom-16 left-10 h-20 -rotate-12 text-secondary opacity-20" />
        {language && <LanguageToggle wide />}
        <InstallButton wide />
        <LogoutButton wide />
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
