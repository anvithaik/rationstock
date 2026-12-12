import type { Metadata } from "next";

import { OfflineView } from "@/components/offline/offline-view";

export const metadata: Metadata = {
  title: "Offline",
  robots: { index: false },
};

/**
 * The "no internet" page (Phase 9). It is fully static, so the service worker
 * keeps a copy of it on the phone (precache) and shows it in place of any
 * page that can't load offline. The saved stock comes from the phone's own
 * storage, not from the server.
 */
export default function OfflinePage() {
  return <OfflineView />;
}
