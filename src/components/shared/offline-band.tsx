"use client";

import { WifiOffIcon } from "lucide-react";

import { useT } from "@/components/i18n/language-provider";
import { useOnline } from "@/hooks/use-online";

/**
 * A thin "You are offline" strip under the top bar (Phase 9). It appears the
 * moment the phone loses its connection and disappears when it is back.
 * The page itself is NOT reloaded on reconnect, so nothing typed is lost.
 */
export function OfflineBand() {
  const t = useT();
  const online = useOnline();
  if (online) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-stock-low px-4 py-1.5 text-sm font-medium text-black"
    >
      <WifiOffIcon className="size-4" aria-hidden />
      {t("offline.band")}
    </div>
  );
}
