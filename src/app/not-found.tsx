import type { Metadata } from "next";

import { NotFoundView } from "@/components/shared/not-found-view";

export const metadata: Metadata = { title: "Page not found" };

/**
 * 404 for any URL that matches no page (Phase 11C decision: one shared
 * page). It renders inside the root layout, so the language follows the
 * cookie like every other page.
 */
export default function NotFound() {
  return <NotFoundView />;
}
