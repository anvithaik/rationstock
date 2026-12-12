import { cn } from "@/lib/utils";

/**
 * One link in the red sidebar (Customer + Super Admin, redesign 2026-12-12):
 * the current page is a yellow pill with maroon text; other links are
 * white text on red.
 */
export function sidebarLinkClass(active: boolean): string {
  return cn(
    "flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/70",
    active
      ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
      : "text-white/90 hover:bg-sidebar-accent hover:text-white",
  );
}
