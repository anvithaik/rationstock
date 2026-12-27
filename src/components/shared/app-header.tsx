import Link from "next/link";

import { LanguageToggle } from "@/components/i18n/language-toggle";
import { BrandLogo } from "@/components/shared/brand-logo";
import { InstallButton } from "@/components/shared/install-button";
import { LogoutButton } from "@/components/shared/logout-button";
import { OfflineBand } from "@/components/shared/offline-band";
import { cn } from "@/lib/utils";

/**
 * Top bar used by every logged-in layout. Airy redesign (2026-12-23): a
 * white glass bar over the soft rose page top (it used to be a red bar
 * with a yellow wave) — logo, section name, Install (Phase 9), Logout and
 * the "You are offline" strip.
 *
 * `nav`: menu tabs shown in the bar on wide screens (customer portal).
 * `phoneOnly`: the Super Admin layout has a sidebar on wide screens (with
 * the logo, Install and Logout), so there the bar shows on phones only.
 */
export function AppHeader({
  section,
  menu,
  nav,
  phoneOnly = false,
  language = false,
}: {
  section: string;
  /** Optional mobile menu button (Super Admin layout). */
  menu?: React.ReactNode;
  /** Optional menu tabs for wide screens (customer layout). */
  nav?: React.ReactNode;
  phoneOnly?: boolean;
  /** Show the മലയാളം/English switch (not in the English-only admin). */
  language?: boolean;
}) {
  return (
    <header className={cn("sticky top-0 z-30", phoneOnly && "md:hidden")}>
      <div className="border-b border-white/70 bg-white/60 shadow-[0_8px_24px_-20px_rgb(61_16_24/0.35)] backdrop-blur-xl">
        <div className="flex w-full items-center gap-2 px-3 py-2 md:px-6">
          {menu}
          {/* "/" sends a logged-in user to their own home (proxy.ts). */}
          <Link
            href="/"
            className="min-w-0 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <BrandLogo size="sm" subtitle={section} />
          </Link>
          {nav && <div className="ml-6 hidden md:block">{nav}</div>}
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {language && <LanguageToggle />}
            <InstallButton />
            <LogoutButton />
          </div>
        </div>
      </div>
      <OfflineBand />
    </header>
  );
}
