import { cn } from "@/lib/utils";

/**
 * One link in the white glass sidebar (Super Admin; airy redesign
 * 2026-12-23): the current page is a red pill with white text; other
 * links are maroon text that gets a soft rose background on hover.
 */
export function sidebarLinkClass(active: boolean): string {
  return cn(
    "flex h-11 items-center gap-3 rounded-full px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/50",
    active
      ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-[0_8px_18px_-10px_rgb(213_0_50/0.7)]"
      : "text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
  );
}
