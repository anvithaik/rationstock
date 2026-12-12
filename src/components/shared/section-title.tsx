import type { LucideIcon } from "lucide-react";

/**
 * Section heading of the redesign (2026-12-12): a small
 * red circle with an icon, then the title; optional link on the right.
 */
export function SectionTitle({
  icon: Icon,
  id,
  action,
  children,
}: {
  icon: LucideIcon;
  id?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id={id} className="flex items-center gap-2 text-lg font-bold">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Icon className="size-4" aria-hidden />
        </span>
        {children}
      </h2>
      {action}
    </div>
  );
}
