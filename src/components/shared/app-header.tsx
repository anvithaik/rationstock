import Link from "next/link";

import { LanguageToggle } from "@/components/i18n/language-toggle";
import { BrandLogo, AccentWave } from "@/components/shared/brand-logo";
import { InstallButton } from "@/components/shared/install-button";
import { LogoutButton } from "@/components/shared/logout-button";
import { OfflineBand } from "@/components/shared/offline-band";
import { cn } from "@/lib/utils";

/**
 * Top bar used by every logged-in layout (redesign 2026-12-12): a red bar
 * with the logo, the section name in yellow, Install (Phase 9) and Logout —
 * then a thin yellow wave and the "You are offline" strip.
 *
 * The Customer and Super Admin layouts have a red SIDEBAR on wide screens
 * (with the logo, Install and Logout), so there the bar shows on phones
 * only (`phoneOnly`).
 */
export function AppHeader({
  section,
  menu,
  phoneOnly = false,
  language = false,
}: {
  section: string;
  /** Optional mobile menu button (Super Admin layout). */
  menu?: React.ReactNode;
  phoneOnly?: boolean;
  /** Show the മലയാളം/English switch (not in the English-only admin). */
  language?: boolean;
}) {
  return (
    <header className={cn("sticky top-0 z-30", phoneOnly && "md:hidden")}>
      <div className="bg-linear-to-r from-primary to-[#ad0028] text-primary-foreground">
        <div className="flex w-full items-center gap-2 px-3 py-2 md:px-6">
          {menu}
          {/* "/" sends a logged-in user to their own home (proxy.ts). */}
          <Link
            href="/"
            className="min-w-0 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-secondary/70"
          >
            <BrandLogo tone="onDark" size="sm" subtitle={section} />
          </Link>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {language && <LanguageToggle tone="onDark" />}
            <InstallButton tone="onDark" />
            <LogoutButton tone="onDark" />
          </div>
        </div>
      </div>
      <AccentWave className="-mt-px" />
      <OfflineBand />
    </header>
  );
}
